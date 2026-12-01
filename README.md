# Smart Check-In — Picsart Academy

Smart Check-In is an Academy workspace for students, lecturers and staff. This branch is the ongoing product remaster: dark graphite surfaces, restrained violet accents, Academy-branded sign-in, role-specific navigation, PostgreSQL-backed records and server-enforced role permissions.

> Active development branch: `feature/postgresql-crud`. Keep `main` untouched until this branch has been reviewed and the acceptance checks pass.

## Product areas

| Workspace | Main capabilities |
|---|---|
| Staff | Academy overview; CRUD for students, lecturers, groups and courses; user-account provisioning; session management; attendance corrections; three-absence retention follow-ups; group reports; audit history |
| Lecturer | Assigned groups; sessions for assigned groups; attendance review and corrections with a reason; own profile |
| Student | Personal overview; camera-based QR check-in; own attendance history; personal profile and avatar |

Each account has a separate profile with its name, email, role, bio and profile photo. Student profiles include their student ID and group; Lecturer profiles include assigned groups; Staff profiles show Academy-wide privileges.

The interface no longer uses the old role-preview dropdown as an authorization mechanism. Users sign in with an account provided by Academy staff. Navigation is selected from the authenticated server-side identity.

## Technology

- Node.js and Express 5
- PostgreSQL with `pg`
- Server-side sessions with `express-session` and `connect-pg-simple`
- Password hashing with `bcryptjs`
- File uploads with `multer`
- Rate limiting for sign-in requests
- Plain JavaScript, HTML and CSS for the frontend
- Rotating QR display and in-browser camera scanning (QR renderer and decoder loaded from version-pinned CDN assets)

## Run locally on Ubuntu

### 1. Get the feature branch

```bash
git fetch origin
git switch --track origin/feature/postgresql-crud
```

If you already have the branch locally:

```bash
git switch feature/postgresql-crud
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

The schema includes:

- `students`, `groups`, `lecturers`, `courses`
- `app_users` and `user_sessions`
- `attendance_sessions` and `attendance_records`
- `audit_events` with an append-only database trigger

### 6. Create the first Staff account

There is intentionally no public Staff registration page. Create the first Staff login from the terminal:

```bash
npm run staff:create
```

Enter the Staff member's full name, email and a password of at least 12 characters. The password is hashed before it is stored.

Staff can provision Student and Lecturer logins from **User accounts** in the application. The login is linked to an existing student or lecturer profile. Staff accounts are created through the trusted bootstrap command.

### 7. Start the application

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

RBAC is enforced on the Express API. Hiding a navigation item or button is not considered authorization.

| Capability | Staff | Lecturer | Student |
|---|---:|---:|---:|
| Academy-wide student CRUD | Yes | No | No |
| Lecturer CRUD | Yes | No | No |
| Group and course management | Yes | No | No |
| Read assigned groups | Yes | Yes | Own only |
| Create sessions | Any group | Assigned groups | No |
| Review session attendance | Any group | Assigned groups | Own history |
| Correct attendance | Any group | Assigned groups | No |
| Change attendance with mandatory reason | Yes | Yes | No |
| View/export group reports | All groups | Assigned groups | No |
| Manage login accounts | Yes | No | No |
| Edit own profile and photo | Yes | Yes | Yes |
| Read Academy audit history | Yes | No | No |

The server reloads the active account from PostgreSQL for authenticated requests. Session cookies are HTTP-only and use `SameSite=Lax`; production cookies are marked Secure. Sign-in requests are rate-limited.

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

The equivalent resource endpoints are `/api/groups`, `/api/lecturers` and `/api/courses`. Staff-only writes and role-scoped reads are checked on the server.

### Attendance and reports

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/attendance/sessions` | List sessions within the current role's scope |
| POST | `/api/attendance/sessions` | Create a scheduled session |
| POST | `/api/attendance/sessions/:id/start` | Start a scheduled session and enable live QR check-in |
| GET | `/api/attendance/sessions/:id/qr` | Get the current signed rotating QR token (Staff / assigned Lecturer) |
| POST | `/api/attendance/check-in` | Student checks in using the scanned QR token |
| GET | `/api/attendance/sessions/:id/records` | Read a session roster (Staff / assigned Lecturer) |
| GET | `/api/attendance/sessions/:id/events` | Authenticated Server-Sent Events stream for live roster updates (Staff / assigned Lecturer) |
| PATCH | `/api/attendance/records/:id` | Correct a status; reason required |
| POST | `/api/attendance/sessions/:id/close` | Close a session |
| POST | `/api/attendance/sessions/:id/finalize` | Finalize remaining attendance after close; reason required |
| GET | `/api/attendance/mine` | Read own Student attendance |
| GET | `/api/reports/groups/:id` | Read a group report |
| GET | `/api/reports/groups/:id.csv` | Export a group report |
| GET | `/api/analytics/overview` | Staff: read PostgreSQL-backed attendance analytics and open retention follow-ups |
| POST | `/api/analytics/follow-ups/:id/resolve` | Staff: resolve a retention follow-up and audit the action |
| GET | `/api/audit` | Staff: read audit events |

