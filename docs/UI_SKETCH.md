# Smart Check-In — UI Sketch

Written companion to the Lunacy design document **"Smart Check-In — Product Design"**. The `.free` source is not stored in this repository; this file lists what the design covers and the product rules every screen must respect. When the website UI changes, the Lunacy sketch is updated to match (and this file, if a screen or rule changes).

## Design document structure

The Lunacy document has a Dark and a Light version of every screen, plus one overview page per theme:

| # | Screen | Role | Notes |
|---|--------|------|-------|
| — | All screens (Dark / Light) | — | Overview canvas with every screen of that theme, grouped by role |
| **Sign in** | | | |
| 01 | Login | All roles | Brand panel and sign-in card |
| **Admin** | | | |
| 02 | Admin Overview | Admin | Workspace dashboard |
| 03 | Admin Classrooms | Admin | Classroom CRUD (records only; no room QR) |
| 04 | Admin My Attendance | Admin | Empty state; Admin does not scan group QR |
| 05 | Admin Students | Admin | Student CRUD |
| 06 | Admin Groups & QR Management | Admin | Create, print and replace permanent group QR posters |
| 07 | Admin Courses | Admin | Course CRUD |
| 08 | Admin Lecturers | Admin | Lecturer profiles, assigned groups, status |
| 09 | Admin User Accounts — Role Change & History | Admin | User accounts row actions (Change role · History · Deactivate), Change role modal, Account history modal (latest 300 attendance entries), role list with the current role disabled |
| 10 | Admin Sessions | Admin | Review, close and finalize sessions |
| 11 | Admin Attendance History | Admin | Attendance history and manual edits |
| 12 | Admin Team Accounts | Admin | Staff, Mentor, Intern and Administration accounts |
| **Group QR posters** | | | |
| 13 | Group QR Poster — Light | Print | Light poster: dark QR on white |
| 14 | Group QR Poster — Dark | Print | Dark poster: light QR on dark (Dark pages only) |
| **Administration** | | | |
| 15 | Administration Overview | Administration | Oversight dashboard |
| 16 | Administration Attendance Review | Administration | Read-only attendance review |
| **Lecturer** | | | |
| 17 | Lecturer Overview | Lecturer | Today's groups and session status |
| 18 | Lecturer My Groups | Lecturer | Assigned groups with session start |
| 19 | Lecturer Scan Group QR | Lecturer | Group → duration → camera → scan; scanner states panel |
| 20 | Lecturer Live Session | Lecturer | Live roster of the started session |
| 21 | Lecturer My Attendance | Lecturer | Sessions the Lecturer started, with Scan group QR action |
| 22 | Lecturer My Profile | Lecturer | Assigned groups and Lecturer privileges |
| **Student** | | | |
| 23 | Student Overview | Student | Session stats, latest session, recent attendance |
| 24 | Student Scan Group QR | Student and other non-admin roles | Desktop check-in page: camera card, how check-in works, privacy |
| 25 | Student Check-in — Mobile | Student and other non-admin roles | Scan the group poster of an active session |
| 26 | Student Check-in Success — Mobile | Student and other non-admin roles | Confirmation state |
| 27 | Student My Attendance | Student and other non-admin roles | Personal attendance history |
| 28 | Student My Profile | Student | Identity, Student ID and group, privileges, appearance preference |
| **Concepts (not in the product)** | | | |
| 29 | Concept — Break & Return | Student, Lecturer | See the backlog card below |
| 30 | Concept — Building Check-in & Check-out | All roles | See the backlog card below |
| 31 | Concept — Check-out & Forgotten Check-out | Student and other non-admin roles, Lecturer, Admin | See the backlog card below |
| 32 | Concept — Scheduled Lectures & Classroom QR | Admin, Lecturer, Student | See the backlog card below |
| 33 | Concept — Online Check-in & Check-out | Student, Lecturer | Picsart Academy online courses; see the backlog card below |

Lecturer screens use the live Lecturer sidebar (Overview, My groups, Scan group QR, My attendance, then My profile); Student screens use Overview, Scan group QR, My attendance, then My profile. Every Admin screen uses the live sidebar order from `navigation()` in `public/js/portal.js`: Overview, Classrooms, My attendance, Students, Groups, Courses, Lecturers, User accounts, Sessions, Attendance History, Team Accounts, then ACCOUNT / My profile.

QR modules on the posters are a design placeholder and are labelled "not a scannable QR". The "All screens" overview pages show every screen in numeric order (01 → 33), grouped under role headings (Sign in, Admin, Group QR posters, Administration, Lecturer, Student, Concepts), with a label above each. Screen 14 exists only in the Dark theme.

## Product rules shown in the design

