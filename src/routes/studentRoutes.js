const express = require("express");
const pool = require("../db/pool");
const { handleDatabaseError } = require("../utils/databaseErrors");

const { requirePermission } = require("../middleware/auth");
const { writeAudit } = require("../utils/writeAudit");

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// The interface still receives the same student object as before.
// The group name is read from the related groups table.
async function getStudentById(id) {
  const result = await pool.query(
    `SELECT
       students.id::int AS id,
       students.full_name AS name,
       students.student_code AS "studentId",
       COALESCE(groups.group_code, 'Unassigned') AS "group",
       students.email,
       students.status
     FROM students
     LEFT JOIN groups ON groups.id = students.group_id
     WHERE students.id = $1`,
    [id]
  );

  return result.rows[0] || null;
}

// READ: GET /api/students
router.get("/", requirePermission("students:read", "students:read:assigned"), async (req, res) => {
  try {
    const lecturerScope = req.user.role === "lecturer" ? req.user.lecturerId : null;
    const result = await pool.query(
      `SELECT
         students.id::int AS id,
         students.full_name AS name,
         students.student_code AS "studentId",
         COALESCE(groups.group_code, 'Unassigned') AS "group",
         students.email,
         students.status
       FROM students
       LEFT JOIN groups ON groups.id = students.group_id
       WHERE ($1::bigint IS NULL OR groups.lecturer_id = $1)
       ORDER BY students.id`,
      [lecturerScope]
    );
    res.status(200).json(result.rows);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});
// READ: GET /api/students/1
router.get("/:id", requirePermission("students:read", "students:read:assigned"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Student ID must be a positive number." });
  }
  try {
    const student = await getStudentById(id);
    if (!student) return res.status(404).json({ message: "Student not found." });
    if (req.user.role === "lecturer") {
      const access = await pool.query(
        "SELECT 1 FROM students JOIN groups ON groups.id = students.group_id WHERE students.id = $1 AND groups.lecturer_id = $2",
        [id, req.user.lecturerId]
      );
      if (access.rowCount === 0) return res.status(403).json({ message: "You can view only students in your assigned groups." });
    }
    res.status(200).json(student);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});
// CREATE: POST /api/students
router.post("/", requirePermission("students:write"), async (req, res) => {
  const { name, studentId, group, email } = req.body || {};

  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ message: "Student name is required." });
  }

  if (typeof studentId !== "string" || !studentId.trim()) {
    return res.status(400).json({ message: "Student ID is required." });
  }

  if (typeof email !== "string" || !email.trim()) {
    return res.status(400).json({ message: "Email is required." });
  }

  if (!emailPattern.test(email.trim())) {
    return res.status(400).json({ message: "Email format is invalid." });
  }

  if (group !== undefined && typeof group !== "string") {
    return res.status(400).json({ message: "Group must be text." });
  }

  try {
    let groupId = null;
    const groupCode = (group || "Unassigned").trim();

    if (groupCode.toLowerCase() !== "unassigned") {
      const groupResult = await pool.query(
        "SELECT id FROM groups WHERE UPPER(group_code) = UPPER($1)",
        [groupCode]
      );

      if (groupResult.rowCount === 0) {
        return res.status(400).json({ message: "The selected group does not exist." });
      }

      groupId = groupResult.rows[0].id;
    }

    const result = await pool.query(
      `INSERT INTO students (full_name, student_code, group_id, email)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [
        name.trim(),
        studentId.trim(),
        groupId,
        email.trim().toLowerCase(),
      ]
    );

    const newStudent = await getStudentById(result.rows[0].id);
    await writeAudit(req.user.id, "student", newStudent.id, "student.created", null, newStudent, "Admin created a student record.");
    res.status(201).json(newStudent);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

// UPDATE: PATCH /api/students/1
router.patch("/:id", requirePermission("students:write"), async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Student ID must be a positive number." });
  }

  const changes = req.body || {};
  const allowedFields = ["name", "studentId", "group", "email", "status"];
  const fields = Object.keys(changes);

  if (fields.length === 0) {
    return res.status(400).json({ message: "Send at least one field to update." });
  }

  if (fields.some((field) => !allowedFields.includes(field))) {
    return res.status(400).json({ message: "One or more fields cannot be updated." });
  }

  for (const field of fields) {
    if (typeof changes[field] !== "string" || !changes[field].trim()) {
      return res.status(400).json({ message: `${field} must not be empty.` });
    }

    changes[field] = changes[field].trim();
  }

  if (changes.email) {
    if (!emailPattern.test(changes.email)) {
      return res.status(400).json({ message: "Email format is invalid." });
    }

    changes.email = changes.email.toLowerCase();
  }
  if (changes.email) {
    try {
      const conflict = await pool.query("SELECT id FROM app_users WHERE LOWER(email) = LOWER($1) AND student_id IS DISTINCT FROM $2", [changes.email, id]);
      if (conflict.rowCount > 0) return res.status(409).json({ message: "This email is already used by another login account." });
    } catch (error) {
      return handleDatabaseError(res, error);
    }
  }

  if (changes.status && !["Active", "Inactive"].includes(changes.status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive." });
  }

  try {
    const currentStudent = await getStudentById(id);

    if (!currentStudent) {
      return res.status(404).json({ message: "Student not found." });
    }

    const databaseFields = {
      name: "full_name",
      studentId: "student_code",
      email: "email",
      status: "status",
    };

    const setParts = [];
    const values = [];

    for (const field of fields) {
      if (field === "group") {
        const groupCode = changes.group;

        if (groupCode.toLowerCase() === "unassigned") {
          values.push(null);
        } else {
          const groupResult = await pool.query(
            "SELECT id FROM groups WHERE UPPER(group_code) = UPPER($1)",
            [groupCode]
          );

          if (groupResult.rowCount === 0) {
            return res.status(400).json({ message: "The selected group does not exist." });
          }

          values.push(groupResult.rows[0].id);
        }

        setParts.push(`group_id = $${values.length}`);
      } else {
        values.push(changes[field]);
        setParts.push(`${databaseFields[field]} = $${values.length}`);
      }
    }

    values.push(id);

    // Update the student and its linked login together, so a failure on the
    // login side (e.g. duplicate email) does not leave the two out of sync.
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await client.query(
        `UPDATE students
         SET ${setParts.join(", ")}, updated_at = NOW()
         WHERE id = $${values.length}
         RETURNING id`,
        values
      );

      if (result.rowCount === 0) {
        await client.query("ROLLBACK");
        return res.status(404).json({ message: "Student not found." });
      }

      await client.query(
        `UPDATE app_users
         SET email = students.email, full_name = students.full_name, updated_at = NOW()
         FROM students
         WHERE students.id = $1 AND app_users.student_id = students.id`,
        [id]
      );
      await client.query("COMMIT");
    } catch (error) {
      try { await client.query("ROLLBACK"); } catch {}
      throw error;
    } finally {
      client.release();
    }

    const updatedStudent = await getStudentById(id);
    await writeAudit(req.user.id, "student", id, "student.updated", currentStudent, updatedStudent, "Admin updated a student record.");

    res.status(200).json(updatedStudent);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

// DELETE: DELETE /api/students/1
router.delete("/:id", requirePermission("students:write"), async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Student ID must be a positive number." });
  }

  try {
    const student = await getStudentById(id);

    if (!student) {
      return res.status(404).json({ message: "Student not found." });
    }

    await pool.query("DELETE FROM students WHERE id = $1", [id]);
    await writeAudit(req.user.id, "student", id, "student.deleted", student, null, "Admin deleted a student record.");

    res.status(200).json({
      message: "Student deleted successfully.",
      student,
    });
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

module.exports = router;