Attendance records and corrections are stored in PostgreSQL. Closing a session does not automatically mark pending students absent; a separate finalization action is required and audited. Manual attendance corrections write the actor, old status, new status, reason and timestamp to `audit_events`. Audit rows cannot be updated or deleted through the database trigger.

### QR Check-In flow

1. A Staff member or Lecturer creates a session for a group.
2. The assigned Lecturer (or Staff) selects **Start session**. The session becomes `Live`.
3. The **Active QR session** screen displays a QR code and countdown. A signed HMAC token is regenerated at the configured 30-, 45- or 60-second interval.
4. A Student opens **Scan QR**, grants camera permission, and scans the lecturer's screen. Attendance is recorded against the authenticated Student profile; the browser cannot submit another student's ID.
5. The server verifies the token signature and expiry, live session, account status, group membership, and optional Academy network allowlist. One unique attendance row per student/session prevents duplicate check-ins. The record is marked `Present` or `Late`, and an immutable audit event is written.
6. The Lecturer's roster refreshes automatically while the QR screen is open.

Camera access requires a secure browser context. `localhost` works for desktop development; mobile devices must open the application through HTTPS. The browser does not expose the Wi-Fi SSID to ordinary web applications. To restrict check-in to the Academy network, configure `CHECKIN_ALLOWED_CIDRS` with the Academy's public IPv4 address or CIDR ranges. With this setting empty, local development check-in is allowed without a network restriction; the API reports that network verification is not configured. The QR scanner uses camera access plus a QR decoder; if the CDN cannot load, scanning cannot start.

After each attendance finalization, the server checks each student's three most recent finalized sessions. Three consecutive `Absent` records create one open `retention_followups` item for Staff. Staff can resolve it from Analytics; the resolution is recorded in the audit log.

The Lecturer live roster uses an authenticated Server-Sent Events (SSE) stream. Successful QR check-ins, break transitions, manual attendance corrections, session closure and finalization publish push events. The browser falls back to six-second polling while the stream is unavailable; the rotating QR token continues to refresh independently.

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
│   └── createStaffAccount.js
├── src/
│   ├── db/pool.js
│   ├── middleware/auth.js
│   ├── routes/
│   └── utils/
│       ├── databaseErrors.js
│       ├── qrTokens.js
│       └── networkAccess.js
├── tests/
│   ├── rbac.test.js
│   ├── qrTokens.test.js
│   └── networkAccess.test.js
├── server.js
└── package.json
```

## UI Sketch synchronization

The product design source is `Smart-Checkin.free` in Lunacy. New screens and workflows must be reflected in that file as well as in the application. The current screen inventory and acceptance criteria are tracked in [docs/REMASTER_SCOPE.md](docs/REMASTER_SCOPE.md). The QR workflow adds a Lecturer Active QR screen (large rotating code, expiry countdown, fullscreen action and live roster) and a Student Scan QR screen (camera permission, rear-camera preview, scan state, denied-permission state and check-in success/error states). These additions must also be copied into the Lunacy source document.

The application now has a dedicated sign-in, role-based workspaces, profile views, data-management tables and modal workflows. The updated UI Sketch should include the additional states listed in the scope document: account provisioning, attendance correction, group reports, permission denied, loading, empty, validation-error and success.

## Timed Breaks and Return Notifications

Sessions support a lecturer-configured break allowance, reminder lead time and grace period. Students receive persistent in-app reminders before the return deadline and a return-due notice when it expires. The lecturer dashboard includes a scoped live break monitor and an auditable manual-return confirmation for students who forget to scan on the way back.

The attendance percentage is separate from physical in-class seconds: approved break allowance and grace are not penalized; only late arrival and break overrun reduce the session score. Excused records are excluded from percentage averages. The future 50% At Risk classification remains a Command Center analytics responsibility.

Apply the new local database migration with `npm run db:setup` after verifying `.env` points to a development database. See [docs/timed-breaks.md](docs/timed-breaks.md) for rules, API endpoints and limitations.

The updated Lunacy UI Sketch generator is version 1.4.0 (37 pages / 122 editable frames), with student notifications, lecturer break policy and return-resolution flows. The generator remains additive; run it on a duplicate of the existing .free document first.

## Current implementation boundaries

This is an active development branch, not a production release. The current work adds the real login/session foundation, role permission middleware, PostgreSQL user/profile/attendance schema, CRUD-backed records, attendance correction, CSV group reports and a remastered application shell.

The following still require end-to-end verification or further implementation before production use:

- Configure `CHECKIN_ALLOWED_CIDRS` with the Academy's real public IPv4/CIDR ranges in the production host. Production check-in now fails closed with HTTP 503 until this allowlist is configured; local development may leave it empty.
- Complete the actual Lunacy UI Sketch update and visual QA. The application code and this screen inventory are updated, but the binary `.free` source design file is not stored in this repository.
- Full integration tests against a fresh PostgreSQL instance and role-specific test accounts, including camera scanning on physical iOS and Android devices over HTTPS.
- Connect the local retention-follow-up queue to an external Core Engine / Retention Radar service once that service's API contract, authentication method and credentials are supplied; the current app records and surfaces follow-up tasks internally.
- Production-grade avatar content validation and deployment storage strategy.
- Additional CRUD auditing and tests for delete/modify edge cases.
