const test = require("node:test");
const assert = require("node:assert/strict");

const {
  ROLE_PERMISSIONS,
  requirePermission,
  publicUser,
} = require("../src/middleware/auth");

function responseMock() {
  return {
    statusCode: null,
    body: null,
    status(code) {
      this.statusCode = code;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
}

test("role matrix gives staff Academy-wide management permissions", () => {
  assert.ok(ROLE_PERMISSIONS.staff.includes("students:write"));
  assert.ok(ROLE_PERMISSIONS.staff.includes("lecturers:write"));
  assert.ok(ROLE_PERMISSIONS.staff.includes("attendance:write:all"));
  assert.ok(ROLE_PERMISSIONS.staff.includes("users:manage"));
  assert.ok(ROLE_PERMISSIONS.staff.includes("audit:read"));
  assert.ok(ROLE_PERMISSIONS.staff.includes("analytics:read"));
  assert.ok(!ROLE_PERMISSIONS.lecturer.includes("analytics:read"));
  assert.ok(!ROLE_PERMISSIONS.student.includes("analytics:read"));
});

test("lecturers can correct attendance only in their assigned scope", () => {
  assert.ok(ROLE_PERMISSIONS.lecturer.includes("attendance:write:assigned"));
  assert.ok(ROLE_PERMISSIONS.lecturer.includes("groups:read:assigned"));
  assert.ok(!ROLE_PERMISSIONS.lecturer.includes("students:write"));
  assert.ok(!ROLE_PERMISSIONS.lecturer.includes("users:manage"));
});

test("students receive only personal attendance and profile permissions", () => {
  assert.ok(ROLE_PERMISSIONS.student.includes("attendance:read:own"));
  assert.ok(ROLE_PERMISSIONS.student.includes("checkin:create:own"));
  assert.ok(ROLE_PERMISSIONS.student.includes("profile:update:own"));
  assert.ok(!ROLE_PERMISSIONS.student.includes("attendance:write:all"));
  assert.ok(!ROLE_PERMISSIONS.student.includes("students:write"));
});

test("requirePermission allows a matching staff permission", () => {
  const res = responseMock();
  let nextCalled = false;

  requirePermission("students:write")(
    { user: { role: "staff" } },
    res,
    () => { nextCalled = true; }
  );

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, null);
});

test("requirePermission rejects a student trying to modify attendance", () => {
  const res = responseMock();
  let nextCalled = false;

  requirePermission("attendance:write:all", "attendance:write:assigned")(
    { user: { role: "student" } },
    res,
    () => { nextCalled = true; }
  );

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.message, "You do not have permission to perform this action.");
});

test("requirePermission rejects unauthenticated requests", () => {
  const res = responseMock();

  requirePermission("students:read")({}, res, () => assert.fail("next must not run"));

  assert.equal(res.statusCode, 401);
});

test("publicUser omits password data and returns the account role", () => {
  const user = publicUser({
    id: 4,
    email: "student@academy.edu",
    role: "student",
    fullName: "Sample Student",
    status: "Active",
    password_hash: "must-never-be-exposed",
  });

  assert.equal(user.id, 4);
  assert.equal(user.role, "student");
  assert.equal(user.status, "Active");
  assert.equal("password_hash" in user, false);
});
