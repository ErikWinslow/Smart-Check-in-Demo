const express = require("express");
const { groups, getNextGroupId } = require("../data/groups");

const router = express.Router();

// READ: get all groups.
// GET /api/groups
router.get("/", (req, res) => {
  res.status(200).json(groups);
});

// READ: get one group by its numeric ID.
// GET /api/groups/1
router.get("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }

  const group = groups.find((group) => group.id === id);

  if (!group) {
    return res.status(404).json({ message: "Group not found." });
  }

  res.status(200).json(group);
});

// CREATE: add a new group.
// POST /api/groups
router.post("/", (req, res) => {
  const { groupId, program, lecturer } = req.body || {};

  if (typeof groupId !== "string" || groupId.trim() === "") {
    return res.status(400).json({ message: "Group ID is required." });
  }

  if (typeof program !== "string" || program.trim() === "") {
    return res.status(400).json({ message: "Program name is required." });
  }

  if (lecturer !== undefined && typeof lecturer !== "string") {
    return res.status(400).json({ message: "Lecturer must be text." });
  }

  const groupIdAlreadyUsed = groups.some(
    (group) => group.groupId.toLowerCase() === groupId.trim().toLowerCase()
  );

  if (groupIdAlreadyUsed) {
    return res.status(409).json({ message: "This Group ID is already in use." });
  }

  const newGroup = {
    id: getNextGroupId(),
    groupId: groupId.trim().toUpperCase(),
    program: program.trim(),
    studentCount: 0,
    lecturer: lecturer ? lecturer.trim() : "Unassigned",
    status: "Active",
  };

  groups.push(newGroup);

  res.status(201).json(newGroup);
});

// UPDATE: change only the fields sent in the request body.
// PATCH /api/groups/1
router.patch("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }

  const group = groups.find((group) => group.id === id);

  if (!group) {
    return res.status(404).json({ message: "Group not found." });
  }

  const changes = req.body || {};
  const allowedFields = ["groupId", "program", "lecturer", "status"];
  const fields = Object.keys(changes);

  if (fields.length === 0) {
    return res.status(400).json({ message: "Send at least one field to update." });
  }

  const hasUnknownField = fields.some((field) => !allowedFields.includes(field));

  if (hasUnknownField) {
    return res.status(400).json({ message: "One or more fields cannot be updated." });
  }

  for (const field of fields) {
    if (typeof changes[field] !== "string" || changes[field].trim() === "") {
      return res.status(400).json({ message: `${field} must not be empty.` });
    }

    changes[field] = changes[field].trim();
  }

  if (changes.groupId) {
    const groupIdAlreadyUsed = groups.some(
      (item) =>
        item.id !== id &&
        item.groupId.toLowerCase() === changes.groupId.toLowerCase()
    );

    if (groupIdAlreadyUsed) {
      return res.status(409).json({ message: "This Group ID is already in use." });
    }

    changes.groupId = changes.groupId.toUpperCase();
  }

  if (changes.status && !["Active", "Inactive"].includes(changes.status)) {
    return res.status(400).json({ message: "Status must be Active or Inactive." });
  }

  Object.assign(group, changes);

  res.status(200).json(group);
});

// DELETE: remove a group from the temporary array.
// DELETE /api/groups/1
router.delete("/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }

  const groupIndex = groups.findIndex((group) => group.id === id);

  if (groupIndex === -1) {
    return res.status(404).json({ message: "Group not found." });
  }

  const deletedGroup = groups.splice(groupIndex, 1)[0];

  res.status(200).json({
    message: "Group deleted successfully.",
    group: deletedGroup,
  });
});

module.exports = router;
