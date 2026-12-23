const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");
const { hashGroupQrToken } = require("../utils/groupQrTokens");
const { checkNetworkAccess } = require("../utils/networkAccess");
const { publishAttendanceEvent } = require("../utils/attendanceEvents");
const { recordCheckOut, checkOutResponse } = require("../utils/attendanceCheckout");

const router = express.Router();
const DEFAULT_SESSION_MINUTES = 90;
const MIN_SESSION_MINUTES = 30;
const MAX_SESSION_MINUTES = 240;

function sendNetworkError(res, network) {
  if (!network.allowed) {
    if (!network.configured) {
      return res.status(503).json({
        code: "NETWORK_ALLOWLIST_NOT_CONFIGURED",
        message: "Academy network verification is not configured. Check-in is temporarily unavailable.",
      });
    }
    return res.status(403).json({ message: "Check-in is available only from the Academy network." });
  }
  return null;
}

function canCheckOut(user) {
  return user.permissions.includes("group-checkout:create:own");
}

function publishCheckOut(user, result) {
  publishAttendanceEvent(result.session.id, {
    type: "attendance_updated",
    sessionId: result.session.id,
    userId: user.id,
    role: user.role,
    action: `${user.role}_check_out`,
  });
}

// A repeated scan of the same poster is a check-out for Students and Lecturers.
// Other roles only check in, so their second scan stays a duplicate.
async function finishRepeatedScan(client, req, res, sessionId) {
  const result = canCheckOut(req.user)
    ? await recordCheckOut(client, req.user, { sessionId, method: "group_qr" })
    : { outcome: "none" };
  await client.query(result.outcome === "checked_out" ? "COMMIT" : "ROLLBACK");
  if (result.outcome === "checked_out") publishCheckOut(req.user, result);
  const { status, body } = checkOutResponse(result, {
    code: "ALREADY_CHECKED_IN",
    message: "Your attendance for this session has already been recorded.",
  });
  return res.status(status).json(body);
}

