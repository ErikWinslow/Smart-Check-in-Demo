const test = require("node:test");
const assert = require("node:assert/strict");
const { ROLE_PERMISSIONS, requirePermission, publicUser } = require("../src/middleware/auth");

function responseMock() {
  return {
    statusCode: null, body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("Super Admin receives full CRUD, attendance and RBAC permissions", () => {
  for (const permission of ["students:write","groups:write","courses:write","sessions:write:all","attendance:write:all","users:manage","rbac:manage","audit:read","analytics:read"]) {
    assert.ok(ROLE_PERMISSIONS.super_admin.includes(permission), permission);
  }
});

test("Admin manages Academy operations but cannot assign privileged roles", () => {
  for (const permission of ["students:write","groups:write","courses:write","sessions:write:all","attendance:write:all","users:manage","audit:read","analytics:read"]) {
    assert.ok(ROLE_PERMISSIONS.admin.includes(permission), permission);
  }
  assert.ok(!ROLE_PERMISSIONS.admin.includes("rbac:manage"));
});

test("Operator monitors groups and runs attendance but cannot manage accounts or roster data", () => {
  assert.ok(ROLE_PERMISSIONS.operator.includes("groups:read"));
  assert.ok(ROLE_PERMISSIONS.operator.includes("sessions:write:all"));
  assert.ok(ROLE_PERMISSIONS.operator.includes("attendance:write:all"));
  assert.ok(!ROLE_PERMISSIONS.operator.includes("students:read"));
  assert.ok(!ROLE_PERMISSIONS.operator.includes("students:write"));
  assert.ok(!ROLE_PERMISSIONS.operator.includes("users:manage"));
  assert.ok(!ROLE_PERMISSIONS.operator.includes("rbac:read"));
  assert.ok(!ROLE_PERMISSIONS.operator.includes("reports:read:all"));
});

test("Student has scanner-only access and can inspect only own break status", () => {
  assert.deepEqual(ROLE_PERMISSIONS.student, ["checkin:create:own", "breaks:read:own"]);
  assert.ok(!ROLE_PERMISSIONS.student.includes("dashboard:read"));
  assert.ok(!ROLE_PERMISSIONS.student.includes("attendance:read:own"));
  assert.ok(!ROLE_PERMISSIONS.student.includes("profile:update:own"));
});

test("requirePermission allows an Admin permission", () => {
  const res = responseMock(); let nextCalled = false;
  requirePermission("students:write")({ user: { role: "admin" } }, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true); assert.equal(res.statusCode, null);
});

test("requirePermission denies Operator roster management", () => {
  const res = responseMock(); let nextCalled = false;
  requirePermission("students:write")({ user: { role: "operator" } }, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false); assert.equal(res.statusCode, 403);
  assert.equal(res.body.message, "You do not have permission to perform this action.");
});

test("requirePermission rejects a Student trying to access administrative functions", () => {
  const res = responseMock(); let nextCalled = false;
  requirePermission("attendance:write:all", "users:manage")({ user: { role: "student" } }, res, () => { nextCalled = true; });
  assert.equal(nextCalled, false); assert.equal(res.statusCode, 403);
});

test("requirePermission rejects unauthenticated requests", () => {
  const res = responseMock();
  requirePermission("students:read")({}, res, () => assert.fail("next must not run"));
  assert.equal(res.statusCode, 401);
});

test("publicUser omits password data and returns role and permissions", () => {
  const user = publicUser({
    id: 4, email: "student@academy.edu", role: "student",
    fullName: "Sample Student", status: "Active", password_hash: "must-never-be-exposed",
  });
  assert.equal(user.id, 4); assert.equal(user.role, "student");
  assert.deepEqual(user.permissions, ROLE_PERMISSIONS.student);
  assert.equal(user.status, "Active"); assert.equal("password_hash" in user, false);
});
