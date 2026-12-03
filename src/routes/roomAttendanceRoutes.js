const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");

const router = express.Router();
const ACADEMY_TIME_ZONE = "Asia/Yerevan";

router.get("/mine", requirePermission("attendance:read:own"), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         records.id::int AS id,
         records.attendance_date AS "attendanceDate",
         records.checked_in_at AS "checkedInAt",
         records.expected_at AS "expectedAt",
         records.status,
         records.minutes_late::int AS "minutesLate",
         rooms.room_code AS "roomCode",
         rooms.name AS "roomName",
         rooms.location
       FROM room_attendance AS records
       JOIN rooms ON rooms.id = records.room_id
       WHERE records.user_id = $1
       ORDER BY records.checked_in_at DESC
       LIMIT 120`,
      [req.user.id]
    );
    res.status(200).json({ records: result.rows });
  } catch (error) {
    console.error("Personal room attendance query failed:", error.message);
    res.status(500).json({ message: "Could not load your attendance history." });
  }
});


module.exports = router;
