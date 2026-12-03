# Smart Check-In — Picsart Academy

Smart Check-In is an Academy room-attendance workspace. The active product uses permanent QR codes assigned to classrooms, individual check-ins, punctuality tracking and server-enforced role permissions.

> Active implementation branch: `feature/lecturer-ta-room-sessions`. This branch implements the Lecturer / TA session flow using permanent classroom QR codes. Runtime verification against a PostgreSQL database is still required before merge.

## Product areas

| Workspace | Main capabilities |
|---|---|
| Admin | Manages classrooms and permanent room QR codes, administrative CRUD, attendance records, and existing sessions. Cannot create sessions. |
| Administration | Read-only attendance and punctuality overview; can scan QR and view own attendance. |
| Lecturer | Sees assigned groups, selects a group, scans its classroom QR, and creates / manages sessions for assigned groups. |
| TA (Mentor) | Same session permissions as Lecturer; sees only groups assigned to that TA. |
| Staff | Can scan classroom QR and view own attendance; cannot create or manage sessions. |
| Intern | Can scan classroom QR and view own attendance; cannot create or manage sessions. |
| Student | Can scan classroom QR and view own attendance; cannot create or manage sessions. |

The Admin role owns classroom CRUD, permanent QR administration, Student / Lecturer / Group / Course profile CRUD, existing-session management, Team Accounts CRUD for Admin / Administration / Staff / TA (Mentor), and Attendance History CRUD. Admin cannot create sessions. Lecturer and TA (the existing Mentor role) can create and manage sessions only for their assigned groups. Staff, Student, Intern and Administration cannot manage sessions. Every role can scan a classroom QR; QR-scanning permission does not grant session-management permission.

The new backend foundation stores TA-to-group assignments in `group_ta_assignments`. A partial unique PostgreSQL index permits at most one `Live` session per group; multiple future `Scheduled` sessions remain possible. Admin can manage existing sessions but the session-creation permission is deliberately absent from the Admin role.

## Technology

- Node.js and Express 5
- PostgreSQL with `pg`
- Server-side sessions with `express-session` and `connect-pg-simple`
- Password hashing with `bcryptjs`
- File uploads with `multer`
- Rate limiting for sign-in requests
- Plain JavaScript, HTML and CSS for the frontend
- Permanent classroom QR posters and in-browser camera scanning (QR renderer and decoder loaded from version-pinned CDN assets)

## Run locally on Ubuntu

### 1. Get the feature branch

```bash
git fetch origin
git switch --track origin/feature/lecturer-ta-room-sessions
```

If you already have the branch locally:

```bash
git switch feature/lecturer-ta-room-sessions
git pull
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure PostgreSQL

Create a local database user if you do not already have one:

```bash
sudo -u postgres createuser --interactive
```

Use the name `student` for the local development setup, and enable login when prompted. Then assign a password:

```bash
sudo -u postgres psql
```

In the PostgreSQL prompt:

```sql
ALTER USER student WITH PASSWORD 'your_local_password';
\q
```

Create the project database:

```bash
sudo -u postgres createdb -O student smart_checkin
```

If the user or database already exists, do not create it again.

### 4. Configure environment variables

```bash
cp .env.example .env
nano .env
```

Set your local database password, a long random session secret and a separate stable room-QR secret. Generate both secrets with `openssl rand -hex 32`. Do not rotate `ROOM_QR_SECRET` unless you intend to invalidate and reprint every classroom poster:

```env
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=smart_checkin
DB_USER=student
DB_PASSWORD=your_local_password
SESSION_SECRET=replace_with_a_long_random_secret
ROOM_QR_SECRET=replace_with_a_different_long_random_secret
NODE_ENV=development
# Optional Academy IPv4/CIDR allowlist. Empty means network restriction is not enforced.
CHECKIN_ALLOWED_CIDRS=
```

Do not commit `.env`. It is excluded by `.gitignore`.

### 5. Create or update the database schema

```bash
npm run db:setup
```

This creates the PostgreSQL tables and adds the starter Students, Groups, Lecturers and Courses data. The setup script is designed to be re-run without duplicating the seed records.

The schema includes:

- `students`, `groups`, `lecturers`, `courses`, and `group_ta_assignments`
- `app_users` and `user_sessions`
- `attendance_sessions` and `attendance_records`
- `audit_events` with an append-only database trigger

### 6. Create trusted Academy accounts

There is no public self-registration page. Trusted accounts are created from the terminal.

Create Admin, Administration, Staff, Mentor or Intern accounts:

```bash
npm run account:create -- admin
npm run account:create -- administration
npm run account:create -- staff
npm run account:create -- mentor
npm run account:create -- intern
```

The command prompts for the user's name, email and a password of at least 12 characters. Passwords are hashed before storage. The legacy `npm run staff:create` command remains available and creates a Staff account.

Convert an existing unlinked account between the trusted roles without changing its password:

```bash
npm run account:role -- admin@example.com admin
```

Use the actual account email and a target role of `admin`, `administration`, `staff`, `mentor` or `intern`. Linked Student and Lecturer accounts cannot be converted by this command.

Student and Lecturer accounts must be linked to an existing active profile:

```bash
npm run account:link -- student 12
npm run account:link -- lecturer 3
```

Replace the IDs with the corresponding profile IDs in your database. The command asks for an initial password and links the login account to the existing Student or Lecturer profile.

## 7. Start the application

```bash
npm start
```

Open:

- Application: http://localhost:3000
- Database health check: http://localhost:3000/api/health

The health endpoint should return:

```json
{
  "status": "ok",
  "database": "connected"
}
```

Run the built-in permission tests:

```bash
npm test
```

## Role-based access control

RBAC is enforced by Express middleware on the server. Hiding a navigation item or button is not authorization.

| Capability | Admin | Administration | Staff / Lecturer / Mentor / Intern / Student |
|---|---:|---:|---:|
| Create a classroom | Yes | No | No |
| Read classroom records | Yes | No | No |
| Update classroom records | Yes | No | No |
| Delete a classroom without attendance history | Yes | No | No |
| Generate / retrieve a permanent room QR | Yes | No | No |
| Download / print the classroom QR poster | Yes | No | No |
| Scan a classroom QR | Yes | Yes | Yes |
| View own attendance history | Yes | Yes | Yes |
| View individual room-attendance records | Yes | Yes (latest 250) | No |
| Review punctuality analytics by role | No | Yes | No |
| Manually create a missed attendance record | Yes | No | No |
| Correct another user's attendance record | Yes | No | No |
| Delete an erroneous / suspicious attendance record | Yes | No | No |
| Manage Student and Lecturer profiles | Yes | No | No |
| Manage TA / Mentor login accounts | Yes | No | No |
| Manage Admin / Administration / Staff accounts | Yes | No | No |
| Edit own profile and appearance | Yes | Yes | Yes |

### Session permissions

| Role | Sessions visible | Create session | Manage existing sessions |
|---|---|---:|---:|
| Admin | All sessions | No | Yes |
| Lecturer | Assigned groups only | Yes | Yes, assigned groups only |
| TA / Mentor | Assigned groups only | Yes | Yes, assigned groups only |
| Staff | None | No | No |
| Student | Own attendance only | No | No |
| Intern | None | No | No |
| Administration | None | No | No |

### Permanent classroom QR and session API

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/groups` | List all groups for Admin or assigned groups for Lecturer / TA |
| GET | `/api/groups/ta-options` | List active TA / Mentor accounts for Admin assignment |
| GET | `/api/groups/:id/teaching-assistants` | Read a group's TA assignments |
| PUT | `/api/groups/:id/teaching-assistants` | Replace a group's TA assignments |
| POST | `/api/rooms/resolve-qr` | Verify a scanned permanent room QR before session creation |
| POST | `/api/attendance/sessions` | Create a Scheduled session; requires assigned group and verified `roomToken` |
| POST | `/api/attendance/sessions/:id/start` | Start an existing session; PostgreSQL prevents a second Live session for the group |
| POST | `/api/attendance/room-check-in` | Student checks in to the active session matching their group and scanned room |
| POST | `/api/attendance/sessions/:id/close` | Close a session |
| POST | `/api/attendance/sessions/:id/finalize` | Finalize the roster and mark unresolved attendance |