- **Admin** creates and prints permanent group QR posters, manages records, accounts and sessions, and never scans a QR.
- **Lecturer** starts a session only by scanning the poster of their own assigned group, after choosing the group and a duration of **60, 90 (default), 120, 180 or 240 minutes**.
- **Student, Staff, Mentor, Intern and Administration** check in by scanning the same group poster while that group's session is active. For Staff, Mentor, Intern and Administration a second scan reports that attendance is already recorded.
- **Student and Lecturer check out** by scanning the same poster again or pressing **Check out**, from one minute after check-in until 15 minutes after the session ends. The check-out card is shown on Overview, Scan group QR and My attendance; My attendance has a **Checked out** column. A forgotten check-out is shown as **No check-out**. A Lecturer's check-out does not close the session.
- **Admin role changes** require a reason; a Student or Lecturer profile is set Inactive (not deleted) so attendance history stays linked to the account.

## Scanner states

**19 Lecturer Scan Group QR:**
- Camera active — viewfinder with corner guides and scan line.
- Camera permission denied — prompt to allow camera access in browser settings.
- Invalid group QR — the code is not a Smart Check-In group poster.
- Group QR verified — the session starts for the selected duration.
- Not your group — the Lecturer scanned another group's poster.
- You are checked in — **Check out** button while the Lecturer's check-in is open.

**25 Student Check-in — Mobile** (390 px wide):
- Camera permission denied, Invalid group QR.
- Session not active — the Lecturer has not started this group's session yet.
- Duplicate check-in — attendance for this session is already recorded (Student: only after check-out).
- Loading, Disabled.

Camera viewport colours match the site: `#08080D` in the dark theme, `#EEEDF5` with a `#DEDCE9` border in the light theme.

## Retired concepts (do not reintroduce)

- Room QR check-in and the rotating session QR.

The Classrooms CRUD and legacy room-attendance history remain in the product; only their QR check-in flow is retired.

## Future concept backlog

Add new cards below as ideas are approved for design exploration. Mark each one **Design only**, **In review**, **Approved** or **Implemented**, and add its screens to the Lunacy document before implementation starts.

### Break & Return — Design only

A Student who is checked in to a live session can take a timed break and must come back before the allowance runs out. Not exposed in the live product: the earlier countdown, notification feed and Break Monitor were switched off on 2026-12-04 and must be redesigned around the permanent group QR before they return.

1. Scan to start a break.
2. Show a countdown and a reminder before the deadline.
3. Prompt the Student to return to class.
4. Scan again to confirm the return.

Lunacy pages **Dark / 29 Concept — Break & Return** and **Light / 29 Concept — Break & Return** (frames 29.1–29.7):

- Student screens: checked in, on break (countdown), return reminder, overdue, back in class.
- Lecturer screens: live-session break list with an Admin correction action, and the break policy chosen at session start (allowance 5/10/15 min, reminder 1/2/3 min, grace 0/2/5 min).

Each page header carries a "Not in the product yet" badge.

Already in the codebase: the `attendance_breaks` table and the attendance calculation in `src/utils/attendanceBreaks.js`, where the approved allowance and grace period do not reduce the attendance percentage and only overrun does (previous defaults: 10-minute allowance, reminder 2 minutes before, 2-minute grace).

### Building Check-in & Check-out — Design only

Every role — Student, Staff, Lecturer, Mentor, Intern, Administration and Admin — scans the entrance QR poster when entering the building and again when leaving. Not in the product; the domain rules in `CLAUDE.md` are unchanged until this is approved.

1. Arrive: the phone shows "Not in building" and the three steps.
2. Scan the entrance QR: the first scan of the day is a check-in.
3. In building: time in building is shown and group QR check-in is unlocked.
4. Leave: the next scan of the same poster is a check-out with a day summary.

Rules shown on the concept page:

- **Admin scans only the entrance QR.** Admin still never scans group QR posters and never starts sessions.
- **Group QR stays the same:** only the Lecturer starts a session by scanning their own group's poster; the other roles check in to it.
- **Entrance first:** a group check-in is refused until the person has checked in to the building (frame 30.5).
- **One open visit:** scans alternate check-in / check-out; re-entry opens a new visit.
- **No check-out:** open visits are closed automatically at 23:59 and flagged for Admin review; corrections need a reason and go to the audit log.
- **Academy network:** entrance scans follow the same Wi-Fi rule as group check-in (`CHECKIN_ALLOWED_CIDRS`).

Lunacy pages **Dark / 30 Concept — Building Check-in & Check-out** and **Light / 30 Concept — Building Check-in & Check-out**: phone frames 30.1–30.5, the permanent entrance QR poster (30.6), the Admin "Building presence" table (30.7) and the rules panel (30.8). Each page header carries a "Not in the product yet" badge.

