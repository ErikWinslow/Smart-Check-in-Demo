# Smart Check-In — Picsart Academy

Smart Check-In is an Academy attendance workspace with server-enforced RBAC. Admin creates one permanent QR poster for each Academy group. The assigned Lecturer selects that group and scans its poster to create and start the live attendance session. Students then scan the same poster to record attendance. Admin generates and prints group QR posters but never scans QR codes.

> Active implementation branch: `feature/timed-break-notifications`. Review this branch before merging it into `main`.

## Product areas

| Workspace | Main capabilities |
|---|---|
| Admin | Full CRUD for classrooms, Students, Groups, Courses and Lecturers; team-account CRUD; Student / Lecturer login provisioning; attendance history management; permanent group QR generation and printing; session review, close and finalization. Admin does not scan QR codes. |
| Administration | Read-only attendance and punctuality overview. Can scan a group's permanent QR during an active session and view own attendance. |
| Staff | Scan a group's permanent QR during an active session and view own attendance. |
| Lecturer | View assigned groups, select the group being taught, and scan its permanent QR to create and start the session; scan records Lecturer attendance. |
| Mentor | Scan a group's permanent QR during an active session and view own attendance. |
| Intern | Scan a group's permanent QR during an active session and view own attendance. |
| Student | Scan the same group QR after the Lecturer starts the session to record one attendance check-in for that session. |

Admin is the only role that can create or replace permanent group QR posters. Lecturer is the only role that can create and start an attendance session by scanning a poster. All six non-Admin roles can check in by scanning the active group's permanent QR; Admin has no QR scanning permission.

## Technology

- Node.js and Express 5
- PostgreSQL with `pg`, plus Prisma ORM (`@prisma/client` with `@prisma/adapter-pg`) for simple CRUD routes
- Server-side sessions with `express-session` and `connect-pg-simple`
- Password hashing with `bcryptjs`
- File uploads with `multer`
- Rate limiting for sign-in requests
- Plain JavaScript, HTML and CSS for the frontend
- Permanent group QR posters and in-browser camera scanning (QR renderer and decoder loaded from version-pinned CDN assets)

## Run locally on Ubuntu

### 1. Get the feature branch

```bash
git fetch origin
git switch --track origin/feature/timed-break-notifications
```

If you already have the branch locally:

```bash
git switch feature/timed-break-notifications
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

Set your local database password and a long random session secret:

```env
DB_HOST=127.0.0.1
DB_PORT=5432
DB_NAME=smart_checkin
DB_USER=student
DB_PASSWORD=your_local_password
SESSION_SECRET=replace_with_a_long_random_secret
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

`db/schema.sql` remains the single source of truth for the schema. Prisma reads it from the database instead of running its own migrations: `npm install` runs `prisma generate` automatically, and after changing `db/schema.sql` and running `npm run db:setup` you refresh `prisma/schema.prisma` with:

```bash
npm run prisma:pull
```

Do not use `prisma migrate` or `prisma db push`: Prisma does not model the schema's CHECK constraints, expression indexes or the append-only `audit_events` trigger, so it would try to drop them.

The schema includes:

- `students`, `groups`, `lecturers`, `courses`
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

| Capability | Admin | Administration | Staff | Lecturer | Mentor | Intern | Student |
|---|---:|---:|---:|---:|---:|---:|---:|
| CRUD classrooms | Yes | No | No | No | No | No | No |
| CRUD Students, Groups, Courses and Lecturers | Yes | No | No | No | No | No | No |
| Manage Admin / Administration / Staff accounts | Yes | No | No | No | No | No | No |
| Provision Student / Lecturer login accounts | Yes | No | No | No | No | No | No |
| Generate or replace permanent group QR posters | Yes | No | No | No | No | No | No |
| Select an assigned group and start a session by scanning its QR | No | No | No | Yes | No | No | No |
| Scan the permanent group QR to check into an active session | No | Yes | Yes | Yes | Yes | Yes | Yes |
| Check out of the session (scan again or **Check out** button) | No | No | No | Yes | No | No | Yes |
| Close / review / finalize attendance sessions | Yes | No | No | No | No | No | No |
| View own attendance history | Yes | Yes | Yes | Yes | Yes | Yes | Yes |
| Manually manage legacy attendance records | Yes | No | No | No | No | No | No |
| Review punctuality analytics by role | No | Yes | No | No | No | No | No |
| Edit own profile and appearance | Yes | Yes | Yes | Yes | Yes | Yes | Yes |

