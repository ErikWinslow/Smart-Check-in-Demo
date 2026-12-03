# Smart Check-In — UI Sketch

This is a separate design area for planned Smart Check-In workflows. Items here are concepts only and do not participate in the live product until they are approved and implemented.

## Active product boundary

The live check-in workflow is intentionally small:

- Admin creates a classroom record.
- Admin generates a permanent QR token for that room and prints the poster.
- The active poster is placed in the matching classroom.
- Staff, Lecturer, Mentor, Intern, Student and Administration scan it with their own signed-in account.
- The application records their arrival time and punctuality.
- Every user can see only their own attendance history; Administration has a separate read-only view across monitored roles.

The Admin role is limited to room QR creation and printing. Administration is a separate oversight role.

## Concept 01 — Break & Return

**Status:** Design only · Not active in the live application

Purpose: Explore a future flow for recording a short break and confirming return, without complicating the current room-attendance workflow.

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

- This flow must remain disconnected from the current room QR check-in.
- The existing live product must not start a break timer when the classroom QR is scanned.
- The feature must not alter current attendance records until the design, policy and API contract are approved.
- Any later implementation must define break allowance, grace period, notifications, audit events and how break time affects attendance calculations.

## Future concept backlog

Add new cards below this heading as ideas are approved for design exploration. Keep each concept marked as **Design only**, **In review**, **Approved** or **Implemented**.
