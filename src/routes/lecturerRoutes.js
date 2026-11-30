const express = require("express");
const { lecturers, getNextLecturerId } = require("../data/lecturers");

const router = express.Router();

// GET /api/lecturers — return every lecturer.
router.get("/", (req, res) => {
  res.status(200).json(lecturers);
});

// GET /api/lecturers/1 — return one lecturer.
router.get("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: "Lecturer ID must be a positive number." });
  }

  const lecturer = lecturers.find((item) => item.id === id);

  if (!lecturer) {
    return res.status(404).json({ message: "Lecturer not found." });
  }

  res.status(200).json(lecturer);
});

// POST /api/lecturers — create a lecturer.
router.post("/", (req, res) => {
  const { name, email, groups } = req.body || {};

  if (typeof name !== "string" || name.trim() === "") {
    return res.status(400).json({ message: "Lecturer name is required." });
  }

  if (typeof email !== "string" || email.trim() === "") {
    return res.status(400).json({ message: "Email is required." });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ message: "Email format is invalid." });
  }

  if (groups !== undefined && typeof groups !== "string") {
    return res.status(400).json({ message: "Groups must be text." });
  }

  const emailAlreadyUsed = lecturers.some(
    (item) => item.email.toLowerCase() === email.trim().toLowerCase()
  );

  if (emailAlreadyUsed) {
    return res.status(409).json({ message: "This email is already assigned to a lecturer." });
  }

  const newLecturer = {
    id: getNextLecturerId(),
    name: name.trim(),
    email: email.trim().toLowerCase(),
    groups: groups && groups.trim() ? groups.trim() : "Unassigned",
    classes: 0,
    status: "Active",
  };

  lecturers.push(newLecturer);
  res.status(201).json(newLecturer);
});

// PATCH /api/lecturers/1 — update only the fields sent by the client.
router.patch("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: "Lecturer ID must be a positive number." });
  }

  const lecturer = lecturers.find((item) => item.id === id);

  if (!lecturer) {
    return res.status(404).json({ message: "Lecturer not found." });
  }

  const changes = req.body || {};
  const allowedFields = ["name", "email", "groups", "status"];
  const fieldsToUpdate = Object.keys(changes);

  if (fieldsToUpdate.length === 0) {
    return res.status(400).json({ message: "Send at least one field to update." });
  }

  const hasUnknownField = fieldsToUpdate.some(
    (field) => !allowedFields.includes(field)
  );

  if (hasUnknownField) {
    return res.status(400).json({ message: "One or more fields cannot be updated." });
  }

  for (const field of fieldsToUpdate) {
    if (typeof changes[field] !== "string" || changes[field].trim() === "") {
      return res.status(400).json({ message: `${field} must be a non-empty string.` });
    }
    changes[field] = changes[field].trim();
  }

  if (changes.email) {
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(changes.email)) {
      return res.status(400).json({ message: "Email format is invalid." });
    }

    const emailAlreadyUsed = lecturers.some(
      (item) => item.id !== id && item.email.toLowerCase() === changes.email.toLowerCase()
    );

    if (emailAlreadyUsed) {
      return res.status(409).json({ message: "This email is already assigned to another lecturer." });
    }

    changes.email = changes.email.toLowerCase();
  }

  if (changes.status && !["Active", "Inactive"].includes(changes.status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive." });
  }

  Object.assign(lecturer, changes);
  res.status(200).json(lecturer);
});

// DELETE /api/lecturers/1 — remove a lecturer from the temporary array.
router.delete("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id < 1) {
    return res.status(400).json({ message: "Lecturer ID must be a positive number." });
  }

  const lecturerIndex = lecturers.findIndex((item) => item.id === id);

  if (lecturerIndex === -1) {
    return res.status(404).json({ message: "Lecturer not found." });
  }

  const deletedLecturer = lecturers.splice(lecturerIndex, 1)[0];

  res.status(200).json({
    message: "Lecturer deleted successfully.",
    lecturer: deletedLecturer,
  });
});

module.exports = router;
