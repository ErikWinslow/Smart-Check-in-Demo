const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");

const router = express.Router();

router.get("/overview", requirePermission("analytics:read"), async (_req, res) => {
  try {
    const [summaryResult, weeklyResult] = await Promise.all([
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
      )
    ]);

    const summary = summaryResult.rows[0];
    const attendanceTotal = summary.present + summary.late + summary.absent + summary.excused + summary.pending;
    const attendanceRate = attendanceTotal === 0
      ? 0
      : Math.round(((summary.present + summary.late) / attendanceTotal) * 100);

    res.status(200).json({
      summary: { ...summary, attendanceRate },
      weeklyAttendance: weeklyResult.rows,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Analytics overview failed:", error.message);
    res.status(500).json({ message: "Could not load Academy analytics." });
  }
});

module.exports = router;