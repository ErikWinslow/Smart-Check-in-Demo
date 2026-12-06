const express = require("express");
const pool = require("../db/pool");
const { requireAuth, requireRoles } = require("../middleware/auth");

const router = express.Router();
const TIME_ZONE = "Asia/Yerevan";
const ATTENDANCE_ROLES = ["staff", "lecturer", "mentor", "intern", "student"];
const DATE_TIME_WITH_ZONE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;

router.use(requireAuth, requireRoles("admin"));

function positiveId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function validReason(value) {
  return typeof value === "string" && value.trim().length >= 5 && value.trim().length <= 500;
}

function validDateTime(value) {
  return typeof value === "string" &&
    DATE_TIME_WITH_ZONE.test(value) &&
    Number.isFinite(new Date(value).getTime());
}

function calculateAttendance(checkedInAt, expectedAt, override) {
  const lateMinutes = Math.max(0, Math.ceil(
    (new Date(checkedInAt).getTime() - new Date(expectedAt).getTime()) / 60000
  ));
  if (override === "Present") return { status: "Present", minutesLate: 0 };
  if (override === "Late") return { status: "Late", minutesLate: Math.max(1, lateMinutes) };
  return {
    status: lateMinutes > 0 ? "Late" : "Present",
    minutesLate: lateMinutes,
  };
}

async function resolveActivePerson(client, userId) {
  const result = await client.query(
    `SELECT app_users.id::int AS id, app_users.role, app_users.full_name AS "fullName"
     FROM app_users
     LEFT JOIN students ON students.id = app_users.student_id
     LEFT JOIN lecturers ON lecturers.id = app_users.lecturer_id
     WHERE app_users.id = $1
       AND app_users.status = 'Active'
       AND app_users.role = ANY($2::text[])
       AND (app_users.role <> 'student' OR students.status = 'Active')
       AND (app_users.role <> 'lecturer' OR lecturers.status = 'Active')
     FOR UPDATE OF app_users`,
    [userId, ATTENDANCE_ROLES]
  );
  return result.rows[0] || null;
}

async function resolveRoom(client, roomId, allowInactive = false) {
  const result = await client.query(
    `SELECT id::int AS id, room_code AS "roomCode", name,
            expected_start_time AS "expectedStartTime", status
     FROM rooms
     WHERE id = $1 AND ($2::boolean OR status = 'Active')
     FOR UPDATE`,
    [roomId, allowInactive]
  );
  return result.rows[0] || null;
}

async function buildClock(client, checkedInAt, expectedStartTime) {
  const result = await client.query(
    `SELECT
       ($1::timestamptz AT TIME ZONE $3)::date AS "attendanceDate",
       ((($1::timestamptz AT TIME ZONE $3)::date + $2::time) AT TIME ZONE $3) AS "expectedAt"`,
    [checkedInAt, expectedStartTime, TIME_ZONE]
  );
  return result.rows[0];
}

async function getRecord(client, id, lock = false) {
  const result = await client.query(
    `SELECT
       records.id::int AS id,
       records.user_id::int AS "userId",
       app_users.full_name AS "fullName",
       app_users.email,
       app_users.role,
       records.room_id::int AS "roomId",
       rooms.name AS "roomName",
       rooms.room_code AS "roomCode",
       TO_CHAR(records.attendance_date, 'YYYY-MM-DD') AS "attendanceDate",
       records.checked_in_at AS "checkedInAt",
       records.expected_at AS "expectedAt",
       records.status,
       records.minutes_late::int AS "minutesLate",
       records.source,
       records.created_at AS "createdAt"
     FROM room_attendance AS records
     JOIN app_users ON app_users.id = records.user_id
     JOIN rooms ON rooms.id = records.room_id
     WHERE records.id = $1
     ${lock ? "FOR UPDATE OF records" : ""}`,
    [id]
  );
  return result.rows[0] || null;
}

