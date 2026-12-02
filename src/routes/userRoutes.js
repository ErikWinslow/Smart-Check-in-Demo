const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db/pool");
const { requireAuth, requirePermission } = require("../middleware/auth");

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MANAGER_ROLES = ["super_admin", "admin", "operator"];
router.use(requireAuth);

router.get("/", requirePermission("users:read"), async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT app_users.id::int AS id, app_users.email, app_users.role,
              app_users.full_name AS "fullName", app_users.status, app_users.created_at AS "createdAt",
              students.id::int AS "studentId", students.student_code AS "studentCode",
              COALESCE(student_group.group_code, '—') AS "groupCode"
       FROM app_users
       LEFT JOIN students ON students.id = app_users.student_id
       LEFT JOIN groups AS student_group ON student_group.id = students.group_id
       WHERE app_users.role <> 'lecturer'
       ORDER BY app_users.created_at DESC`
    );
    res.status(200).json(result.rows);
  } catch (error) {
    console.error("User list failed:", error.message);
    res.status(500).json({ message: "Could not load user accounts." });
  }
});

router.post("/", requirePermission("users:manage"), async (req, res) => {
  const { role, studentId, fullName, email, password } = req.body || {};
  if (!["student", ...MANAGER_ROLES].includes(role)) {
    return res.status(400).json({ message: "Choose Student, Operator, Admin or Super Admin." });
  }
  if (["super_admin", "admin"].includes(role) && req.user.role !== "super_admin") {
    return res.status(403).json({ message: "Only a Super Admin can create Admin or Super Admin accounts." });
  }
  if (typeof password !== "string" || password.length < 12) {
    return res.status(400).json({ message: "Initial password must contain at least 12 characters." });
  }

  let accountName = typeof fullName === "string" ? fullName.trim() : "";
  let accountEmail = typeof email === "string" ? email.trim().toLowerCase() : "";
  let linkedStudentId = null;

  if (role === "student") {
    const id = Number(studentId);
    if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ message: "Choose a valid group roster record." });
    try {
      const result = await pool.query(
        'SELECT id, full_name AS "fullName", email FROM students WHERE id = $1 AND status = \'Active\'',
        [id]
      );
      if (!result.rowCount) return res.status(404).json({ message: "Active group member not found." });
      accountName = result.rows[0].fullName;
      accountEmail = result.rows[0].email.toLowerCase();
      linkedStudentId = id;
    } catch (error) {
      console.error("Student account lookup failed:", error.message);
      return res.status(500).json({ message: "Could not validate the group member." });
    }
  } else if (!accountName || accountName.length > 120 || !emailPattern.test(accountEmail)) {
    return res.status(400).json({ message: "A valid account name and email are required." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    if (linkedStudentId) {
      const lock = await client.query("SELECT id FROM students WHERE id = $1 AND status = 'Active' FOR UPDATE", [linkedStudentId]);
      if (!lock.rowCount) { await client.query("ROLLBACK"); return res.status(404).json({ message: "Active group member not found." }); }
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const inserted = await client.query(
      `INSERT INTO app_users (email, password_hash, role, full_name, student_id)
       VALUES ($1, $2, $3, $4, $5)
       RETURNING id::int AS id, email, role, full_name AS "fullName", status`,
      [accountEmail, passwordHash, role, accountName, linkedStudentId]
    );
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'user', $2, 'user.account_created', $3::jsonb, $4)`,
      [req.user.id, inserted.rows[0].id,
        JSON.stringify({ email: accountEmail, role, linkedStudentId }),
        `Account created by ${req.user.role}.`]
    );
    await client.query("COMMIT");
    res.status(201).json({ user: inserted.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    if (error.code === "23505") return res.status(409).json({ message: "An account already exists for this email or group member." });
    console.error("User account creation failed:", error.message);
    res.status(500).json({ message: "Could not create the account." });
  } finally { client.release(); }
});

