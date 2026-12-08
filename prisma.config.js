require("dotenv/config");
const { defineConfig } = require("prisma/config");
const { databaseUrl } = require("./src/db/databaseUrl");

// db/schema.sql stays the source of truth: run `npm run prisma:pull` after
// changing it, then `npx prisma generate`. Never use `prisma migrate` here.
module.exports = defineConfig({
  schema: "prisma/schema.prisma",
  datasource: { url: databaseUrl() },
});
