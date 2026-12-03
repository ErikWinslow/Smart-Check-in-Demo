const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");
const { hashRoomQrToken } = require("../utils/roomQrTokens");
const { checkNetworkAccess } = require("../utils/networkAccess");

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

router.post("/check-in", requirePermission("room-checkin:create:own"), async (req, res) => {
  if (req.user.role === "student") {
    return res.status(403).json({
      code: "STUDENT_MUST_CHECK_IN_TO_ACTIVE_SESSION",
      message: "Students must scan the permanent classroom QR for an active session.",
    });
  }

  const token = typeof req.body?.token === "string" ? req.body.token : "";
  let tokenHash;
  try {
    tokenHash = hashRoomQrToken(token);
  } catch {
    return res.status(400).json({ message: "The scanned QR code is not a valid classroom code." });
  }

  const network = checkNetworkAccess(req.ip);
  if (!network.allowed) {
    if (!network.configured) {
      return res.status(503).json({
        code: "NETWORK_ALLOWLIST_NOT_CONFIGURED",
        message: "Academy network verification is not configured. Check-in is temporarily unavailable.",
      });
    }
    return res.status(403).json({ message: "Check-in is available only from the Academy network." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const roomResult = await client.query(
      `SELECT
         rooms.id::int AS id,
         rooms.room_code AS "roomCode",
         rooms.name AS "roomName",
         rooms.location,
         rooms.expected_start_time AS "expectedStartTime"
       FROM room_qr_codes
       JOIN rooms ON rooms.id = room_qr_codes.room_id
       WHERE room_qr_codes.token_hash = $1
         AND room_qr_codes.is_active = TRUE
         AND rooms.status = 'Active'
       FOR SHARE OF room_qr_codes, rooms`,
      [tokenHash]
    );
    if (roomResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "This classroom QR code is invalid or has been replaced." });
    }

    const room = roomResult.rows[0];
    const clockResult = await client.query(
      `SELECT
         (NOW() AT TIME ZONE $1)::date AS "attendanceDate",
         ((NOW() AT TIME ZONE $1)::date + $2::time) AT TIME ZONE $1 AS "expectedAt",
         NOW() AS "checkedInAt"`,
      [ACADEMY_TIME_ZONE, room.expectedStartTime]
    );
    const clock = clockResult.rows[0];
    const lateMilliseconds = new Date(clock.checkedInAt).getTime() - new Date(clock.expectedAt).getTime();
    const minutesLate = Math.max(0, Math.ceil(lateMilliseconds / 60000));
    const status = minutesLate > 0 ? "Late" : "Present";

    const inserted = await client.query(
      `INSERT INTO room_attendance
         (user_id, room_id, attendance_date, checked_in_at, expected_at, status, minutes_late)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (user_id, room_id, attendance_date) DO NOTHING
       RETURNING id::int AS id, attendance_date AS "attendanceDate",
                 checked_in_at AS "checkedInAt", expected_at AS "expectedAt",
                 status, minutes_late::int AS "minutesLate"`,
      [req.user.id, room.id, clock.attendanceDate, clock.checkedInAt, clock.expectedAt, status, minutesLate]
    );

    if (inserted.rowCount === 0) {
      const existing = await client.query(
        `SELECT checked_in_at AS "checkedInAt", status, minutes_late::int AS "minutesLate"
         FROM room_attendance
         WHERE user_id = $1 AND room_id = $2 AND attendance_date = $3`,
        [req.user.id, room.id, clock.attendanceDate]
      );
      await client.query("ROLLBACK");
      return res.status(409).json({
        code: "ALREADY_CHECKED_IN",
        message: "Your check-in for this classroom has already been recorded today.",
        attendance: { ...existing.rows[0], roomCode: room.roomCode, roomName: room.roomName },
      });
    }

    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'room_attendance', $2, 'room_attendance.checked_in', $3::jsonb,
               'User checked in by scanning the permanent classroom QR code.')`,
      [req.user.id, inserted.rows[0].id, JSON.stringify({
        roomCode: room.roomCode,
        status,
        minutesLate,
        attendanceDate: clock.attendanceDate,
      })]
    );
    await client.query("COMMIT");

    res.status(201).json({
      message: status === "Late"
        ? `Check-in recorded. You are ${minutesLate} minute(s) late.`
        : "Check-in recorded. You are on time.",
      attendance: {
        ...inserted.rows[0],
        roomCode: room.roomCode,
        roomName: room.roomName,
        location: room.location,
      },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Room check-in failed:", error.message);
    res.status(500).json({ message: "Could not complete your classroom check-in." });
  } finally {
    client.release();
  }
});

module.exports = router;
