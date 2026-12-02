# Smart Check-In — Admin Command Center

Smart Check-In is a single Academy administration workspace for group operations and QR attendance. The product has one Admin Command Center; there are no separate Student or Lecturer dashboards.

## Product structure

- **Overview:** group health, active groups, live QR sessions, roster counts and latest attendance coverage.
- **Groups:** group CRUD, internal roster management and group-specific attendance sessions.
- **Courses:** course catalogue and CRUD.
- **QR & Sessions:** create/schedule sessions, start a rotating signed QR, display it in projector/fullscreen mode and close/finalize sessions.
- **Attendance:** session roster, check-in results, presence, time-in-class, break intervals and audited corrections.
- **Access & RBAC:** create accounts, enable/disable access, assign permitted roles and audit role changes.
- **Analytics / Reports / Audit:** Academy-level summaries, group reports and append-only audit history.
- **Live Break Monitor:** on-break, return-due, overdue and unconfirmed-return states; manual return confirmation requires a reason.

Student identity records are retained **only as an internal group roster**. They identify whose attendance record a QR scan updates. The roster is managed from the selected Group detail; it is not a separate Student workspace. Student login is scanner-only and opens directly into Mobile QR Check-In. Lecturer pages, lecturer CRUD and lecturer login are removed from the active product. Existing historical Lecturer rows and database references are retained for compatibility; lecturer accounts are disabled by the new migration rather than deleted.

## Roles and access model

| Role | Access |
|---|---|
| **Super Admin** | Full CRUD, user lifecycle, Admin/Operator assignment, RBAC, QR, attendance, reports, analytics and audit |
| **Admin** | Groups, internal roster, courses, QR sessions, attendance, reports, analytics, audit and Operator / scanner account provisioning; cannot change privileged Admin roles |
| **Operator** | Aggregate group monitoring, QR session operations, session attendance handling and break monitoring; no roster administration, account management, RBAC or personal group reports |
| **Student Check-In** | Mobile QR scanner and own break status only; no dashboard, timetable or attendance history |

Permissions are checked by the Express API on every protected request. Hiding navigation items is not authorization. The last active Super Admin cannot be disabled, demoted or deleted.

## Technology

- Node.js and Express 5
- PostgreSQL (pg) and PostgreSQL-backed sessions
- express-session, connect-pg-simple, bcryptjs, express-rate-limit
- Plain JavaScript / HTML / CSS
- Rotating HMAC-signed QR tokens
- Authenticated Server-Sent Events for live attendance updates
- Timed break policies, in-app notifications and audited return confirmation

## Local development (Ubuntu)

### 1. Get the branch

    git fetch origin
    git switch --track origin/feature/admin-only-command-center

If the branch already exists locally:

    git switch feature/admin-only-command-center
    git pull

### 2. Install dependencies and configure PostgreSQL

    npm ci
    cp .env.example .env
    nano .env

Use a local development database. Example keys:

    DB_HOST=127.0.0.1
    DB_PORT=5432
    DB_NAME=smart_checkin
    DB_USER=student
    DB_PASSWORD=your_local_password
    SESSION_SECRET=use_a_long_random_secret
    NODE_ENV=development
    CHECKIN_ALLOWED_CIDRS=

Do not commit .env or share its secrets. Before database setup, verify DB_HOST and DB_NAME point to the local development database—not production.

### 3. Apply schema and migrations

    npm run db:setup

The setup applies the base PostgreSQL schema, timed-break migration and Admin Command Center role migration. Existing group, roster, session and attendance records are retained. Existing Staff login rows are promoted to Super Admin; Lecturer logins are disabled. The migration does not delete student or lecturer history.

### 4. Create a Super Admin when needed

    npm run admin:create

Enter the Admin's full name, email and password (minimum 12 characters). The stored role is super_admin. The older npm run staff:create command remains as a compatibility alias.

### 5. Start and test

    npm start
    npm test

- App: http://localhost:3000
- Health: http://localhost:3000/api/health

Expected health response:

    {"status":"ok","database":"connected"}

For mobile camera access, open the app through HTTPS (for local testing, a temporary HTTPS tunnel can forward to port 3000). The rotating QR is signed by the backend; the design Sketch QR tiles are illustrative only.

## Key API groups

| API | Purpose |
|---|---|
| /api/auth | Login, logout and current account |
| /api/groups | Group CRUD and aggregate group status |
| /api/students | Internal group roster CRUD; Admin-level permission only |
| /api/courses | Course CRUD |
| /api/users | Account list, provisioning, status and RBAC changes |
| /api/attendance | QR sessions, check-in, session records and corrections |
| /api/notifications | Own notification list and read state |
| /api/reports | Group-level reports and exports (Admin / Super Admin) |
| /api/analytics | Attendance analytics and follow-ups |
| /api/audit | Append-only activity history |

## UI Sketch

The accompanying **Smart Check-In — Admin Command Center Lunacy Plugin 1.0.0** generates 14 editable native frames in the current Lunacy document: Admin sign-in, Command Center overview, Groups, Group Details and internal roster, Courses CRUD, QR Sessions, Live QR display, Attendance Operations, Access & RBAC, account creation, Analytics, Group Reports, Audit Log and mobile QR Check-In. The standalone plugin archive is distributed separately from this repository. Its generator has passed a local mock Automation API test; a smoke test inside the target Lunacy installation is still required.

The Sketch is a visual product specification, not the running app. Real API data, rotating QR tokens, authentication, device camera access and permission enforcement are provided by the application.

## Notes and limits

- Temporary HTTPS tunnel URLs are public while the tunnel is active. Use test accounts and sample data.
- Browser camera access on phones requires a secure context (HTTPS).
- Web Notification API notices require an open browser tab and permission. Persistent in-app notifications remain available after reload; there is no Web Push delivery to a fully closed browser.
- SSE fanout is process-local; multiple application replicas require a shared event broker.
- Sample UI counts and group names in the Lunacy Sketch are illustrative, not live Academy records.
