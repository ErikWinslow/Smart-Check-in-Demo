const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db/pool");
const { requireAuth, requirePermission } = require("../middleware/auth");
const { planRoleChange } = require("../utils/roleChanges");

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.use(requireAuth, requirePermission("users:manage"));

router.get("/", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         app_users.id::int AS id,
         app_users.email,
         app_users.role,
         app_users.full_name AS "fullName",
         app_users.bio,
         app_users.avatar_url AS "avatarUrl",
         app_users.status,
         app_users.created_at AS "createdAt",
         students.student_code AS "studentCode",
         COALESCE(student_group.group_code, 'Unassigned') AS "groupCode",
         COALESCE((
           SELECT STRING_AGG(g.group_code, ', ' ORDER BY g.group_code)
           FROM groups AS g WHERE g.lecturer_id = app_users.lecturer_id
         ), 'Unassigned') AS "assignedGroups"
       FROM app_users
       LEFT JOIN students ON students.id = app_users.student_id
       LEFT JOIN groups AS student_group ON student_group.id = students.group_id
       ORDER BY app_users.created_at DESC`
    );
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("User list failed:", error.message);
    res.status(500).json({ message: "Could not load user accounts." });
  }
});

// Admin links a login account to an existing Student or Lecturer record.
router.post("/", async (req, res) => {
  const { role, studentId, lecturerId, password } = req.body || {};
  const profileId = role === "student" ? Number(studentId) : role === "lecturer" ? Number(lecturerId) : NaN;

  if (!["student", "lecturer"].includes(role) || !Number.isSafeInteger(profileId) || profileId <= 0) {
    return res.status(400).json({ message: "Choose an existing student or lecturer record." });
  }

  if (typeof password !== "string" || password.length < 12) {
    return res.status(400).json({ message: "Initial password must contain at least 12 characters." });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const table = role === "student" ? "students" : "lecturers";
    const profileResult = await client.query(
      `SELECT id, full_name AS "fullName", email FROM ${table} WHERE id = $1 AND status = 'Active' FOR UPDATE`,
      [profileId]
    );

    if (profileResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "The selected profile does not exist." });
    }

    const profile = profileResult.rows[0];
    const passwordHash = await bcrypt.hash(password, 12);
    const insertResult = await client.query(
      `INSERT INTO app_users (email, password_hash, role, full_name, student_id, lecturer_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id::int AS id, email, role, full_name AS "fullName", status`,
      [profile.email.toLowerCase(), passwordHash, role, profile.fullName,
        role === "student" ? profileId : null,
        role === "lecturer" ? profileId : null]
    );

    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'user', $2, 'user.account_created', $3::jsonb, 'Admin provisioned a learner or lecturer account.')`,
      [req.user.id, insertResult.rows[0].id, JSON.stringify({
        email: insertResult.rows[0].email,
        role,
        linkedProfileId: profileId,
      })]
    );

    await client.query("COMMIT");
    res.status(201).json({ user: insertResult.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") {
      return res.status(409).json({ message: "An account already exists for this email or profile." });
    }
    console.error("User account creation failed:", error.message);
    res.status(500).json({ message: "Could not create the account." });
  } finally {
    client.release();
  }
});

