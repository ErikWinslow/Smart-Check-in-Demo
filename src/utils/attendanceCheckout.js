// A second scan right after check-in is almost always accidental.
const MIN_SECONDS_BEFORE_CHECK_OUT = 60;
// People leave after the bell, so a finished session accepts check-outs a bit longer.
const CHECK_OUT_GRACE_MINUTES = 15;

const SESSION_END_SQL = "LEAST(sessions.closed_at, sessions.ends_at)";
const CHECK_OUT_WINDOW_SQL = `(sessions.finalized_at IS NULL
  AND ${SESSION_END_SQL} > NOW() - INTERVAL '${CHECK_OUT_GRACE_MINUTES} minutes')`;

// Students live in the group roster, every other role in the check-in table.
const STUDENT_SOURCE = {
  table: "attendance_records", ownerColumn: "student_id", entityType: "attendance_record",
  touch: ", updated_at = NOW()",
};
const MEMBER_SOURCE = {
  table: "attendance_session_checkins", ownerColumn: "user_id", entityType: "attendance_session_checkin",
  touch: "",
};

/**
 * Records the caller's check-out inside the caller's transaction.
 * Without sessionId/groupId the most recent session that is still open for
 * check-out is used. Time after the session end is never credited.
 */
async function recordCheckOut(client, user, { sessionId = null, groupId = null, method }) {
  const isStudent = user.role === "student";
  const source = isStudent ? STUDENT_SOURCE : MEMBER_SOURCE;
  const ownerId = isStudent ? user.studentId : user.id;
  if (!ownerId) return { outcome: "none" };

  const found = await client.query(
    `SELECT entry.id::int AS id, entry.checked_out_at AS "checkedOutAt",
            entry.checked_in_at > NOW() - make_interval(secs => ${MIN_SECONDS_BEFORE_CHECK_OUT}) AS "tooSoon",
            sessions.id::int AS "sessionId", sessions.title,
            sessions.starts_at AS "startsAt", sessions.ends_at AS "endsAt",
            groups.id::int AS "groupId", groups.group_code AS "groupCode"
     FROM ${source.table} AS entry
     JOIN attendance_sessions AS sessions ON sessions.id = entry.session_id
     JOIN groups ON groups.id = sessions.group_id
     WHERE entry.${source.ownerColumn} = $1
       AND entry.checked_in_at IS NOT NULL
       AND entry.status IN ('Present', 'Late')
       AND ($2::bigint IS NULL OR sessions.id = $2)
       AND ($3::bigint IS NULL OR sessions.group_id = $3)
       AND ${CHECK_OUT_WINDOW_SQL}
     ORDER BY (entry.checked_out_at IS NULL) DESC, sessions.starts_at DESC
     LIMIT 1
     FOR UPDATE OF entry`,
    [ownerId, sessionId, groupId]
  );
  if (found.rowCount === 0) return { outcome: "none" };

  const entry = found.rows[0];
  if (entry.checkedOutAt) return { outcome: "already_checked_out" };
  if (entry.tooSoon) return { outcome: "too_soon" };

  const updated = await client.query(
    `UPDATE ${source.table} AS entry
     SET checked_out_at = GREATEST(entry.checked_in_at, LEAST(NOW(), ${SESSION_END_SQL})),
         updated_by = $2${source.touch}
     FROM attendance_sessions AS sessions
     WHERE entry.id = $1 AND sessions.id = entry.session_id
     RETURNING entry.status, entry.checked_in_at AS "checkedInAt", entry.checked_out_at AS "checkedOutAt",
               EXTRACT(EPOCH FROM (entry.checked_out_at - entry.checked_in_at))::int AS "presentSeconds"`,
    [entry.id, user.id]
  );
  const record = updated.rows[0];

  await client.query(
    `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
     VALUES ($1, $2, $3, 'attendance.checked_out', $4::jsonb, $5)`,
    [
      user.id,
      source.entityType,
      entry.id,
      JSON.stringify({
        sessionId: entry.sessionId, groupId: entry.groupId, role: user.role,
        checkedOutAt: record.checkedOutAt, source: method,
      }),
      method === "group_qr"
        ? "Checked out by scanning the permanent group QR poster again."
        : "Checked out with the Check out button.",
    ]
  );

  return {
    outcome: "checked_out",
    session: {
      id: entry.sessionId, title: entry.title, groupCode: entry.groupCode,
      startsAt: entry.startsAt, endsAt: entry.endsAt,
    },
    attendance: {
      id: entry.id, role: user.role, ...record,
      sessionId: entry.sessionId, sessionTitle: entry.title, groupCode: entry.groupCode,
      presenceState: "Checked out",
    },
  };
}

const NOTHING_TO_CHECK_OUT = {
  code: "NOT_CHECKED_IN",
  message: "You have no active check-in to check out from.",
};

function checkOutResponse(result, whenNone = NOTHING_TO_CHECK_OUT) {
  if (result.outcome === "checked_out") {
    return {
      status: 200,
      body: {
        message: "You have checked out. See you next time!",
        action: "check_out",
        sessionStarted: false,
        session: result.session,
        attendance: result.attendance,
      },
    };
  }
  if (result.outcome === "already_checked_out") {
    return {
      status: 409,
      body: { code: "ALREADY_CHECKED_OUT", message: "You have already checked out of this session." },
    };
  }
  if (result.outcome === "too_soon") {
    return {
      status: 409,
      body: {
        code: "CHECK_OUT_TOO_SOON",
        message: "You are already checked in. You can check out one minute after check-in.",
      },
    };
  }
  return { status: 409, body: whenNone };
}

module.exports = { CHECK_OUT_WINDOW_SQL, recordCheckOut, checkOutResponse };
