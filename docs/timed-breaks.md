# Timed Breaks, Return Notifications and Attendance Scoring

## Product behavior

Each attendance session has a lecturer-controlled break policy:

- Allowed break: 10 minutes by default; configurable from 1 to 60 minutes.
- Reminder lead time: 2 minutes by default; configurable from 0 to 15 minutes and cannot exceed the allowance.
- Grace period: 2 minutes by default; configurable from 0 to 15 minutes.

When a student scans the live classroom QR to leave, the server creates a break row and stores an absolute `expected_return_at` deadline. PostgreSQL calculates the deadline from the session policy rather than relying on the student's device clock.

The server checks deadlines every 15 seconds. It creates one persistent in-app notification before the deadline and one when the return deadline is reached. Notifications are associated with the student's account and remain available after the student reloads the app.

## Return and attendance rules

A QR scan when the student returns closes the break. The lecturer's monitor shows On break, Return due, Overdue (after grace), or Return unconfirmed.

A timer expiry is not proof of the student's physical location. If the student returns but forgets to scan, the break remains unresolved. The lecturer or Staff member must enter the actual return time and a reason of 5–500 characters. The system records the actor, previous value, new value and reason in the append-only audit history.

The existing `presentSeconds` value continues to mean physical time in class (elapsed since check-in less break intervals). A separate `attendancePercent` value is calculated for the session:

- Time from session start to first check-in reduces the score.
- Each break's configured allowance plus grace period is excluded from penalty.
- Only break time beyond allowance + grace reduces the score.
- Excused records return `null` and are excluded from percentage averages.
- The score is capped between 0% and 100% and is recalculated from server timestamps.

The proposed 50% At Risk threshold belongs to the future Academy Command Center analytics layer. Smart Check-In records the underlying session score and correction history; it does not assign a disciplinary or retention label.

## API additions

All endpoints require an authenticated session.

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/notifications` | Current user's recent notices and unread count |
| PATCH | `/api/notifications/:id/read` | Mark one notice as read |
| POST | `/api/notifications/read-all` | Mark all current user's notices as read |
| GET | `/api/attendance/breaks/active` | Student's active break or lecturer/Staff scoped return monitor |
| PATCH | `/api/attendance/breaks/:id/return` | Confirm an actual return with a required reason |
| PATCH | `/api/attendance/sessions/:id/break-policy` | Update a session's break allowance, reminder lead and grace period |

The lecturer's return endpoint enforces the assigned-group scope. Students can only read their own active break and personal notifications.

## Database and runtime

Run `npm run db:setup` against the local development database to apply `db/migrations/20261202_timed_break_notifications.sql`. The migration is idempotent and preserves existing attendance history. The setup script applies it after the base schema and before seed data.

The server-side notification sweep runs every 15 seconds. In-app notices persist in PostgreSQL. Optional desktop notifications use the browser Notification API while the app is open and the student has granted permission; this implementation does not yet include VAPID/Web Push delivery to a closed browser.

## UI Sketch

Lunacy plugin version 1.4.0 adds three dark pages and matching light-theme pages:

- `SC — Break Policy`: lecturer policy settings and the live return monitor.
- `SC — Student Notifications`: countdown, pre-deadline reminder, return-due notice and unconfirmed-return state.
- `SC — Break Resolution`: lecturer review queue, actual-time confirmation and audit history.

The updated sketch contains 37 pages and 122 editable frames. The generator is additive and idempotent: it preserves existing generated pages and adds only missing reserved pages. Run it against a duplicate of the .free document first, then review the generated screens in Lunacy.
