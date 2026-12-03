const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");
const { publishAttendanceEvent } = require("../utils/attendanceEvents");
const { getBreakAccessScope } = require("../utils/breakAccess");
const router = express.Router();

router.get("/breaks/active", requirePermission("attendance:read:all", "attendance:read:assigned", "attendance:read:own"), async (req, res) => {
  const access = getBreakAccessScope(req.user);
  if (!access) {
    return res.status(403).json({ message: "You can view only your own attendance; active break oversight is not available for this role." });
  }

  try {
    const result = await pool.query(
      `SELECT breaks.id::int AS "breakId", records.id::int AS "recordId",
              sessions.id::int AS "sessionId", sessions.title AS "sessionTitle",
              sessions.status AS "sessionStatus",
              sessions.break_duration_minutes::int AS "breakDurationMinutes",
              sessions.break_grace_minutes::int AS "breakGraceMinutes",
              students.id::int AS "studentId", students.full_name AS "studentName",
              groups.group_code AS "groupCode", breaks.started_at AS "startedAt",
              breaks.expected_return_at AS "expectedReturnAt", breaks.ended_at AS "endedAt",
              breaks.end_source AS "endSource",
              CASE
                WHEN breaks.ended_at IS NOT NULL AND breaks.end_source = 'System' THEN 'Return unconfirmed'
                WHEN breaks.ended_at IS NULL AND NOW() >= breaks.expected_return_at + make_interval(mins => sessions.break_grace_minutes) THEN 'Overdue'
                WHEN breaks.ended_at IS NULL AND NOW() >= breaks.expected_return_at THEN 'Return due'
                ELSE 'On break'
              END AS status,
              GREATEST(0, EXTRACT(EPOCH FROM (
                LEAST(NOW(), COALESCE(sessions.closed_at, sessions.ends_at))
                  - (breaks.expected_return_at + make_interval(mins => sessions.break_grace_minutes))
              ))::int) AS "overdueSeconds"
       FROM attendance_breaks AS breaks
       JOIN attendance_records AS records ON records.id = breaks.attendance_record_id
       JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
       JOIN students ON students.id = records.student_id
       JOIN groups ON groups.id = sessions.group_id
       WHERE (breaks.ended_at IS NULL OR breaks.end_source = 'System')
         AND sessions.status IN ('Live', 'Closed')
         ${access.sql}
       ORDER BY breaks.started_at DESC LIMIT 100`,
      access.values
    );
    res.status(200).json({ breaks: result.rows });
  } catch (error) {
    console.error("Active breaks load failed:", error.message);
    res.status(500).json({ message: "Could not load active breaks." });
  }
});