router.get("/", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         records.id::int AS id,
         records.user_id::int AS "userId",
         app_users.full_name AS "fullName",
         app_users.email,
         app_users.role,
         records.room_id::int AS "roomId",
         rooms.name AS "roomName",
         rooms.room_code AS "roomCode",
         TO_CHAR(records.attendance_date, 'YYYY-MM-DD') AS "attendanceDate",
         records.checked_in_at AS "checkedInAt",
         records.expected_at AS "expectedAt",
         records.status,
         records.minutes_late::int AS "minutesLate",
         records.source,
         records.created_at AS "createdAt"
       FROM room_attendance AS records
       JOIN app_users ON app_users.id = records.user_id
       JOIN rooms ON rooms.id = records.room_id
       WHERE app_users.role = ANY($1::text[])
       ORDER BY records.checked_in_at DESC, records.id DESC
       LIMIT 1000`,
      [ATTENDANCE_ROLES]
    );
    res.status(200).json({ records: result.rows, limit: 1000 });
  } catch (error) {
    console.error("Admin attendance history failed:", error.message);
    res.status(500).json({ message: "Could not load attendance history." });
  }
});

router.get("/options", async (_req, res) => {
  try {
    const [peopleResult, roomResult] = await Promise.all([
      pool.query(
        `SELECT app_users.id::int AS id, app_users.full_name AS "fullName",
                app_users.email, app_users.role
         FROM app_users
         LEFT JOIN students ON students.id = app_users.student_id
         LEFT JOIN lecturers ON lecturers.id = app_users.lecturer_id
         WHERE app_users.status = 'Active'
           AND app_users.role = ANY($1::text[])
           AND (app_users.role <> 'student' OR students.status = 'Active')
           AND (app_users.role <> 'lecturer' OR lecturers.status = 'Active')
         ORDER BY app_users.role, app_users.full_name`,
        [ATTENDANCE_ROLES]
      ),
      pool.query(
        `SELECT id::int AS id, name, room_code AS "roomCode",
                TO_CHAR(expected_start_time, 'HH24:MI') AS "expectedStartTime"
         FROM rooms WHERE status = 'Active' ORDER BY room_code`
      ),
    ]);
    res.status(200).json({ people: peopleResult.rows, rooms: roomResult.rows });
  } catch (error) {
    console.error("Admin attendance form options failed:", error.message);
    res.status(500).json({ message: "Could not load attendance form options." });
  }
});

router.get("/:id", async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Attendance record ID must be a positive number." });

  try {
    const record = await getRecord(pool, id);
    if (!record || !ATTENDANCE_ROLES.includes(record.role)) {
      return res.status(404).json({ message: "Attendance record not found." });
    }
    res.status(200).json({ record });
  } catch (error) {
    console.error("Admin attendance detail failed:", error.message);
    res.status(500).json({ message: "Could not load the attendance record." });
  }
});

router.post("/", async (req, res) => {
  const userId = positiveId(req.body?.userId);
  const roomId = positiveId(req.body?.roomId);
  const checkedInAt = req.body?.checkedInAt;
  const statusOverride = req.body?.status === "Automatic" ? "" : (req.body?.status || "");
  const reason = req.body?.reason;

  if (!userId || !roomId) {
    return res.status(400).json({ message: "Choose a valid Academy account and an active classroom." });
  }
  if (!validDateTime(checkedInAt)) {
    return res.status(400).json({ message: "Check-in time must be a valid ISO date/time with a timezone." });
  }
  if (req.body?.status !== undefined && !["", "Present", "Late", "Automatic"].includes(req.body.status)) {
    return res.status(400).json({ message: "Status must be Present, Late or Automatic." });
  }
  if (!validReason(reason)) {
    return res.status(400).json({ message: "A reason of 5–500 characters is required for a manual attendance entry." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const person = await resolveActivePerson(client, userId);
    if (!person) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "The selected active Student, Lecturer, Mentor, Intern or Staff account was not found." });
    }
    const room = await resolveRoom(client, roomId);
    if (!room) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "The selected classroom is inactive or does not exist." });
    }

    const clock = await buildClock(client, checkedInAt, room.expectedStartTime);
    const attendance = calculateAttendance(checkedInAt, clock.expectedAt, statusOverride);
    const inserted = await client.query(
      `INSERT INTO room_attendance
         (user_id, room_id, attendance_date, checked_in_at, expected_at, status, minutes_late, source)
       VALUES ($1, $2, $3, $4::timestamptz, $5, $6, $7, 'Manual')
       RETURNING id::int AS id`,
      [userId, roomId, clock.attendanceDate, checkedInAt, clock.expectedAt,
        attendance.status, attendance.minutesLate]
    );

    const record = await getRecord(client, inserted.rows[0].id);
    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'room_attendance', $2, 'room_attendance.manually_created', $3::jsonb, $4)`,
      [req.user.id, record.id, JSON.stringify(record), reason.trim()]
    );
    await client.query("COMMIT");
    res.status(201).json({ message: "Manual attendance record created.", record });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    if (error.code === "23505") {
      return res.status(409).json({
        message: "This person already has an attendance record for this classroom and Academy date. Edit the existing record instead.",
      });
    }
    console.error("Manual attendance creation failed:", error.message);
    res.status(500).json({ message: "Could not create the manual attendance record." });
  } finally {
    client.release();
  }
});

