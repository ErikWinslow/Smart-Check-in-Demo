const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");
const { createQrToken, verifyQrToken } = require("../utils/qrTokens");
const { checkNetworkAccess } = require("../utils/networkAccess");
const { getQrScanAction, calculateAttendanceTimes, calculateAttendancePercentage } = require("../utils/attendanceBreaks");
const { subscribeAttendance, publishAttendanceEvent } = require("../utils/attendanceEvents");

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
       sessions.qr_rotation_seconds AS "qrRotationSeconds",
       sessions.break_duration_minutes::int AS "breakDurationMinutes",
       sessions.break_reminder_minutes::int AS "breakReminderMinutes",
       sessions.break_grace_minutes::int AS "breakGraceMinutes",
       sessions.closed_at AS "closedAt",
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

function canManageSession(user) {
  return user.role === "admin";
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
    if (!canManageSession(req.user, session)) {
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
    try {
      const result = await pool.query(
        `SELECT
           checkins.id::int AS id,
           checkins.participant_role AS role,
           checkins.status,
           checkins.checked_in_at AS "checkedInAt",
           checkins.source,
           sessions.id::int AS "sessionId",
           sessions.title,
           sessions.starts_at AS "startsAt",
           sessions.ends_at AS "endsAt",
           sessions.status AS "sessionStatus",
           sessions.closed_at AS "closedAt",
           groups.group_code AS "groupCode",
           groups.program,
           'In class'::text AS "presenceState",
           0::int AS "breakCount",
           0::int AS "totalBreakSeconds",
           GREATEST(
             0,
             EXTRACT(EPOCH FROM (
               LEAST(
                 CASE WHEN sessions.status = 'Live' THEN NOW()
                      ELSE COALESCE(sessions.closed_at, sessions.ends_at) END,
                 sessions.ends_at
               ) - checkins.checked_in_at
             ))::int
           )::int AS "presentSeconds",
           NULL::timestamptz AS "breakStartedAt",
           '[]'::json AS "breakIntervals"
         FROM attendance_session_checkins AS checkins
         JOIN attendance_sessions AS sessions ON sessions.id = checkins.session_id
         JOIN groups ON groups.id = sessions.group_id
         WHERE checkins.user_id = $1
         ORDER BY sessions.starts_at DESC
         LIMIT 100`,
        [req.user.id]
      );
      return res.status(200).json(result.rows);
    } catch (error) {
      console.error("Personal session attendance query failed:", error.message);
      return res.status(500).json({ message: "Could not load your attendance history." });
    }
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
                 'expectedReturnAt', breaks.expected_return_at,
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
  "sessions:read:assigned"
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
         COUNT(*) FILTER (WHERE records.status = 'Not checked-in')::int AS "notCheckedIn",
         COALESCE(other_checkins.count, 0)::int AS "otherRoleCheckIns",
         (
           COUNT(*) FILTER (WHERE records.status IN ('Present', 'Late'))
           + COALESCE(other_checkins.count, 0)
         )::int AS "totalCheckedIn"
       FROM attendance_sessions AS sessions
       JOIN groups ON groups.id = sessions.group_id
       LEFT JOIN lecturers ON lecturers.id = groups.lecturer_id
       LEFT JOIN attendance_records AS records ON records.session_id = sessions.id
       LEFT JOIN LATERAL (
         SELECT COUNT(*)::int AS count
         FROM attendance_session_checkins AS checkins
         WHERE checkins.session_id = sessions.id
       ) AS other_checkins ON TRUE
       ${scope}
       GROUP BY sessions.id, groups.id, lecturers.full_name, other_checkins.count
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


router.post("/sessions/:id/start", requirePermission(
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
    const result = await client.query(
      `SELECT sessions.id::int AS id, sessions.title, sessions.status,
              sessions.ends_at AS "endsAt", groups.lecturer_id::int AS "assignedLecturerId",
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
    if (!canManageSession(req.user, session)) {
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
       VALUES ($1, 'attendance_session', $2, 'session.started', $3::jsonb, 'Lecturer or Staff started the QR check-in session.')`,
      [req.user.id, sessionId, JSON.stringify(updated.rows[0])]
    );
    await client.query("COMMIT");
    res.status(200).json({ message: "Session is live. QR check-in is enabled.", session: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Attendance session start failed:", error.message);
    res.status(500).json({ message: "Could not start the attendance session." });
  } finally {
    client.release();
  }
});

router.get("/sessions/:id/qr", requirePermission(
  "sessions:write:all",
  "sessions:write:assigned"
), async (req, res) => {
  const sessionId = Number(req.params.id);
  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
    return res.status(400).json({ message: "Session ID must be a positive number." });
  }

  try {
    const session = await getSessionScope(sessionId);
    if (!session) return res.status(404).json({ message: "Attendance session not found." });
    if (!canManageSession(req.user, session)) {
      return res.status(403).json({ message: "You cannot display a QR code for this group." });
    }
    if (session.status !== "Live" || new Date(session.endsAt).getTime() <= Date.now()) {
      return res.status(409).json({ message: "Start an active session before displaying its QR code." });
    }

    const qr = createQrToken(session.id, session.qrRotationSeconds);
    res.set("Cache-Control", "no-store, private");
    res.status(200).json({
      session: {
        id: session.id,
        title: session.title,
        groupCode: session.groupCode,
        program: session.program,
        startsAt: session.startsAt,
        endsAt: session.endsAt,
        status: session.status,
      },
      ...qr,
    });
  } catch (error) {
    console.error("QR token generation failed:", error.message);
    res.status(500).json({ message: "Could not generate the session QR code." });
  }
});

router.post("/check-in", requirePermission("session-checkin:create:own"), async (req, res) => {
  const claims = verifyQrToken(req.body?.token);
  if (!claims) {
    return res.status(400).json({ message: "The QR code is invalid or expired. Scan the latest code shown by your lecturer." });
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

    // Non-student Academy roles record their own session check-in separately
    // from the Student roster, preserving student absence and break calculations.
    if (req.user.role !== "student") {
      const sessionResult = await client.query(
        "SELECT sessions.id::int AS id, sessions.title, sessions.status, " +
        "sessions.starts_at AS \"startsAt\", sessions.ends_at AS \"endsAt\", " +
        "sessions.qr_rotation_seconds AS \"qrRotationSeconds\", " +
        "groups.group_code AS \"groupCode\", app_users.role, app_users.full_name AS \"fullName\", app_users.email " +
        "FROM attendance_sessions AS sessions " +
        "JOIN groups ON groups.id = sessions.group_id " +
        "JOIN app_users ON app_users.id = $2 AND app_users.role = $3 AND app_users.status = 'Active' " +
        "WHERE sessions.id = $1 FOR UPDATE OF sessions",
        [claims.sessionId, req.user.id, req.user.role]
      );

      if (sessionResult.rowCount === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ message: "Session or active Academy account not found." });
      }

      const session = sessionResult.rows[0];
      if (session.status !== "Live" || new Date(session.endsAt).getTime() <= Date.now()) {
        await client.query("ROLLBACK");
        return res.status(409).json({ message: "This check-in session is no longer active." });
      }
      if (Number(session.qrRotationSeconds) !== claims.rotationSeconds) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: "This QR code does not match the current session settings." });
      }

      const inserted = await client.query(
        "INSERT INTO attendance_session_checkins " +
        "(session_id, user_id, participant_role, participant_name, participant_email, status, checked_in_at, source, updated_by) " +
        "SELECT sessions.id, app_users.id, app_users.role, app_users.full_name, app_users.email, " +
        "CASE WHEN NOW() > sessions.starts_at + INTERVAL '10 minutes' THEN 'Late' ELSE 'Present' END, " +
        "NOW(), 'QR', app_users.id " +
        "FROM app_users CROSS JOIN attendance_sessions AS sessions " +
        "WHERE sessions.id = $1 AND app_users.id = $2 AND app_users.role = $3 AND app_users.status = 'Active' " +
        "ON CONFLICT (session_id, user_id) DO NOTHING " +
        "RETURNING id::int AS id, participant_role AS role, participant_name AS \"fullName\", " +
        "participant_email AS email, status, checked_in_at AS \"checkedInAt\", source",
        [session.id, req.user.id, req.user.role]
      );

      if (inserted.rowCount === 0) {
        const existing = await client.query(
          "SELECT id::int AS id, participant_role AS role, participant_name AS \"fullName\", " +
          "participant_email AS email, status, checked_in_at AS \"checkedInAt\", source " +
          "FROM attendance_session_checkins WHERE session_id = $1 AND user_id = $2",
          [session.id, req.user.id]
        );
        await client.query("ROLLBACK");
        return res.status(409).json({
          code: "ALREADY_CHECKED_IN",
          message: "Your attendance for this session has already been recorded.",
          attendance: existing.rows[0] || null,
        });
      }

      const record = inserted.rows[0];
      const attendanceTimes = calculateAttendanceTimes(
        record.checkedInAt,
        0,
        Date.now(),
        session.endsAt
      );

      await client.query(
        "INSERT INTO audit_events " +
        "(actor_user_id, entity_type, entity_id, action, after_data, reason) " +
        "VALUES ($1, 'attendance_session_checkin', $2, 'attendance.session_qr_checked_in', $3::jsonb, $4)",
        [
          req.user.id,
          record.id,
          JSON.stringify({
            sessionId: session.id,
            role: record.role,
            status: record.status,
            source: "QR",
            networkCheckConfigured: network.configured,
          }),
          "Academy member checked in using the rotating session QR code.",
        ]
      );

      await client.query("COMMIT");
      publishAttendanceEvent(session.id, {
        type: "attendance_updated",
        sessionId: session.id,
        userId: req.user.id,
        role: record.role,
        action: "session_check_in",
      });

      return res.status(201).json({
        message: record.status === "Late"
          ? "Check-in recorded as late."
          : "Check-in recorded. You are present.",
        action: "check_in",
        attendance: {
          id: record.id,
          role: record.role,
          fullName: record.fullName,
          email: record.email,
          status: record.status,
          checkedInAt: record.checkedInAt,
          source: "QR",
          sessionId: session.id,
          sessionTitle: session.title,
          groupCode: session.groupCode,
          presenceState: "In class",
          breakCount: 0,
          totalBreakSeconds: 0,
          presentSeconds: attendanceTimes.presentSeconds,
          breakStartedAt: null,
        },
        networkVerification: network.configured ? "verified" : "not-configured",
      });
    }

    const sessionResult = await client.query(
      `SELECT
         sessions.id::int AS id,
         sessions.title,
         sessions.group_id::int AS "groupId",
         sessions.status,
         sessions.starts_at AS "startsAt",
         sessions.ends_at AS "endsAt",
         sessions.qr_rotation_seconds AS "qrRotationSeconds",
         groups.group_code AS "groupCode",
         students.id::int AS "studentId",
         students.group_id::int AS "studentGroupId"
       FROM attendance_sessions AS sessions
       JOIN groups ON groups.id = sessions.group_id
       JOIN app_users ON app_users.id = $2
         AND app_users.role = 'student'
         AND app_users.status = 'Active'
       JOIN students ON students.id = app_users.student_id
         AND students.status = 'Active'
       WHERE sessions.id = $1
       FOR UPDATE OF sessions`,
      [claims.sessionId, req.user.id]
    );

    if (sessionResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Session or linked student profile not found." });
    }

    const session = sessionResult.rows[0];
    if (session.status !== "Live" || new Date(session.endsAt).getTime() <= Date.now()) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "This check-in session is no longer active." });
    }
    if (Number(session.qrRotationSeconds) !== claims.rotationSeconds) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "This QR code does not match the current session settings." });
    }
    if (Number(session.studentGroupId) !== Number(session.groupId)) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "This QR code belongs to another student group." });
    }

    await client.query(
      `INSERT INTO attendance_records (session_id, student_id, status)
       VALUES ($1, $2, 'Not checked-in')
       ON CONFLICT (session_id, student_id) DO NOTHING`,
      [session.id, session.studentId]
    );

    const recordResult = await client.query(
      `SELECT id::int AS id, status, checked_in_at AS "checkedInAt"
       FROM attendance_records
       WHERE session_id = $1 AND student_id = $2
       FOR UPDATE`,
      [session.id, session.studentId]
    );

    if (recordResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Attendance record could not be initialized for this student." });
    }

    const record = recordResult.rows[0];
    const canHaveOpenBreak = ["Present", "Late"].includes(record.status) && Boolean(record.checkedInAt);
    const openBreakResult = canHaveOpenBreak
      ? await client.query(
        `SELECT id::int AS id, started_at AS "startedAt"
         FROM attendance_breaks
         WHERE attendance_record_id = $1 AND ended_at IS NULL
         FOR UPDATE`,
        [record.id]
      )
      : { rowCount: 0, rows: [] };

    const action = getQrScanAction(
      record.status,
      record.checkedInAt,
      openBreakResult.rowCount > 0
    );

    if (!action) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: "Break tracking is available only after an active Present or Late check-in.",
      });
    }

    let message;
    let attendanceStatus = record.status;
    let checkedInAt = record.checkedInAt;
    let breakStartedAt = null;
    let responseStatus = 200;

    if (action === "check_in") {
      const updated = await client.query(
        `UPDATE attendance_records AS records
         SET status = CASE
               WHEN NOW() > sessions.starts_at + INTERVAL '10 minutes' THEN 'Late'
               ELSE 'Present'
             END,
             checked_in_at = NOW(),
             source = 'QR',
             updated_by = $1,
             updated_at = NOW()
         FROM attendance_sessions AS sessions
         WHERE records.session_id = sessions.id
           AND records.session_id = $2
           AND records.student_id = $3
         RETURNING records.id::int AS id, records.status,
                   records.checked_in_at AS "checkedInAt", records.source`,
        [req.user.id, session.id, session.studentId]
      );
      attendanceStatus = updated.rows[0].status;
      checkedInAt = updated.rows[0].checkedInAt;
      message = "You are checked in. Scan the QR again when you leave for a break.";
      responseStatus = 201;
    } else if (action === "break_end") {
      await client.query(
        `UPDATE attendance_breaks
         SET ended_at = NOW(), end_source = 'QR'
         WHERE id = $1`,
        [openBreakResult.rows[0].id]
      );
      message = "Welcome back. Your class attendance timer has resumed.";
    } else {
      const started = await client.query(
        `INSERT INTO attendance_breaks (attendance_record_id, started_at, start_source)
         VALUES ($1, NOW(), 'QR')
         RETURNING started_at AS "startedAt"`,
        [record.id]
      );
      breakStartedAt = started.rows[0].startedAt;
      message = "Your break has started. Scan the QR again when you return to class.";
    }

    if (action !== "check_in") {
      await client.query(
        `UPDATE attendance_records
         SET updated_by = $1, updated_at = NOW()
         WHERE id = $2`,
        [req.user.id, record.id]
      );
    }

    const breakMetricsResult = await client.query(
      `SELECT
         COUNT(*)::int AS "breakCount",
         COALESCE(SUM(GREATEST(
           0,
           EXTRACT(EPOCH FROM (LEAST(COALESCE(ended_at, NOW()), NOW()) - started_at))
         )), 0)::int AS "totalBreakSeconds",
         MAX(started_at) FILTER (WHERE ended_at IS NULL) AS "breakStartedAt",
         COALESCE(BOOL_OR(ended_at IS NULL), FALSE) AS "onBreak"
       FROM attendance_breaks
       WHERE attendance_record_id = $1`,
      [record.id]
    );

    const breakMetrics = breakMetricsResult.rows[0];
    const attendanceTimes = calculateAttendanceTimes(
      checkedInAt,
      breakMetrics.totalBreakSeconds,
      Date.now(),
      session.endsAt
    );
    const totalBreakSeconds = attendanceTimes.totalBreakSeconds;
    const presentSeconds = attendanceTimes.presentSeconds;
    const presenceState = breakMetrics.onBreak ? "On break" : "In class";
    const auditAction = action === "check_in"
      ? "attendance.qr_checked_in"
      : action === "break_start"
        ? "attendance.break_started"
        : "attendance.break_ended";

    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'attendance_record', $2, $3, $4::jsonb, $5)`,
      [
        req.user.id,
        record.id,
        auditAction,
        JSON.stringify({
          sessionId: session.id,
          studentId: session.studentId,
          action,
          presenceState,
          breakCount: breakMetrics.breakCount,
          totalBreakSeconds,
          presentSeconds,
          source: "QR",
          networkCheckConfigured: network.configured,
        }),
        action === "check_in"
          ? "Student checked in using the rotating session QR code."
          : action === "break_start"
            ? "Student started a break using the rotating session QR code."
            : "Student returned from a break using the rotating session QR code.",
      ]
    );

    await client.query("COMMIT");
    publishAttendanceEvent(session.id, {
      type: "attendance_updated",
      sessionId: session.id,
      studentId: session.studentId,
      action,
    });
    res.status(responseStatus).json({
      message,
      action,
      attendance: {
        id: record.id,
        status: attendanceStatus,
        checkedInAt,
        source: "QR",
        sessionId: session.id,
        sessionTitle: session.title,
        groupCode: session.groupCode,
        presenceState,
        breakCount: Number(breakMetrics.breakCount) || 0,
        totalBreakSeconds,
        presentSeconds,
        breakStartedAt: breakMetrics.breakStartedAt || breakStartedAt,
      },
      networkVerification: network.configured ? "verified" : "not-configured",
    });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("QR check-in failed:", error.message);
    res.status(500).json({ message: "Could not complete QR check-in." });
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

    const otherCheckIns = await pool.query(
      `SELECT
         checkins.id::int AS id,
         checkins.participant_role AS role,
         checkins.participant_name AS "studentName",
         checkins.participant_email AS email,
         NULL::text AS "studentCode",
         checkins.status,
         checkins.checked_in_at AS "checkedInAt",
         checkins.source,
         checkins.created_at AS "updatedAt",
         'In class'::text AS "presenceState",
         0::int AS "breakCount",
         0::int AS "totalBreakSeconds",
         GREATEST(
           0,
           EXTRACT(EPOCH FROM (
             LEAST(
               CASE WHEN sessions.status = 'Live' THEN NOW()
                    ELSE COALESCE(sessions.closed_at, sessions.ends_at) END,
               sessions.ends_at
             ) - checkins.checked_in_at
           ))::int
         )::int AS "presentSeconds",
         NULL::timestamptz AS "breakStartedAt",
         '[]'::json AS "breakIntervals"
       FROM attendance_session_checkins AS checkins
       JOIN attendance_sessions AS sessions ON sessions.id = checkins.session_id
       WHERE checkins.session_id = $1
       ORDER BY checkins.participant_name`,
      [sessionId]
    );

    const studentRecords = result.rows.map((record) => ({
      ...record,
      role: "student",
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
    }));
    const otherRecords = otherCheckIns.rows.map((record) => ({
      ...record,
      attendancePercent: null,
    }));
    const combinedRecords = [...studentRecords, ...otherRecords].sort((left, right) =>
      String(left.studentName || "").localeCompare(String(right.studentName || ""))
    );

    res.status(200).json({ session, records: combinedRecords });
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
