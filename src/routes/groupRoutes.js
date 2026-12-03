const express = require("express");
const pool = require("../db/pool");
const { handleDatabaseError } = require("../utils/databaseErrors");

const { requirePermission } = require("../middleware/auth");
const { writeAudit } = require("../utils/writeAudit");

const router = express.Router();

async function findLecturerId(name) {
  if (!name || name.trim().toLowerCase() === "unassigned") {
    return null;
  }

  const result = await pool.query(
    "SELECT id FROM lecturers WHERE LOWER(full_name) = LOWER($1)",
    [name.trim()]
  );

  return result.rows[0]?.id ?? undefined;
}


async function findCourseId(name) {
  if (!name || !name.trim()) return null;
  const result = await pool.query("SELECT id FROM courses WHERE LOWER(name) = LOWER($1)", [name.trim()]);
  return result.rows[0]?.id ?? null;
}

async function getGroupById(id) {
  const result = await pool.query(
    `SELECT
       groups.id::int AS id,
       groups.lecturer_id::int AS "lecturerId",
       groups.group_code AS "groupId",
       groups.program,
       COUNT(DISTINCT students.id)::int AS "studentCount",
       COALESCE(lecturers.full_name, 'Unassigned') AS lecturer,
       COALESCE(STRING_AGG(DISTINCT ta_user.full_name, ', ' ORDER BY ta_user.full_name), 'Unassigned') AS "teachingAssistants",
       groups.status
     FROM groups
     LEFT JOIN students ON students.group_id = groups.id
     LEFT JOIN lecturers ON lecturers.id = groups.lecturer_id
     LEFT JOIN group_ta_assignments AS ta ON ta.group_id = groups.id
     LEFT JOIN app_users AS ta_user ON ta_user.id = ta.mentor_user_id
     WHERE groups.id = $1
     GROUP BY groups.id, lecturers.full_name`,
    [id]
  );

  return result.rows[0] || null;
}