A permanent QR token is generated for each active group. Only its SHA-256 hash is stored in PostgreSQL; the raw token is returned only when Admin generates or reissues the code. Reissuing a group's QR invalidates the old poster. The QR identifies the group, while the signed-in Academy account identifies the person.

**Group QR workflow:** Admin opens **Groups**, generates one permanent QR poster per group, and prints it for placement with that group. When class begins, the Lecturer selects one of their assigned groups in **Scan group QR** and scans that group's poster. The server verifies that the selected group matches the QR and belongs to the Lecturer, then creates and starts a session (90 minutes by default; the Lecturer can choose 60, 90, 120, 180 or 240 minutes) and records the Lecturer's check-in. Students scan the same poster after the session is live; the server verifies their linked Student profile and group membership, then records one check-in per Student per session. A scan before the Lecturer starts the session returns `409`. Other non-Admin Academy roles can scan the same group QR to record their own check-in during the live session.

**Check-out (Students and Lecturers only):** scanning the same group poster again, or pressing **Check out**, records the leaving time once per session. It is accepted from one minute after check-in until 15 minutes after the session ends, unless attendance has been finalized; time after the session end is not counted. A forgotten check-out is shown as **No check-out** and time in session is counted to the session end. A Lecturer's check-out does not close the session. If a Lecturer scans within those 15 minutes without having checked out, the scan checks them out; the next scan starts a new session.

`POST /api/groups/:id/qr` is Admin-only. `POST /api/group-attendance/scan` is available to the six non-Admin roles. Admin has no group, room or session check-in permission. Admin manages and closes sessions from **Sessions**; the session does not have a second rotating QR code.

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
| GET | `/api/users` | Admin: list accounts |
| POST | `/api/users` | Admin: provision Student or Lecturer login |
| PATCH | `/api/users/:id/status` | Admin: activate/deactivate an account |
| POST | `/api/users/:id/role` | Admin: change an account role (reason required; Admin role needs the acting Admin password). Student/Lecturer profiles are set Inactive, not deleted |
| GET | `/api/users/:id/history` | Admin: role changes and attendance of an account, including former Student profiles |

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

This API is protected by an Admin-only role check. It never returns Student, Intern, Lecturer or Mentor accounts. Passwords are hashed with bcrypt. The final active Admin cannot be demoted, deactivated or deleted. When an account already owns attendance history, deletion is blocked and the account can instead be marked Inactive.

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

