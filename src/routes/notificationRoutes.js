const express = require("express");
const pool = require("../db/pool");
const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const [notifications, unread] = await Promise.all([
      pool.query(
        `SELECT id::int AS id, notification_type AS "notificationType", title, body,
                entity_type AS "entityType", entity_id::int AS "entityId",
                read_at AS "readAt", created_at AS "createdAt"
         FROM user_notifications WHERE user_id = $1 ORDER BY created_at DESC LIMIT 50`,
        [req.user.id]
      ),
      pool.query("SELECT COUNT(*)::int AS count FROM user_notifications WHERE user_id = $1 AND read_at IS NULL", [req.user.id]),
    ]);
    res.status(200).json({ notifications: notifications.rows, unreadCount: unread.rows[0].count });
  } catch (error) {
    console.error("Notifications load failed:", error.message);
    res.status(500).json({ message: "Could not load notifications." });
  }
});
router.patch("/:id/read", async (req, res) => {
  const notificationId = Number(req.params.id);
  if (!Number.isSafeInteger(notificationId) || notificationId <= 0) return res.status(400).json({ message: "Notification ID must be a positive number." });
  try {
    const result = await pool.query(
      `UPDATE user_notifications SET read_at = COALESCE(read_at, NOW())
       WHERE id = $1 AND user_id = $2
       RETURNING id::int AS id, read_at AS "readAt"`,
      [notificationId, req.user.id]
    );
    if (result.rowCount === 0) return res.status(404).json({ message: "Notification not found." });
    res.status(200).json({ notification: result.rows[0] });
  } catch (error) {
    console.error("Notification update failed:", error.message);
    res.status(500).json({ message: "Could not update the notification." });
  }
});
router.post("/read-all", async (req, res) => {
  try {
    const result = await pool.query("UPDATE user_notifications SET read_at = NOW() WHERE user_id = $1 AND read_at IS NULL", [req.user.id]);
    res.status(200).json({ updated: result.rowCount });
  } catch (error) {
    console.error("Notifications read-all failed:", error.message);
    res.status(500).json({ message: "Could not update notifications." });
  }
});
module.exports = router;
