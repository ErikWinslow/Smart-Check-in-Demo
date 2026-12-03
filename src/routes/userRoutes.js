const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db/pool");
const { requireAuth, requirePermission } = require("../middleware/auth");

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

module.exports = router;
