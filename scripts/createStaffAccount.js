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
    const allowedRoles = ["admin", "administration", "staff", "mentor", "intern"];
    const role = String(process.argv[2] || "staff").trim().toLowerCase();
    if (!allowedRoles.includes(role)) {
      throw new Error(`Role must be one of: ${allowedRoles.join(", ")}.`);
    }

    const roleLabel = role.charAt(0).toUpperCase() + role.slice(1);
    const fullName = (await ask(`${roleLabel} full name: `)).trim();
    const email = (await ask(`${roleLabel} email: `)).trim().toLowerCase();
    const password = await ask("Password (min. 12 characters): ", true);

    if (!fullName || fullName.length > 120) throw new Error("Name must contain 1–120 characters.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Enter a valid email address.");
    if (password.length < 12) throw new Error("Password must contain at least 12 characters.");

    const passwordHash = await bcrypt.hash(password, 12);
    const result = await pool.query(
      `INSERT INTO app_users (email, password_hash, role, full_name)
       VALUES ($1, $2, $3, $4)
       RETURNING id::int AS id, email, role, full_name AS "fullName"`,
      [email, passwordHash, role, fullName]
    );

    console.log(`${role} account created:`, result.rows[0]);
  } catch (error) {
    if (error.code === "23505") {
      console.error("An account with this email already exists.");
    } else {
      console.error("Could not create Academy account:", error.message);
    }
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

main();
