require("dotenv").config();

const pool = require("../src/db/pool");

async function main() {
  const email = String(process.argv[2] || "").trim().toLowerCase();
  const role = String(process.argv[3] || "").trim().toLowerCase();
  const allowedRoles = ["admin", "administration", "staff", "mentor", "intern"];

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw new Error("Usage: npm run account:role -- <email> <admin|administration|staff|mentor|intern>");
  }
  if (!allowedRoles.includes(role)) {
    throw new Error(`Role must be one of: ${allowedRoles.join(", ")}.`);
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const found = await client.query(
      `SELECT id::int AS id, email, full_name AS "fullName", role,
              student_id AS "studentId", lecturer_id AS "lecturerId"
       FROM app_users WHERE LOWER(email) = $1 FOR UPDATE`,
      [email]
    );
    if (found.rowCount === 0) {
      await client.query("ROLLBACK");
      throw new Error("Account not found.");
    }
    const account = found.rows[0];
    if (account.studentId || account.lecturerId) {
      await client.query("ROLLBACK");
      throw new Error("Linked Student and Lecturer accounts cannot be converted to an unlinked role.");
    }

    await client.query(
      "UPDATE app_users SET role = $1, updated_at = NOW() WHERE id = $2",
      [role, account.id]
    );
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'app_user', $2, 'account.role_changed', $3::jsonb, $4::jsonb,
               'Trusted operator changed an unlinked Academy account role.')`,
      [
        account.id,
        account.id,
        JSON.stringify({ email: account.email, role: account.role }),
        JSON.stringify({ email: account.email, role }),
      ]
    );
    await client.query("COMMIT");
    console.log("Account role updated:", { id: account.id, email: account.email, role });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    throw error;
  } finally {
    client.release();
  }
}

main()
  .catch((error) => {
    console.error("Could not change account role:", error.message);
    process.exitCode = 1;
  })
  .finally(() => pool.end());
