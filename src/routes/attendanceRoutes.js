const express = require("express");
const pool = require("../db/pool");
const { requirePermission, requireRoles } = require("../middleware/auth");
const { checkNetworkAccess } = require("../utils/networkAccess");
const { hashRoomQrToken } = require("../utils/roomQrTokens");
const { calculateAttendanceTimes, calculateAttendancePercentage } = require("../utils/attendanceBreaks");
const { subscribeAttendance, publishAttendanceEvent } = require("../utils/attendanceEvents");

const router = express.Router();
const attendanceStatuses = ["Present", "Late", "Absent", "Excused", "Not checked-in"];

async function getSessionScope(sessionId) {
  const result = await pool.query(
    `SELECT
       sessions.id::int AS id,
       sessions.group_id::int AS "groupId",
       sessions.room_id::int AS "roomId",
       sessions.lecturer_id::int AS "lecturerId",
       sessions.title,
       sessions.starts_at AS "startsAt",
       sessions.ends_at AS "endsAt",
       sessions.break_duration_minutes::int AS "breakDurationMinutes",
       sessions.break_grace_minutes::int AS "breakGraceMinutes",
       sessions.closed_at AS "closedAt",
       sessions.status,
       sessions.finalized_at AS "finalizedAt",
       groups.program,
       groups.group_code AS "groupCode",
       rooms.room_code AS "roomCode",
       rooms.name AS "roomName",
       groups.lecturer_id::int AS "assignedLecturerId"
     FROM attendance_sessions AS sessions
     JOIN groups ON groups.id = sessions.group_id
     LEFT JOIN rooms ON rooms.id = sessions.room_id
     WHERE sessions.id = $1`,
    [sessionId]
  );
  return result.rows[0] || null;
}

async function canManageSession(user, session) {
  if (user.role === "admin") return true;
  if (user.role === "lecturer") {
    return Number(user.lecturerId) === Number(session.assignedLecturerId);
  }
  if (user.role === "mentor") {
    const assignment = await pool.query(
      "SELECT 1 FROM group_ta_assignments WHERE group_id = $1 AND mentor_user_id = $2",
      [session.groupId, user.id]
    );
    return assignment.rowCount > 0;
  }
  return false;
}

