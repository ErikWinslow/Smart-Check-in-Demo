require("dotenv").config();

const readline = require("readline");
const bcrypt = require("bcryptjs");
const pool = require("../src/db/pool");

function ask(prompt, hidden = false) {
  return new Promise((resolve) => {
    const input = process.stdin;
    const output = process.stdout;
    output.write(prompt);
    let value = "";
    if (hidden && input.isTTY) {
      input.setRawMode(true);
      input.resume();
      const onData = (chunk) => {
        const char = chunk.toString("utf8");
        if (char === "\u0003") {
          input.setRawMode(false);
          input.pause();
          output.write("\n");
          process.exit(130);
        }
        if (char === "\r" || char === "\n") {
          input.setRawMode(false);
          input.pause();
          input.removeListener("data", onData);
          output.write("\n");
          resolve(value);
        } else if (char === "\u007f" || char === "\b") {
          value = value.slice(0, -1);
        } else if (char >= " ") {
          value += char;
        }
      };
      input.on("data", onData);
      return;
    }
    const rl = readline.createInterface({ input, output });
    rl.question("", (answer) => {
      rl.close();
      resolve(answer);
    });
  });
}

async function main() {
  try {
    const role = String(process.argv[2] || "").trim().toLowerCase();
    const profileId = Number(process.argv[3]);
    if (!["student", "lecturer"].includes(role)) {
      throw new Error("Usage: npm run account:link -- <student|lecturer> <profileId>");
    }
    if (!Number.isSafeInteger(profileId) || profileId <= 0) {
      throw new Error("A positive profile ID is required.");
    }

    const table = role === "student" ? "students" : "lecturers";
    const profileResult = await pool.query(
      `SELECT id, full_name AS "fullName", email
       FROM ${table} WHERE id = $1 AND status = 'Active'`,
      [profileId]
    );
    if (profileResult.rowCount === 0) {
      throw new Error(`Active ${role} profile not found.`);
    }
    const profile = profileResult.rows[0];
    const password = await ask(`Initial password for ${profile.email} (min. 12 characters): `, true);
    if (password.length < 12) throw new Error("Password must contain at least 12 characters.");

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO app_users (email, password_hash, role, full_name, student_id, lecturer_id)
       VALUES ($1, $2, $3, $4, $5, $6)
       RETURNING id::int AS id, email, role, full_name AS "fullName"`,
      [
        profile.email.toLowerCase(),
        passwordHash,
        role,
        profile.fullName,
        role === "student" ? profile.id : null,
        role === "lecturer" ? profile.id : null,
      ]
    );
    console.log(`${role} login linked to existing profile:`, result.rows[0]);
  } catch (error) {
    if (error.code === "23505") {
      console.error("A login account already exists for this email or linked profile.");
    } else {
      console.error("Could not link account:", error.message);
    }
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
