const express = require("express");
const path = require("path");
const studentRoutes = require("./src/routes/studentRoutes");
const groupRoutes = require("./src/routes/groupRoutes");
const lecturerRoutes = require("./src/routes/lecturerRoutes");

const app = express();
const PORT = 3000;

// Read JSON data sent by the frontend or Postman.
app.use(express.json());

// REST API for student records.
app.use("/api/students", studentRoutes);
app.use("/api/groups", groupRoutes);
app.use("/api/lecturers", lecturerRoutes);

// Serve the Smart Check-in website from the public folder.
app.use(express.static(path.join(__dirname, "public")));

// Return a clear message when an API route does not exist.
app.use((req, res) => {
  res.status(404).json({ message: "Route not found." });
});

app.listen(PORT, () => {
  console.log(`Smart Check-in is running: http://localhost:${PORT}`);
  console.log(`Students API: http://localhost:${PORT}/api/students`);
  console.log(`Groups API: http://localhost:${PORT}/api/groups`);
  console.log(`Lecturers API: http://localhost:${PORT}/api/lecturers`);
});
