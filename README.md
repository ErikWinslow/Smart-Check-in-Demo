# Smart Check-In — Picsart Academy

Smart Check-In is an Academy room-attendance workspace. The active product uses permanent QR codes assigned to classrooms, individual check-ins, punctuality tracking and server-enforced role permissions.

> Active implementation branch: `feature/timed-break-notifications`. Review this branch before merging it into `main`.

## Product areas

| Workspace | Main capabilities |
|---|---|
| Admin | Create classrooms, issue permanent room QR codes, print posters and replace invalidated codes. No attendance review or account-management access. |
| Administration | Read-only attendance and punctuality overview across Staff, Lecturers, Mentors, Interns and Students. Can also scan QR and view own attendance. |
| Staff | Scan classroom QR codes and view own attendance and lateness history. |
| Lecturer | Scan classroom QR codes and view own attendance and lateness history. |
| Mentor | Scan classroom QR codes and view own attendance and lateness history. |
| Intern | Scan classroom QR codes and view own attendance and lateness history. |
| Student | Scan classroom QR codes and view own attendance and lateness history. |

The Admin role is deliberately limited to classroom QR administration. All other user roles have their own camera scanner and can access only their personal check-in history. Administration is a separate, read-only oversight role.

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
| Generate / reissue a permanent room QR | Yes | No | No |
| Print the classroom QR poster | Yes | No | No |
| Scan a classroom QR | No | Yes | Yes |
| View own attendance history | No | Yes | Yes |
| View Academy-wide attendance by role | No | Yes | No |
| Review other users' punctuality | No | Yes | No |
| Edit another user's attendance | No | No | No |
| Manage Academy people / accounts | No | No | No |
| Edit own profile and appearance | Yes | Yes | Yes |

The room QR token is a random secret. Only its SHA-256 hash is stored in PostgreSQL. Reissuing a room's QR invalidates the previous printed code. The scanner uses the signed-in account to identify the person; the QR itself identifies only the room.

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

### Room QR attendance and performance

| Method | Endpoint | Purpose |
|---|---|---|
| GET | `/api/rooms` | Admin: list registered classrooms and QR status |
| POST | `/api/rooms` | Admin: create a classroom and expected arrival time |
| POST | `/api/rooms/:id/qr` | Admin: generate or replace the permanent QR token |
| POST | `/api/room-attendance/check-in` | Signed-in user: record a room check-in from the scanned QR |
| GET | `/api/room-attendance/mine` | Read the current user's personal attendance history |
| GET | `/api/performance/overview` | Administration: read role-based attendance and lateness totals |

A classroom has one active printable QR code. The QR token is stored as a hash; the raw token is returned only when a new QR is generated. Replacing the code deactivates the previous token, so the old poster must be removed.

The room attendance record is unique per user, room and Academy calendar day. A second scan for the same room and day returns a duplicate-check-in response rather than toggling a break state. The server calculates the local attendance date and expected arrival in the `Asia/Yerevan` time zone. Each room has an expected daily arrival time, defaulting to 09:00 and configurable when the room is created. Check-ins after that time are marked Late and include the number of minutes late.

The server continues to enforce `CHECKIN_ALLOWED_CIDRS`. In production, configure it with the Academy's trusted public IPv4 address or CIDR ranges before enabling check-in. The browser cannot read a Wi-Fi SSID; the server can only validate the request IP against the allowlist. A printed static QR is a room identifier, not cryptographic proof of physical presence, so the network restriction and operational controls remain important.

The Administration dashboard reports check-ins and punctuality for the last 30 days, grouped by Staff, Lecturer, Mentor, Intern and Student. The current room-based model has no class timetable or daily roster, so it can report recorded check-ins and late arrivals but cannot reliably infer absences for people who were expected but never scanned.

### Legacy attendance data

The previous rotating session QR and timed-break schema are retained in PostgreSQL so existing historical records are not destroyed. The old timed-break widget and its scheduled notification service are no longer loaded by the active website. The old session check-in APIs do not receive permissions from the new roles. Break & Return is now a design-only concept in the UI Sketch area.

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

## UI Sketch

The active website contains a separate **UI Sketch** section for concepts that are not yet part of the live attendance workflow. The first concept is **Break & Return**: scan to start a break, countdown and reminder, return to the classroom, then scan to confirm return. It is explicitly design-only and does not trigger timers, attendance transitions or notifications in the live product.

Future design ideas should be added to the UI Sketch section before they are considered for implementation. The actual Lunacy `.free` source document is not included in this GitHub repository; this branch contains the in-app UI Sketch area and its concept description.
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
