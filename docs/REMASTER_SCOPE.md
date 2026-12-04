# Smart Check-In — Product Remaster Scope

Target branch: `feature/postgresql-crud`. Keep `main` untouched until the feature is reviewed.

## Product direction

Remaster the existing Smart Check-In site to match the approved dark UI Sketch: near-black surfaces, restrained violet accents, compact information density, strong typography, clean data tables, and purposeful micro-interactions. Use Picsart Academy's public identity as context, not as a reason to copy its marketing site. Keep the product recognizable as an Academy operations tool.

The official Academy site emphasizes practice-first education, experienced industry instructors, current curricula, and career support. Reflect that tone through a precise, professional workspace rather than a generic admin template.

## Roles and server-enforced permissions

- **Staff**: academy-wide administration. Full CRUD for students, lecturers, groups, courses/classes, sessions and user accounts; academy-wide attendance management; group reports; audit history.
- **Lecturer**: access only to assigned groups and their students/sessions. Can open and close their own sessions, review attendance, and correct attendance with a mandatory reason. Cannot delete students, lecturers, or groups, or access unrelated groups.
- **Student**: access only to their own profile, timetable, check-in flow, and attendance history. Can update permitted profile fields and upload their own avatar. Cannot edit attendance records.

Hiding a button is not authorization. Every protected API route must authenticate the session and check the user's role and resource scope on the server.

## Product workstreams

1. **UI remaster** — shared design tokens, responsive application shell, readable tables/forms, role-specific navigation, accessible focus states, loading/empty/error states, restrained animations, and reduced-motion support.
2. **PostgreSQL domain model** — users and role links, profiles, courses/groups, class sessions, attendance records, and append-only audit events. Keep existing PostgreSQL CRUD contracts working or document intentional API changes.
3. **Authentication and RBAC** — secure password hashing, httpOnly session cookies stored in PostgreSQL, login/logout/current-user endpoints, rate limiting, and centralized authorization middleware. Staff provisions accounts; public self-registration is not enabled by default.
4. **Staff workspace** — student and lecturer CRUD, group/course management, attendance review/correction, session management, group information report, and audit trail.
5. **Lecturer workspace** — assigned groups/classes, session controls, live attendance view, correction workflow with reason, and personal profile.
6. **Student workspace** — personal timetable, camera-based QR check-in entry point, attendance history, and personal profile.
7. **Profiles** — separate profile view for Staff, Lecturer, and Student with avatar, full name, email, bio, role/privileges, and role-specific affiliation (assigned groups for lecturers; group/course for students). Users may edit only their own allowed profile fields; staff manage account role and assignments.
8. **Attendance persistence** — session and attendance data must come from PostgreSQL, not hard-coded browser arrays. Corrections store actor, previous value, new value, reason, and timestamp. QR check-ins must be tied to the authenticated student's linked profile, the live session, and that student's group.
10. **Retention follow-up** — three consecutive finalized absences create a Staff follow-up item. Resolution must be recorded in the immutable audit history.
9. **Design synchronization** — every new screen or material workflow added to the application must also be represented in the updated Smart Check-In UI Sketch.

## Required UI Sketch additions/updates

- Sign in / session-expired state.
- Staff dashboard, analytics and Staff profile.
- Lecturer dashboard and Lecturer profile.
- Student portal, Student QR camera scanner and Student profile.
- Lecturer Active QR session display with rotation countdown, fullscreen mode, and live roster.
- Student camera permission, scanner, invalid/expired QR, network denied, duplicate check-in, and successful check-in states.
- User account create/edit flow with role assignment.
- Attendance management and correction-reason dialog.
- Session close confirmation and a separate attendance-finalization dialog (including pending, finalized, and audit states).
- Group detail and printable/exportable group report.
- Staff analytics view with weekly attendance trends and status breakdown.
- Staff retention follow-up queue for students with three consecutive absences, including Open and Resolved states.
- Profile photo upload, profile edit, and role-specific privilege summaries.
- Staff user-account provisioning and account activation/deactivation states.
- Empty, loading, validation-error, permission-denied, and success states where applicable.

## Definition of done

