# CLAUDE.md

Smart Check-In: Academy attendance app. Node.js + Express 5, PostgreSQL (`pg` + Prisma 7 for simple CRUD), sessions in PG (`connect-pg-simple`), plain JS/HTML/CSS frontend, no build step. Full product/RBAC/API description lives in `README.md` — read only the section you need (`grep -n '^## ' README.md`).

## Commands
- `npm run dev` — server with watch (port 3000, needs `.env` + PostgreSQL)
- `npm run db:setup` — apply `db/schema.sql` + `db/seed.sql` (idempotent)
- `npm run prisma:pull` — refresh `prisma/schema.prisma` from the DB after schema changes (`npm install` runs `prisma generate`)
- `npm test` — unit tests (`node --test`, files in `tests/*.test.js`, no DB needed)
- `npx playwright test` — e2e in `tests/e2e/` (uses `tests/e2e/preview-server.js` on :4173, no DB; Playwright not in package.json: `npm i --no-save @playwright/test`)
- Syntax check (as CI does): `node --check <file>`

## Layout
- `server.js` — app setup, session, rate limit, mounts all routers under `/api/*`
- `src/middleware/auth.js` — `ROLE_PERMISSIONS`, `requireAuth`, `requirePermission`, `requireRoles`, `publicUser`. Roles: admin, administration, staff, lecturer, mentor, intern, student
- `src/routes/*Routes.js` — one router per resource; SQL inline via `pool.query`, or Prisma (`src/db/prisma.js`) in migrated routes (`courseRoutes`)
- `src/utils/` — helpers: `attendanceBreaks`, `attendanceEvents`, `groupQrTokens`, `networkAccess`, `themePreference`, `databaseErrors`, `roleChanges` (pure, unit-tested); `writeAudit` (writes to DB)
- `public/` — static frontend; `public/js/portal.js` (~2300 lines) and `app.js` are large: grep, don't read whole
- `db/schema.sql` — all tables; `audit_events` is append-only (trigger)
- `scripts/` — account CLI tools (`account:create`, `account:link`, `account:role`)
- `docs/*.http` — API request examples

## Domain rules (don't break)
- Admin creates/prints permanent group QR posters but never scans QR.
- Only a Lecturer starts a session, by scanning the poster of their own assigned group (`groupAttendanceRoutes.js`); other non-admin roles check in to an active session.
- Check-out (`src/utils/attendanceCheckout.js`) is for Student and Lecturer only: second scan of the group poster or the Check out button, until 15 minutes after the session ends. A Lecturer's check-out never closes the session.
- `db/schema.sql` is the schema source of truth; Prisma only introspects it. Never run `prisma migrate`/`db push` (would drop CHECKs, expression indexes, audit trigger). Prisma ids are BigInt: convert with `Number()` before JSON; never filter a FK with a null id.
- RBAC is enforced server-side; any permission change must update `tests/rbac.test.js`.
- Room QR check-in, rotating session QR and Break Monitor are retired — don't reintroduce them. Still live: Classrooms CRUD (`roomRoutes`) and legacy room-attendance history + Admin manual edits (`roomAttendanceRoutes`, `adminAttendanceRoutes`).

## Conventions
- CommonJS (`require`), no TypeScript, no frontend framework.
- Conventional commits: `fix(attendance): ...`, `chore(qr): ...`, `test(e2e): ...`, `docs: ...`.
- Never commit `.env`. CI (`.github/workflows/ci.yml`): node --check, `npm test`, Playwright.
