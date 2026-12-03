const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");
const { createRoomQrToken, hashRoomQrToken } = require("../utils/roomQrTokens");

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


router.patch("/:id", requirePermission("rooms:write"), async (req, res) => {
  const roomId = Number(req.params.id);
  if (!Number.isSafeInteger(roomId) || roomId <= 0) {
    return res.status(400).json({ message: "Room ID must be a positive number." });
  }

  const changes = req.body && typeof req.body === "object" && !Array.isArray(req.body)
    ? { ...req.body }
    : {};
  const allowedColumns = {
    roomCode: "room_code",
    name: "name",
    location: "location",
    expectedStartTime: "expected_start_time",
    status: "status",
  };
  const fields = Object.keys(changes);

  if (!fields.length || fields.some((field) => !Object.hasOwn(allowedColumns, field))) {
    return res.status(400).json({ message: "Send at least one valid classroom field to update." });
  }

  if (changes.roomCode !== undefined) {
    if (typeof changes.roomCode !== "string") {
      return res.status(400).json({ message: "Room code must be text." });
    }
    changes.roomCode = changes.roomCode.trim().toUpperCase();
    if (!/^[A-Z0-9][A-Z0-9-]{1,19}$/.test(changes.roomCode)) {
      return res.status(400).json({ message: "Room code must contain 2–20 letters, numbers or hyphens." });
    }
  }

  if (changes.name !== undefined &&
      (typeof changes.name !== "string" || !changes.name.trim() || changes.name.trim().length > 120)) {
    return res.status(400).json({ message: "Room name must contain 1–120 characters." });
  }
  if (changes.location !== undefined &&
      (typeof changes.location !== "string" || changes.location.trim().length > 160)) {
    return res.status(400).json({ message: "Room location must be text no longer than 160 characters." });
  }
  if (changes.expectedStartTime !== undefined &&
      (typeof changes.expectedStartTime !== "string" || !timePattern.test(changes.expectedStartTime.trim()))) {
    return res.status(400).json({ message: "Expected check-in time must use 24-hour HH:MM format." });
  }
  if (changes.status !== undefined && !["Active", "Inactive"].includes(changes.status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive." });
  }

  for (const field of fields) {
    if (typeof changes[field] === "string" && field !== "roomCode") {
      changes[field] = changes[field].trim();
    }
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentResult = await client.query(
      `SELECT id::int AS id, room_code AS "roomCode", name, location,
              TO_CHAR(expected_start_time, 'HH24:MI') AS "expectedStartTime", status
       FROM rooms WHERE id = $1 FOR UPDATE`,
      [roomId]
    );

    if (currentResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Classroom not found." });
    }

    const before = currentResult.rows[0];
    const values = [];
    const assignments = fields.map((field) => {
      const value = field === "roomCode" ? changes[field] : changes[field];
      values.push(value);
      return `${allowedColumns[field]} = ${values.length}${field === "expectedStartTime" ? "::time" : ""}`;
    });
    values.push(roomId);

    const updatedResult = await client.query(
      `UPDATE rooms
       SET ${assignments.join(", ")}, updated_at = NOW()
       WHERE id = ${values.length}
       RETURNING id::int AS id, room_code AS "roomCode", name, location,
                 TO_CHAR(expected_start_time, 'HH24:MI') AS "expectedStartTime", status`,
      values
    );
    const after = updatedResult.rows[0];

    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'room', $2, 'room.updated', $3::jsonb, $4::jsonb, 'Admin updated classroom details.')`,
      [req.user.id, roomId, JSON.stringify(before), JSON.stringify(after)]
    );

    await client.query("COMMIT");
    res.status(200).json({ room: after });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    if (error.code === "23505") {
      return res.status(409).json({ message: "A classroom with this room code already exists." });
    }
    console.error("Room update failed:", error.message);
    res.status(500).json({ message: "Could not update the classroom." });
  } finally {
    client.release();
  }
});

router.delete("/:id", requirePermission("rooms:write"), async (req, res) => {
  const roomId = Number(req.params.id);
  if (!Number.isSafeInteger(roomId) || roomId <= 0) {
    return res.status(400).json({ message: "Room ID must be a positive number." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const roomResult = await client.query(
      `SELECT id::int AS id, room_code AS "roomCode", name, location,
              TO_CHAR(expected_start_time, 'HH24:MI') AS "expectedStartTime", status
       FROM rooms WHERE id = $1 FOR UPDATE`,
      [roomId]
    );

    if (roomResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Classroom not found." });
    }

    const attendanceResult = await client.query(
      "SELECT COUNT(*)::int AS count FROM room_attendance WHERE room_id = $1",
      [roomId]
    );
    if (attendanceResult.rows[0].count > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: "This classroom has attendance history and cannot be deleted. Set its status to Inactive instead.",
      });
    }

    const room = roomResult.rows[0];
    await client.query("DELETE FROM rooms WHERE id = $1", [roomId]);
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, reason)
       VALUES ($1, 'room', $2, 'room.deleted', $3::jsonb, 'Admin deleted a classroom with no attendance history.')`,
      [req.user.id, roomId, JSON.stringify(room)]
    );

    await client.query("COMMIT");
    res.status(200).json({ message: "Classroom deleted.", room });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("Room deletion failed:", error.message);
    res.status(500).json({ message: "Could not delete the classroom." });
  } finally {
    client.release();
  }
});