- A clean database setup starts the app without manual SQL edits.
- Existing Students, Groups, and Lecturers CRUD is verified against PostgreSQL.
- Staff, Lecturer, and Student test accounts see only their permitted areas.
- Direct API requests cannot bypass RBAC.
- Lecturer/Staff can start only sessions within their permitted group scope and see a signed rotating QR.
- Students can check in only through a valid unexpired QR token for their own group; duplicate attendance submissions are rejected and audited.
- Student camera scanner works in secure browser contexts; configured Academy network CIDRs are enforced by the server and missing production configuration blocks check-in.
- The Lecturer live roster receives authenticated server-push events for check-in, break transitions, corrections, session closure and finalization, with polling used only as a fallback.
- Attendance changes persist after restart and create immutable audit entries.
- Three consecutive finalized absences create one open Student follow-up; Staff resolution is audited.
- Profile edits and avatar uploads persist and respect ownership.
- Group report reflects database records.
- UI works on desktop and narrow mobile screens; animations respect `prefers-reduced-motion`.
- README documents setup, role permissions, demo-account provisioning, API routes, and tests.
- All work stays on `feature/postgresql-crud` until review.


## Implemented application routes and design sync notes

The refreshed web entry point loads `public/js/portal.js` and the shared Academy visual layer. The old local role-preview switcher is no longer used by the active entry point. The role workspaces are generated from the authenticated account.

The current application flows that must be represented in the Lunacy source are: sign-in; Staff dashboard, people/course/group management, user accounts, attendance, PostgreSQL-backed analytics, reports, three-absence retention follow-up queue and audit; Lecturer assigned groups, sessions, active QR display with rotation countdown and live roster; Student overview, camera-based Scan QR flow and attendance history; all three personal profile variants; profile editing/avatar upload; attendance correction with a reason; close-session and separate finalization confirmation; group CSV export and print layout.

The Lunacy `.free` document remains the design source of truth. This repository document tracks the changes needed in that file; it does not replace the actual visual QA and synchronization pass in Lunacy.


## QR check-in contract

- Session lifecycle: `Scheduled → Live → Closed → Finalized`. Starting a session switches it to `Live`; closing stops new check-ins; finalization remains a separate audited action.
- The Lecturer/Staff Active QR view requests the current server-signed token. Tokens are HMAC-signed with `SESSION_SECRET`, bound to a session and rotation interval, and rotate every 30, 45 or 60 seconds with only a short expiry grace.
- Student Scan QR requests the rear-facing camera when available. The browser sends only the scanned token; the authenticated session identifies the Student profile. The server checks account status, group membership, live session status, token signature/expiry and duplicate attendance before writing a QR-sourced record and audit event.
- The Lecturer view receives attendance changes through an authenticated Server-Sent Events stream. QR check-in, break transitions, manual corrections, session closure and finalization publish push events; six-second polling is retained only as a reconnect/unsupported-browser fallback. QR token rotation continues to refresh independently.
- Academy network restriction uses `CHECKIN_ALLOWED_CIDRS` with trusted public IPv4 addresses/CIDR ranges. Local development may leave it empty; production check-in fails closed until the real Academy ranges are configured. The browser does not expose the Wi-Fi SSID, so the server validates the request source IP against the configured allowlist.
- Camera permission requires HTTPS on phones. Localhost is supported for development.
- Three consecutive finalized absences create an open Staff retention follow-up. Resolving the follow-up writes an audit event.
- The QR workflow does not replace teacher corrections: manual overrides still require a reason and create audit entries.


## Timed Breaks and Return Notifications — December 2, 2026

The Smart Check-In UI Sketch must include all new timed-break states in both dark and light themes. The 1.4.0 Lunacy generator adds:

- Lecturer break policy editor: allowance, reminder lead time and grace period.
- Student countdown state, pre-deadline reminder, return-due notice and unconfirmed-return guidance.
- Lecturer live monitor with On break, Return due, Overdue and Return unconfirmed states.
- Return-review queue and confirmation form requiring actual time and a 5–500 character reason.
- Return history showing QR and manual events; manual correction is auditable.

Design totals after this extension: 37 pages and 122 editable frames. Approved break allowance plus grace is not deducted from the session attendance percentage; only late arrival and overrun are. The 50% At Risk threshold remains in the future Command Center analytics scope.


