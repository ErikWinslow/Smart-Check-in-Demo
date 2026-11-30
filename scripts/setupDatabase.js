require("dotenv").config();

const fs = require("fs");
const path = require("path");
const pool = require("../src/db/pool");

async function setupDatabase() {
  const schemaPath = path.join(__dirname, "../db/schema.sql");
  const seedPath = path.join(__dirname, "../db/seed.sql");

  try {
    const schema = fs.readFileSync(schemaPath, "utf8");
    const seed = fs.readFileSync(seedPath, "utf8");

    console.log("Creating Smart Check-in tables...");
    await pool.query(schema);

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
