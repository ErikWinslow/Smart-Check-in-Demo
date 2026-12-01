# QR Attendance Break Tracking

## Student flow

A student uses the same active, rotating classroom QR code for three events:

1. **First scan — check in.** Attendance becomes Present or Late and the class timer starts.
2. **Second scan — leave for a break.** An open break interval is recorded and the student's live state becomes On break.
3. **Third scan — return to class.** The open interval is closed and the student's live state becomes In class. Further scans continue alternating between break start and break end.

The student must scan while the lecturer's attendance session is Live and while the QR token is current. The existing authenticated-student, group-membership, signed-token and Academy-network checks remain in force.

## Time calculation

- **Elapsed time** is measured from the first successful check-in to the current time, capped at the session end.
- **Break time** is the sum of every recorded break interval. An open interval is measured up to the current time or session end.
- **Counted class time** is elapsed time minus total break time, never below zero.

If a break is still open when the lecturer closes the session, the system closes it automatically at the earlier of the close time and scheduled session end. A manual attendance correction away from Present/Late also closes an open break and records the manual source.

## API and data

- `POST /api/attendance/check-in` handles check-in, break start and break end. The response includes an `action` value (`check_in`, `break_start` or `break_end`).
- `GET /api/attendance/mine` includes the student's `presenceState`, `breakCount`, `totalBreakSeconds`, `presentSeconds` and break intervals.
- `GET /api/attendance/sessions/:id/records` exposes the same metrics to authorized Staff and the assigned Lecturer.
- PostgreSQL stores each interval in `attendance_breaks`; the partial unique index permits at most one open break per attendance record.

## Database upgrade

The main schema in `db/schema.sql` includes the new table, and an idempotent migration is available at:

`db/migrations/20261201_attendance_breaks.sql`

For an existing local database, run the project's normal safe schema setup command from the repository root:

```bash
npm run db:setup
```

## Verification

Unit tests cover scan transitions, disallowed attendance states, cumulative break subtraction, session-end capping and missing timestamps. A full browser/DB smoke test should use a test student and a live session; do not test by modifying production attendance records.