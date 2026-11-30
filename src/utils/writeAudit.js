const pool = require("../db/pool");

async function writeAudit(actorUserId, entityType, entityId, action, beforeData, afterData, reason) {
  try {
    await pool.query(
      `INSERT INTO audit_events
         (actor_user_id, entity_type, entity_id, action, before_data, after_data, reason)
       VALUES ($1, $2, $3, $4, $5::jsonb, $6::jsonb, $7)`,
      [
        actorUserId,
        entityType,
        entityId,
        action,
        beforeData == null ? null : JSON.stringify(beforeData),
        afterData == null ? null : JSON.stringify(afterData),
        reason || "",
      ]
    );
  } catch (error) {
    console.error("Audit event could not be recorded:", error.message);
  }
}

module.exports = { writeAudit };