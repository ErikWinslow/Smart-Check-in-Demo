const test = require("node:test");
const assert = require("node:assert/strict");

const { handleDatabaseError, postgresErrorCode } = require("../src/utils/databaseErrors");
const { databaseUrl } = require("../src/db/databaseUrl");

function responseMock() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

// Shape of a Prisma 7 error raised through @prisma/adapter-pg.
function prismaError(prismaCode, originalCode) {
  const error = new Error("prisma error");
  error.code = prismaCode;
  error.meta = { driverAdapterError: { cause: { originalCode } } };
  return error;
}

test("postgresErrorCode reads pg and Prisma adapter errors", () => {
  assert.equal(postgresErrorCode({ code: "23505" }), "23505");
  assert.equal(postgresErrorCode(prismaError("P2002", "23505")), "23505");
  assert.equal(postgresErrorCode(prismaError("P2039", "23514")), "23514");
  assert.equal(postgresErrorCode({ code: "ECONNREFUSED" }), undefined);
  assert.equal(postgresErrorCode(new Error("plain")), undefined);
});

test("Prisma unique and check violations map to the same HTTP responses as pg", () => {
  const cases = [
    [{ code: "23505" }, 409],
    [prismaError("P2002", "23505"), 409],
    [prismaError("P2003", "23503"), 409],
    [prismaError("P2039", "23514"), 400],
    [prismaError("P2000", "22001"), 400],
  ];
  for (const [error, status] of cases) {
    const res = responseMock();
    handleDatabaseError(res, error);
    assert.equal(res.statusCode, status, JSON.stringify(error.meta || error));
  }
});

test("databaseUrl builds an encoded URL from DB_* variables", () => {
  assert.equal(
    databaseUrl({ DB_USER: "app", DB_PASSWORD: "p@ss/word", DB_HOST: "db", DB_PORT: "6543", DB_NAME: "checkin" }),
    "postgresql://app:p%40ss%2Fword@db:6543/checkin"
  );
  assert.equal(databaseUrl({}), "postgresql://student:@127.0.0.1:5432/smart_checkin");
  assert.equal(databaseUrl({ DATABASE_URL: "postgresql://x" }), "postgresql://x");
});
