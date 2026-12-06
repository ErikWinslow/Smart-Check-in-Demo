const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db/pool");
const { requireAuth, requireRoles } = require("../middleware/auth");

const router = express.Router();
const MANAGEABLE_ROLES = ["admin", "administration", "staff"];
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

router.use(requireAuth, requireRoles("admin"));

function safeAccount(row) {
  return {
    id: row.id,
    fullName: row.fullName,
    email: row.email,
    role: row.role,
    status: row.status,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
  };
}

function validateIdentity(body) {
  const fullName = typeof body.fullName === "string" ? body.fullName.trim() : "";
  const email = typeof body.email === "string" ? body.email.trim().toLowerCase() : "";
  const role = typeof body.role === "string" ? body.role.trim().toLowerCase() : "";

  if (!fullName || fullName.length > 120) {
    return { error: "Full name must contain 1–120 characters." };
  }
  if (!emailPattern.test(email) || email.length > 254) {
    return { error: "Enter a valid email address." };
  }
  if (!MANAGEABLE_ROLES.includes(role)) {
    return { error: "Only Admin, Administration and Staff accounts can be managed here." };
  }

  return { fullName, email, role };
}

async function lockActiveAdmins(client) {
  const result = await client.query(
    "SELECT id FROM app_users WHERE role = 'admin' AND status = 'Active' ORDER BY id FOR UPDATE"
  );
  return result.rowCount;
}

router.get("/", async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id::int AS id, full_name AS "fullName", email, role, status,
              created_at AS "createdAt", updated_at AS "updatedAt"
       FROM app_users
       WHERE role = ANY($1::varchar[])
       ORDER BY CASE role WHEN 'admin' THEN 1 WHEN 'administration' THEN 2 ELSE 3 END,
                LOWER(full_name)`,
      [MANAGEABLE_ROLES]
    );
    res.status(200).json({ accounts: result.rows.map(safeAccount) });
  } catch (error) {
    console.error("Admin account list failed:", error.message);
    res.status(500).json({ message: "Could not load team accounts." });
  }
});

router.get("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Account ID must be a positive number." });
  }

  try {
    const result = await pool.query(
      `SELECT id::int AS id, full_name AS "fullName", email, role, status,
              created_at AS "createdAt", updated_at AS "updatedAt"
       FROM app_users
       WHERE id = $1 AND role = ANY($2::varchar[])`,
      [id, MANAGEABLE_ROLES]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: "Team account not found." });
    res.status(200).json({ account: safeAccount(result.rows[0]) });
  } catch (error) {
    console.error("Admin account lookup failed:", error.message);
    res.status(500).json({ message: "Could not load the team account." });
  }
});

router.post("/", async (req, res) => {
  const identity = validateIdentity(req.body || {});
  if (identity.error) return res.status(400).json({ message: identity.error });

  const password = req.body?.password;
  if (typeof password !== "string" || password.length < 12) {
    return res.status(400).json({ message: "Password must contain at least 12 characters." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const passwordHash = await bcrypt.hash(password, 12);
    const inserted = await client.query(
      `INSERT INTO app_users (full_name, email, role, password_hash)
       VALUES ($1, $2, $3, $4)
       RETURNING id::int AS id, full_name AS "fullName", email, role, status,
                 created_at AS "createdAt", updated_at AS "updatedAt"`,
      [identity.fullName, identity.email, identity.role, passwordHash]
    );
    const account = inserted.rows[0];

    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'user', $2, 'user.created', $3::jsonb, 'Admin created a team account.')`,
      [req.user.id, account.id, JSON.stringify(safeAccount(account))]
    );

    await client.query("COMMIT");
    res.status(201).json({ account: safeAccount(account) });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    if (error.code === "23505") {
      return res.status(409).json({ message: "An account with this email already exists." });
    }
    console.error("Admin account creation failed:", error.message);
    res.status(500).json({ message: "Could not create the team account." });
  } finally {
    client.release();
  }
});

