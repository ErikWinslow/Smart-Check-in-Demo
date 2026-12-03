# Smart Check-In — UI Sketch

This is a separate design area for planned Smart Check-In workflows. Items here are concepts only and do not participate in the live product until they are approved and implemented.

## Active product boundary

The current live check-in and administration boundary is:

- Admin has CRUD access to the existing administrative records: classrooms, Students, Groups, Courses and Lecturers.
- Admin manages Admin / Administration / Staff team accounts, provisions Student / Lecturer login accounts, and creates and controls attendance sessions.
- Admin generates and reissues permanent room QR tokens and prints the posters.
- Administration has read-only attendance and punctuality oversight, and can scan both room and live-session QR codes for personal attendance.
- Staff, Lecturer, Mentor, Intern and Student can scan both room and live-session QR codes and view only their own attendance.
- Staff cannot manage groups, participants, sessions or QR codes.
- Admin creates a session, starts it and displays its rotating QR. All seven roles can scan that QR; the scan records attendance in the already-live session.
- Student QR scans update the Student roster and retain break tracking. Other roles receive their own check-in record in `attendance_session_checkins`.
- The permanent room QR remains a separate daily check-in flow.

Admin is the only role with server-side write permissions for administrative entities and session controls. Administration remains a read-only oversight role.

## Concept 01 — Break & Return

**Status:** Backend implemented · Frontend UI pending

Purpose: Design the Student countdown and notification experience and the Lecturer's compact break monitor. Student break start/return transitions, server-side deadlines, notification persistence and the scheduler already exist in the live backend.

### Proposed journey

1. **Start break** — the user scans a designated break action.
2. **Countdown** — the interface shows remaining break time.
3. **Reminder** — a reminder appears shortly before the allowance expires.
4. **Return due** — the interface prompts the user to return.
5. **Confirm return** — the user scans again; the return event is recorded.

### Screens / states to design

- Break start confirmation.
- Active countdown.
- Reminder before the deadline.
- Return due.
- Return confirmation.
- Missed return / late return state.
- Break history for the user.
- Oversight summary for Administration, if approved.

### Guardrails

- Break transitions are triggered only by the rotating session QR, not by the permanent daily classroom QR.
- The Student scans once to check into a live session, then subsequent scans toggle break start and return.
- The current default policy is 10 minutes allowance, a reminder 2 minutes before the deadline and a 2-minute grace period; Admin can set a valid session policy.
- Break timing and return confirmation are recorded in the existing attendance and audit tables. Approved allowance and grace do not reduce attendance percentage; overrun does.
- The frontend must show loading, empty, error, countdown, reminder, return-due, overdue and return-confirmation states.

## Future concept backlog

Add new cards below this heading as ideas are approved for design exploration. Keep each concept marked as **Design only**, **In review**, **Approved** or **Implemented**.
