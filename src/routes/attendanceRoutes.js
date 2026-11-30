const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");

const router = express.Router();
const attendanceStatuses = ["Present", "Late", "Absent", "Excused", "Not checked-in"];

async function getSessionScope(sessionId) {
  const result = await pool.query(
    `SELECT
       sessions.id::int AS id,
       sessions.group_id::int AS "groupId",
       sessions.lecturer_id::int AS "lecturerId",
       sessions.title,
       sessions.starts_at AS "startsAt",
       sessions.ends_at AS "endsAt",
       sessions.status,
       sessions.finalized_at AS "finalizedAt",
       groups.program,
       groups.group_code AS "groupCode",
       groups.lecturer_id::int AS "assignedLecturerId"
     FROM attendance_sessions AS sessions
     JOIN groups ON groups.id = sessions.group_id
     WHERE sessions.id = $1`,
    [sessionId]
  );
  return result.rows[0] || null;
}

function canManageSession(user, session) {
  return user.role === "staff" ||
    (user.role === "lecturer" &&
      Number(user.lecturerId) === Number(session.assignedLecturerId));
}

router.get("/mine", requirePermission("attendance:read:own"), async (req, res) => {
  if (!req.user.studentId) {
    return res.status(403).json({ message: "This account is not linked to a student profile." });
  }

  try {
    const result = await pool.query(
      `SELECT
         records.id::int AS id,
         records.status,
         records.checked_in_at AS "checkedInAt",
         records.source,
         sessions.id::int AS "sessionId",
         sessions.title,
         sessions.starts_at AS "startsAt",
         sessions.ends_at AS "endsAt",
         groups.group_code AS "groupCode",
         groups.program
       FROM attendance_records AS records
       JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
       JOIN groups ON groups.id = sessions.group_id
       WHERE records.student_id = $1
       ORDER BY sessions.starts_at DESC
       LIMIT 100`,
      [req.user.studentId]
    );

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Student attendance history failed:", error.message);
    res.status(500).json({ message: "Could not load your attendance history." });
  }
});

router.get("/sessions", requirePermission(
  "sessions:read:all",
  "sessions:read:assigned",
  "attendance:read:own"
), async (req, res) => {
  let scope = "";
  const values = [];

  if (req.user.role === "lecturer") {
    scope = "WHERE groups.lecturer_id = $1";
    values.push(req.user.lecturerId);
  } else if (req.user.role === "student") {
    scope = "WHERE groups.id = (SELECT group_id FROM students WHERE id = $1)";
    values.push(req.user.studentId);
  }

  try {
    const result = await pool.query(
      `SELECT
         sessions.id::int AS id,
         sessions.title,
         sessions.starts_at AS "startsAt",
         sessions.ends_at AS "endsAt",
         sessions.status,
         sessions.finalized_at AS "finalizedAt",
         sessions.qr_rotation_seconds AS "qrRotationSeconds",
         groups.id::int AS "groupId",
         groups.group_code AS "groupCode",
         groups.program,
         lecturers.full_name AS "lecturerName",
         COUNT(records.id)::int AS "studentCount",
         COUNT(*) FILTER (WHERE records.status = 'Present')::int AS present,
         COUNT(*) FILTER (WHERE records.status = 'Late')::int AS late,
         COUNT(*) FILTER (WHERE records.status = 'Absent')::int AS absent,
         COUNT(*) FILTER (WHERE records.status = 'Excused')::int AS excused,
         COUNT(*) FILTER (WHERE records.status = 'Not checked-in')::int AS "notCheckedIn"
       FROM attendance_sessions AS sessions
       JOIN groups ON groups.id = sessions.group_id
       LEFT JOIN lecturers ON lecturers.id = groups.lecturer_id
       LEFT JOIN attendance_records AS records ON records.session_id = sessions.id
       ${scope}
       GROUP BY sessions.id, groups.id, lecturers.full_name
       ORDER BY sessions.starts_at DESC
       LIMIT 200`,
      values
    );

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Attendance sessions list failed:", error.message);
    res.status(500).json({ message: "Could not load attendance sessions." });
  }
});

