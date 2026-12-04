const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");
const { handleDatabaseError } = require("../utils/databaseErrors");

const router = express.Router();

router.get("/", requirePermission("courses:read", "courses:read:assigned"), async (req, res) => {
  try {
    const scope = req.user.role === "lecturer"
      ? "WHERE courses.id IN (SELECT groups.course_id FROM groups WHERE groups.lecturer_id = $1)"
      : req.user.role === "student"
        ? "WHERE courses.id IN (SELECT groups.course_id FROM groups JOIN students ON students.group_id = groups.id WHERE students.id = $1)"
        : "";
    const values = req.user.role === "lecturer"
      ? [req.user.lecturerId]
      : req.user.role === "student"
        ? [req.user.studentId]
        : [];

    const result = await pool.query(
      `SELECT
         courses.id::int AS id,
         courses.course_code AS "courseCode",
         courses.name,
         courses.description,
         courses.status,
         COUNT(DISTINCT groups.id)::int AS "groupCount"
       FROM courses
       LEFT JOIN groups ON groups.course_id = courses.id
       ${scope}
       GROUP BY courses.id
       ORDER BY courses.name`,
      values
    );

    res.status(200).json(result.rows);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

router.get("/:id", requirePermission("courses:read", "courses:read:assigned"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Course ID must be a positive number." });
  }

  try {
    const result = await pool.query(
      `SELECT
         courses.id::int AS id,
         courses.course_code AS "courseCode",
         courses.name,
         courses.description,
         courses.status,
         COUNT(DISTINCT groups.id)::int AS "groupCount"
       FROM courses
       LEFT JOIN groups ON groups.course_id = courses.id
       WHERE courses.id = $1
       GROUP BY courses.id`,
      [id]
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Course not found." });
    }

    if (req.user.role === "lecturer") {
      const access = await pool.query(
        "SELECT 1 FROM groups WHERE course_id = $1 AND lecturer_id = $2",
        [id, req.user.lecturerId]
      );
      if (access.rowCount === 0) {
        return res.status(403).json({ message: "You can view only courses from your assigned groups." });
      }
    }

    if (req.user.role === "student") {
      const access = await pool.query(
        "SELECT 1 FROM groups JOIN students ON students.group_id = groups.id WHERE groups.course_id = $1 AND students.id = $2",
        [id, req.user.studentId]
      );
      if (access.rowCount === 0) {
        return res.status(403).json({ message: "You can view only your enrolled courses." });
      }
    }

    res.status(200).json(result.rows[0]);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

router.post("/", requirePermission("courses:write"), async (req, res) => {
  const { courseCode, name, description = "" } = req.body || {};
  if (typeof courseCode !== "string" || !courseCode.trim()) {
    return res.status(400).json({ message: "Course code is required." });
  }
  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ message: "Course name is required." });
  }
  if (typeof description !== "string" || description.length > 2000) {
    return res.status(400).json({ message: "Description must be text under 2,000 characters." });
  }

  try {
    const result = await pool.query(
      `INSERT INTO courses (course_code, name, description)
       VALUES ($1, $2, $3)
       RETURNING id::int AS id, course_code AS "courseCode", name, description, status`,
      [courseCode.trim().toUpperCase(), name.trim(), description.trim()]
    );

    await pool.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'course', $2, 'course.created', $3::jsonb, 'Admin created a course.')`,
      [req.user.id, result.rows[0].id, JSON.stringify(result.rows[0])]
    );

    res.status(201).json(result.rows[0]);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

router.patch("/:id", requirePermission("courses:write"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Course ID must be a positive number." });
  }

  const changes = req.body || {};
  const allowed = ["courseCode", "name", "description", "status"];
  const fields = Object.keys(changes);
  if (!fields.length || fields.some((field) => !allowed.includes(field))) {
    return res.status(400).json({ message: "Send valid course fields to update." });
  }
  if (fields.some((field) => typeof changes[field] !== "string")) {
    return res.status(400).json({ message: "Course fields must be text." });
  }
  for (const field of fields) changes[field] = changes[field].trim();
  if (changes.courseCode !== undefined && !changes.courseCode) {
    return res.status(400).json({ message: "Course code cannot be empty." });
  }
  if (changes.name !== undefined && !changes.name) {
    return res.status(400).json({ message: "Course name cannot be empty." });
  }
  if (changes.description !== undefined && changes.description.length > 2000) {
    return res.status(400).json({ message: "Description is too long." });
  }
  if (changes.status !== undefined && !["Active", "Inactive"].includes(changes.status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive." });
  }

  const columns = {
    courseCode: "course_code",
    name: "name",
    description: "description",
    status: "status",
  };

  try {
    const before = await pool.query("SELECT * FROM courses WHERE id = $1", [id]);
    if (before.rowCount === 0) return res.status(404).json({ message: "Course not found." });

    const values = [];
    const assignments = fields.map((field) => {
      const value = field === "courseCode" ? changes[field].toUpperCase() : changes[field];
      values.push(value);
      return `${columns[field]} = $${values.length}`;
    });
    values.push(id);

    const updated = await pool.query(
      `UPDATE courses SET ${assignments.join(", ")}, updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING id::int AS id, course_code AS "courseCode", name, description, status`,
      values
    );

    await pool.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'course', $2, 'course.updated', $3::jsonb, $4::jsonb, 'Admin updated course details.')`,
      [req.user.id, id, JSON.stringify(before.rows[0]), JSON.stringify(updated.rows[0])]
    );

    res.status(200).json(updated.rows[0]);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

router.delete("/:id", requirePermission("courses:write"), async (req, res) => {
  const id = Number(req.params.id);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Course ID must be a positive number." });
  }

  try {
    const result = await pool.query(
      "SELECT id::int AS id, course_code AS \"courseCode\", name FROM courses WHERE id = $1",
      [id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: "Course not found." });

    const groups = await pool.query("SELECT COUNT(*)::int AS count FROM groups WHERE course_id = $1", [id]);
    if (groups.rows[0].count > 0) {
      return res.status(409).json({ message: "Move the linked groups to another course before deleting this course." });
    }

    await pool.query("DELETE FROM courses WHERE id = $1", [id]);
    await pool.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, reason)
       VALUES ($1, 'course', $2, 'course.deleted', $3::jsonb, 'Admin deleted a course.')`,
      [req.user.id, id, JSON.stringify(result.rows[0])]
    );

    res.status(200).json({ message: "Course deleted.", course: result.rows[0] });
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

module.exports = router;
