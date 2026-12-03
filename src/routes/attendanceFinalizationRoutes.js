const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");
const { publishAttendanceEvent } = require("../utils/attendanceEvents");

const router = express.Router();

async function canManageSession(user, session) {
  if (user.role === "admin") return true;
  if (user.role === "lecturer") {
    return Number(user.lecturerId) === Number(session.assigned_lecturer_id);
  }
  if (user.role === "mentor") {
    const assignment = await pool.query(
      "SELECT 1 FROM group_ta_assignments WHERE group_id = $1 AND mentor_user_id = $2",
      [session.group_id, user.id]
    );
    return assignment.rowCount > 0;
  }
  return false;
}

router.post("/:id/finalize", requirePermission(
  "sessions:manage:all",
  "sessions:manage:assigned"
), async (req, res) => {
  const sessionId = Number(req.params.id);
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";

  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
    return res.status(400).json({ message: "Session ID must be a positive number." });
  }
  if (reason.length < 5 || reason.length > 500) {
    return res.status(400).json({ message: "A finalization reason of 5–500 characters is required." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      "SELECT sessions.id, sessions.group_id, sessions.status, sessions.finalized_at, groups.lecturer_id AS assigned_lecturer_id " +
      "FROM attendance_sessions AS sessions JOIN groups ON groups.id = sessions.group_id " +
      "WHERE sessions.id = $1 FOR UPDATE OF sessions",
      [sessionId]
    );

    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Attendance session not found." });
    }
    const current = result.rows[0];
    if (!(await canManageSession(req.user, current))) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "You can finalize only sessions you are authorized to manage." });
    }
    if (current.status !== "Closed") {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Close the session before finalizing attendance." });
    }
    if (current.finalized_at) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Attendance for this session has already been finalized." });
    }

    const updated = await client.query(
      "UPDATE attendance_records SET status = 'Absent', source = 'System', updated_by = $1, updated_at = NOW() " +
      "WHERE session_id = $2 AND status = 'Not checked-in'",
      [req.user.id, sessionId]
    );
    await client.query("UPDATE attendance_sessions SET finalized_at = NOW(), updated_at = NOW() WHERE id = $1", [sessionId]);

    const followUps = await client.query(
      `WITH recent_finalized AS (
         SELECT
           records.student_id,
           records.status,
           ROW_NUMBER() OVER (
             PARTITION BY records.student_id
             ORDER BY sessions.starts_at DESC, sessions.id DESC
           ) AS sequence_number
         FROM attendance_records AS records
         JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
         WHERE sessions.status = 'Closed'
           AND sessions.finalized_at IS NOT NULL
       ),
       students_with_three_absences AS (
         SELECT student_id
         FROM recent_finalized
         WHERE sequence_number <= 3
         GROUP BY student_id
         HAVING COUNT(*) = 3
            AND COUNT(*) FILTER (WHERE status = 'Absent') = 3
       )
       INSERT INTO retention_followups
         (student_id, group_id, trigger_key, consecutive_absences, summary)
       SELECT
         students.id,
         students.group_id,
         'three-consecutive-absences',
         3,
         'Student has three consecutive finalized absences. Staff follow-up is recommended.'
       FROM students_with_three_absences AS missed
       JOIN students ON students.id = missed.student_id
       ON CONFLICT (student_id, trigger_key) WHERE status = 'Open' DO NOTHING
       RETURNING id::int AS id, student_id::int AS "studentId"`
    );

    await client.query(
      "INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason) " +
      "VALUES ($1, 'attendance_session', $2, 'session.finalized', $3::jsonb, $4)",
      [req.user.id, sessionId, JSON.stringify({
        markedAbsent: updated.rowCount,
        followUpsCreated: followUps.rowCount,
      }), reason]
    );
    await client.query("COMMIT");
    publishAttendanceEvent(sessionId, {
      type: "session_finalized",
      sessionId,
      markedAbsent: updated.rowCount,
      followUpsCreated: followUps.rowCount,
    });
    res.status(200).json({
      message: "Attendance finalized.",
      markedAbsent: updated.rowCount,
      followUpsCreated: followUps.rowCount,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Attendance finalization failed:", error.message);
    res.status(500).json({ message: "Could not finalize attendance." });
  } finally {
    client.release();
  }
});

module.exports = router;