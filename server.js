require("dotenv").config();

const express = require("express");
const path = require("path");

const pool = require("./src/db/pool");
const studentRoutes = require("./src/routes/studentRoutes");
const groupRoutes = require("./src/routes/groupRoutes");
const lecturerRoutes = require("./src/routes/lecturerRoutes");

const app = express();
const PORT = Number(process.env.PORT) || 3000;

// Parse JSON request bodies.
app.use(express.json({ limit: "20kb" }));

// Health check: confirms that both the API and PostgreSQL are available.
app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({
      status: "ok",
      database: "connected",
    });
  } catch (error) {
    console.error("Health check failed:", error.message);
    res.status(503).json({
      status: "error",
      database: "unavailable",
    });
  }
});

// REST API routes.
app.use("/api/students", studentRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/lecturers", lecturerRoutes);

// Serve the existing Smart Check-in interface.
app.use(express.static(path.join(__dirname, "public")));

// Unknown routes return JSON.
app.use((req, res) => {
  res.status(404).json({ message: "Route not found." });
});

// Handle malformed JSON and unexpected Express errors.
app.use((error, req, res, next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ message: "Request body contains invalid JSON." });
  }

  console.error("Unhandled server error:", error);
  res.status(500).json({ message: "Internal server error." });
});

async function startServer() {
  // Do not report the application as started if PostgreSQL is unavailable.
  await pool.query("SELECT 1");

  app.listen(PORT, () => {
    console.log(`Smart Check-in is running: http://localhost:${PORT}`);
    console.log(`Database: connected to ${process.env.DB_NAME || process.env.PGDATABASE || "smart_checkin"}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
    console.log(`Students API: http://localhost:${PORT}/api/students`);
    console.log(`Groups API: http://localhost:${PORT}/api/groups`);
    console.log(`Lecturers API: http://localhost:${PORT}/api/lecturers`);
  });
}

startServer().catch((error) => {
  console.error("Could not start Smart Check-in:", error.message);
  console.error("Check PostgreSQL status and your .env settings.");
  process.exit(1);
});