router.get("/sessions/:id/events", requirePermission(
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
    if (!(await canManageSession(req.user, session))) {
      return res.status(403).json({ message: "You cannot monitor attendance for this group." });
    }
    if (session.status !== "Live") {
      return res.status(409).json({ message: "Live attendance events are available only during an active session." });
    }

    res.status(200).set({
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    });
    res.flushHeaders();

    const unsubscribe = subscribeAttendance(sessionId, res);
    const heartbeat = setInterval(() => {
      if (!res.writableEnded && !res.destroyed) res.write(": keep-alive\n\n");
    }, 25000);
    heartbeat.unref?.();

    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      clearInterval(heartbeat);
      unsubscribe();
    };
    res.once("close", cleanup);
    res.once("finish", cleanup);
    res.write(`event: ready\ndata: ${JSON.stringify({ sessionId })}\n\n`);
  } catch (error) {
    console.error("Attendance event stream failed:", error.message);
    if (!res.headersSent) {
      res.status(500).json({ message: "Could not open the live attendance stream." });
    } else {
      res.end();
    }
  }
});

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
         sessions.status AS "sessionStatus",
         sessions.closed_at AS "closedAt",
         sessions.break_duration_minutes::int AS "breakDurationMinutes",
         sessions.break_grace_minutes::int AS "breakGraceMinutes",
         groups.group_code AS "groupCode",
         groups.program,
         CASE
           WHEN COALESCE(break_summary.on_break, FALSE) THEN 'On break'
           WHEN records.checked_in_at IS NOT NULL THEN 'In class'
           ELSE 'Not checked-in'
         END AS "presenceState",
         COALESCE(break_summary.break_count, 0)::int AS "breakCount",
         COALESCE(break_summary.total_break_seconds, 0)::int AS "totalBreakSeconds",
         GREATEST(
           0,
           COALESCE(EXTRACT(EPOCH FROM (attendance_clock.at_time - records.checked_in_at)), 0)::int
             - COALESCE(break_summary.total_break_seconds, 0)::int
         )::int AS "presentSeconds",
         break_summary.break_started_at AS "breakStartedAt",
         COALESCE(break_summary.break_intervals, '[]'::json) AS "breakIntervals"
       FROM attendance_records AS records
       JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
       JOIN groups ON groups.id = sessions.group_id
       CROSS JOIN LATERAL (
         SELECT LEAST(
           CASE
             WHEN sessions.status = 'Live' THEN NOW()
             ELSE COALESCE(sessions.closed_at, sessions.ends_at)
           END,
           sessions.ends_at
         ) AS at_time
       ) AS attendance_clock
       LEFT JOIN LATERAL (
         SELECT
           COUNT(*)::int AS break_count,
           COALESCE(SUM(GREATEST(
             0,
             EXTRACT(EPOCH FROM (
               LEAST(COALESCE(breaks.ended_at, attendance_clock.at_time), attendance_clock.at_time)
                 - breaks.started_at
             ))
           )), 0)::int AS total_break_seconds,
           COALESCE(BOOL_OR(breaks.ended_at IS NULL AND attendance_clock.at_time < sessions.ends_at), FALSE) AS on_break,
           MAX(breaks.started_at) FILTER (
             WHERE breaks.ended_at IS NULL AND attendance_clock.at_time < sessions.ends_at
           ) AS break_started_at,
           COALESCE(
             JSON_AGG(
               JSON_BUILD_OBJECT(
                 'startedAt', breaks.started_at,
                 'endedAt', breaks.ended_at,
                 'endSource', breaks.end_source,
                 'durationSeconds', GREATEST(
                   0,
                   EXTRACT(EPOCH FROM (
                     LEAST(COALESCE(breaks.ended_at, attendance_clock.at_time), attendance_clock.at_time)
                       - breaks.started_at
                   ))::int
                 )
               ) ORDER BY breaks.started_at
             ) FILTER (WHERE breaks.id IS NOT NULL),
             '[]'::json
           ) AS break_intervals
         FROM attendance_breaks AS breaks
         WHERE breaks.attendance_record_id = records.id
       ) AS break_summary ON TRUE
       WHERE records.student_id = $1
       ORDER BY sessions.starts_at DESC
       LIMIT 100`,
      [req.user.studentId]
    );

    res.status(200).json(result.rows.map((record) => ({
      ...record,
      attendancePercent: calculateAttendancePercentage({
        status: record.status,
        sessionStartsAt: record.startsAt,
        sessionEndsAt: record.endsAt,
        sessionClosedAt: record.sessionStatus === "Live" ? null : record.closedAt,
        checkedInAt: record.checkedInAt,
        breakIntervals: record.breakIntervals,
        breakDurationMinutes: record.breakDurationMinutes,
        breakGraceMinutes: record.breakGraceMinutes,
      }),
    })));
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
  } else if (req.user.role === "mentor") {
    scope = `WHERE EXISTS (
      SELECT 1 FROM group_ta_assignments AS ta
      WHERE ta.group_id = groups.id AND ta.mentor_user_id = $1
    )`;
    values.push(req.user.id);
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
         groups.id::int AS "groupId",
         groups.group_code AS "groupCode",
         groups.program,
         rooms.room_code AS "roomCode",
         rooms.name AS "roomName",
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
       LEFT JOIN rooms ON rooms.id = sessions.room_id
       LEFT JOIN attendance_records AS records ON records.session_id = sessions.id
       ${scope}
       GROUP BY sessions.id, groups.id, lecturers.full_name, rooms.id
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
  "sessions:create:assigned"
), async (req, res) => {
  const { groupId, title, startsAt, endsAt, roomToken } = req.body || {};
  let roomTokenHash;
  try {
    roomTokenHash = hashRoomQrToken(roomToken);
  } catch {
    return res.status(400).json({ message: "Scan a valid permanent classroom QR code before creating a session." });
  }
  const parsedGroupId = Number(groupId);
  const start = new Date(startsAt);
  const end = new Date(endsAt);

  if (!Number.isSafeInteger(parsedGroupId) || parsedGroupId <= 0) {
    return res.status(400).json({ message: "Choose a valid group." });
  }
  if (typeof title !== "string" || !title.trim()) {
    return res.status(400).json({ message: "Session title is required." });
  }
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime()) || end <= start) {
    return res.status(400).json({ message: "Session start and end times are invalid." });
  }
  const network = checkNetworkAccess(req.ip);
  if (!network.allowed) {
    if (!network.configured) {
      return res.status(503).json({
        code: "NETWORK_ALLOWLIST_NOT_CONFIGURED",
        message: "Academy network verification is not configured. Session creation is temporarily unavailable.",
      });
    }
    return res.status(403).json({ message: "Session creation is available only from the Academy network." });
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

    const roomResult = await client.query(
      `SELECT rooms.id, rooms.room_code AS "roomCode", rooms.name AS "roomName"
       FROM room_qr_codes
       JOIN rooms ON rooms.id = room_qr_codes.room_id
       WHERE room_qr_codes.token_hash = $1
         AND room_qr_codes.is_active = TRUE
         AND rooms.status = 'Active'
       FOR SHARE OF room_qr_codes, rooms`,
      [roomTokenHash]
    );
    if (roomResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "The scanned classroom QR is invalid, inactive or has been replaced." });
    }
    const room = roomResult.rows[0];

    if (req.user.role === "lecturer" &&
      Number(group.lecturer_id) !== Number(req.user.lecturerId)) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "You can create sessions only for your assigned groups." });
    }
    if (req.user.role === "mentor") {
      const assignment = await client.query(
        "SELECT 1 FROM group_ta_assignments WHERE group_id = $1 AND mentor_user_id = $2",
        [parsedGroupId, req.user.id]
      );
      if (assignment.rowCount === 0) {
        await client.query("ROLLBACK");
        return res.status(403).json({ message: "You can create sessions only for groups assigned to you as a TA." });
      }
    }

    const inserted = await client.query(
      `INSERT INTO attendance_sessions
         (group_id, room_id, lecturer_id, title, starts_at, ends_at, status, created_by)
       VALUES ($1, $2, $3, $4, $5, $6, 'Scheduled', $7)
       RETURNING id::int AS id, group_id::int AS "groupId", room_id::int AS "roomId",
                 title, starts_at AS "startsAt", ends_at AS "endsAt", status`,
      [parsedGroupId, room.id, group.lecturer_id, title.trim(), start.toISOString(), end.toISOString(), req.user.id]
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


router.post("/sessions/:id/start", requirePermission(
  "sessions:manage:all",
  "sessions:manage:assigned"
), async (req, res) => {
  const sessionId = Number(req.params.id);
  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
    return res.status(400).json({ message: "Session ID must be a positive number." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      `SELECT sessions.id::int AS id, sessions.title, sessions.status,
              sessions.group_id::int AS "groupId", sessions.ends_at AS "endsAt",
              groups.lecturer_id::int AS "assignedLecturerId",
              groups.group_code AS "groupCode"
       FROM attendance_sessions AS sessions
       JOIN groups ON groups.id = sessions.group_id
       WHERE sessions.id = $1
       FOR UPDATE OF sessions`,
      [sessionId]
    );

    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Attendance session not found." });
    }

    const session = result.rows[0];
    if (!(await canManageSession(req.user, session))) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "You can start sessions only for your assigned groups." });
    }
    if (session.status === "Live") {
      await client.query("COMMIT");
      return res.status(200).json({ message: "Session is already live.", session });
    }
    if (session.status !== "Scheduled") {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Only scheduled sessions can be started." });
    }
    if (new Date(session.endsAt).getTime() <= Date.now()) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "This session has already passed its end time." });
    }

    const updated = await client.query(
      `UPDATE attendance_sessions
       SET status = 'Live',
           starts_at = LEAST(starts_at, NOW()),
           updated_at = NOW()
       WHERE id = $1
       RETURNING id::int AS id, title, starts_at AS "startsAt",
                 ends_at AS "endsAt", status`,
      [sessionId]
    );

    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'attendance_session', $2, 'session.started', $3::jsonb, 'An authorized Lecturer, TA or Admin started the session.')`,
      [req.user.id, sessionId, JSON.stringify(updated.rows[0])]
    );
    await client.query("COMMIT");
    res.status(200).json({ message: "Session is live. Permanent classroom QR check-in is enabled.", session: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505" && error.constraint === "attendance_sessions_one_live_per_group_unique") {
      return res.status(409).json({
        code: "GROUP_SESSION_ALREADY_LIVE",
        message: "This group already has an active session. Close it before starting another one.",
      });
    }
    console.error("Attendance session start failed:", error.message);
    res.status(500).json({ message: "Could not start the attendance session." });
  } finally {
    client.release();
  }
});

