const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");

const router = express.Router();
const monitoredRoles = ["staff", "lecturer", "mentor", "intern", "student"];

router.get("/overview", requirePermission("performance:read:all"), async (_req, res) => {
  try {
    const [summaryResult, recentResult] = await Promise.all([
      pool.query(
        `SELECT
           app_users.role,
           COUNT(DISTINCT app_users.id)::int AS "activeUsers",
           COUNT(records.id)::int AS "checkIns",
           COUNT(records.id) FILTER (WHERE records.status = 'Late')::int AS "lateCheckIns",
           COALESCE(ROUND(AVG(records.minutes_late) FILTER (WHERE records.status = 'Late')), 0)::int AS "averageMinutesLate"
         FROM app_users
         LEFT JOIN room_attendance AS records
           ON records.user_id = app_users.id
          AND records.attendance_date >= (NOW() AT TIME ZONE 'Asia/Yerevan')::date - 30
         WHERE app_users.status = 'Active'
           AND app_users.role = ANY($1::text[])
           AND (
             app_users.role <> 'student' OR EXISTS (
               SELECT 1 FROM students
               WHERE students.id = app_users.student_id AND students.status = 'Active'
             )
           )
           AND (
             app_users.role <> 'lecturer' OR EXISTS (
               SELECT 1 FROM lecturers
               WHERE lecturers.id = app_users.lecturer_id AND lecturers.status = 'Active'
             )
           )
         GROUP BY app_users.role
         ORDER BY app_users.role`,
        [monitoredRoles]
      ),
      pool.query(
        `SELECT
           records.id::int AS id,
           app_users.full_name AS "fullName",
           app_users.email,
           app_users.role,
           rooms.room_code AS "roomCode",
           rooms.name AS "roomName",
           records.attendance_date AS "attendanceDate",
           records.checked_in_at AS "checkedInAt",
           records.expected_at AS "expectedAt",
           records.status,
           records.minutes_late::int AS "minutesLate"
         FROM room_attendance AS records
         JOIN app_users ON app_users.id = records.user_id
         JOIN rooms ON rooms.id = records.room_id
         WHERE records.attendance_date >= (NOW() AT TIME ZONE 'Asia/Yerevan')::date - 30
           AND app_users.role = ANY($1::text[])
         ORDER BY records.checked_in_at DESC
         LIMIT 250`,
        [monitoredRoles]
      )
    ]);

    const summaries = monitoredRoles.map((role) => {
      const row = summaryResult.rows.find((item) => item.role === role);
      return row || {
        role,
        activeUsers: 0,
        checkIns: 0,
        lateCheckIns: 0,
        averageMinutesLate: 0,
      };
    });
    const totals = summaries.reduce((result, item) => ({
      activeUsers: result.activeUsers + Number(item.activeUsers),
      checkIns: result.checkIns + Number(item.checkIns),
      lateCheckIns: result.lateCheckIns + Number(item.lateCheckIns),
    }), { activeUsers: 0, checkIns: 0, lateCheckIns: 0 });

    res.status(200).json({
      periodDays: 30,
      totals: {
        ...totals,
        onTimeCheckIns: Math.max(0, totals.checkIns - totals.lateCheckIns),
        punctualityRate: totals.checkIns
          ? Math.round(((totals.checkIns - totals.lateCheckIns) / totals.checkIns) * 100)
          : 0,
      },
      byRole: summaries,
      recentCheckIns: recentResult.rows,
      generatedAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Administration performance query failed:", error.message);
    res.status(500).json({ message: "Could not load Academy attendance information." });
  }
});

module.exports = router;
