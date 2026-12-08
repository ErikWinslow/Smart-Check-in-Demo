// Builds a PostgreSQL connection URL from the same DB_* variables used by
// src/db/pool.js, so Prisma and pg always point at the same database.
function databaseUrl(env = process.env) {
  if (env.DATABASE_URL) return env.DATABASE_URL;
  const user = encodeURIComponent(env.DB_USER || "student");
  const password = encodeURIComponent(env.DB_PASSWORD || "");
  const host = env.DB_HOST || "127.0.0.1";
  const port = Number(env.DB_PORT || 5432);
  const database = encodeURIComponent(env.DB_NAME || "smart_checkin");
  return `postgresql://${user}:${password}@${host}:${port}/${database}`;
}

module.exports = { databaseUrl };
