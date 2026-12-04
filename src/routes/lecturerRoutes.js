const express = require("express");
const pool = require("../db/pool");
const {
  handleDatabaseError,
  createHttpError,
} = require("../utils/databaseErrors");

const { requirePermission } = require("../middleware/auth");
const { writeAudit } = require("../utils/writeAudit");

const router = express.Router();
const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function parseGroupCodes(value) {
  if (!value || value.trim().toLowerCase() === "unassigned") {
    return [];
  }

  return [...new Set(
    value
      .split(",")
      .map((code) => code.trim().toUpperCase())
      .filter(Boolean)
  )];
}

async function getLecturerById(id) {
  const result = await pool.query(
    `SELECT
       lecturers.id::int AS id,
       lecturers.full_name AS name,
       lecturers.email,
       COALESCE(
         STRING_AGG(groups.group_code, ', ' ORDER BY groups.group_code),
         'Unassigned'
       ) AS groups,
       0::int AS classes,
       lecturers.status
     FROM lecturers
     LEFT JOIN groups ON groups.lecturer_id = lecturers.id
     WHERE lecturers.id = $1
     GROUP BY lecturers.id`,
    [id]
  );

  return result.rows[0] || null;
}

// Keep lecturer-to-group assignments in one place.
// One group can have one lecturer; one lecturer can have many groups.
async function syncLecturerGroups(client, lecturerId, groupsValue) {
  const groupCodes = parseGroupCodes(groupsValue);

  if (groupCodes.length === 0) {
    await client.query(
      "UPDATE groups SET lecturer_id = NULL, updated_at = NOW() WHERE lecturer_id = $1",
      [lecturerId]
    );
    return;
  }

  const result = await client.query(
    `SELECT id, group_code, lecturer_id
     FROM groups
     WHERE UPPER(group_code) = ANY($1::text[])
     FOR UPDATE`,
    [groupCodes]
  );

  if (result.rowCount !== groupCodes.length) {
    throw createHttpError(400, "One or more selected groups do not exist.");
  }

  const belongsToAnotherLecturer = result.rows.some(
    (group) => group.lecturer_id !== null && Number(group.lecturer_id) !== Number(lecturerId)
  );

  if (belongsToAnotherLecturer) {
    throw createHttpError(409, "One or more groups are already assigned to another lecturer.");
  }

  await client.query(
    "UPDATE groups SET lecturer_id = NULL, updated_at = NOW() WHERE lecturer_id = $1",
    [lecturerId]
  );

  const groupIds = result.rows.map((group) => group.id);

  await client.query(
    "UPDATE groups SET lecturer_id = $1, updated_at = NOW() WHERE id = ANY($2::bigint[])",
    [lecturerId, groupIds]
  );
}

