const express = require("express");
const prisma = require("../db/prisma");
const { requirePermission } = require("../middleware/auth");
const { handleDatabaseError } = require("../utils/databaseErrors");

const router = express.Router();

const courseFields = { id: true, course_code: true, name: true, description: true, status: true };

function toCourse(row) {
  const course = {
    id: Number(row.id),
    courseCode: row.course_code,
    name: row.name,
    description: row.description,
    status: row.status,
  };
  if (row._count) course.groupCount = row._count.groups;
  return course;
}

// Audit snapshots keep the raw column names, as `SELECT *` did; BigInt ids
// are stored as strings because JSON cannot hold BigInt.
function auditRow(row) {
  return { ...row, id: String(row.id) };
}

// A missing profile link must never match rows whose foreign key is NULL.
function linkedId(value) {
  const id = Number(value);
  return Number.isSafeInteger(id) && id > 0 ? id : null;
}

function courseScope(user) {
  if (user.role === "lecturer") {
    const lecturerId = linkedId(user.lecturerId);
    return lecturerId ? { groups: { some: { lecturer_id: lecturerId } } } : { id: { in: [] } };
  }
  if (user.role === "student") {
    const studentId = linkedId(user.studentId);
    return studentId ? { groups: { some: { students: { some: { id: studentId } } } } } : { id: { in: [] } };
  }
  return {};
}

router.get("/", requirePermission("courses:read", "courses:read:assigned"), async (req, res) => {
  try {
    const rows = await prisma.courses.findMany({
      where: courseScope(req.user),
      select: { ...courseFields, _count: { select: { groups: true } } },
      orderBy: { name: "asc" },
    });

    res.status(200).json(rows.map(toCourse));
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
    const row = await prisma.courses.findUnique({
      where: { id },
      select: { ...courseFields, _count: { select: { groups: true } } },
    });

    if (!row) {
      return res.status(404).json({ message: "Course not found." });
    }

    if (req.user.role === "lecturer") {
      const lecturerId = linkedId(req.user.lecturerId);
      const access = lecturerId && await prisma.groups.findFirst({
        where: { course_id: id, lecturer_id: lecturerId },
        select: { id: true },
      });
      if (!access) {
        return res.status(403).json({ message: "You can view only courses from your assigned groups." });
      }
    }

    if (req.user.role === "student") {
      const studentId = linkedId(req.user.studentId);
      const access = studentId && await prisma.groups.findFirst({
        where: { course_id: id, students: { some: { id: studentId } } },
        select: { id: true },
      });
      if (!access) {
        return res.status(403).json({ message: "You can view only your enrolled courses." });
      }
    }

    res.status(200).json(toCourse(row));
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
    const course = await prisma.$transaction(async (tx) => {
      const created = toCourse(await tx.courses.create({
        data: {
          course_code: courseCode.trim().toUpperCase(),
          name: name.trim(),
          description: description.trim(),
        },
        select: courseFields,
      }));

      await tx.audit_events.create({
        data: {
          actor_user_id: req.user.id,
          entity_type: "course",
          entity_id: created.id,
          action: "course.created",
          after_data: created,
          reason: "Admin created a course.",
        },
      });
      return created;
    });

    res.status(201).json(course);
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

  const data = { updated_at: new Date() };
  if (changes.courseCode !== undefined) data.course_code = changes.courseCode.toUpperCase();
  if (changes.name !== undefined) data.name = changes.name;
  if (changes.description !== undefined) data.description = changes.description;
  if (changes.status !== undefined) data.status = changes.status;

  try {
    const course = await prisma.$transaction(async (tx) => {
      const before = await tx.courses.findUnique({ where: { id } });
      if (!before) return null;

      const updated = toCourse(await tx.courses.update({ where: { id }, data, select: courseFields }));

      await tx.audit_events.create({
        data: {
          actor_user_id: req.user.id,
          entity_type: "course",
          entity_id: id,
          action: "course.updated",
          before_data: auditRow(before),
          after_data: updated,
          reason: "Admin updated course details.",
        },
      });
      return updated;
    });

    if (!course) return res.status(404).json({ message: "Course not found." });
    res.status(200).json(course);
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
    const outcome = await prisma.$transaction(async (tx) => {
      const row = await tx.courses.findUnique({
        where: { id },
        select: { id: true, course_code: true, name: true },
      });
      if (!row) return { status: 404 };

      const groupCount = await tx.groups.count({ where: { course_id: id } });
      if (groupCount > 0) return { status: 409 };

      const course = { id: Number(row.id), courseCode: row.course_code, name: row.name };
      await tx.courses.delete({ where: { id } });
      await tx.audit_events.create({
        data: {
          actor_user_id: req.user.id,
          entity_type: "course",
          entity_id: id,
          action: "course.deleted",
          before_data: course,
          reason: "Admin deleted a course.",
        },
      });
      return { status: 200, course };
    });

    if (outcome.status === 404) return res.status(404).json({ message: "Course not found." });
    if (outcome.status === 409) {
      return res.status(409).json({ message: "Move the linked groups to another course before deleting this course." });
    }
    res.status(200).json({ message: "Course deleted.", course: outcome.course });
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

module.exports = router;
