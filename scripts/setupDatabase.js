require("dotenv").config();

const fs = require("fs");
const path = require("path");
const pool = require("../src/db/pool");

async function setupDatabase() {
  const schemaPath = path.join(__dirname, "../db/schema.sql");
  const timedBreakMigrationPath = path.join(__dirname, "../db/migrations/20261202_timed_break_notifications.sql");
  const roomQrMigrationPath = path.join(__dirname, "../db/migrations/20261203_room_based_checkin.sql");
  const multiRoleSessionMigrationPath = path.join(__dirname, "../db/migrations/20261204_multi_role_session_checkin.sql");
  const groupQrMigrationPath = path.join(__dirname, "../db/migrations/20261205_group_qr_checkin_flow.sql");
  const seedPath = path.join(__dirname, "../db/seed.sql");

  try {
    const schema = fs.readFileSync(schemaPath, "utf8");
    const timedBreakMigration = fs.readFileSync(timedBreakMigrationPath, "utf8");
    const roomQrMigration = fs.readFileSync(roomQrMigrationPath, "utf8");
    const multiRoleSessionMigration = fs.readFileSync(multiRoleSessionMigrationPath, "utf8");
    const groupQrMigration = fs.readFileSync(groupQrMigrationPath, "utf8");
    const seed = fs.readFileSync(seedPath, "utf8");

    console.log("Creating Smart Check-in tables...");
    await pool.query(schema);

    console.log("Applying timed break and notification migration...");
    await pool.query(timedBreakMigration);

    console.log("Applying permanent room QR and attendance migration...");
    await pool.query(roomQrMigration);

    console.log("Applying multi-role session attendance migration...");
    await pool.query(multiRoleSessionMigration);

    console.log("Applying permanent group QR migration...");
    await pool.query(groupQrMigration);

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