router.post("/scan", requirePermission("group-checkin:create:own"), async (req, res) => {
  const token = typeof req.body?.token === "string" ? req.body.token : "";
  let tokenHash;
  try {
    tokenHash = hashGroupQrToken(token);
  } catch {
    return res.status(400).json({ message: "This is not a valid permanent Academy group QR code." });
  }

  const isLecturer = req.user.role === "lecturer";
  const selectedGroupId = Number(req.body?.selectedGroupId);
  if (isLecturer && (!Number.isSafeInteger(selectedGroupId) || selectedGroupId <= 0)) {
    return res.status(400).json({ message: "Select your assigned group before scanning its QR poster." });
  }

  const requestedDuration = req.body?.durationMinutes === undefined
    ? DEFAULT_SESSION_MINUTES
    : Number(req.body.durationMinutes);
  if (isLecturer && (!Number.isInteger(requestedDuration) ||
      requestedDuration < MIN_SESSION_MINUTES || requestedDuration > MAX_SESSION_MINUTES)) {
    return res.status(400).json({
      message: `Session duration must be between ${MIN_SESSION_MINUTES} and ${MAX_SESSION_MINUTES} minutes.`,
    });
  }

  const network = checkNetworkAccess(req.ip);
  const networkError = sendNetworkError(res, network);
  if (networkError) return networkError;

  const client = await pool.connect();
  let sessionId = null;
  let sessionStarted = false;

  try {
    await client.query("BEGIN");

    const groupLock = isLecturer
      ? "FOR UPDATE OF group_qr_codes, groups"
      : "FOR SHARE OF group_qr_codes, groups";
    const groupResult = await client.query(
      `SELECT groups.id::int AS id, groups.group_code AS "groupCode",
              groups.program, groups.lecturer_id::int AS "lecturerId", groups.status
       FROM group_qr_codes
       JOIN groups ON groups.id = group_qr_codes.group_id
       WHERE group_qr_codes.token_hash = $1
         AND group_qr_codes.is_active = TRUE
         AND groups.status = 'Active'
       ${groupLock}`,
      [tokenHash]
    );

    if (groupResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "This group QR is invalid, inactive or has been replaced." });
    }

    const group = groupResult.rows[0];
    if (isLecturer) {
      if (selectedGroupId !== Number(group.id)) {
        await client.query("ROLLBACK");
        return res.status(403).json({ message: "The scanned QR does not match the group selected in your account." });
      }
      if (!group.lecturerId || !req.user.lecturerId || Number(group.lecturerId) !== Number(req.user.lecturerId)) {
        await client.query("ROLLBACK");
        return res.status(403).json({ message: "You can start a session only for your assigned group." });
      }
    }

    // Expired Live sessions are closed before looking for the current group session.
    const expired = await client.query(
      `UPDATE attendance_sessions
       SET status = 'Closed', closed_at = LEAST(NOW(), ends_at), updated_at = NOW()
       WHERE group_id = $1 AND status = 'Live' AND ends_at <= NOW()
       RETURNING id::int AS id`,
      [group.id]
    );
    for (const stale of expired.rows) {
      await client.query(
        `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
         VALUES ($1, 'attendance_session', $2, 'session.auto_closed', $3::jsonb,
                 'The session reached its scheduled end time.')`,
        [req.user.id, stale.id, JSON.stringify({ groupId: group.id, groupCode: group.groupCode })]
      );
    }

    let sessionResult = await client.query(
      `SELECT id::int AS id, title, group_id::int AS "groupId",
              starts_at AS "startsAt", ends_at AS "endsAt", status
       FROM attendance_sessions
       WHERE group_id = $1 AND status = 'Live' AND starts_at <= NOW() AND ends_at > NOW()
       ORDER BY starts_at DESC
       LIMIT 1
       FOR UPDATE`,
      [group.id]
    );

    // People usually leave right after the bell: the session is over, but the
    // poster still accepts their check-out for a short time. For a Lecturer this
    // comes before starting a new session, so leaving never starts one by accident.
    if (sessionResult.rowCount === 0 && canCheckOut(req.user)) {
      const late = await recordCheckOut(client, req.user, { groupId: group.id, method: "group_qr" });
      if (late.outcome === "checked_out") {
        await client.query("COMMIT");
        publishCheckOut(req.user, late);
        const { status, body } = checkOutResponse(late);
        if (isLecturer) body.message = "You have checked out of the finished session. Scan again to start a new one.";
        return res.status(status).json(body);
      }
    }

    if (sessionResult.rowCount === 0 && isLecturer) {
      const created = await client.query(
        `INSERT INTO attendance_sessions
           (group_id, lecturer_id, title, starts_at, ends_at, status, qr_rotation_seconds, created_by)
         VALUES ($1, $2, $3, NOW(), NOW() + make_interval(mins => $4), 'Live', 30, $5)
         RETURNING id::int AS id, title, group_id::int AS "groupId",
                   starts_at AS "startsAt", ends_at AS "endsAt", status`,
        [
          group.id,
          group.lecturerId,
          `${group.groupCode} · ${group.program}`,
          requestedDuration,
          req.user.id,
        ]
      );
      sessionResult = created;
      sessionStarted = true;

      await client.query(
        `INSERT INTO attendance_records (session_id, student_id, status)
         SELECT $1, students.id, 'Not checked-in'
         FROM students
         WHERE students.group_id = $2 AND students.status = 'Active'
         ON CONFLICT (session_id, student_id) DO NOTHING`,
        [created.rows[0].id, group.id]
      );

      await client.query(
        `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
         VALUES ($1, 'attendance_session', $2, 'session.started_from_group_qr', $3::jsonb,
                 'Assigned Lecturer scanned the permanent group QR to start the session.')`,
        [req.user.id, created.rows[0].id, JSON.stringify({
          groupId: group.id,
          groupCode: group.groupCode,
          durationMinutes: requestedDuration,
          source: "group_qr",
        })]
      );
    }

    if (sessionResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        code: "LECTURER_MUST_START_SESSION",
        message: "The class has not started yet. Ask your assigned Lecturer to select this group and scan its QR poster.",
      });
    }

    const session = sessionResult.rows[0];
    sessionId = session.id;

    if (req.user.role === "student") {
      const studentResult = await client.query(
        `SELECT students.id::int AS id, students.group_id::int AS "groupId"
         FROM app_users
         JOIN students ON students.id = app_users.student_id
         WHERE app_users.id = $1 AND app_users.role = 'student'
           AND app_users.status = 'Active' AND students.status = 'Active'
         FOR SHARE OF app_users, students`,
        [req.user.id]
      );

      if (studentResult.rowCount === 0) {
        await client.query("ROLLBACK");
        return res.status(403).json({ message: "An active Student profile must be linked to this account." });
      }
      if (Number(studentResult.rows[0].groupId) !== Number(group.id)) {
        await client.query("ROLLBACK");
        return res.status(403).json({ message: "This QR belongs to a different Student group." });
      }

      const studentId = studentResult.rows[0].id;
      // The roster is seeded when the session starts; a student who joined the
      // group afterwards has no row yet, so add it before recording the scan.
      await client.query(
        `INSERT INTO attendance_records (session_id, student_id, status)
         VALUES ($1, $2, 'Not checked-in')
         ON CONFLICT (session_id, student_id) DO NOTHING`,
        [session.id, studentId]
      );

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
           AND records.checked_in_at IS NULL
           AND records.status = 'Not checked-in'
         RETURNING records.id::int AS id, records.status,
                   records.checked_in_at AS "checkedInAt", records.source`,
        [req.user.id, session.id, studentId]
      );

      if (updated.rowCount === 0) {
        return await finishRepeatedScan(client, req, res, session.id);
      }

      const record = updated.rows[0];
      await client.query(
        `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
         VALUES ($1, 'attendance_record', $2, 'attendance.group_qr_checked_in', $3::jsonb,
                 'Student checked in by scanning the permanent group QR poster.')`,
        [req.user.id, record.id, JSON.stringify({
          sessionId: session.id,
          groupId: group.id,
          status: record.status,
          source: "group_qr",
          networkCheckConfigured: network.configured,
        })]
      );

      await client.query("COMMIT");
      publishAttendanceEvent(session.id, {
        type: "attendance_updated",
        sessionId: session.id,
        studentId,
        action: "student_check_in",
      });
      return res.status(201).json({
        message: record.status === "Late" ? "Your attendance has been recorded as late." : "Your attendance has been recorded.",
        action: "check_in",
        sessionStarted,
        session: {
          id: session.id,
          title: session.title,
          groupCode: group.groupCode,
          startsAt: session.startsAt,
          endsAt: session.endsAt,
        },
        attendance: {
          id: record.id,
          status: record.status,
          checkedInAt: record.checkedInAt,
          sessionId: session.id,
          sessionTitle: session.title,
          groupCode: group.groupCode,
          presenceState: "In class",
          presentSeconds: 0,
        },
      });
    }

    const accountResult = await client.query(
      `SELECT id::int AS id, role, full_name AS "fullName", email
       FROM app_users
       WHERE id = $1 AND role = $2 AND status = 'Active'
       FOR SHARE`,
      [req.user.id, req.user.role]
    );
    if (accountResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "An active Academy account is required to check in." });
    }

    const account = accountResult.rows[0];
    const inserted = await client.query(
      `INSERT INTO attendance_session_checkins
         (session_id, user_id, participant_role, participant_name, participant_email,
          status, checked_in_at, source, updated_by)
       SELECT sessions.id, app_users.id, app_users.role, app_users.full_name, app_users.email,
              CASE WHEN NOW() > sessions.starts_at + INTERVAL '10 minutes' THEN 'Late' ELSE 'Present' END,
              NOW(), 'QR', app_users.id
       FROM attendance_sessions AS sessions
       JOIN app_users ON app_users.id = $2 AND app_users.role = $3 AND app_users.status = 'Active'
       WHERE sessions.id = $1
       ON CONFLICT (session_id, user_id) DO NOTHING
       RETURNING id::int AS id, participant_role AS role, participant_name AS "fullName",
                 participant_email AS email, status, checked_in_at AS "checkedInAt", source`,
      [session.id, account.id, account.role]
    );

    if (inserted.rowCount === 0) {
      return await finishRepeatedScan(client, req, res, session.id);
    }

    const record = inserted.rows[0];
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'attendance_session_checkin', $2, 'attendance.group_qr_checked_in', $3::jsonb,
               'Academy member checked in by scanning the permanent group QR poster.')`,
      [req.user.id, record.id, JSON.stringify({
        sessionId: session.id,
        groupId: group.id,
        role: record.role,
        status: record.status,
        source: "group_qr",
        networkCheckConfigured: network.configured,
      })]
    );

    await client.query("COMMIT");
    publishAttendanceEvent(session.id, {
      type: "attendance_updated",
      sessionId: session.id,
      userId: req.user.id,
      role: record.role,
      action: "academy_member_check_in",
    });

    res.status(201).json({
      message: sessionStarted
        ? "Session started. Your Lecturer attendance has been recorded."
        : "Your attendance has been recorded.",
      action: "check_in",
      sessionStarted,
      session: {
        id: session.id,
        title: session.title,
        groupCode: group.groupCode,
        startsAt: session.startsAt,
        endsAt: session.endsAt,
      },
      attendance: {
        id: record.id,
        role: record.role,
        fullName: record.fullName,
        email: record.email,
        status: record.status,
        checkedInAt: record.checkedInAt,
        sessionId: session.id,
        sessionTitle: session.title,
        groupCode: group.groupCode,
        presenceState: "In class",
      },
    });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("Group QR attendance scan failed:", error.message);
    res.status(500).json({ message: "Could not complete the group QR check-in." });
  } finally {
    client.release();
  }
});

router.post("/check-out", requirePermission("group-checkout:create:own"), async (req, res) => {
  const networkError = sendNetworkError(res, checkNetworkAccess(req.ip));
  if (networkError) return networkError;

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await recordCheckOut(client, req.user, { method: "button" });
    await client.query(result.outcome === "checked_out" ? "COMMIT" : "ROLLBACK");
    if (result.outcome === "checked_out") publishCheckOut(req.user, result);
    const { status, body } = checkOutResponse(result);
    res.status(status).json(body);
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("Attendance check-out failed:", error.message);
    res.status(500).json({ message: "Could not complete the check-out." });
  } finally {
    client.release();
  }
});

module.exports = router;