router.patch("/:id/status", async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "User ID must be a positive number." });
  }

  if (!["Active", "Inactive"].includes(status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive." });
  }

  if (id === req.user.id) {
    return res.status(400).json({ message: "You cannot deactivate your own account." });
  }

  try {
    const result = await pool.query(
      `UPDATE app_users SET status = $1, updated_at = NOW()
       WHERE id = $2 RETURNING id::int AS id, email, role, full_name AS "fullName", status`,
      [status, id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "User account not found." });
    }

    await pool.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'user', $2, 'user.status_changed', $3::jsonb, 'Admin changed account status.')`,
      [req.user.id, id, JSON.stringify({ status })]
    );

    res.status(200).json({ user: result.rows[0] });
  } catch (error) {
    console.error("User status update failed:", error.message);
    res.status(500).json({ message: "Could not update the account." });
  }
});

function httpError(status, message) {
  return Object.assign(new Error(message), { httpStatus: status });
}

// The newest profile of a kind this account held before (kept Inactive after
// an earlier role change), so a returning Student or Lecturer keeps one record.
async function formerProfileId(client, userId, kind) {
  const column = kind === "student" ? "from_student_id" : "from_lecturer_id";
  const result = await client.query(
    `SELECT ${column} AS id FROM account_role_changes
     WHERE user_id = $1 AND ${column} IS NOT NULL
     ORDER BY changed_at DESC, id DESC LIMIT 1`,
    [userId]
  );
  return result.rows[0]?.id ?? null;
}

async function attachStudent(client, account, plan) {
  const group = await client.query(
    "SELECT id FROM groups WHERE UPPER(group_code) = $1 AND status = 'Active'",
    [plan.groupCode]
  );
  if (group.rowCount === 0) throw httpError(400, "The selected group does not exist or is inactive.");
  const groupId = group.rows[0].id;

  const formerId = await formerProfileId(client, account.id, "student");
  if (formerId) {
    const updated = await client.query(
      `UPDATE students
       SET status = 'Active', group_id = $2, full_name = $3, email = $4,
           student_code = COALESCE($5, student_code), updated_at = NOW()
       WHERE id = $1
       RETURNING id`,
      [formerId, groupId, account.fullName, account.email, plan.studentCode]
    );
    if (updated.rowCount) return updated.rows[0].id;
  }

  if (!plan.studentCode) throw httpError(400, "Enter a Student code for the new Student record.");
  const created = await client.query(
    `INSERT INTO students (full_name, student_code, group_id, email)
     VALUES ($1, $2, $3, $4) RETURNING id`,
    [account.fullName, plan.studentCode, groupId, account.email]
  );
  return created.rows[0].id;
}

async function attachLecturer(client, account) {
  const formerId = await formerProfileId(client, account.id, "lecturer");
  if (formerId) {
    const updated = await client.query(
      `UPDATE lecturers SET status = 'Active', full_name = $2, email = $3, updated_at = NOW()
       WHERE id = $1 RETURNING id`,
      [formerId, account.fullName, account.email]
    );
    if (updated.rowCount) return updated.rows[0].id;
  }

  // Reuse a Lecturer record with the same email when no login owns it yet.
  const existing = await client.query(
    `SELECT lecturers.id, app_users.id AS "ownerId"
     FROM lecturers
     LEFT JOIN app_users ON app_users.lecturer_id = lecturers.id
     WHERE LOWER(lecturers.email) = LOWER($1)
     FOR UPDATE OF lecturers`,
    [account.email]
  );
  if (existing.rowCount) {
    if (existing.rows[0].ownerId) throw httpError(409, "A Lecturer record with this email belongs to another login.");
    await client.query("UPDATE lecturers SET status = 'Active', updated_at = NOW() WHERE id = $1", [existing.rows[0].id]);
    return existing.rows[0].id;
  }

  const created = await client.query(
    "INSERT INTO lecturers (full_name, email) VALUES ($1, $2) RETURNING id",
    [account.fullName, account.email]
  );
  return created.rows[0].id;
}

// POST /api/users/:id/role — Admin moves an account to another role.
// Student/Lecturer profiles are retired (Inactive), never deleted, so the
// attendance history stays readable through GET /api/users/:id/history.
router.post("/:id/role", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "User ID must be a positive number." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query(
      `SELECT id::int AS id, full_name AS "fullName", email, role, status,
              student_id AS "studentId", lecturer_id AS "lecturerId"
       FROM app_users WHERE id = $1 FOR UPDATE`,
      [id]
    );
    if (found.rowCount === 0) throw httpError(404, "User account not found.");
    const account = found.rows[0];

    const decision = planRoleChange({ actorId: req.user.id, account, body: req.body });
    if (decision.error) throw httpError(decision.status, decision.error);
    const plan = decision.plan;

    if (plan.requiresPasswordConfirmation) {
      const actor = await client.query("SELECT password_hash FROM app_users WHERE id = $1", [req.user.id]);
      const valid = actor.rowCount > 0 && await bcrypt.compare(req.body.currentPassword, actor.rows[0].password_hash);
      if (!valid) throw httpError(403, "Your password is incorrect. The Admin role was not granted.");
    }

    if (plan.leavesAdminRole) {
      const admins = await client.query(
        "SELECT id FROM app_users WHERE role = 'admin' AND status = 'Active' ORDER BY id FOR UPDATE"
      );
      if (admins.rowCount <= 1) throw httpError(409, "The last active Admin account cannot change role.");
    }

    if (plan.retireLecturer) {
      const assigned = await client.query(
        "SELECT STRING_AGG(group_code, ', ' ORDER BY group_code) AS groups FROM groups WHERE lecturer_id = $1",
        [account.lecturerId]
      );
      if (assigned.rows[0].groups) {
        throw httpError(409, `Reassign this Lecturer's groups first: ${assigned.rows[0].groups}.`);
      }
      const live = await client.query(
        "SELECT 1 FROM attendance_sessions WHERE lecturer_id = $1 AND status = 'Live' LIMIT 1",
        [account.lecturerId]
      );
      if (live.rowCount) throw httpError(409, "Close this Lecturer's live session before changing the role.");
      await client.query("UPDATE lecturers SET status = 'Inactive', updated_at = NOW() WHERE id = $1", [account.lecturerId]);
    }
    if (plan.retireStudent) {
      await client.query("UPDATE students SET status = 'Inactive', updated_at = NOW() WHERE id = $1", [account.studentId]);
    }

    // Detach first so a returning profile can be attached in the same change.
    await client.query(
      "UPDATE app_users SET student_id = NULL, lecturer_id = NULL, role = 'staff' WHERE id = $1",
      [id]
    );
    const toStudentId = plan.attach === "student" ? await attachStudent(client, account, plan) : null;
    const toLecturerId = plan.attach === "lecturer" ? await attachLecturer(client, account) : null;

    const updated = await client.query(
      `UPDATE app_users SET role = $1, student_id = $2, lecturer_id = $3, updated_at = NOW()
       WHERE id = $4
       RETURNING id::int AS id, email, role, full_name AS "fullName", status`,
      [plan.toRole, toStudentId, toLecturerId, id]
    );

    await client.query(
      `INSERT INTO account_role_changes
         (user_id, from_role, to_role, from_student_id, from_lecturer_id, to_student_id, to_lecturer_id, reason, changed_by)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)`,
      [id, plan.fromRole, plan.toRole, account.studentId, account.lecturerId, toStudentId, toLecturerId, plan.reason, req.user.id]
    );
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'user', $2, 'user.role_changed', $3::jsonb, $4::jsonb, $5)`,
      [
        req.user.id, id,
        JSON.stringify({ role: plan.fromRole, studentId: account.studentId, lecturerId: account.lecturerId }),
        JSON.stringify({ role: plan.toRole, studentId: toStudentId, lecturerId: toLecturerId }),
        plan.reason,
      ]
    );
    await client.query("COMMIT");
    res.status(200).json({ user: updated.rows[0] });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    if (error.httpStatus) return res.status(error.httpStatus).json({ message: error.message });
    if (error.code === "23505") {
      return res.status(409).json({ message: "This email or Student code is already used by another record." });
    }
    console.error("Role change failed:", error.message);
    res.status(500).json({ message: "Could not change the role." });
  } finally {
    client.release();
  }
});

// GET /api/users/:id/history — role changes and attendance of an account,
// including attendance recorded under former Student profiles.
router.get("/:id/history", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "User ID must be a positive number." });
  }

  try {
    const accountResult = await pool.query(
      `SELECT id::int AS id, full_name AS "fullName", email, role, status, student_id
       FROM app_users WHERE id = $1`,
      [id]
    );
    if (accountResult.rowCount === 0) return res.status(404).json({ message: "User account not found." });
    const { student_id: currentStudentId, ...account } = accountResult.rows[0];

    const roleChanges = await pool.query(
      `SELECT changes.id::int AS id, changes.from_role AS "fromRole", changes.to_role AS "toRole",
              changes.reason, changes.changed_at AS "changedAt", actor.full_name AS "changedBy"
       FROM account_role_changes AS changes
       LEFT JOIN app_users AS actor ON actor.id = changes.changed_by
       WHERE changes.user_id = $1
       ORDER BY changes.changed_at DESC, changes.id DESC`,
      [id]
    );

    const attendance = await pool.query(
      `WITH student_profiles AS (
         SELECT $2::bigint AS student_id WHERE $2::bigint IS NOT NULL
         UNION SELECT from_student_id FROM account_role_changes WHERE user_id = $1 AND from_student_id IS NOT NULL
         UNION SELECT to_student_id FROM account_role_changes WHERE user_id = $1 AND to_student_id IS NOT NULL
       )
       SELECT * FROM (
         SELECT 'student'::text AS "asRole", sessions.title, groups.group_code AS "groupCode",
                sessions.starts_at AS "startsAt", records.status, records.checked_in_at AS "checkedInAt", records.source
         FROM attendance_records AS records
         JOIN student_profiles ON student_profiles.student_id = records.student_id
         JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
         JOIN groups ON groups.id = sessions.group_id
         UNION ALL
         SELECT checkins.participant_role, sessions.title, groups.group_code,
                sessions.starts_at, checkins.status, checkins.checked_in_at, checkins.source
         FROM attendance_session_checkins AS checkins
         JOIN attendance_sessions AS sessions ON sessions.id = checkins.session_id
         JOIN groups ON groups.id = sessions.group_id
         WHERE checkins.user_id = $1
       ) AS history
       ORDER BY "startsAt" DESC
       LIMIT 300`,
      [id, currentStudentId]
    );

    res.status(200).json({ account, roleChanges: roleChanges.rows, attendance: attendance.rows, limit: 300 });
  } catch (error) {
    console.error("User history failed:", error.message);
    res.status(500).json({ message: "Could not load the account history." });
  }
});

module.exports = router;