### Check-out & Forgotten Check-out — Partly implemented

In the product for **Student and Lecturer** only: second scan or **Check out** button, check-out time, time in session and the **No check-out** mark. Still design only: other roles, reminders, stored auto check-out, correction requests, Lecturer confirmation and the repeated-forgetting flag.

Students and the other non-admin roles check out of a lecture by scanning the same QR again (or tapping **Check out** in the app on the Academy network). A forgotten check-out is closed automatically, flagged, and can be corrected with a reason.

1. Checked in: time in lecture and how to check out.
2. Reminder: a push notification 10 minutes before the scheduled end and again at the end.
3. Checked out: summary with check-in time, check-out time and time in lecture.
4. Forgot to check out: 15 minutes after the end, open check-ins are closed at the scheduled end time and marked **Auto check-out**.
5. Request correction: real check-out time and a required reason, within 48 hours of the lecture.

Rules shown on the concept page:

- **Lecturer confirms** at session close: *Present until end* keeps the time up to the scheduled end; *Left early…* asks for the real time. Rows left unconfirmed stay "Auto check-out" and go to Admin review.
- **Admin approves or rejects** correction requests; approval recalculates attendance time; every change goes to the audit log.
- **Repeated forgetting:** 3 auto check-outs in a month are flagged to Administration.
- **Admin never scans** a QR; Admin only reviews corrections.

Lunacy pages **Dark / 31 Concept — Check-out & Forgotten Check-out** and **Light / 31 …**: phone frames 31.1–31.5, Lecturer "Close session" (31.6), Admin "Check-out corrections" (31.7) and the rules panel (31.8).

### Scheduled Lectures & Classroom QR — Design only

Classroom QR codes are tied to scheduled lectures. When Admin prepares an attendance QR, they select an existing scheduled lecture; the group, classroom, lecturer, date and lecture time come from the schedule and cannot be typed by hand.

1. Admin Schedule: week view of lectures (group, classroom, lecturer, time; QR ready / No QR / Online). The sidebar gets a new **Schedule** item after Courses.
2. Prepare attendance QR: step 1 selects a scheduled lecture; its details are shown read-only (locked); QR validity is shown.
3. Classroom lecture QR poster: room, group, date and time, opens/closes times.
4. Lecturer scans the lecture QR and starts the session; the duration comes from the schedule (no duration picker).
5. Student checked in to the scheduled lecture.
6. QR not active now, plus the other scan states: not your group, not started yet, lecture moved.

Rules shown on the concept page:

- **Time window:** the QR works from 15 minutes before the start until 15 minutes after the end.
- **Schedule changes:** moving the time or classroom disables the old QR; Admin prints a new one.
- **Admin never scans.**
- **Replaces the retired room QR:** classroom QR comes back only through the schedule. The domain rules in `CLAUDE.md` (permanent group QR, Lecturer-chosen duration, retired room QR) are unchanged until this concept is approved.

Lunacy pages **Dark / 32 Concept — Scheduled Lectures & Classroom QR** and **Light / 32 …**: Admin Schedule (32.1), Prepare attendance QR modal (32.2), classroom lecture QR poster (32.3), phone frames 32.4–32.6 and the rules panel (32.7). There is no schedule table in `db/schema.sql` yet.

### Online Check-in & Check-out — Design only

For Picsart Academy online courses. Lectures marked **Online** in the schedule are attended from the **Online lectures** page: no QR and no Academy Wi-Fi rule.

1. Student "Online lectures" page: the live lecture with **Check in & join call**, plus this week's and last week's online lectures and their results.
2. Lecturer online session roster: started with **Start online session** from the scheduled lecture; columns for check-in time, presence checks, status and time online; **Send presence check** and **End session**.
3. Phone: online check-in (window open until 15 minutes after the start; later check-ins are Late).
4. Phone: checked in online, with time online and presence checks answered.
5. Phone: presence check ("Are you still here?"), 2 minutes to answer.
6. Phone: checked out summary.

Rules shown on the concept page:

- **Presence checks:** 2 random prompts per lecture; a missed one removes the time since the previous check.
- **Check-out:** button, or automatically when the Lecturer ends the session or 15 minutes after the scheduled end (same rule as concept 31).
- **One device:** one active online check-in per account.
- **Admin never checks in;** Admin and Administration review online attendance in the usual history.

Lunacy pages **Dark / 33 Concept — Online Check-in & Check-out** and **Light / 33 …**: Student Online lectures (33.1), Lecturer online roster (33.2), phone frames 33.3–33.6 and the rules panel (33.7).