router.post("/sessions", requirePermission(
  "sessions:write:all",
  "sessions:write:assigned"
), async (req, res) => {
  const { groupId, title, startsAt, endsAt, qrRotationSeconds = 30 } = req.body || {};
  const parsedGroupId = Number(groupId);
  const start = new Date(startsAt);
  const end = new Date(endsAt);
  const rotation = Number(qrRotationSeconds);

  if (!Number.isSafeInteger(parsedGroupId) || parsedGroupId <= 0) {
    return res.status(400).json({ message: "Choose a valid group." });
  }
  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ message: "Session title is required." });
  }
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return res.status(400).json({ message: "Session start and end times are invalid." });
  }
  if (!Number.isInteger(rotation) || rotation < 30 || rotation > 60) {
    return res.status(400).json({ message: "QR rotation must be between 30 and 60 seconds." });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const groupResult = await client.query(
      "SELECT id, lecturer_id FROM groups WHERE id = $1 AND status = 'Active' FOR UPDATE",
      [parsedGroupId]
    );

    if (groupResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Active group not found." });
    }

    const group = groupResult.rows[0];

    if (req.user.role === "lecturer" &&
      Number(group.lecturer_id) !== Number(req.user.lecturerId)) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "You can create sessions only for your assigned groups." });
    }

    const inserted = await client.query(
      `INSERT INTO attendance_sessions
         (group_id, lecturer_id, title, starts_at, ends_at, status, qr_rotation_seconds, created_by)
       VALUES ($1, $2, $3, $4, $5, 'Scheduled', $6, $7)
       RETURNING id::int AS id, title, starts_at AS "startsAt", ends_at AS "endsAt", status`,
      [parsedGroupId, group.lecturer_id, title.trim(), start.toISOString(), end.toISOString(), rotation, req.user.id]
    );

    await client.query(
      `INSERT INTO attendance_records (session_id, student_id, status)
       SELECT $1, students.id, 'Not checked-in'
       FROM students
       WHERE students.group_id = $2 AND students.status = 'Active'
       ON CONFLICT (session_id, student_id) DO NOTHING`,
      [inserted.rows[0].id, parsedGroupId]
    );

    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'attendance_session', $2, 'session.created', $3::jsonb, 'Attendance session created.')`,
      [req.user.id, inserted.rows[0].id, JSON.stringify(inserted.rows[0])]
    );

    await client.query("COMMIT");
    res.status(201).json({ session: inserted.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Attendance session create failed:", error.message);
    res.status(500).json({ message: "Could not create the attendance session." });
  } finally {
    client.release();
  }
});

router.get("/sessions/:id/records", requirePermission(
  "attendance:read:all",
  "attendance:read:assigned"
), async (req, res) => {
  const sessionId = Number(req.params.id);
  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
    return res.status(400).json({ message: "Session ID must be a positive number." });
  }

  try {
    const session = await getSessionScope(sessionId);
    if (!session) return res.status(404).json({ message: "Attendance session not found." });

    if (!canManageSession(req.user, session)) {
      return res.status(403).json({ message: "You cannot view attendance for this group." });
    }

    const result = await pool.query(
      `SELECT
         records.id::int AS id,
         students.id::int AS "studentId",
         students.student_code AS "studentCode",
         students.full_name AS "studentName",
         students.email,
         records.status,
         records.checked_in_at AS "checkedInAt",
         records.source,
         records.updated_at AS "updatedAt"
       FROM attendance_records AS records
       JOIN students ON students.id = records.student_id
       WHERE records.session_id = $1
       ORDER BY students.full_name`,
      [sessionId]
    );

    res.status(200).json({ session, records: result.rows });
  } catch (error) {
    console.error("Attendance records load failed:", error.message);
    res.status(500).json({ message: "Could not load attendance records." });
  }
});

router.patch("/records/:id", requirePermission(
  "attendance:write:all",
  "attendance:write:assigned"
), async (req, res) => {
  const recordId = Number(req.params.id);
  const { status, reason } = req.body || {};

  if (!Number.isSafeInteger(recordId) || recordId <= 0) {
    return res.status(400).json({ message: "Attendance record ID must be a positive number." });
  }
  if (!attendanceStatuses.includes(status)) {
    return res.status(400).json({ message: "Choose a valid attendance status." });
  }
  if (typeof reason !== "string" || reason.trim().length < 5 || reason.trim().length > 500) {
    return res.status(400).json({ message: "A correction reason of 5–500 characters is required." });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const currentResult = await client.query(
      `SELECT
         records.id::int AS id,
         records.status,
         records.session_id::int AS "sessionId",
         sessions.group_id::int AS "groupId",
         groups.lecturer_id::int AS "assignedLecturerId"
       FROM attendance_records AS records
       JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
       JOIN groups ON groups.id = sessions.group_id
       WHERE records.id = $1
       FOR UPDATE OF records`,
      [recordId]
    );

    if (currentResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Attendance record not found." });
    }

    const current = currentResult.rows[0];
    if (req.user.role === "lecturer" &&
      Number(current.assignedLecturerId) !== Number(req.user.lecturerId)) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "You can correct attendance only for your assigned groups." });
    }

    const updatedResult = await client.query(
      `UPDATE attendance_records
       SET status = $1,
           checked_in_at = CASE
             WHEN $1 IN ('Present', 'Late') AND checked_in_at IS NULL THEN NOW()
             WHEN $1 IN ('Absent', 'Excused', 'Not checked-in') THEN NULL
             ELSE checked_in_at
           END,
           source = 'Manual',
           updated_by = $2,
           updated_at = NOW()
       WHERE id = $3
       RETURNING id::int AS id, status, checked_in_at AS "checkedInAt", source`,
      [status, req.user.id, recordId]
    );

    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'attendance_record', $2, 'attendance.corrected', $3::jsonb, $4::jsonb, $5)`,
      [
        req.user.id,
        recordId,
        JSON.stringify({ status: current.status }),
        JSON.stringify(updatedResult.rows[0]),
        reason.trim(),
      ]
    );

    await client.query("COMMIT");
    res.status(200).json({ record: updatedResult.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Attendance correction failed:", error.message);
    res.status(500).json({ message: "Could not update the attendance record." });
  } finally {
    client.release();
  }
});