router.patch("/:id", async (req, res) => {
  const id = positiveId(req.params.id);
  if (!id) return res.status(400).json({ message: "Attendance record ID must be a positive number." });

  const changes = req.body && typeof req.body === "object" && !Array.isArray(req.body)
    ? { ...req.body }
    : {};
  const allowed = ["roomId", "checkedInAt", "status", "reason"];
  const fields = Object.keys(changes);
  if (!fields.length || fields.some((field) => !allowed.includes(field))) {
    return res.status(400).json({ message: "Send valid attendance fields to update." });
  }
  if (!validReason(changes.reason)) {
    return res.status(400).json({ message: "A reason of 5–500 characters is required for every attendance correction." });
  }
  if (changes.roomId !== undefined && !positiveId(changes.roomId)) {
    return res.status(400).json({ message: "Choose a valid classroom." });
  }
  if (changes.checkedInAt !== undefined && !validDateTime(changes.checkedInAt)) {
    return res.status(400).json({ message: "Check-in time must be a valid ISO date/time with a timezone." });
  }
  if (changes.status !== undefined && !["", "Present", "Late", "Automatic"].includes(changes.status)) {
    return res.status(400).json({ message: "Status must be Automatic, Present or Late." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const before = await getRecord(client, id, true);
    if (!before || !ATTENDANCE_ROLES.includes(before.role)) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Attendance record not found." });
    }

    const roomId = changes.roomId !== undefined ? Number(changes.roomId) : before.roomId;
    const checkedInAt = changes.checkedInAt || before.checkedInAt;
    const roomChanged = roomId !== before.roomId;
    const checkInTimeChanged = changes.checkedInAt !== undefined &&
      Math.floor(new Date(checkedInAt).getTime() / 1000) !==
      Math.floor(new Date(before.checkedInAt).getTime() / 1000);
    const room = await resolveRoom(client, roomId, roomId === before.roomId);
    if (!room) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "The selected classroom is inactive or does not exist." });
    }

    // Preserve the historical expected time when only correcting a status.
    // Recalculate it only when the room or check-in timestamp actually changes.
    const clock = roomChanged || checkInTimeChanged
      ? await buildClock(client, checkedInAt, room.expectedStartTime)
      : { attendanceDate: before.attendanceDate, expectedAt: before.expectedAt };
    // An omitted status keeps the current one (including an earlier manual
    // Present/Late correction); only an explicit "Automatic" recalculates it.
    const statusOverride = changes.status === undefined
      ? before.status
      : (changes.status === "Automatic" ? "" : changes.status);
    const attendance = calculateAttendance(checkedInAt, clock.expectedAt, statusOverride);
    const updated = await client.query(
      `UPDATE room_attendance
       SET room_id = $1, attendance_date = $2, checked_in_at = $3::timestamptz,
           expected_at = $4, status = $5, minutes_late = $6, source = 'Manual'
       WHERE id = $7
       RETURNING id::int AS id`,
      [roomId, clock.attendanceDate, checkedInAt, clock.expectedAt,
        attendance.status, attendance.minutesLate, id]
    );
    const after = await getRecord(client, updated.rows[0].id);

    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'room_attendance', $2, 'room_attendance.corrected', $3::jsonb, $4::jsonb, $5)`,
      [req.user.id, id, JSON.stringify(before), JSON.stringify(after), changes.reason.trim()]
    );
    await client.query("COMMIT");
    res.status(200).json({ message: "Attendance record corrected.", record: after });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    if (error.code === "23505") {
      return res.status(409).json({ message: "A record already exists for this person, room and Academy date." });
    }
    console.error("Attendance correction failed:", error.message);
    res.status(500).json({ message: "Could not update the attendance record." });
  } finally {
    client.release();
  }
});

router.delete("/:id", async (req, res) => {
  const id = positiveId(req.params.id);
  const reason = req.body?.reason;
  if (!id) return res.status(400).json({ message: "Attendance record ID must be a positive number." });
  if (!validReason(reason)) {
    return res.status(400).json({ message: "A reason of 5–500 characters is required to delete an attendance record." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const before = await getRecord(client, id, true);
    if (!before || !ATTENDANCE_ROLES.includes(before.role)) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Attendance record not found." });
    }

    await client.query("DELETE FROM room_attendance WHERE id = $1", [id]);
    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, before_data, reason)
       VALUES ($1, 'room_attendance', $2, 'room_attendance.deleted', $3::jsonb, $4)`,
      [req.user.id, id, JSON.stringify(before), reason.trim()]
    );
    await client.query("COMMIT");
    res.status(200).json({ message: "Attendance record deleted.", record: before });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("Attendance deletion failed:", error.message);
    res.status(500).json({ message: "Could not delete the attendance record." });
  } finally {
    client.release();
  }
});

module.exports = router;
