# Smart Check-In — Picsart Academy

Smart Check-In is an Academy workspace for students, lecturers and staff. This branch is the ongoing product remaster: dark graphite surfaces, restrained violet accents, Academy-branded sign-in, role-specific navigation, PostgreSQL-backed records and server-enforced role permissions.

> Active development branch: `feature/postgresql-crud`. Keep `main` untouched until this branch has been reviewed and the acceptance checks pass.

## Product areas

| Workspace | Main capabilities |
|---|---|
| Staff | Academy overview; CRUD for students, lecturers, groups and courses; user-account provisioning; session management; attendance corrections; group reports; audit history |
| Lecturer | Assigned groups; sessions for assigned groups; attendance review and corrections with a reason; own profile |
| Student | Personal overview; own attendance history; personal profile and avatar |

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
| POST | `/api/attendance/sessions` | Create a session |
| GET | `/api/attendance/sessions/:id/records` | Read a session roster (Staff / assigned Lecturer) |
| PATCH | `/api/attendance/records/:id` | Correct a status; reason required |
| POST | `/api/attendance/sessions/:id/close` | Close a session |
| POST | `/api/attendance/sessions/:id/finalize` | Finalize remaining attendance after close; reason required |
| GET | `/api/attendance/mine` | Read own Student attendance |
| GET | `/api/reports/groups/:id` | Read a group report |
| GET | `/api/reports/groups/:id.csv` | Export a group report |
| GET | `/api/analytics/overview` | Staff: read PostgreSQL-backed attendance analytics |
| GET | `/api/audit` | Staff: read audit events |

Attendance records and corrections are stored in PostgreSQL. Closing a session does not automatically mark pending students absent; a separate finalization action is required and audited. Manual attendance corrections write the actor, old status, new status, reason and timestamp to `audit_events`. Audit rows cannot be updated or deleted through the database trigger.

## Project structure

```text
.
├── db/
│   ├── schema.sql
│   └── seed.sql
├── docs/
│   └── REMASTER_SCOPE.md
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
│   └── utils/databaseErrors.js
├── tests/
│   └── rbac.test.js
├── server.js
└── package.json
```

## UI Sketch synchronization

The product design source is `Smart-Checkin.free` in Lunacy. New screens and workflows must be reflected in that file as well as in the application. The current screen inventory and acceptance criteria are tracked in [docs/REMASTER_SCOPE.md](docs/REMASTER_SCOPE.md).

The application now has a dedicated sign-in, role-based workspaces, profile views, data-management tables and modal workflows. The updated UI Sketch should include the additional states listed in the scope document: account provisioning, attendance correction, group reports, permission denied, loading, empty, validation-error and success.

## Current implementation boundaries

This is an active development branch, not a production release. The current work adds the real login/session foundation, role permission middleware, PostgreSQL user/profile/attendance schema, CRUD-backed records, attendance correction, CSV group reports and a remastered application shell.

The following still require end-to-end verification or further implementation before production use:

- QR token signing, rotation and student check-in validation.
- Academy Wi-Fi verification and trusted network configuration.
- Complete UI Sketch update in Lunacy and visual QA against every new route/state.
- Full integration tests against a fresh PostgreSQL instance and role-specific test accounts.
- Production-grade avatar content validation and deployment storage strategy.
- Additional CRUD auditing and tests for delete/modify edge cases.