router.post("/sessions/:id/close", requirePermission(
  "sessions:write:all",
  "sessions:write:assigned"
), async (req, res) => {
  const sessionId = Number(req.params.id);
  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
    return res.status(400).json({ message: "Session ID must be a positive number." });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const scopeResult = await client.query(
      `SELECT sessions.id::int AS id, sessions.status,
              groups.lecturer_id::int AS "assignedLecturerId"
       FROM attendance_sessions AS sessions
       JOIN groups ON groups.id = sessions.group_id
       WHERE sessions.id = $1
       FOR UPDATE OF sessions`,
      [sessionId]
    );

    if (scopeResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Attendance session not found." });
    }

    const current = scopeResult.rows[0];
    if (req.user.role === "lecturer" &&
      Number(current.assignedLecturerId) !== Number(req.user.lecturerId)) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "You can close only sessions for your assigned groups." });
    }
    if (current.status === "Closed") {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "This session is already closed." });
    }

    const pendingResult = await client.query(
      "SELECT COUNT(*)::int AS count FROM attendance_records WHERE session_id = $1 AND status = 'Not checked-in'",
      [sessionId]
    );

    await client.query(
      "UPDATE attendance_sessions SET status = 'Closed', closed_at = NOW(), updated_at = NOW() WHERE id = $1",
      [sessionId]
    );

    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'attendance_session', $2, 'session.closed', $3::jsonb, 'Session closed. Pending attendance remains unresolved until explicit finalization.')`,
      [req.user.id, sessionId, JSON.stringify({ pendingAttendance: pendingResult.rows[0].count })]
    );
    await client.query("COMMIT");
    res.status(200).json({
      message: "Session closed. Pending attendance was preserved.",
      pendingAttendance: pendingResult.rows[0].count,
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Attendance session close failed:", error.message);
    res.status(500).json({ message: "Could not close the attendance session." });
  } finally {
    client.release();
  }
});

module.exports = router;
