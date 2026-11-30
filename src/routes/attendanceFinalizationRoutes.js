const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");

const router = express.Router();

router.post("/:id/finalize", requirePermission(
  "sessions:write:all",
  "sessions:write:assigned"
), async (req, res) => {
  const sessionId = Number(req.params.id);
  const reason = typeof req.body?.reason === "string" ? req.body.reason.trim() : "";

  if (!Number.isSafeInteger(sessionId) || sessionId <= 0) {
    return res.status(400).json({ message: "Session ID must be a positive number." });
  }
  if (reason.length < 5 || reason.length > 500) {
    return res.status(400).json({ message: "A finalization reason of 5–500 characters is required." });
  }

  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const result = await client.query(
      "SELECT sessions.id, sessions.status, sessions.finalized_at, groups.lecturer_id AS assigned_lecturer_id " +
      "FROM attendance_sessions AS sessions JOIN groups ON groups.id = sessions.group_id " +
      "WHERE sessions.id = $1 FOR UPDATE OF sessions",
      [sessionId]
    );

    if (result.rowCount === 0) {
      await client.query("ROLLBACK");
      return res.status(404).json({ message: "Attendance session not found." });
    }
    const current = result.rows[0];
    if (req.user.role === "lecturer" &&
      Number(current.assigned_lecturer_id) !== Number(req.user.lecturerId)) {
      await client.query("ROLLBACK");
      return res.status(403).json({ message: "You can finalize only sessions for your assigned groups." });
    }
    if (current.status !== "Closed") {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Close the session before finalizing attendance." });
    }
    if (current.finalized_at) {
      await client.query("ROLLBACK");
      return res.status(409).json({ message: "Attendance for this session has already been finalized." });
    }

    const updated = await client.query(
      "UPDATE attendance_records SET status = 'Absent', source = 'System', updated_by = $1, updated_at = NOW() " +
      "WHERE session_id = $2 AND status = 'Not checked-in'",
      [req.user.id, sessionId]
    );
    await client.query("UPDATE attendance_sessions SET finalized_at = NOW(), updated_at = NOW() WHERE id = $1", [sessionId]);
    await client.query(
      "INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, after_data, reason) " +
      "VALUES ($1, 'attendance_session', $2, 'session.finalized', $3::jsonb, $4)",
      [req.user.id, sessionId, JSON.stringify({ markedAbsent: updated.rowCount }), reason]
    );
    await client.query("COMMIT");
    res.status(200).json({ message: "Attendance finalized.", markedAbsent: updated.rowCount });
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Attendance finalization failed:", error.message);
    res.status(500).json({ message: "Could not finalize attendance." });
  } finally {
    client.release();
  }
});

module.exports = router;