router.patch("/breaks/:id/return", requirePermission("attendance:write:all", "attendance:write:assigned"), async (req, res) => {
  const breakId = Number(req.params.id);
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";
  const returnedAt = req.body?.returnedAt ? new Date(req.body.returnedAt) : new Date();
  if (!Number.isSafeInteger(breakId) || breakId <= 0) return res.status(400).json({ message: "Break ID must be a positive number." });
  if (reason.length < 5 || reason.length > 500) return res.status(400).json({ message: "A return confirmation reason of 5–500 characters is required." });
  if (Number.isNaN(returnedAt.getTime()) || returnedAt.getTime() > Date.now()) return res.status(400).json({ message: "Return time must be a valid time in the past or present." });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentResult = await client.query(
      `SELECT breaks.id::int AS id, breaks.started_at AS "startedAt",
              breaks.ended_at AS "endedAt", breaks.end_source AS "endSource",
              sessions.id::int AS "sessionId", sessions.status AS "sessionStatus",
              sessions.closed_at AS "closedAt", sessions.ends_at AS "sessionEndsAt",
              groups.lecturer_id::int AS "assignedLecturerId"
       FROM attendance_breaks AS breaks
       JOIN attendance_records AS records ON records.id = breaks.attendance_record_id
       JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
       JOIN groups ON groups.id = sessions.group_id
       WHERE breaks.id = $1 FOR UPDATE OF breaks`,
      [breakId]
    );
    if (currentResult.rowCount === 0) { await client.query("ROLLBACK"); return res.status(404).json({ message: "Break record not found." }); }
    const current = currentResult.rows[0];
    if (req.user.role === "lecturer" && Number(current.assignedLecturerId) !== Number(req.user.lecturerId)) {
      await client.query("ROLLBACK"); return res.status(403).json({ message: "You can confirm returns only for your assigned groups." });
    }
    if (current.endedAt && current.endSource !== "System") {
      await client.query("ROLLBACK"); return res.status(409).json({ message: "This break already has a confirmed return." });
    }
    const sessionEndMs = new Date(current.sessionEndsAt).getTime();
    const closedAtMs = current.closedAt ? new Date(current.closedAt).getTime() : Date.now();
    const maxReturn = new Date(Math.min(Date.now(), sessionEndMs, current.sessionStatus === "Closed" ? closedAtMs : Date.now()));
    if (returnedAt <= new Date(current.startedAt) || returnedAt > maxReturn) {
      await client.query("ROLLBACK"); return res.status(400).json({ message: "Return time must be after the break started and no later than the session close." });
    }
    const updated = await client.query(
      `UPDATE attendance_breaks SET ended_at = $1, end_source = 'Manual'
       WHERE id = $2
       RETURNING id::int AS id, started_at AS "startedAt", expected_return_at AS "expectedReturnAt",
                 ended_at AS "endedAt", end_source AS "endSource"`,
      [returnedAt.toISOString(), breakId]
    );
    await client.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'attendance_break', $2, 'attendance.break_return_confirmed', $3::jsonb, $4::jsonb, $5)`,
      [req.user.id, breakId, JSON.stringify({ endedAt: current.endedAt, endSource: current.endSource }), JSON.stringify(updated.rows[0]), reason]
    );
    await client.query("COMMIT");
    publishAttendanceEvent(current.sessionId, { type: "attendance_updated", sessionId: current.sessionId, breakId, action: "manual_break_return" });
    res.status(200).json({ message: "Student return confirmed and added to the audit history.", break: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Break return confirmation failed:", error.message);
    res.status(500).json({ message: "Could not confirm the student return." });
  } finally { client.release(); }
});

router.patch("/attendance/sessions/:id/break-policy", requirePermission("sessions:write:all", "sessions:write:assigned"), async (req, res) => {
  const sessionId = Number(req.params.id);
  const duration = Number(req.body?.breakDurationMinutes);
  const reminder = Number(req.body?.breakReminderMinutes);
  const grace = Number(req.body?.breakGraceMinutes);
  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) return res.status(400).json({ message: "Session ID must be a positive number." });
  if (!Number.isInteger(duration) || duration < 1 || duration > 60) return res.status(400).json({ message: "Break duration must be between 1 and 60 minutes." });
  if (!Number.isInteger(reminder) || reminder < 0 || reminder > 15 || reminder > duration) return res.status(400).json({ message: "Reminder lead time must be 0–15 minutes and cannot exceed the break duration." });
  if (!Number.isInteger(grace) || grace < 0 || grace > 15) return res.status(400).json({ message: "Grace period must be between 0 and 15 minutes." });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentResult = await client.query(
      `SELECT sessions.id::int AS id, sessions.status, groups.lecturer_id::int AS "assignedLecturerId"
       FROM attendance_sessions AS sessions JOIN groups ON groups.id = sessions.group_id
       WHERE sessions.id = $1 FOR UPDATE OF sessions`,
      [sessionId]
    );
    if (currentResult.rowCount === 0) { await client.query("ROLLBACK"); return res.status(404).json({ message: "Attendance session not found." }); }
    const current = currentResult.rows[0];
    if (req.user.role === "lecturer" && Number(current.assignedLecturerId) !== Number(req.user.lecturerId)) {
      await client.query("ROLLBACK"); return res.status(403).json({ message: "You can edit break policy only for your assigned groups." });
    }
    if (current.status === "Closed") { await client.query("ROLLBACK"); return res.status(409).json({ message: "Break policy cannot be changed after a session is closed." }); }
    const updated = await client.query(
      `UPDATE attendance_sessions SET break_duration_minutes = $1, break_reminder_minutes = $2,
              break_grace_minutes = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING id::int AS id, break_duration_minutes::int AS "breakDurationMinutes",
                 break_reminder_minutes::int AS "breakReminderMinutes",
                 break_grace_minutes::int AS "breakGraceMinutes"`,
      [duration, reminder, grace, sessionId]
    );
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'attendance_session', $2, 'attendance.break_policy_updated', $3::jsonb,
               'Admin updated the session break policy.')`,
      [req.user.id, sessionId, JSON.stringify(updated.rows[0])]
    );
    await client.query("COMMIT");
    publishAttendanceEvent(sessionId, { type: "break_policy_updated", sessionId });
    res.status(200).json({ breakPolicy: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Break policy update failed:", error.message);
    res.status(500).json({ message: "Could not update the break policy." });
  } finally { client.release(); }
});
module.exports = router;