The Lecturer / TA UI collects the group first, then scans the room poster, verifies the room with the server, and submits the session. Students scan the same permanent poster; the backend finds the Live session for that room and the Student's assigned group. Staff, Intern, Administration and Admin continue to use the general room check-in flow where applicable.

The room QR token is a deterministic HMAC derived from the classroom ID and a stable server secret; only its SHA-256 hash is stored in PostgreSQL. Admin can download or print the same QR repeatedly without changing the code. Keep `ROOM_QR_SECRET` (or the fallback `SESSION_SECRET`) unchanged; rotating it invalidates existing posters. QR codes issued by the older random-token implementation cannot be reconstructed from their hashes and require a one-time replacement. The scanner uses the signed-in account to identify the person; the QR itself identifies only the room.

## API outline

### Authentication

| Method | Endpoint | Purpose |
|---|---|---|
| POST | `/api/auth/login` | Sign in |
| POST | `/api/auth/logout` | Sign out |
| GET | `/api/auth/me` | Current authenticated account |

### Profiles and user accounts

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/profile` | Read own profile and privileges |
| PATCH | `/api/profile` | Update own name and bio |
| POST | `/api/profile/avatar` | Upload own JPG, PNG or WebP avatar (max 3 MB) |
| GET | `/api/users` | Staff: list accounts |
| POST | `/api/users` | Staff: provision Student or Lecturer login |
| PATCH | `/api/users/:id/status` | Staff: activate/deactivate an account |

### Academy records

Students, Groups, Lecturers and Courses expose REST CRUD endpoints. Example for Students:

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/students` | List students |
| GET | `/api/students/:id` | Read one student |
| POST | `/api/students` | Create student |
| PATCH | `/api/students/:id` | Update student |
| DELETE | `/api/students/:id` | Delete student |

The equivalent resource endpoints are `/api/groups`, `/api/lecturers` and `/api/courses`. Admin-only writes and role-scoped reads are checked on the server.

### Admin team accounts

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/admin/accounts` | Admin: list Admin, Administration and Staff accounts |
| GET | `/api/admin/accounts/:id` | Admin: read one allowed team account |
| POST | `/api/admin/accounts` | Admin: create an Admin, Administration or Staff account |
| PATCH | `/api/admin/accounts/:id` | Admin: update name, email, role, status or password |
| DELETE | `/api/admin/accounts/:id` | Admin: delete an account when no attendance history depends on it |

This API is protected by an Admin-only role check. It returns only Admin, Administration, Staff and TA / Mentor accounts. Passwords are hashed with bcrypt. The final active Admin cannot be demoted, deactivated or deleted. When an account already owns attendance history, deletion is blocked and the account can instead be marked Inactive.

### Admin attendance history

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/admin/attendance` | Admin: list up to 1,000 latest room-attendance records |
| GET | `/api/admin/attendance/:id` | Admin: read one attendance record |
| GET | `/api/admin/attendance/options` | Admin: load active people and classrooms for manual entries |
| POST | `/api/admin/attendance` | Admin: manually create a missed check-in |
| PATCH | `/api/admin/attendance/:id` | Admin: correct room, check-in time or status |
| DELETE | `/api/admin/attendance/:id` | Admin: delete an erroneous or suspicious attendance record |

This API is Admin-only. Manual creation requires an active account belonging to Student, Lecturer, Mentor, Intern or Staff, an active classroom, a check-in time and a reason. Corrections and deletions also require a reason. Every manual create, correction and deletion writes the full before/after context into the append-only audit log; deleted attendance data remains represented in that audit event. Records edited by Admin are marked `Manual`. The user's identity cannot be changed through attendance editing.