// READ: GET /api/lecturers
router.get("/", requirePermission("lecturers:read"), async (req, res) => {
  try {
    const result = await pool.query(
      `SELECT
         lecturers.id::int AS id,
         lecturers.full_name AS name,
         lecturers.email,
         COALESCE(
           STRING_AGG(groups.group_code, ', ' ORDER BY groups.group_code),
           'Unassigned'
         ) AS groups,
         0::int AS classes,
         lecturers.status
       FROM lecturers
       LEFT JOIN groups ON groups.lecturer_id = lecturers.id
       GROUP BY lecturers.id
       ORDER BY lecturers.id`
    );

    res.status(200).json(result.rows);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

// READ: GET /api/lecturers/1
router.get("/:id", requirePermission("lecturers:read", "lecturers:read:own"), async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Lecturer ID must be a positive number." });
  }

  try {
    const lecturer = await getLecturerById(id);

    if (!lecturer) {
      return res.status(404).json({ message: "Lecturer not found." });
    }

    if (req.user.role === "lecturer" && Number(req.user.lecturerId) !== id) {
      return res.status(403).json({ message: "You can view only your own lecturer profile." });
    }

    res.status(200).json(lecturer);
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

// CREATE: POST /api/lecturers
router.post("/", requirePermission("lecturers:write"), async (req, res) => {
  const { name, email, groups } = req.body || {};

  if (typeof name !== "string" || !name.trim()) {
    return res.status(400).json({ message: "Lecturer name is required." });
  }

  if (typeof email !== "string" || !email.trim()) {
    return res.status(400).json({ message: "Email is required." });
  }

  if (!emailPattern.test(email.trim())) {
    return res.status(400).json({ message: "Email format is invalid." });
  }

  if (groups !== undefined && typeof groups !== "string") {
    return res.status(400).json({ message: "Groups must be text." });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const result = await client.query(
      `INSERT INTO lecturers (full_name, email)
       VALUES ($1, $2)
       RETURNING id`,
      [name.trim(), email.trim().toLowerCase()]
    );

    const lecturerId = result.rows[0].id;

    if (groups) {
      await syncLecturerGroups(client, lecturerId, groups);
    }

    await client.query("COMMIT");

    const newLecturer = await getLecturerById(lecturerId);
    await writeAudit(req.user.id, "lecturer", lecturerId, "lecturer.created", null, newLecturer, "Admin created a lecturer record.");
    res.status(201).json(newLecturer);
  } catch (error) {
    await client.query("ROLLBACK");
    handleDatabaseError(res, error);
  } finally {
    client.release();
  }
});

// UPDATE: PATCH /api/lecturers/1
router.patch("/:id", requirePermission("lecturers:write"), async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Lecturer ID must be a positive number." });
  }

  const changes = req.body || {};
  const allowedFields = ["name", "email", "groups", "status"];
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

  if (changes.status && !["Active", "Inactive"].includes(changes.status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive." });
  }

  const beforeLecturer = await getLecturerById(id);
  if (!beforeLecturer) {
    return res.status(404).json({ message: "Lecturer not found." });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const current = await client.query(
      "SELECT id FROM lecturers WHERE id = $1 FOR UPDATE",
      [id]
    );

    if (current.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Lecturer not found." });
    }

    const columnByField = {
      name: "full_name",
      email: "email",
      status: "status",
    };

    const setParts = [];
    const values = [];

    for (const field of fields) {
      if (field === "groups") {
        continue;
      }

      values.push(changes[field]);
      setParts.push(`${columnByField[field]} = $${values.length}`);
    }

    if (setParts.length > 0) {
      values.push(id);

      await client.query(
        `UPDATE lecturers
         SET ${setParts.join(", ")}, updated_at = NOW()
         WHERE id = $${values.length}`,
        values
      );
    }

    if (Object.prototype.hasOwnProperty.call(changes, "groups")) {
      await syncLecturerGroups(client, id, changes.groups);
    }

    const linkedProfile = await client.query("SELECT full_name, email FROM lecturers WHERE id = $1", [id]);
    await client.query("UPDATE app_users SET full_name = $1, email = $2, updated_at = NOW() WHERE lecturer_id = $3", [linkedProfile.rows[0].full_name, linkedProfile.rows[0].email, id]);

    await client.query("COMMIT");

    const updatedLecturer = await getLecturerById(id);
    await writeAudit(req.user.id, "lecturer", id, "lecturer.updated", beforeLecturer, updatedLecturer, "Admin updated a lecturer record.");
    res.status(200).json(updatedLecturer);
  } catch (error) {
    await client.query("ROLLBACK");
    handleDatabaseError(res, error);
  } finally {
    client.release();
  }
});

// DELETE: DELETE /api/lecturers/1
// Assigned groups remain; their lecturer_id becomes NULL automatically.
router.delete("/:id", requirePermission("lecturers:write"), async (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Lecturer ID must be a positive number." });
  }

  try {
    const lecturer = await getLecturerById(id);

    if (!lecturer) {
      return res.status(404).json({ message: "Lecturer not found." });
    }

    await pool.query("DELETE FROM lecturers WHERE id = $1", [id]);
    await writeAudit(req.user.id, "lecturer", id, "lecturer.deleted", lecturer, null, "Admin deleted a lecturer record.");

    res.status(200).json({
      message: "Lecturer deleted successfully.",
      lecturer,
    });
  } catch (error) {
    handleDatabaseError(res, error);
  }
});

module.exports = router;