router.patch("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Account ID must be a positive number." });
  }

  const changes = req.body && typeof req.body === "object" && !Array.isArray(req.body)
    ? { ...req.body }
    : {};
  const allowed = ["fullName", "email", "role", "status", "password"];
  const fields = Object.keys(changes);
  if (!fields.length || fields.some((field) => !allowed.includes(field))) {
    return res.status(400).json({ message: "Send valid account fields to update." });
  }

  if (changes.fullName !== undefined &&
      (typeof changes.fullName !== "string" || !changes.fullName.trim() || changes.fullName.trim().length > 120)) {
    return res.status(400).json({ message: "Full name must contain 1–120 characters." });
  }
  if (changes.email !== undefined) {
    if (typeof changes.email !== "string" || !emailPattern.test(changes.email.trim()) || changes.email.trim().length > 254) {
      return res.status(400).json({ message: "Enter a valid email address." });
    }
    changes.email = changes.email.trim().toLowerCase();
  }
  if (changes.role !== undefined &&
      (typeof changes.role !== "string" || !MANAGEABLE_ROLES.includes(changes.role.trim().toLowerCase()))) {
    return res.status(400).json({ message: "Only Admin, Administration and Staff roles can be assigned here." });
  }
  if (id === req.user.id &&
      ((changes.role !== undefined && changes.role.trim().toLowerCase() !== "admin") || changes.status === "Inactive")) {
    return res.status(400).json({ message: "You cannot demote or deactivate your own Admin account." });
  }
  if (changes.status !== undefined && !["Active", "Inactive"].includes(changes.status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive." });
  }
  if (changes.password !== undefined &&
      (typeof changes.password !== "string" || changes.password.length < 12)) {
    return res.status(400).json({ message: "New password must contain at least 12 characters." });
  }
  if (changes.fullName !== undefined) changes.fullName = changes.fullName.trim();
  if (changes.role !== undefined) changes.role = changes.role.trim().toLowerCase();

  const columns = { fullName: "full_name", email: "email", role: "role", status: "status" };
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentResult = await client.query(
      `SELECT id::int AS id, full_name AS "fullName", email, role, status,
              created_at AS "createdAt", updated_at AS "updatedAt"
       FROM app_users WHERE id = $1 AND role = ANY($2::varchar[]) FOR UPDATE`,
      [id, MANAGEABLE_ROLES]
    );
    if (currentResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Team account not found." });
    }

    const before = currentResult.rows[0];
    const nextRole = changes.role ?? before.role;
    const nextStatus = changes.status ?? before.status;
    if (before.role === "admin" && before.status === "Active" &&
        (nextRole !== "admin" || nextStatus !== "Active")) {
      const activeAdminCount = await lockActiveAdmins(client);
      if (activeAdminCount <= 1) {
        await client.query("ROLLBACK");
        return res.status(409).json({ message: "The last active Admin account cannot be demoted or deactivated." });
      }
    }

    const assignments = [];
    const values = [];
    for (const field of fields) {
      if (field === "password") continue;
      values.push(changes[field]);
      assignments.push(`${columns[field]} = $${values.length}`);
    }
    if (changes.password !== undefined) {
      values.push(await bcrypt.hash(changes.password, 12));
      assignments.push(`password_hash = $${values.length}`);
    }
    if (!assignments.length) {
      await client.query("ROLLBACK");
      return res.status(400).json({ message: "No account fields were supplied." });
    }

    values.push(id);
    const updated = await client.query(
      `UPDATE app_users SET ${assignments.join(", ")}, updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING id::int AS id, full_name AS "fullName", email, role, status,
                 created_at AS "createdAt", updated_at AS "updatedAt"`,
      values
    );
    const account = updated.rows[0];

    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'user', $2, 'user.updated', $3::jsonb, $4::jsonb, 'Admin updated a team account.')`,
      [req.user.id, id, JSON.stringify(safeAccount(before)), JSON.stringify(safeAccount(account))]
    );
    await client.query("COMMIT");
    res.status(200).json({ account: safeAccount(account) });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    if (error.code === "23505") {
      return res.status(409).json({ message: "An account with this email already exists." });
    }
    console.error("Admin account update failed:", error.message);
    res.status(500).json({ message: "Could not update the team account." });
  } finally {
    client.release();
  }
});

router.delete("/:id", async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Account ID must be a positive number." });
  }
  if (id === req.user.id) {
    return res.status(400).json({ message: "You cannot delete your own account." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const currentResult = await client.query(
      `SELECT id::int AS id, full_name AS "fullName", email, role, status,
              created_at AS "createdAt", updated_at AS "updatedAt"
       FROM app_users WHERE id = $1 AND role = ANY($2::varchar[]) FOR UPDATE`,
      [id, MANAGEABLE_ROLES]
    );
    if (currentResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Team account not found." });
    }

    const account = currentResult.rows[0];
    if (account.role === "admin" && account.status === "Active") {
      const activeAdminCount = await lockActiveAdmins(client);
      if (activeAdminCount <= 1) {
        await client.query("ROLLBACK");
        return res.status(409).json({ message: "The last active Admin account cannot be deleted." });
      }
    }

    const attendance = await client.query(
      `SELECT ((SELECT COUNT(*) FROM room_attendance WHERE user_id = $1)
            + (SELECT COUNT(*) FROM attendance_session_checkins WHERE user_id = $1))::int AS count`,
      [id]
    );
    if (attendance.rows[0].count > 0) {
      await client.query("ROLLBACK");
      return res.status(409).json({
        message: "This account has attendance history and cannot be deleted. Set it to Inactive instead.",
      });
    }

    await client.query(
      "INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, reason) VALUES ($1, 'user', $2, 'user.deleted', $3::jsonb, 'Admin deleted a team account with no attendance history.')",
      [req.user.id, id, JSON.stringify(safeAccount(account))]
    );
    await client.query("DELETE FROM user_sessions WHERE sess->>'userId' = $1", [String(id)]);
    await client.query("DELETE FROM app_users WHERE id = $1", [id]);
    await client.query("COMMIT");

    res.status(200).json({ message: "Team account deleted.", account: safeAccount(account) });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("Admin account deletion failed:", error.message);
    res.status(500).json({ message: "Could not delete the team account." });
  } finally {
    client.release();
  }
});

module.exports = router;
