const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");
const { createRoomQrToken } = require("../utils/roomQrTokens");

const router = express.Router();
const timePattern = /^(?:[01]\d|2[0-3]):[0-5]\d$/;

router.get("/", requirePermission("rooms:read"), async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         rooms.id::int AS id,
         rooms.room_code AS "roomCode",
         rooms.name,
         rooms.location,
         TO_CHAR(rooms.expected_start_time, 'HH24:MI') AS "expectedStartTime",
         rooms.status,
         EXISTS (
           SELECT 1 FROM room_qr_codes
           WHERE room_qr_codes.room_id = rooms.id AND room_qr_codes.is_active = TRUE
         ) AS "qrActive",
         (
           SELECT MAX(room_qr_codes.created_at)
           FROM room_qr_codes
           WHERE room_qr_codes.room_id = rooms.id
         ) AS "qrCreatedAt"
       FROM rooms
       ORDER BY rooms.room_code`
    );
    res.status(200).json({ rooms: result.rows });
  } catch (error) {
    console.error("Room list failed:", error.message);
    res.status(500).json({ message: "Could not load classrooms." });
  }
});

router.post("/", requirePermission("rooms:write"), async (req, res) => {
  const roomCode = typeof req.body?.roomCode === "string" ? req.body.roomCode.trim().toUpperCase() : "";
  const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
  const location = typeof req.body?.location === "string" ? req.body.location.trim() : "";
  const expectedStartTime = typeof req.body?.expectedStartTime === "string"
    ? req.body.expectedStartTime.trim()
    : "09:00";

  if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(roomCode)) {
    return res.status(400).json({ message: "Room code must contain 2–20 letters, numbers or hyphens." });
  }
  if (!name || name.length > 120) {
    return res.status(400).json({ message: "Room name must contain 1–120 characters." });
  }
  if (location.length > 160) {
    return res.status(400).json({ message: "Room location must be no longer than 160 characters." });
  }
  if (!timePattern.test(expectedStartTime)) {
    return res.status(400).json({ message: "Expected check-in time must use 24-hour HH:MM format." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `INSERT INTO rooms (room_code, name, location, expected_start_time, created_by)
       VALUES ($1, $2, $3, $4::time, $5)
       RETURNING id::int AS id, room_code AS "roomCode", name, location,
                 TO_CHAR(expected_start_time, 'HH24:MI') AS "expectedStartTime", status`,
      [roomCode, name, location, expectedStartTime, req.user.id]
    );
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'room', $2, 'room.created', $3::jsonb, 'Admin created a classroom for permanent QR check-in.')`,
      [req.user.id, result.rows[0].id, JSON.stringify(result.rows[0])]
    );
    await client.query("COMMIT");
    res.status(201).json({ room: result.rows[0] });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    if (error.code === "23505") {
      return res.status(409).json({ message: "A classroom with this room code already exists." });
    }
    console.error("Room creation failed:", error.message);
    res.status(500).json({ message: "Could not create the classroom." });
  } finally {
    client.release();
  }
});

router.post("/:id/qr", requirePermission("rooms:write"), async (req, res) => {
  const roomId = Number(req.params.id);
  if (!Number.isSafeInteger(roomId) || roomId <= 0) {
    return res.status(400).json({ message: "Room ID must be a positive number." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const roomResult = await client.query(
      `SELECT id::int AS id, room_code AS "roomCode", name, location, status
       FROM rooms WHERE id = $1 FOR UPDATE`,
      [roomId]
    );
    if (roomResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Classroom not found." });
    }
    const room = roomResult.rows[0];
    if (room.status !== "Active") {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Activate the classroom before generating its QR code." });
    }

    const { token, tokenHash } = createRoomQrToken();
    await client.query(
      "UPDATE room_qr_codes SET is_active = FALSE, revoked_at = NOW() WHERE room_id = $1 AND is_active = TRUE",
      [roomId]
    );
    await client.query(
      "INSERT INTO room_qr_codes (room_id, token_hash, created_by) VALUES ($1, $2, $3)",
      [roomId, tokenHash, req.user.id]
    );
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'room', $2, 'room.qr_generated', $3::jsonb, 'Admin generated or reissued the printable classroom QR code.')`,
      [req.user.id, roomId, JSON.stringify({ roomCode: room.roomCode, qrReissued: true })]
    );
    await client.query("COMMIT");

    res.set("Cache-Control", "no-store, private");
    res.status(201).json({
      message: "Classroom QR code generated. Print and place it in the matching room.",
      room,
      qr: { token, generatedAt: new Date().toISOString() },
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Room QR generation failed:", error.message);
    res.status(500).json({ message: "Could not generate the classroom QR code." });
  } finally {
    client.release();
  }
});

module.exports = router;
