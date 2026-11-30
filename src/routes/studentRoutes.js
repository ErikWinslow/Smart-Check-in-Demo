const express = require("express");
const { students, getNextStudentId } = require("../data/students");

const router = express.Router();

// READ: return every student.
// GET /api/students
router.get("/", (req, res) => {
  res.status(200).json(students);
});

// READ: return one student by ID.
// GET /api/students/1
router.get("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Student ID must be a positive number." });
  }

  const student = students.find((student) => student.id === id);

  if (!student) {
    return res.status(404).json({ message: "Student not found." });
  }

  res.status(200).json(student);
});

// CREATE: add a new student to the array.
// POST /api/students
router.post("/", (req, res) => {
  const { name, studentId, group, email } = req.body;

  // Check that the required fields are non-empty strings.
  const requiredFields = [name, studentId, email];
  const hasMissingField = requiredFields.some(
    (value) => typeof value !== "string" || value.trim() === ""
  );

  if (hasMissingField) {
    return res.status(400).json({
      message: "Name, Student ID and email are required.",
    });
  }

  if (group !== undefined && typeof group !== "string") {
    return res.status(400).json({ message: "Group must be text." });
  }

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
    return res.status(400).json({ message: "Email format is invalid." });
  }

  // Do not allow two students to use the same email.
  const emailAlreadyUsed = students.some(
    (student) => student.email.toLowerCase() === email.trim().toLowerCase()
  );

  if (emailAlreadyUsed) {
    return res.status(409).json({ message: "This email is already in use." });
  }

  // Do not allow two students to have the same Student ID.
  const studentIdAlreadyUsed = students.some(
    (student) => student.studentId.toLowerCase() === studentId.trim().toLowerCase()
  );

  if (studentIdAlreadyUsed) {
    return res.status(409).json({ message: "This Student ID is already in use." });
  }

  const newStudent = {
    id: getNextStudentId(),
    name: name.trim(),
    studentId: studentId.trim(),
    group: group ? group.trim() : "Unassigned",
    email: email.trim().toLowerCase(),
    status: "Active",
  };

  students.push(newStudent);

  res.status(201).json(newStudent);
});

// UPDATE: change only the fields sent in the request body.
// PATCH /api/students/1
router.patch("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Student ID must be a positive number." });
  }

  const student = students.find((student) => student.id === id);

  if (!student) {
    return res.status(404).json({ message: "Student not found." });
  }

  const changes = req.body || {};
  const allowedFields = ["name", "studentId", "group", "email", "status"];
  const fields = Object.keys(changes);

  if (fields.length === 0) {
    return res.status(400).json({ message: "Send at least one field to update." });
  }

  // Only allow fields that belong to a student record.
  const hasUnknownField = fields.some((field) => !allowedFields.includes(field));

  if (hasUnknownField) {
    return res.status(400).json({ message: "One or more fields cannot be updated." });
  }

  // Check the new email only when the request changes the email.
  if (changes.email) {
    const emailAlreadyUsed = students.some(
      (item) => item.id !== id && item.email.toLowerCase() === changes.email.trim().toLowerCase()
    );

    if (emailAlreadyUsed) {
      return res.status(409).json({ message: "This email is already in use." });
    }
  }

  // Check the new Student ID only when the request changes the Student ID.
  if (changes.studentId) {
    const studentIdAlreadyUsed = students.some(
      (item) => item.id !== id && item.studentId.toLowerCase() === changes.studentId.trim().toLowerCase()
    );

    if (studentIdAlreadyUsed) {
      return res.status(409).json({ message: "This Student ID is already in use." });
    }
  }

  // Keep text values clean and do not accept empty strings.
  for (const field of fields) {
    if (typeof changes[field] !== "string" || changes[field].trim() === "") {
      return res.status(400).json({ message: `${field} must not be empty.` });
    }

    changes[field] = changes[field].trim();
  }

  if (changes.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(changes.email)) {
    return res.status(400).json({ message: "Email format is invalid." });
  }

  if (changes.status && !["Active", "Inactive"].includes(changes.status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive." });
  }

  // Object.assign copies the new values into the existing student object.
  Object.assign(student, changes);

  if (changes.email) {
    student.email = changes.email.trim().toLowerCase();
  }

  res.status(200).json(student);
});

// DELETE: remove a student from the temporary array.
// DELETE /api/students/1
router.delete("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Student ID must be a positive number." });
  }

  const studentIndex = students.findIndex((student) => student.id === id);

  if (studentIndex === -1) {
    return res.status(404).json({ message: "Student not found." });
  }

  // splice removes one item from the array at this position.
  const deletedStudents = students.splice(studentIndex, 1);
  const deletedStudent = deletedStudents[0];

  res.status(200).json({
    message: "Student deleted successfully.",
    student: deletedStudent,
  });
});

module.exports = router;