### Group QR attendance and performance

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/groups` | Admin: list groups; Lecturer: list assigned groups |
| POST | `/api/groups/:id/qr` | Admin: generate or replace the permanent group QR token |
| POST | `/api/group-attendance/scan` | Signed-in non-Admin user: Lecturer starts a session, or participant checks in |
| POST | `/api/group-attendance/check-out` | Student or Lecturer: check out of the current session |
| GET | `/api/attendance/mine` | Read the current user's personal session attendance history |
| GET | `/api/attendance/sessions` | Admin: list attendance sessions |
| GET | `/api/attendance/sessions/:id/records` | Admin: review a session roster |
| POST | `/api/attendance/sessions/:id/close` | Admin: close a live session |
| GET | `/api/performance/overview` | Administration: read attendance and punctuality totals |

Each active group can have one current permanent QR code. The token is stored as a hash; the raw token is returned only when Admin generates a new poster. Replacing the QR deactivates the previous token, so the old poster must be removed.

The Lecturer scanner loads only the Lecturer's assigned groups. The selected group ID is sent alongside the scanned token; the server verifies the QR's group ID, the selected group ID, and the Lecturer's linked profile assignment. Only a Lecturer can create and start a session through this scan action. A Student cannot start a session: the scan returns `409` until the Lecturer has started that group's session. Students can check in only when their active Student profile belongs to the QR's group. Each Student has one check-in and one check-out per session: the second scan checks the Student out, further scans return `409`.

The default session duration is 90 minutes. Lecturer can choose 60, 90, 120, 180 or 240 minutes in the scanner. The server validates a 30–240 minute range, creates roster rows from active Students assigned to the group, starts the session immediately, and records the Lecturer's check-in. Other non-Admin Academy roles can scan the permanent poster to check in while the session remains live.

The server enforces `CHECKIN_ALLOWED_CIDRS`. In production, configure it with the Academy's trusted public IPv4 address or CIDR ranges before enabling check-in. The browser cannot read a Wi-Fi SSID; the server validates the request IP against the allowlist. A printed static QR identifies a group but does not prove physical presence, so the network allowlist and normal classroom controls remain important.

Classroom records remain available in the separate **Classrooms** CRUD. The previous daily room QR check-in endpoint is no longer mounted; the separate legacy room-attendance history and Admin's audited manual attendance tools are retained for existing records and compatibility. New check-ins use group sessions.

The Admin workspace also includes **Team Accounts** CRUD with a strict Admin / Administration / Staff role allowlist. It supports create, read, update and delete operations, password hashing, append-only audit events and protection for the last active Admin. Accounts with attendance history cannot be hard-deleted; they must be deactivated instead.

The Admin workspace includes an **Attendance History** screen for legacy room-attendance records and audited manual entries. Manual creation, correction and deletion require a reason and are written to the immutable Audit Log. This legacy history is separate from the new group-session roster workflow.

The same Admin page has a separate **Demo Records** mode containing 20 fictional people across Student, Lecturer, Mentor, Intern and Staff roles. Demo attendance supports create, read, update and delete for UI testing. Its changes persist in the current browser's localStorage only, can be reset to the original sample set, and never create or alter PostgreSQL rows. The Live Records and Demo Records modes are deliberately separated and clearly labelled.

### Live sessions

A session is started only by a Lecturer scanning the permanent QR poster for one of their assigned groups after selecting that group in the scanner. The server creates the session and Student roster, records the Lecturer check-in, and marks the session Live. Students then scan the same printed poster; they do not need a second, rotating session QR.

Admin does not scan QR codes and does not start sessions. Admin can review the attendance roster, close a live session, and explicitly finalize unresolved Student records from the **Sessions** workspace.

**Break Monitor and Student Notifications are removed from the active product.** There is no Break Monitor page, Student break workflow, break countdown, notification center, break QR toggle, or active break-notification scheduler. Historical schema and records are retained only for compatibility; the break routes are unmounted.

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
│   ├── db/pool.js          # pg pool (shared with Prisma)
│   ├── db/prisma.js        # Prisma client over the pg pool
│   ├── db/databaseUrl.js   # builds the Prisma URL from DB_* variables
│   ├── middleware/auth.js
│   ├── routes/
│   └── utils/
│       ├── databaseErrors.js
│       ├── groupQrTokens.js
│       └── networkAccess.js
├── tests/
│   ├── rbac.test.js
│   ├── groupQrTokens.test.js
│   └── networkAccess.test.js
├── server.js
└── package.json
```

## UI Sketch

The separate `docs/UI_SKETCH.md` document tracks concepts that are not part of the live attendance workflow; it is not a page or navigation item in the application. One future concept is **Break & Return**:

1. Scan to start a break.
2. Show a countdown and reminder.
3. Prompt the user to return to class.
4. Scan again to confirm return.

Break & Return is not implemented in the active product. No Student countdown, notification center or Break Monitor is exposed. The legacy break tables and migrations are preserved only for compatibility.

Future concepts should be added to the separate UI Sketch design source before they are considered for implementation. The actual Lunacy `.free` source document is not included in this GitHub repository; `docs/UI_SKETCH.md` is a lightweight written reference only.

## Current implementation boundaries

- Room attendance is recorded once per user, room and Academy calendar day.
- The expected daily arrival time is configured per room and defaults to 09:00 Asia/Yerevan time.
- The Administration report is based on recorded check-ins over the previous 30 days. There is no session roster in this new flow, so missing scans cannot be reliably classified as absences.
- Static QR codes identify a room, not the person. The account session identifies the user; the configured Academy IP allowlist restricts where scans are accepted.
- Full end-to-end verification still requires a real PostgreSQL database and camera tests on HTTPS-enabled devices.
