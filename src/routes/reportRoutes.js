const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");

const router = express.Router();
router.use(requirePermission("reports:read:all", "reports:read:assigned"));

async function loadGroupReport(groupId) {
  const groupResult = await pool.query(
    `SELECT
       groups.id::int AS id,
       groups.group_code AS "groupCode",
       groups.program,
       groups.status,
       lecturers.full_name AS "lecturerName",
       COUNT(DISTINCT students.id)::int AS "studentCount"
     FROM groups
     LEFT JOIN lecturers ON lecturers.id = groups.lecturer_id
     LEFT JOIN students ON students.group_id = groups.id
     WHERE groups.id = $1
     GROUP BY groups.id, lecturers.full_name`,
    [groupId]
  );

  if (groupResult.rowCount === 0) return null;

  const studentsResult = await pool.query(
    `SELECT
       students.id::int AS id,
       students.student_code AS "studentCode",
       students.full_name AS "studentName",
       students.email,
       students.status,
       COUNT(sessions.id)::int AS "sessionsRecorded",
       COUNT(sessions.id) FILTER (WHERE records.status = 'Present')::int AS present,
       COUNT(sessions.id) FILTER (WHERE records.status = 'Late')::int AS late,
       COUNT(sessions.id) FILTER (WHERE records.status = 'Absent')::int AS absent,
       COUNT(sessions.id) FILTER (WHERE records.status = 'Excused')::int AS excused
     FROM students
     LEFT JOIN attendance_records AS records ON records.student_id = students.id
     LEFT JOIN attendance_sessions AS sessions
       ON sessions.id = records.session_id AND sessions.group_id = students.group_id
     WHERE students.group_id = $1
     GROUP BY students.id
     ORDER BY students.full_name`,
    [groupId]
  );

  const totals = studentsResult.rows.reduce((result, student) => {
    result.present += student.present;
    result.late += student.late;
    result.absent += student.absent;
    result.excused += student.excused;
    result.sessionsRecorded += student.sessionsRecorded;
    return result;
  }, { present: 0, late: 0, absent: 0, excused: 0, sessionsRecorded: 0 });

  return {
    group: groupResult.rows[0],
    totals,
    students: studentsResult.rows,
    generatedAt: new Date().toISOString(),
  };
}

async function verifyGroupAccess(req, groupId) {
  if (["super_admin", "admin", "operator", "staff"].includes(req.user.role)) return true;

  const result = await pool.query(
    "SELECT id FROM groups WHERE id = $1 AND lecturer_id = $2",
    [groupId, req.user.lecturerId]
  );
  return result.rowCount > 0;
}

router.get("/groups/:id", async (req, res) => {
  const groupId = Number(req.params.id);
  if (!Number.isSafeInteger(groupId) || groupId <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }

  try {
    if (!(await verifyGroupAccess(req, groupId))) {
      return res.status(403).json({ message: "You cannot view this group's report." });
    }

    const report = await loadGroupReport(groupId);
    if (!report) return res.status(404).json({ message: "Group not found." });
    res.status(200).json(report);
  } catch (error) {
    console.error("Group report failed:", error.message);
    res.status(500).json({ message: "Could not generate the group report." });
  }
});

function csvCell(value) {
  const text = String(value ?? "");
  return `"${text.replace(/"/g, '""')}"`;
}

router.get("/groups/:id.csv", async (req, res) => {
  const groupId = Number(req.params.id);
  if (!Number.isSafeInteger(groupId) || groupId <= 0) {
    return res.status(400).json({ message: "Group ID must be a positive number." });
  }

  try {
    if (!(await verifyGroupAccess(req, groupId))) {
      return res.status(403).json({ message: "You cannot export this group's report." });
    }

    const report = await loadGroupReport(groupId);
    if (!report) return res.status(404).json({ message: "Group not found." });

    const rows = [
      ["Group", report.group.groupCode],
      ["Program", report.group.program],
      ["Group members", report.group.studentCount],
      ["Generated at", report.generatedAt],
      [],
      ["Student", "Student ID", "Email", "Status", "Sessions", "Present", "Late", "Absent", "Excused"],
      ...report.students.map((student) => [
        student.studentName, student.studentCode, student.email, student.status,
        student.sessionsRecorded, student.present, student.late, student.absent, student.excused,
      ]),
    ];

    const content = rows.map((row) => row.map(csvCell).join(",")).join("\r\n");
    const filename = `group-${report.group.groupCode.replace(/[^a-z0-9-]/gi, "-")}-report.csv`;
    res.setHeader("Content-Type", "text/csv; charset=utf-8");
    res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
    res.status(200).send("\uFEFF" + content);
  } catch (error) {
    console.error("Group report export failed:", error.message);
    res.status(500).json({ message: "Could not export the group report." });
  }
});

module.exports = router;
