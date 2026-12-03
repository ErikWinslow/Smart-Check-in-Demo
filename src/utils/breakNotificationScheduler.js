const pool = require("../db/pool");
/** Claims due notices with UPDATE ... RETURNING so repeated scheduler runs do not duplicate notifications. */
async function processDueBreakNotifications() {
  const reminderResult = await pool.query(
    `WITH due_breaks AS (
       UPDATE attendance_breaks AS breaks SET reminder_sent_at = NOW()
       FROM attendance_records AS records
       JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
       JOIN app_users AS users ON users.student_id = records.student_id AND users.role = 'student'
       WHERE breaks.attendance_record_id = records.id AND breaks.ended_at IS NULL
         AND breaks.reminder_sent_at IS NULL AND sessions.status = 'Live' AND sessions.ends_at > NOW()
         AND sessions.break_reminder_minutes > 0
         AND NOW() >= breaks.expected_return_at - make_interval(mins => sessions.break_reminder_minutes)
         AND NOW() < breaks.expected_return_at
       RETURNING users.id AS user_id, breaks.id AS break_id, sessions.title AS session_title
     )
     INSERT INTO user_notifications (user_id, notification_type, title, body, entity_type, entity_id)
     SELECT user_id, 'break_reminder', 'Your break is almost over',
            'Please return to ' || session_title || ' and scan the current classroom QR.',
            'attendance_break', break_id
     FROM due_breaks
     ON CONFLICT (user_id, notification_type, entity_type, entity_id) DO NOTHING
     RETURNING id`
  );
  const dueResult = await pool.query(
    `WITH due_breaks AS (
       UPDATE attendance_breaks AS breaks SET overdue_notified_at = NOW()
       FROM attendance_records AS records
       JOIN attendance_sessions AS sessions ON sessions.id = records.session_id
       JOIN app_users AS users ON users.student_id = records.student_id AND users.role = 'student'
       WHERE breaks.attendance_record_id = records.id AND breaks.ended_at IS NULL
         AND breaks.overdue_notified_at IS NULL AND sessions.status = 'Live' AND sessions.ends_at > NOW()
         AND NOW() >= breaks.expected_return_at
       RETURNING users.id AS user_id, breaks.id AS break_id, sessions.title AS session_title
     )
     INSERT INTO user_notifications (user_id, notification_type, title, body, entity_type, entity_id)
     SELECT user_id, 'break_return_due', 'Your break time has ended',
            'Your return is due for ' || session_title || '. Please return and scan the live classroom QR.',
            'attendance_break', break_id
     FROM due_breaks
     ON CONFLICT (user_id, notification_type, entity_type, entity_id) DO NOTHING
     RETURNING id`
  );
  return { remindersCreated: reminderResult.rowCount, returnDueCreated: dueResult.rowCount };
}
let schedulerTimer = null;
let schedulerRunning = false;

function startBreakNotificationScheduler(intervalInput = process.env.BREAK_NOTIFICATION_INTERVAL_MS) {
  if (schedulerTimer) return schedulerTimer;

  const parsedInterval = Number(intervalInput);
  const intervalMs = Number.isFinite(parsedInterval) && parsedInterval >= 5000
    ? Math.floor(parsedInterval)
    : 15000;

  async function runCycle() {
    if (schedulerRunning) return;
    schedulerRunning = true;
    try {
      const result = await processDueBreakNotifications();
      const created = result.remindersCreated + result.returnDueCreated;
      if (created > 0) {
        console.log(
          `Break notifications created: ${result.remindersCreated} reminder(s), ${result.returnDueCreated} return-due notice(s).`
        );
      }
    } catch (error) {
      console.error("Break notification scheduler failed:", error.message);
    } finally {
      schedulerRunning = false;
    }
  }

  // Run once at startup so existing due reminders are not delayed by a full interval.
  void runCycle();
  schedulerTimer = setInterval(runCycle, intervalMs);
  schedulerTimer.unref?.();
  console.log(`Break notification scheduler started (every ${intervalMs} ms).`);
  return schedulerTimer;
}

module.exports = { processDueBreakNotifications, startBreakNotificationScheduler };
