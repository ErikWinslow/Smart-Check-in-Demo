const { PrismaClient } = require("@prisma/client");
const { PrismaPg } = require("@prisma/adapter-pg");
const pool = require("./pool");

// Prisma shares the existing pg pool, so both use the same connections and
// the same DB_* settings from .env.
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

module.exports = prisma;