router.post("/resolve-qr", requirePermission("room-checkin:create:own"), async (req, res) => {
  let tokenHash;
  try {
    tokenHash = hashRoomQrToken(req.body?.token);
  } catch {
    return res.status(400).json({ message: "The scanned QR code is not a valid classroom code." });
  }

  try {
    const result = await pool.query(
      `SELECT rooms.id::int AS id, rooms.room_code AS "roomCode",
              rooms.name, rooms.location, rooms.status
       FROM room_qr_codes
       JOIN rooms ON rooms.id = room_qr_codes.room_id
       WHERE room_qr_codes.token_hash = $1
         AND room_qr_codes.is_active = TRUE
         AND rooms.status = 'Active'`,
      [tokenHash]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: "This classroom QR is invalid, inactive or has been replaced." });
    }
    res.set("Cache-Control", "no-store, private");
    res.status(200).json({ room: result.rows[0] });
  } catch (error) {
    console.error("Classroom QR lookup failed:", error.message);
    res.status(500).json({ message: "Could not verify the classroom QR code." });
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

    const { token, tokenHash } = createRoomQrToken(roomId);
    const currentQrResult = await client.query(
      `SELECT id, token_hash, created_at
       FROM room_qr_codes
       WHERE room_id = $1 AND is_active = TRUE
       ORDER BY created_at DESC
       LIMIT 1
       FOR UPDATE`,
      [roomId]
    );
    const currentQr = currentQrResult.rows[0] || null;
    const qrAlreadyStable = currentQr?.token_hash === tokenHash;

    if (!qrAlreadyStable) {
      await client.query(
        "UPDATE room_qr_codes SET is_active = FALSE, revoked_at = NOW() WHERE room_id = $1 AND is_active = TRUE",
        [roomId]
      );
      await client.query(
        `INSERT INTO room_qr_codes (room_id, token_hash, created_by, is_active, revoked_at)
         VALUES ($1, $2, $3, TRUE, NULL)
         ON CONFLICT (token_hash) DO UPDATE
           SET is_active = TRUE, revoked_at = NULL, created_by = EXCLUDED.created_by`,
        [roomId, tokenHash, req.user.id]
      );
    }
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'room', $2, 'room.qr_generated', $3::jsonb, 'Admin generated or retrieved the permanent classroom QR code.')`,
      [req.user.id, roomId, JSON.stringify({ roomCode: room.roomCode, qrReissued: Boolean(currentQr && !qrAlreadyStable), stableToken: true })]
    );
    await client.query("COMMIT");

    res.set("Cache-Control", "no-store, private");
    res.status(201).json({
      message: qrAlreadyStable
        ? "The existing permanent classroom QR is ready to download or print again."
        : currentQr
          ? "A legacy classroom QR was replaced once. Print this permanent QR and replace the old poster."
          : "Permanent classroom QR generated. Print and place it in the matching room.",
      room,
      qr: { token, generatedAt: qrAlreadyStable ? currentQr.created_at : new Date().toISOString() },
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