---

## Product direction update — December 3, 2026

This update supersedes the original three-role / rotating-session-QR scope above for the active application workflow.

### Active roles

- **Admin** — create classrooms, generate or reissue each classroom's permanent QR code, and print the poster. No attendance oversight or account administration.
- **Administration** — read-only attendance and punctuality overview for Staff, Lecturer, Mentor, Intern and Student; can also scan QR and review their own attendance.
- **Staff, Lecturer, Mentor, Intern and Student** — scan the classroom QR with their own account and view only their own check-in history.

### Permanent classroom QR

- A QR token identifies a classroom and does not rotate.
- Only the SHA-256 token hash is stored.
- Reissuing a room QR revokes the previous poster.
- A user can record one check-in per room per Academy day.
- The room's expected daily arrival time determines Present vs Late. It defaults to 09:00 Asia/Yerevan time and is configurable per room.
- The active scanner endpoint is `POST /api/room-attendance/check-in`; personal history is `GET /api/room-attendance/mine`.
- Administration reads the 30-day role-based report from `GET /api/performance/overview`.

### Timed breaks

The timed-break backend and first frontend workflow are active as of December 4, 2026. Student session QR scans can start and end breaks; the session break policy defaults to 10 minutes, a 2-minute reminder and a 2-minute grace period. The server scheduler and notification routes are mounted. The Student Notifications page shows a live countdown and personal in-app notification history. Admin and Administration have Academy-wide break oversight; Lecturer has read-only monitoring for assigned groups. Admin can manually confirm a verified return with a required audit reason. Further design refinement remains tracked in `docs/UI_SKETCH.md`.

### Validation boundary

The GitHub branch is updated with syntax and unit-test changes. Full PostgreSQL and device-camera acceptance tests still need to run in a configured local environment. The new room-based model records successful check-ins and lateness; without a timetable or expected roster it cannot infer absences from a missing scan.

## Product direction update — December 4, 2026

This update supersedes the December 3 role boundary for administrative access.

### Active server permissions

- **Admin** — full CRUD for the existing administrative resources: classrooms, Students, Groups, Courses and Lecturers; Admin / Administration / Staff team accounts; Student / Lecturer login provisioning; all-record attendance operations; and attendance-session creation, start, close, review and QR display.
- **Administration** — read-only role-based attendance and punctuality reporting, plus personal room check-in and personal attendance history.
- **Staff** — personal room check-in and personal attendance history only. No session management, group management or participant CRUD.
- **Lecturer, Mentor, Intern and Student** — personal room check-in and personal attendance history only. No QR creation or session management.

The server permission matrix is authoritative. Frontend navigation must be derived from the same permissions but must never replace server checks.

### QR/session migration boundary

- The permanent classroom QR flow is available to all seven roles and records one personal check-in per room and Academy day.
- Admin alone creates a session, starts it, closes it, and displays its rotating session QR. Scanning never creates a new session; it joins an already-live session.
- All seven roles can scan the active session QR. Student accounts must belong to the session group and continue to use `attendance_records` plus `attendance_breaks`.
- Admin, Administration, Staff, Lecturer, Mentor and Intern session check-ins are stored in `attendance_session_checkins` with a role/name/email snapshot. This separate table avoids treating non-students as students and preserves existing Student roster and break history.
- Each non-student account can check in once per live session. Repeated scans return a duplicate-check-in response; only Student scans retain the existing break start/return behavior.
- `GET /api/attendance/mine` now returns personal session history for Student and non-student accounts. `GET /api/attendance/sessions` remains Admin-only; personal-attendance permissions do not expose the global session list.
- The scanner distinguishes the signed rotating session token from the random permanent room token and dispatches each to its correct API.

### Verification status

RBAC middleware, all-role session check-in, the non-student check-in migration, scanner routing, role-scoped break access, notification API, scheduler, role-aware frontend navigation, Student countdown/notifications and the break monitor have been updated on `feature/timed-break-notifications`. GitHub Actions validates JavaScript syntax and the Node test suite. PostgreSQL integration, scheduled notification delivery and mobile-camera acceptance still require a configured database and a real device/browser.