router.get("/sessions/:id/qr", requirePermission(
  "sessions:manage:all",
  "sessions:manage:assigned"
), (_req, res) => {
  res.set("Cache-Control", "no-store, private");
  return res.status(410).json({
    code: "ROTATING_SESSION_QR_RETIRED",
    message: "Rotating session QR codes are retired. Use the permanent classroom QR poster.",
  });
});


router.post("/room-check-in", requireRoles("student"), async (req, res) => {
  let tokenHash;
  try {
    tokenHash = hashRoomQrToken(req.body?.token);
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
    const sessionResult = await client.query(
      `SELECT
         sessions.id::int AS id,
         sessions.title,
         sessions.starts_at AS "startsAt",
         sessions.ends_at AS "endsAt",
         groups.group_code AS "groupCode",
         rooms.room_code AS "roomCode",
         rooms.name AS "roomName",
         students.id::int AS "studentId"
       FROM room_qr_codes
       JOIN rooms ON rooms.id = room_qr_codes.room_id
       JOIN attendance_sessions AS sessions
         ON sessions.room_id = rooms.id
        AND sessions.status = 'Live'
        AND NOW() >= sessions.starts_at
        AND NOW() <= sessions.ends_at
       JOIN groups ON groups.id = sessions.group_id
       JOIN students ON students.id = $2
        AND students.group_id = sessions.group_id
        AND students.status = 'Active'
       WHERE room_qr_codes.token_hash = $1
         AND room_qr_codes.is_active = TRUE
         AND rooms.status = 'Active'
       FOR UPDATE OF sessions`,
      [tokenHash, req.user.studentId]
    );

    if (sessionResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        code: "NO_ACTIVE_GROUP_SESSION",
        message: "There is no active session for your group in this classroom.",
      });
    }

    const session = sessionResult.rows[0];
    // The session roster is pre-created with "Not checked-in" rows.
    // Only the first successful scan may fill the existing attendance record.
    const attendanceStatus = "Present";
    const inserted = await client.query(
      `INSERT INTO attendance_records
         (session_id, student_id, status, checked_in_at, source, updated_by, updated_at)
       VALUES ($1, $2, $3, NOW(), 'QR', $4, NOW())
       ON CONFLICT (session_id, student_id) DO UPDATE
         SET status = EXCLUDED.status,
             checked_in_at = EXCLUDED.checked_in_at,
             source = 'QR',
             updated_by = EXCLUDED.updated_by,
             updated_at = NOW()
         WHERE attendance_records.checked_in_at IS NULL
       RETURNING id::int AS id, status, checked_in_at AS "checkedInAt"`,
      [session.id, session.studentId, attendanceStatus, req.user.id]
    );

    if (inserted.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        code: "SESSION_ALREADY_CHECKED_IN",
        message: "Your attendance for this session has already been recorded.",
      });
    }

    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'attendance_record', $2, 'attendance.checked_in_by_room_qr', $3::jsonb,
               'Student checked in by scanning the permanent classroom QR code.')`,
      [req.user.id, inserted.rows[0].id, JSON.stringify({
        sessionId: session.id,
        groupCode: session.groupCode,
        roomCode: session.roomCode,
        status: attendanceStatus,
      })]
    );

    await client.query("COMMIT");
    publishAttendanceEvent(session.id, {
      type: "attendance_checked_in",
      sessionId: session.id,
      recordId: inserted.rows[0].id,
      studentId: session.studentId,
      status: attendanceStatus,
    });
    res.status(201).json({
      message: attendanceStatus === "Late" ? "Attendance recorded as Late." : "Attendance recorded.",
      session: {
        id: session.id,
        title: session.title,
        groupCode: session.groupCode,
        roomCode: session.roomCode,
        roomName: session.roomName,
      },
      attendance: inserted.rows[0],
    });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("Permanent room QR session check-in failed:", error.message);
    res.status(500).json({ message: "Could not record attendance for this session." });
  } finally {
    client.release();
  }
});

router.post("/check-in", (_req, res) => {
  res.set("Cache-Control", "no-store, private");
  return res.status(410).json({
    code: "ROTATING_SESSION_QR_RETIRED",
    message: "Rotating session QR check-in is retired. Students must scan the permanent classroom QR.",
  });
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

    if (!(await canManageSession(req.user, session))) {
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
         records.updated_at AS "updatedAt",
         CASE
           WHEN COALESCE(break_summary.on_break, FALSE) THEN 'On break'
           WHEN records.checked_in_at IS NOT NULL THEN 'In class'
           ELSE 'Not checked-in'
         END AS "presenceState",
         COALESCE(break_summary.break_count, 0)::int AS "breakCount",
         COALESCE(break_summary.total_break_seconds, 0)::int AS "totalBreakSeconds",
         GREATEST(
           0,
           COALESCE(EXTRACT(EPOCH FROM (attendance_clock.at_time - records.checked_in_at)), 0)::int
             - COALESCE(break_summary.total_break_seconds, 0)::int
         )::int AS "presentSeconds",
         break_summary.break_started_at AS "breakStartedAt",
         COALESCE(break_summary.break_intervals, '[]'::json) AS "breakIntervals"
       FROM attendance_records AS records
       JOIN students ON students.id = records.student_id
       JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
       CROSS JOIN LATERAL (
         SELECT LEAST(
           CASE
             WHEN sessions.status = 'Live' THEN NOW()
             ELSE COALESCE(sessions.closed_at, sessions.ends_at)
           END,
           sessions.ends_at
         ) AS at_time
       ) AS attendance_clock
       LEFT JOIN LATERAL (
         SELECT
           COUNT(*)::int AS break_count,
           COALESCE(SUM(GREATEST(
             0,
             EXTRACT(EPOCH FROM (
               LEAST(COALESCE(breaks.ended_at, attendance_clock.at_time), attendance_clock.at_time)
                 - breaks.started_at
             ))
           )), 0)::int AS total_break_seconds,
           COALESCE(BOOL_OR(breaks.ended_at IS NULL AND attendance_clock.at_time < sessions.ends_at), FALSE) AS on_break,
           MAX(breaks.started_at) FILTER (
             WHERE breaks.ended_at IS NULL AND attendance_clock.at_time < sessions.ends_at
           ) AS break_started_at,
           COALESCE(
             JSON_AGG(
               JSON_BUILD_OBJECT(
                 'startedAt', breaks.started_at,
                 'endedAt', breaks.ended_at,
                 'durationSeconds', GREATEST(
                   0,
                   EXTRACT(EPOCH FROM (
                     LEAST(COALESCE(breaks.ended_at, attendance_clock.at_time), attendance_clock.at_time)
                       - breaks.started_at
                   ))::int
                 )
               ) ORDER BY breaks.started_at
             ) FILTER (WHERE breaks.id IS NOT NULL),
             '[]'::json
           ) AS break_intervals
         FROM attendance_breaks AS breaks
         WHERE breaks.attendance_record_id = records.id
       ) AS break_summary ON TRUE
       WHERE records.session_id = $1
       ORDER BY students.full_name`,
      [sessionId]
    );

    res.status(200).json({
      session,
      records: result.rows.map((record) => ({
        ...record,
        attendancePercent: calculateAttendancePercentage({
          status: record.status,
          sessionStartsAt: session.startsAt,
          sessionEndsAt: session.endsAt,
          sessionClosedAt: session.status === "Live" ? null : session.closedAt,
          checkedInAt: record.checkedInAt,
          breakIntervals: record.breakIntervals,
          breakDurationMinutes: session.breakDurationMinutes,
          breakGraceMinutes: session.breakGraceMinutes,
        }),
      })),
    });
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
    if (!(await canManageSession(req.user, current))) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "You can correct attendance only for sessions you are authorized to manage." });
    }

    if (!["Present", "Late"].includes(status)) {
      await client.query(
        `UPDATE attendance_breaks
         SET ended_at = NOW(), end_source = 'Manual'
         WHERE attendance_record_id = $1 AND ended_at IS NULL`,
        [recordId]
      );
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
    publishAttendanceEvent(current.sessionId, {
      type: "attendance_updated",
      sessionId: current.sessionId,
      recordId,
      action: "manual_correction",
    });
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
  "sessions:manage:all",
  "sessions:manage:assigned"
), async (req, res) => {
  const sessionId = Number(req.params.id);
  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
    return res.status(400).json({ message: "Session ID must be a positive number." });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const scopeResult = await client.query(
      `SELECT sessions.id::int AS id, sessions.group_id::int AS "groupId",
              sessions.status, groups.lecturer_id::int AS "assignedLecturerId"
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
    if (!(await canManageSession(req.user, current))) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "You can close only sessions you are authorized to manage." });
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
      `UPDATE attendance_breaks
       SET ended_at = LEAST(NOW(), (SELECT ends_at FROM attendance_sessions WHERE id = $1)),
           end_source = 'System'
       WHERE ended_at IS NULL
         AND attendance_record_id IN (
           SELECT id FROM attendance_records WHERE session_id = $1
         )`,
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
    publishAttendanceEvent(sessionId, { type: "session_closed", sessionId });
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
