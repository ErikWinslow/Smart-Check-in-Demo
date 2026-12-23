const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");
const { checkNetworkAccess } = require("../utils/networkAccess");
const { CHECK_OUT_WINDOW_SQL } = require("../utils/attendanceCheckout");
const { calculateAttendanceTimes, calculateAttendancePercentage } = require("../utils/attendanceBreaks");
const { publishAttendanceEvent } = require("../utils/attendanceEvents");

const router = express.Router();
// SQL fragments shared by the personal history and the session roster.
const SESSION_OVER_SQL = "(sessions.status = 'Closed' OR sessions.ends_at <= NOW())";
const canCheckOutSql = (alias) => `(${alias}.checked_in_at IS NOT NULL
  AND ${alias}.checked_out_at IS NULL
  AND ${alias}.status IN ('Present', 'Late')
  AND ${CHECK_OUT_WINDOW_SQL})`;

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

router.get("/mine", requirePermission("attendance:read:own"), async (req, res) => {
  if (!req.user.studentId) {
    try {
      const result = await pool.query(
        `SELECT
           checkins.id::int AS id,
           checkins.participant_role AS role,
           checkins.status,
           checkins.checked_in_at AS "checkedInAt",
         checkins.checked_out_at AS "checkedOutAt",
           checkins.source,
           sessions.id::int AS "sessionId",
           sessions.title,
           sessions.starts_at AS "startsAt",
           sessions.ends_at AS "endsAt",
           sessions.status AS "sessionStatus",
           sessions.closed_at AS "closedAt",
           groups.group_code AS "groupCode",
           groups.program,
           (checkins.participant_role = 'lecturer' AND ${canCheckOutSql("checkins")}) AS "canCheckOut",
           CASE
           WHEN checkins.checked_out_at IS NOT NULL THEN 'Checked out'
           WHEN checkins.participant_role = 'lecturer' AND ${SESSION_OVER_SQL} THEN 'No check-out'
           ELSE 'In class'
         END AS "presenceState",
           0::int AS "breakCount",
           0::int AS "totalBreakSeconds",
           GREATEST(
             0,
             EXTRACT(EPOCH FROM (
               LEAST(
                 CASE WHEN sessions.status = 'Live' THEN NOW()
                      ELSE COALESCE(sessions.closed_at, sessions.ends_at) END,
                 sessions.ends_at,
                 checkins.checked_out_at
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
         records.checked_out_at AS "checkedOutAt",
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
         ${canCheckOutSql("records")} AS "canCheckOut",
         CASE
           WHEN records.checked_out_at IS NOT NULL THEN 'Checked out'
           WHEN records.checked_in_at IS NOT NULL AND ${SESSION_OVER_SQL} THEN 'No check-out'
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
           sessions.ends_at,
           records.checked_out_at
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
        checkedOutAt: record.checkedOutAt,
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
         records.checked_out_at AS "checkedOutAt",
         records.source,
         records.updated_at AS "updatedAt",
         CASE
           WHEN records.checked_out_at IS NOT NULL THEN 'Checked out'
           WHEN records.checked_in_at IS NOT NULL AND ${SESSION_OVER_SQL} THEN 'No check-out'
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
           sessions.ends_at,
           records.checked_out_at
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
         checkins.checked_out_at AS "checkedOutAt",
         checkins.source,
         checkins.created_at AS "updatedAt",
         CASE
           WHEN checkins.checked_out_at IS NOT NULL THEN 'Checked out'
           WHEN checkins.participant_role = 'lecturer' AND ${SESSION_OVER_SQL} THEN 'No check-out'
           ELSE 'In class'
         END AS "presenceState",
         0::int AS "breakCount",
         0::int AS "totalBreakSeconds",
         GREATEST(
           0,
           EXTRACT(EPOCH FROM (
             LEAST(
               CASE WHEN sessions.status = 'Live' THEN NOW()
                    ELSE COALESCE(sessions.closed_at, sessions.ends_at) END,
               sessions.ends_at,
               checkins.checked_out_at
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
        checkedOutAt: record.checkedOutAt,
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
       SET status = $1::varchar,
           checked_in_at = CASE
             WHEN $1::varchar IN ('Present', 'Late') AND checked_in_at IS NULL THEN NOW()
             WHEN $1::varchar IN ('Absent', 'Excused', 'Not checked-in') THEN NULL
             ELSE checked_in_at
           END,
           checked_out_at = CASE WHEN $1::varchar IN ('Present', 'Late') THEN checked_out_at END,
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