router.patch("/:id/status", requirePermission("users:manage"), async (req, res) => {
  const id = Number(req.params.id);
  const { status } = req.body || {};
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ message: "User ID must be a positive number." });
  if (!["Active", "Inactive"].includes(status)) return res.status(400).json({ message: "Status must be Active or Inactive." });
  if (id === req.user.id) return res.status(400).json({ message: "You cannot deactivate your own account." });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentResult = await client.query("SELECT id, role, status FROM app_users WHERE id = $1 FOR UPDATE", [id]);
    if (!currentResult.rowCount) { await client.query("ROLLBACK"); return res.status(404).json({ message: "User account not found." }); }
    const current = currentResult.rows[0];
    if (req.user.role !== "super_admin" && ["super_admin", "admin"].includes(current.role)) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "Only a Super Admin can change Admin-level access." });
    }
    if (current.role === "super_admin" && status === "Inactive") {
      const count = await client.query("SELECT COUNT(*)::int AS total FROM app_users WHERE role = 'super_admin' AND status = 'Active'");
      if (count.rows[0].total <= 1) { await client.query("ROLLBACK"); return res.status(409).json({ message: "The last active Super Admin cannot be deactivated." }); }
    }
    const updated = await client.query(
      `UPDATE app_users SET status = $1, updated_at = NOW()
       WHERE id = $2 RETURNING id::int AS id, email, role, full_name AS "fullName", status`,
      [status, id]
    );
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'user', $2, 'user.status_changed', $3::jsonb, $4::jsonb, 'Account access changed from the Admin Command Center.')`,
      [req.user.id, id, JSON.stringify({ status: current.status }), JSON.stringify({ status })]
    );
    await client.query("COMMIT");
    res.status(200).json({ user: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("User status update failed:", error.message);
    res.status(500).json({ message: "Could not update the account." });
  } finally { client.release(); }
});

router.patch("/:id/role", requirePermission("rbac:manage"), async (req, res) => {
  const id = Number(req.params.id);
  const role = req.body?.role;
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ message: "User ID must be a positive number." });
  if (!MANAGER_ROLES.includes(role)) return res.status(400).json({ message: "The selected role is not assignable." });
  if (id === req.user.id && role !== "super_admin") return res.status(400).json({ message: "You cannot remove your own Super Admin access." });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentResult = await client.query("SELECT id, role FROM app_users WHERE id = $1 FOR UPDATE", [id]);
    if (!currentResult.rowCount) { await client.query("ROLLBACK"); return res.status(404).json({ message: "User account not found." }); }
    const current = currentResult.rows[0];
    if (["student", "lecturer"].includes(current.role)) { await client.query("ROLLBACK"); return res.status(409).json({ message: "A check-in identity cannot be converted into an admin role." }); }
    if (current.role === "super_admin" && role !== "super_admin") {
      const count = await client.query("SELECT COUNT(*)::int AS total FROM app_users WHERE role = 'super_admin' AND status = 'Active'");
      if (count.rows[0].total <= 1) { await client.query("ROLLBACK"); return res.status(409).json({ message: "The last active Super Admin cannot be demoted." }); }
    }
    const updated = await client.query(
      `UPDATE app_users SET role = $1, updated_at = NOW()
       WHERE id = $2 RETURNING id::int AS id, email, role, full_name AS "fullName", status`,
      [role, id]
    );
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'user', $2, 'rbac.role_changed', $3::jsonb, $4::jsonb, 'Super Admin changed role in RBAC management.')`,
      [req.user.id, id, JSON.stringify({ role: current.role }), JSON.stringify({ role })]
    );
    await client.query("COMMIT");
    res.status(200).json({ user: updated.rows[0] });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Role update failed:", error.message);
    res.status(500).json({ message: "Could not update the user role." });
  } finally { client.release(); }
});

router.delete("/:id", requirePermission("rbac:manage"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) return res.status(400).json({ message: "User ID must be a positive number." });
  if (id === req.user.id) return res.status(400).json({ message: "You cannot delete your own account." });

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentResult = await client.query("SELECT id, role, email FROM app_users WHERE id = $1 FOR UPDATE", [id]);
    if (!currentResult.rowCount) { await client.query("ROLLBACK"); return res.status(404).json({ message: "User account not found." }); }
    const current = currentResult.rows[0];
    if (current.role === "super_admin") {
      const count = await client.query("SELECT COUNT(*)::int AS total FROM app_users WHERE role = 'super_admin' AND status = 'Active'");
      if (count.rows[0].total <= 1) { await client.query("ROLLBACK"); return res.status(409).json({ message: "The last active Super Admin cannot be deleted." }); }
    }
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, reason)
       VALUES ($1, 'user', $2, 'user.account_deleted', $3::jsonb, 'Super Admin deleted the account.')`,
      [req.user.id, id, JSON.stringify({ email: current.email, role: current.role })]
    );
    await client.query("DELETE FROM app_users WHERE id = $1", [id]);
    await client.query("COMMIT");
    res.status(200).json({ message: "Account deleted." });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("User deletion failed:", error.message);
    res.status(500).json({ message: "Could not delete the account." });
  } finally { client.release(); }
});

module.exports = router;
