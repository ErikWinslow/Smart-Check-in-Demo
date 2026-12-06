const express = require("express");
const pool = require("../db/pool");
const { handleDatabaseError } = require("../utils/databaseErrors");

const { requirePermission } = require("../middleware/auth");
const { writeAudit } = require("../utils/writeAudit");
const { createGroupQrToken } = require("../utils/groupQrTokens");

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
       COUNT(students.id)::int AS "studentCount",
       COALESCE(lecturers.full_name, 'Unassigned') AS lecturer,
       groups.status,
       EXISTS (SELECT 1 FROM group_qr_codes WHERE group_qr_codes.group_id = groups.id AND group_qr_codes.is_active = TRUE) AS "qrActive",
       (SELECT MAX(group_qr_codes.created_at) FROM group_qr_codes WHERE group_qr_codes.group_id = groups.id) AS "qrCreatedAt"
     FROM groups
     LEFT JOIN students ON students.group_id = groups.id
     LEFT JOIN lecturers ON lecturers.id = groups.lecturer_id
     WHERE groups.id = $1
     GROUP BY groups.id, lecturers.full_name`,
    [id]
  );

  return result.rows[0] || null;
}

// READ: GET /api/groups
router.get("/", requirePermission("groups:read", "groups:read:assigned"), async (req, res) => {
  try {
    const scope = req.user.role === "lecturer" ? "WHERE groups.lecturer_id = $1" : "";
    const values = req.user.role === "lecturer" ? [req.user.lecturerId] : [];
    const result = await pool.query(
      `SELECT
         groups.id::int AS id,
         groups.lecturer_id::int AS "lecturerId",
         groups.group_code AS "groupId",
         groups.program,
         COUNT(students.id)::int AS "studentCount",
         COALESCE(lecturers.full_name, 'Unassigned') AS lecturer,
         groups.status,
         EXISTS (SELECT 1 FROM group_qr_codes WHERE group_qr_codes.group_id = groups.id AND group_qr_codes.is_active = TRUE) AS "qrActive",
         (SELECT MAX(group_qr_codes.created_at) FROM group_qr_codes WHERE group_qr_codes.group_id = groups.id) AS "qrCreatedAt"
       FROM groups
       LEFT JOIN students ON students.group_id = groups.id
       LEFT JOIN lecturers ON lecturers.id = groups.lecturer_id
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
    await writeAudit(req.user.id, "group", newGroup.id, "group.created", null, newGroup, "Admin created a group.");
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
        setParts.push(`lecturer_id = $${values.length}`);
      } else if (field === "program") {
        const courseId = await findCourseId(changes.program);
        values.push(courseId);
        setParts.push(`course_id = $${values.length}`);
        values.push(changes.program);
        setParts.push(`program = $${values.length}`);
      } else {
        const value = field === "groupId" ? changes.groupId.toUpperCase() : changes[field];
        values.push(value);
        setParts.push(`${databaseFields[field]} = $${values.length}`);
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
    await writeAudit(req.user.id, "group", id, "group.updated", currentGroup, updatedGroup, "Admin updated a group.");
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
    await writeAudit(req.user.id, "group", id, "group.deleted", group, null, "Admin deleted a group.");

    res.status(200).json({
      message: "Group deleted successfully.",
      group,
    });
  } catch (error) {
    handleDatabaseError(res, error);
  }
});


/**
 * Admin-only: create or reissue the permanent QR poster for one group.
 * The raw token is returned only at generation time; only its hash is stored.
 */
router.post("/:id/qr", requirePermission("groups:write"), async (req, res) => {
  const groupId = Number(req.params.id);
  if (!Number.isSafeInteger(groupId) || groupId <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const groupResult = await client.query(
      `SELECT groups.id::int AS id, groups.group_code AS "groupId",
              groups.program, groups.status,
              COALESCE(lecturers.full_name, 'Unassigned') AS lecturer
       FROM groups
       LEFT JOIN lecturers ON lecturers.id = groups.lecturer_id
       WHERE groups.id = $1
       FOR UPDATE OF groups`,
      [groupId]
    );

    if (groupResult.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Group not found." });
    }

    const group = groupResult.rows[0];
    if (group.status !== "Active") {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Activate the group before generating its QR code." });
    }

    const { token, tokenHash } = createGroupQrToken();
    await client.query(
      "UPDATE group_qr_codes SET is_active = FALSE, revoked_at = NOW() WHERE group_id = $1 AND is_active = TRUE",
      [groupId]
    );
    await client.query(
      "INSERT INTO group_qr_codes (group_id, token_hash, created_by) VALUES ($1, $2, $3)",
      [groupId, tokenHash, req.user.id]
    );
    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason)
       VALUES ($1, 'group', $2, 'group.qr_generated', $3::jsonb,
               'Admin generated or reissued the permanent group QR poster.')`,
      [req.user.id, groupId, JSON.stringify({ groupCode: group.groupId, qrReissued: true })]
    );
    await client.query("COMMIT");

    res.set("Cache-Control", "no-store, private");
    res.status(201).json({
      message: "Permanent group QR generated. Print the poster and place it with the matching group.",
      group,
      qr: { token, generatedAt: new Date().toISOString() },
    });
  } catch (error) {
    try { await client.query("ROLLBACK"); } catch {}
    console.error("Group QR generation failed:", error.message);
    res.status(500).json({ message: "Could not generate the group QR code." });
  } finally {
    client.release();
  }
});

module.exports = router;
