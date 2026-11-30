const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");

const router = express.Router();

router.get("/overview", requirePermission("analytics:read"), async (_req, res) => {
  try {
    const [summaryResult, weeklyResult, followUpsResult] = await Promise.all([
      pool.query(
        `SELECT
           (SELECT COUNT(*)::int FROM students WHERE status = 'Active') AS students,
           (SELECT COUNT(*)::int FROM lecturers WHERE status = 'Active') AS lecturers,
           (SELECT COUNT(*)::int FROM groups WHERE status = 'Active') AS groups,
           (SELECT COUNT(*)::int FROM courses WHERE status = 'Active') AS courses,
           (SELECT COUNT(*)::int FROM attendance_sessions) AS sessions,
           (SELECT COUNT(*)::int FROM attendance_sessions WHERE status = 'Live') AS live_sessions,
           (SELECT COUNT(*)::int FROM attendance_records WHERE status = 'Present') AS present,
           (SELECT COUNT(*)::int FROM attendance_records WHERE status = 'Late') AS late,
           (SELECT COUNT(*)::int FROM attendance_records WHERE status = 'Absent') AS absent,
           (SELECT COUNT(*)::int FROM attendance_records WHERE status = 'Excused') AS excused,
           (SELECT COUNT(*)::int FROM attendance_records WHERE status = 'Not checked-in') AS pending`
      ),
      pool.query(
        `SELECT
           TO_CHAR(DATE_TRUNC('week', sessions.starts_at), 'YYYY-MM-DD') AS week,
           COUNT(*) FILTER (WHERE records.status = 'Present')::int AS present,
           COUNT(*) FILTER (WHERE records.status = 'Late')::int AS late,
           COUNT(*) FILTER (WHERE records.status = 'Absent')::int AS absent,
           COUNT(*) FILTER (WHERE records.status = 'Excused')::int AS excused
         FROM attendance_records AS records
         JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
         WHERE sessions.starts_at >= NOW() - INTERVAL '8 weeks'
         GROUP BY DATE_TRUNC('week', sessions.starts_at)
         ORDER BY DATE_TRUNC('week', sessions.starts_at)`
      ),
      pool.query(
        `SELECT
           followups.id::int AS id,
           students.full_name AS "studentName",
           students.student_code AS "studentCode",
           students.email,
           COALESCE(groups.group_code, 'Unassigned') AS "groupCode",
           followups.consecutive_absences AS "consecutiveAbsences",
           followups.summary,
           followups.created_at AS "createdAt"
         FROM retention_followups AS followups
         JOIN students ON students.id = followups.student_id
         LEFT JOIN groups ON groups.id = followups.group_id
         WHERE followups.status = 'Open'
         ORDER BY followups.created_at DESC
         LIMIT 100`
      )
    ]);

    const summary = summaryResult.rows[0];
    const attendanceTotal = summary.present + summary.late + summary.absent + summary.excused + summary.pending;
    const attendanceRate = attendanceTotal === 0
      ? 0
      : Math.round(((summary.present + summary.late) / attendanceTotal) * 100);

    res.status(200).json({
      summary: { ...summary, attendanceRate, openFollowUps: followUpsResult.rowCount },
      weeklyAttendance: weeklyResult.rows,
      followUps: followUpsResult.rows,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Analytics overview failed:", error.message);
    res.status(500).json({ message: "Could not load Academy analytics." });
  }
});

router.post("/follow-ups/:id/resolve", requirePermission("analytics:read"), async (req, res) => {
  const followUpId = Number(req.params.id);
  if (!Number.isSafeInteger(followUpId) || followUpId <= 0) {
    return res.status(400).json({ message: "Follow-up ID must be a positive number." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `UPDATE retention_followups
       SET status = 'Resolved', resolved_at = NOW(), resolved_by = $1, updated_at = NOW()
       WHERE id = $2 AND status = 'Open'
       RETURNING id::int AS id, student_id::int AS "studentId", status`,
      [req.user.id, followUpId]
    );

    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Open follow-up was not found." });
    }

    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'retention_followup', $2, 'followup.resolved', $3::jsonb, 'Staff reviewed and resolved the retention follow-up.')`,
      [req.user.id, followUpId, JSON.stringify(result.rows[0])]
    );
    await client.query("COMMIT");
    res.status(200).json({ message: "Follow-up resolved.", followUp: result.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Follow-up resolution failed:", error.message);
    res.status(500).json({ message: "Could not resolve the follow-up." });
  } finally {
    client.release();
  }
});

module.exports = router;