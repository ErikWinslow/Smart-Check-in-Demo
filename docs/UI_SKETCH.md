# Smart Check-In — UI Sketch

This document tracks future Smart Check-In design refinements. The live website already implements the role boundaries, session QR flow and first Break & Return frontend described below; this is not a separate UI package or a parallel application.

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

**Status:** Core workflow implemented · Future visual refinements

Purpose: Track future improvements to the Student countdown/notification experience and Lecturer's compact break monitor. The existing website already includes the live Student countdown, personal notification feed and role-scoped break monitor.

### Proposed journey

1. **Check in** — a user scans the rotating QR for an already-live session.
2. **Start break** — a Student scans the same session QR again when leaving.
3. **Countdown** — the Notifications page shows the remaining allowance and expected return.
4. **Reminder** — the server creates a personal notice 2 minutes before the deadline by default.
5. **Return due / overdue** — the countdown and server status reflect the deadline and grace period.
6. **Confirm return** — the Student scans the same QR when back; Admin can manually confirm a verified return with an audit reason if required.

### Screens / states to design

- Student current-break panel with live countdown and expected return.
- Personal notification history with unread, read and mark-all-as-read states.
- On break, return due and overdue countdown labels.
- Admin / Administration Academy-wide Break Monitor.
- Lecturer read-only monitor scoped to assigned groups.
- Admin manual return-confirmation form with actual time, reason and audit feedback.
- Future refinement: detailed break history timeline, richer empty/error/offline states and compact mobile notification treatment.

### Guardrails

- Break transitions are triggered only by the rotating session QR, not by the permanent daily classroom QR.
- The Student scans once to check into a live session, then subsequent scans toggle break start and return.
- The current default policy is 10 minutes allowance, a reminder 2 minutes before the deadline and a 2-minute grace period; Admin can set a valid session policy.
- Break timing and return confirmation are recorded in the existing attendance and audit tables. Approved allowance and grace do not reduce attendance percentage; overrun does.
- The live frontend now exposes the countdown, notification history, return-due and overdue states, and Admin return confirmation. Future design refinements should detail loading, empty, error, offline and mobile states.

## Future concept backlog

Add new cards below this heading as ideas are approved for design exploration. Keep each concept marked as **Design only**, **In review**, **Approved** or **Implemented**.