// READ: GET /api/groups
router.get("/", requirePermission("groups:read", "groups:read:assigned"), async (req, res) => {
  try {
    let scope = "";
    const values = [];
    if (req.user.role === "lecturer") {
      scope = "WHERE groups.lecturer_id = $1";
      values.push(req.user.lecturerId);
    } else if (req.user.role === "mentor") {
      scope = `WHERE EXISTS (
        SELECT 1 FROM group_ta_assignments AS ta
        WHERE ta.group_id = groups.id AND ta.mentor_user_id = $1
      )`;
      values.push(req.user.id);
    }
    const result = await pool.query(
      `SELECT
         groups.id::int AS id,
         groups.lecturer_id::int AS "lecturerId",
         groups.group_code AS "groupId",
         groups.program,
         COUNT(DISTINCT students.id)::int AS "studentCount",
         COALESCE(lecturers.full_name, 'Unassigned') AS lecturer,
         COALESCE(STRING_AGG(DISTINCT ta_user.full_name, ', ' ORDER BY ta_user.full_name), 'Unassigned') AS "teachingAssistants",
         groups.status
       FROM groups
       LEFT JOIN students ON students.group_id = groups.id
       LEFT JOIN lecturers ON lecturers.id = groups.lecturer_id
       LEFT JOIN group_ta_assignments AS ta ON ta.group_id = groups.id
       LEFT JOIN app_users AS ta_user ON ta_user.id = ta.mentor_user_id
       ${scope}
       GROUP BY groups.id, lecturers.full_name
       ORDER BY groups.id`,
      values
    );

    res.status(200).json(result.rows);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});


router.get("/ta-options", requirePermission("groups:read"), async (_req, res) => {
  try {
    const result = await pool.query(
      `SELECT id::int AS "userId", full_name AS "fullName", email
       FROM app_users
       WHERE role = 'mentor' AND status = 'Active'
       ORDER BY LOWER(full_name)`
    );
    res.status(200).json({ mentors: result.rows });
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

// READ: GET /api/groups/1
router.get("/:id", requirePermission("groups:read", "groups:read:assigned"), async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }

  try {
    const group = await getGroupById(id);

    if (!group) {
      return res.status(404).json({ message: "Group not found." });
    }

    if (req.user.role === "lecturer" &&
      Number(group.lecturerId) !== Number(req.user.lecturerId)) {
      return res.status(403).json({ message: "You can view only your assigned groups." });
    }
    if (req.user.role === "mentor") {
      const assignment = await pool.query(
        "SELECT 1 FROM group_ta_assignments WHERE group_id = $1 AND mentor_user_id = $2",
        [id, req.user.id]
      );
      if (assignment.rowCount === 0) {
        return res.status(403).json({ message: "You can view only groups assigned to you as a TA." });
      }
    }

    res.status(200).json(group);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

// CREATE: POST /api/groups
router.post("/", requirePermission("groups:write"), async (req, res) => {
  const { groupId, program, lecturer } = req.body || {};

  if (typeof groupId !== "string" || !groupId.trim()) {
    return res.status(400).json({ message: "Group ID is required." });
  }

  if (typeof program !== "string" || !program.trim()) {
    return res.status(400).json({ message: "Program name is required." });
  }

  if (lecturer !== undefined && typeof lecturer !== "string") {
    return res.status(400).json({ message: "Lecturer must be text." });
  }

  try {
    const lecturerId = await findLecturerId(lecturer);

    if (lecturerId === undefined) {
      return res.status(400).json({ message: "The selected lecturer does not exist." });
    }

    const courseId = await findCourseId(program);
    const result = await pool.query(
      `INSERT INTO groups (group_code, program, lecturer_id, course_id)
       VALUES ($1, $2, $3, $4)
       RETURNING id`,
      [groupId.trim().toUpperCase(), program.trim(), lecturerId, courseId]
    );

    const newGroup = await getGroupById(result.rows[0].id);
    await writeAudit(req.user.id, "group", newGroup.id, "group.created", null, newGroup, "Staff created a group.");
    res.status(201).json(newGroup);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

// UPDATE: PATCH /api/groups/1
router.patch("/:id", requirePermission("groups:write"), async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }

  const changes = req.body || {};
  const allowedFields = ["groupId", "program", "lecturer", "status"];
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

  if (changes.status && !["Active", "Inactive"].includes(changes.status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive." });
  }

  try {
    const currentGroup = await getGroupById(id);

    if (!currentGroup) {
      return res.status(404).json({ message: "Group not found." });
    }

    const databaseFields = {
      groupId: "group_code",
      program: "program",
      status: "status",
    };

    const setParts = [];
    const values = [];

    for (const field of fields) {
      if (field === "lecturer") {
        const lecturerId = await findLecturerId(changes.lecturer);
        if (lecturerId === undefined) {
          return res.status(400).json({ message: "The selected lecturer does not exist." });
        }
        values.push(lecturerId);
        setParts.push(`lecturer_id = ${values.length}`);
      } else if (field === "program") {
        const courseId = await findCourseId(changes.program);
        values.push(courseId);
        setParts.push(`course_id = ${values.length}`);
        values.push(changes.program);
        setParts.push(`program = ${values.length}`);
      } else {
        const value = field === "groupId" ? changes.groupId.toUpperCase() : changes[field];
        values.push(value);
        setParts.push(`${databaseFields[field]} = ${values.length}`);
      }
    }

    values.push(id);

    const result = await pool.query(
      `UPDATE groups
       SET ${setParts.join(", ")}, updated_at = NOW()
       WHERE id = $${values.length}
       RETURNING id`,
      values
    );

    if (result.rowCount === 0) {
      return res.status(404).json({ message: "Group not found." });
    }

    const updatedGroup = await getGroupById(id);
    await writeAudit(req.user.id, "group", id, "group.updated", currentGroup, updatedGroup, "Staff updated a group.");
    res.status(200).json(updatedGroup);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

// DELETE: a group cannot be removed while students are assigned to it.
router.delete("/:id", requirePermission("groups:write"), async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }

  try {
    const group = await getGroupById(id);

    if (!group) {
      return res.status(404).json({ message: "Group not found." });
    }

    if (group.studentCount > 0) {
      return res.status(409).json({
        message: "Cannot delete this group while students are assigned to it. Reassign the students first.",
      });
    }

    await pool.query("DELETE FROM groups WHERE id = $1", [id]);
    await writeAudit(req.user.id, "group", id, "group.deleted", group, null, "Staff deleted a group.");

    res.status(200).json({
      message: "Group deleted successfully.",
      group,
    });
  } catch (error) {
    handleDatabaseError(res, error);
  }
});


// READ / UPDATE teaching-assistant assignments for a group.
// Only Admin can assign active Mentor (TA) accounts to groups.
router.get("/:id/teaching-assistants", requirePermission("groups:read"), async (req, res) => {
  const groupId = Number(req.params.id);
  if (!Number.isSafeInteger(groupId) || groupId <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }

  try {
    const result = await pool.query(
      `SELECT app_users.id::int AS "userId", app_users.full_name AS "fullName", app_users.email
       FROM group_ta_assignments AS assignments
       JOIN app_users ON app_users.id = assignments.mentor_user_id
       WHERE assignments.group_id = $1
       ORDER BY app_users.full_name`,
      [groupId]
    );
    res.status(200).json({ teachingAssistants: result.rows });
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

router.put("/:id/teaching-assistants", requirePermission("groups:write"), async (req, res) => {
  const groupId = Number(req.params.id);
  const rawIds = req.body?.mentorUserIds;
  if (!Number.isSafeInteger(groupId) || groupId <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }
  if (!Array.isArray(rawIds) || rawIds.some((id) => !Number.isSafeInteger(Number(id)) || Number(id) <= 0)) {
    return res.status(400).json({ message: "mentorUserIds must be an array of positive account IDs." });
  }

  const mentorUserIds = [...new Set(rawIds.map(Number))];
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const groupResult = await client.query(
      "SELECT id FROM groups WHERE id = $1 FOR UPDATE",
      [groupId]
    );
    if (groupResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Group not found." });
    }

    if (mentorUserIds.length) {
      const mentors = await client.query(
        `SELECT id FROM app_users
         WHERE id = ANY($1::bigint[]) AND role = 'mentor' AND status = 'Active'`,
        [mentorUserIds]
      );
      if (mentors.rowCount !== mentorUserIds.length) {
        await client.query("ROLLBACK");
        return res.status(400).json({ message: "Every selected TA must be an active Mentor account." });
      }
    }

    const before = await client.query(
      "SELECT mentor_user_id::int AS id FROM group_ta_assignments WHERE group_id = $1 ORDER BY mentor_user_id",
      [groupId]
    );
    await client.query("DELETE FROM group_ta_assignments WHERE group_id = $1", [groupId]);
    if (mentorUserIds.length) {
      await client.query(
        `INSERT INTO group_ta_assignments (group_id, mentor_user_id, assigned_by)
         SELECT $1, selected.id, $3
         FROM UNNEST($2::bigint[]) AS selected(id)`,
        [groupId, mentorUserIds, req.user.id]
      );
    }
    const after = await client.query(
      "SELECT mentor_user_id::int AS id FROM group_ta_assignments WHERE group_id = $1 ORDER BY mentor_user_id",
      [groupId]
    );
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, 'group', $2, 'group.ta_assignments_updated', $3::jsonb, $4::jsonb,
               'Admin updated teaching-assistant assignments.')`,
      [req.user.id, groupId, JSON.stringify(before.rows), JSON.stringify(after.rows)]
    );
    await client.query("COMMIT");
    res.status(200).json({ groupId, mentorUserIds });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    handleDatabaseError(res, error);
  } finally {
    client.release();
  }
});

module.exports = router;
