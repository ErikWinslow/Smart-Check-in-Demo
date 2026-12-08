require("dotenv").config();

const express = require("express");
const path = require("path");
const session = require("express-session");
const connectPgSimple = require("connect-pg-simple");
const rateLimit = require("express-rate-limit");

const pool = require("./src/db/pool");
const studentRoutes = require("./src/routes/studentRoutes");
const groupRoutes = require("./src/routes/groupRoutes");
const groupAttendanceRoutes = require("./src/routes/groupAttendanceRoutes");
const lecturerRoutes = require("./src/routes/lecturerRoutes");
const authRoutes = require("./src/routes/authRoutes");
const profileRoutes = require("./src/routes/profileRoutes");
const userRoutes = require("./src/routes/userRoutes");
const adminAccountRoutes = require("./src/routes/adminAccountRoutes");
const adminAttendanceRoutes = require("./src/routes/adminAttendanceRoutes");
const attendanceRoutes = require("./src/routes/attendanceRoutes");
const attendanceFinalizationRoutes = require("./src/routes/attendanceFinalizationRoutes");
const roomRoutes = require("./src/routes/roomRoutes");

const roomAttendanceRoutes = require("./src/routes/roomAttendanceRoutes");
const performanceRoutes = require("./src/routes/performanceRoutes");
const reportRoutes = require("./src/routes/reportRoutes");
const auditRoutes = require("./src/routes/auditRoutes");
const analyticsRoutes = require("./src/routes/analyticsRoutes");
const courseRoutes = require("./src/routes/courseRoutes");
const { requireAuth } = require("./src/middleware/auth");

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const isProduction = process.env.NODE_ENV === "production";
const sessionSecret = process.env.SESSION_SECRET ||
  (isProduction ? "" : "local-smart-checkin-session-secret-change-before-deploy");

if (!sessionSecret) {
  throw new Error("SESSION_SECRET is required when NODE_ENV=production.");
}

if (isProduction) {
  app.set("trust proxy", 1);
}

app.disable("x-powered-by");
app.use(express.json({ limit: "20kb" }));

// Server-side sessions are persisted in PostgreSQL, not process memory.
const PgSessionStore = connectPgSimple(session);
app.use(session({
  name: "smartcheckin.sid",
  store: new PgSessionStore({
    pool,
    tableName: "user_sessions",
    createTableIfMissing: false,
    pruneSessionInterval: 15 * 60,
  }),
  secret: sessionSecret,
  resave: false,
  saveUninitialized: false,
  rolling: true,
  cookie: {
    httpOnly: true,
    sameSite: "lax",
    secure: isProduction,
    maxAge: 8 * 60 * 60 * 1000,
  },
}));

const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 5,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many sign-in attempts. Try again in 15 minutes." },
});

// Health check remains public so hosting platforms can monitor the service.
app.get("/api/health", async (_req, res) => {
  try {
    await pool.query("SELECT 1");
    res.status(200).json({ status: "ok", database: "connected" });
  } catch (error) {
    console.error("Health check failed:", error.message);
    res.status(503).json({ status: "error", database: "unavailable" });
  }
});

// Authentication and personal profile endpoints.
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/profile", profileRoutes);
app.use("/api/users", userRoutes);
app.use("/api/admin/accounts", adminAccountRoutes);
app.use("/api/admin/attendance", adminAttendanceRoutes);

// Protected Academy API. Route modules enforce role permissions and data scope.
app.use("/api/students", requireAuth, studentRoutes);
app.use("/api/groups", requireAuth, groupRoutes);
app.use("/api/group-attendance", requireAuth, groupAttendanceRoutes);
app.use("/api/courses", requireAuth, courseRoutes);
app.use("/api/lecturers", requireAuth, lecturerRoutes);
app.use("/api/attendance/sessions", requireAuth, attendanceFinalizationRoutes);
app.use("/api/attendance", requireAuth, attendanceRoutes);
app.use("/api/rooms", requireAuth, roomRoutes);
app.use("/api/room-attendance", requireAuth, roomAttendanceRoutes);
app.use("/api/performance", requireAuth, performanceRoutes);
app.use("/api/reports", requireAuth, reportRoutes);
app.use("/api/audit", requireAuth, auditRoutes);
app.use("/api/analytics", requireAuth, analyticsRoutes);

// Serve the application and uploaded profile images.
app.use(express.static(path.join(__dirname, "public")));

app.use((req, res) => {
  res.status(404).json({ message: "Route not found." });
});

app.use((error, _req, res, _next) => {
  if (error instanceof SyntaxError && error.status === 400 && "body" in error) {
    return res.status(400).json({ message: "Request body contains invalid JSON." });
  }

  console.error("Unhandled server error:", error);
  res.status(500).json({ message: "Internal server error." });
});

async function startServer() {
  await pool.query("SELECT 1");

  app.listen(PORT, "0.0.0.0" , () => {
    console.log(`Smart Check-In is running: http://localhost:${PORT}`);
    console.log(`Database: connected to ${process.env.DB_NAME || process.env.PGDATABASE || "smart_checkin"}`);
    console.log(`Health check: http://localhost:${PORT}/api/health`);
  });

  // Optional local HTTPS so phones on the LAN can open the camera scanner
  // (browsers only allow getUserMedia on secure origins). See `npm run dev:cert`.
  const { HTTPS_KEY_FILE, HTTPS_CERT_FILE } = process.env;
  if (HTTPS_KEY_FILE && HTTPS_CERT_FILE) {
    const fs = require("fs");
    const https = require("https");
    const httpsPort = Number(process.env.HTTPS_PORT) || 3443;
    https.createServer({
      key: fs.readFileSync(HTTPS_KEY_FILE),
      cert: fs.readFileSync(HTTPS_CERT_FILE),
    }, app).listen(httpsPort, "0.0.0.0", () => {
      console.log(`HTTPS (local network): https://<this-computer-ip>:${httpsPort}`);
    });
  }
}

startServer().catch((error) => {
  console.error("Could not start Smart Check-In:", error.message);
  console.error("Check PostgreSQL, .env, and run npm run db:setup.");
  process.exit(1);
});