The server derives the Academy date and expected arrival using `Asia/Yerevan`. Attendance status is calculated automatically from the room's expected arrival time unless Admin deliberately selects a Present/Late override. A person can have only one record per classroom per Academy date; duplicate manual creation is rejected and the existing record can be corrected instead.

### Room QR attendance and performance

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/rooms` | Admin: list registered classrooms and QR status |
| POST | `/api/rooms` | Admin: create a classroom and expected arrival time |
| PATCH | `/api/rooms/:id` | Admin: update room code, name, location, expected time or status |
| DELETE | `/api/rooms/:id` | Admin: delete a classroom only when it has no attendance history |
| POST | `/api/rooms/:id/qr` | Admin: generate or replace the permanent QR token |
| POST | `/api/room-attendance/check-in` | Signed-in user: record a room check-in from the scanned QR |
| GET | `/api/room-attendance/mine` | Read the current user's personal attendance history |
| GET | `/api/performance/overview` | Administration: read role-based attendance and lateness totals |

Admin's classroom CRUD manages room records. The separate Team Accounts CRUD manages Admin, Administration, Staff and TA / Mentor accounts. Student and Lecturer profiles are managed in their own CRUD pages; their login accounts are separate from profile records. The Attendance History CRUD manages their check-in records only, not their identity/profile data. A room with check-in records cannot be hard-deleted because that would compromise attendance history; mark it Inactive instead. All room changes are recorded in the append-only audit log.

A classroom has one active printable QR code. The QR token is stored as a hash; the raw token is returned only when a new QR is generated. Replacing the code deactivates the previous token, so the old poster must be removed.

The room attendance record is unique per user, room and Academy calendar day. A second scan for the same room and day returns a duplicate-check-in response rather than toggling a break state. The server calculates the local attendance date and expected arrival in the `Asia/Yerevan` time zone. Each room has an expected daily arrival time, defaulting to 09:00 and configurable when the room is created. Check-ins after that time are marked Late and include the number of minutes late.

The server continues to enforce `CHECKIN_ALLOWED_CIDRS`. In production, configure it with the Academy's trusted public IPv4 address or CIDR ranges before enabling check-in. The browser cannot read a Wi-Fi SSID; the server can only validate the request IP against the allowlist. A printed static QR is a room identifier, not cryptographic proof of physical presence, so the network restriction and operational controls remain important.

The Administration dashboard reports check-ins and punctuality for the last 30 days, grouped by Staff, Lecturer, Mentor, Intern and Student. Class sessions now have group rosters and room associations. Session attendance is separate from general room check-ins; absence is finalized only through the explicit session-finalization action.

The Admin workspace also includes a **Team Accounts** CRUD with an Admin / Administration / Staff / TA (Mentor) role allowlist. It supports create, read, update and delete operations, password hashing, append-only audit events and protection for the last active Admin. Accounts with attendance history cannot be hard-deleted; they must be deactivated instead.

The Admin workspace includes a live **Attendance History** screen backed by `room_attendance`. Admin can review the latest 1,000 real check-ins, search and filter by role/status, create a manual record when in-person attendance is verified but a QR scan was missed, correct the check-in time/status/room, and delete an erroneous or suspicious check-in. Every manual operation requires a reason and is written to the immutable Audit Log. The history covers Student, Lecturer, Mentor, Intern and Staff attendance; it does not provide CRUD for those people's profiles or accounts.

The same Admin page has a separate **Demo Records** mode containing 20 fictional people across Student, Lecturer, Mentor, Intern and Staff roles. Demo attendance supports create, read, update and delete for UI testing. Its changes persist in the current browser's localStorage only, can be reset to the original sample set, and never create or alter PostgreSQL rows. The Live Records and Demo Records modes are deliberately separated and clearly labelled.

The existing Academy network allowlist blocks check-ins from IP addresses outside configured Academy ranges. A static QR code alone cannot prove physical presence, and this application does not infer a person's physical location from a scan. Admin should verify attendance with the responsible instructor before adding a manual record or removing a questionable one.

### Legacy attendance data

Historical attendance-break records and calculations are retained for compatibility. The notification-specific migration, inactive notification route and unused scheduler are not applied or mounted. Break Notifications are a Proposed Feature / Future Concept for UI Sketch only; no notification endpoints, notification table migration, scheduler or delivery logic is active. The old rotating session QR endpoint returns HTTP 410.

## Project structure

```text
.
├── db/
│   ├── schema.sql
│   └── seed.sql
├── docs/
│   ├── REMASTER_SCOPE.md
│   └── Smart Check-in CRUD.postman_collection.json
├── public/
│   ├── css/
│   │   ├── styles.css
│   │   ├── animations.css
│   │   └── academy-remaster.css
│   ├── js/
│   │   └── portal.js
│   └── uploads/avatars/
├── scripts/
│   ├── setupDatabase.js
│   ├── createStaffAccount.js
│   └── createLinkedAccount.js
├── src/
│   ├── db/pool.js
│   ├── middleware/auth.js
│   ├── routes/
│   └── utils/
│       ├── databaseErrors.js
│       ├── qrTokens.js
│       ├── roomQrTokens.js
│       └── networkAccess.js
├── tests/
│   ├── rbac.test.js
│   ├── qrTokens.test.js
│   └── networkAccess.test.js
├── server.js
└── package.json
```

## UI Sketch

The separate `docs/UI_SKETCH.md` document tracks concepts that are not part of the live attendance workflow; it is not a page or navigation item in the application. The first concept is **Break & Return**:

1. Scan to start a break.
2. Show a countdown and reminder.
3. Prompt the user to return to class.
4. Scan again to confirm return.

This concept is design-only. It does not start timers, create attendance transitions or send break notifications in the live product. Historical break tables and records remain for compatibility; notification-specific migrations, API routes and scheduler code are not part of the active implementation.

Future concepts should be added to the separate UI Sketch design source before they are considered for implementation. The actual Lunacy `.free` source document is not included in this GitHub repository; `docs/UI_SKETCH.md` is a lightweight written reference only.

## Current implementation boundaries

- Room attendance is recorded once per user, room and Academy calendar day.
- The expected daily arrival time is configured per room and defaults to 09:00 Asia/Yerevan time.
- The Administration report is based on recorded room check-ins over the previous 30 days. Session absence is tracked separately through each class roster and explicit finalization.
- Static QR codes identify a room, not the person. The account session identifies the user; the configured Academy IP allowlist restricts where scans are accepted.
- Full end-to-end verification still requires a real PostgreSQL database and camera tests on HTTPS-enabled devices.


## Session authorization rules (backend phase)

- Admin may read, start, close, finalize and manage existing sessions, but cannot create them.
- Lecturer may create and manage sessions only for groups where `groups.lecturer_id` matches the linked Lecturer profile.
- TA uses the existing `mentor` account role. An Admin assigns active Mentor accounts to groups through `PUT /api/groups/:id/teaching-assistants` with `{ "mentorUserIds": [1, 2] }`.
- Lecturer and TA can read only their assigned groups and sessions.
- Staff, Student, Intern and Administration have no session creation or management permissions.
- PostgreSQL enforces at most one `Live` session per group. A conflicting attempt to start another Live session returns HTTP 409 (`GROUP_SESSION_ALREADY_LIVE`).
- The database setup script applies `20261204_lecturer_ta_session_rules.sql`. If duplicate Live sessions already exist for a group, setup stops and requires an explicit reconciliation; it does not silently close or delete historical sessions.

This branch also binds new sessions to a verified permanent classroom QR, lets Students check in to the active session associated with their group and room, and updates the Lecturer / TA and Student scanner UI to use the permanent classroom poster. Existing historical sessions may have no room association.
