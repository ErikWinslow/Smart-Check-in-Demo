require("dotenv").config();

const fs = require("fs");
const path = require("path");
const pool = require("../src/db/pool");

async function setupDatabase() {
  const schemaPath = path.join(__dirname, "../db/schema.sql");
  const timedBreakMigrationPath = path.join(__dirname, "../db/migrations/20261202_timed_break_notifications.sql");
  const adminMigrationPath = path.join(__dirname, "../db/migrations/20261203_admin_command_center.sql");
  const seedPath = path.join(__dirname, "../db/seed.sql");

  try {
    const schema = fs.readFileSync(schemaPath, "utf8");
    const timedBreakMigration = fs.readFileSync(timedBreakMigrationPath, "utf8");
    const adminMigration = fs.readFileSync(adminMigrationPath, "utf8");
    const seed = fs.readFileSync(seedPath, "utf8");

    console.log("Creating Smart Check-in tables...");
    await pool.query(schema);

    console.log("Applying timed break and notification migration...");
    await pool.query(timedBreakMigration);

    console.log("Applying Admin Command Center roles and access migration...");
    await pool.query(adminMigration);

    console.log("Adding starter records...");
    await pool.query(seed);

    console.log("Database setup completed successfully.");
  } catch (error) {
    console.error("Database setup failed:", error.message);
    process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

setupDatabase();
