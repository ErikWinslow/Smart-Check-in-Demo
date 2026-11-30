const express = require("express");
const pool = require("../db/pool");
const { requirePermission } = require("../middleware/auth");

const router = express.Router();

router.get("/", requirePermission("audit:read"), async (req, res) => {
  const parsedLimit = Number(req.query.limit || 100);
  const limit = Number.isInteger(parsedLimit) ? Math.min(Math.max(parsedLimit, 1), 200) : 100;

  try {
    const result = await pool.query(
      `SELECT
         events.id::int AS id,
         events.entity_type AS "entityType",
         events.entity_id::int AS "entityId",
         events.action,
         events.before_data AS "before",
         events.after_data AS "after",
         events.reason,
         events.created_at AS "createdAt",
         app_users.full_name AS "actorName",
         app_users.email AS "actorEmail",
         app_users.role AS "actorRole"
       FROM audit_events AS events
       LEFT JOIN app_users ON app_users.id = events.actor_user_id
       ORDER BY events.created_at DESC, events.id DESC
       LIMIT $1`,
      [limit]
    );

    res.status(200).json(result.rows);
  } catch (error) {
    console.error("Audit log query failed:", error.message);
    res.status(500).json({ message: "Could not load the audit log." });
  }
});

module.exports = router;
