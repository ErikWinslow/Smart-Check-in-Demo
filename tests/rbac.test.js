const test = require("node:test");
const assert = require("node:assert/strict");

const {
  ROLE_PERMISSIONS,
  requirePermission,
  requireRoles,
  publicUser,
} = require("../src/middleware/auth");

function responseMock() {
  return {
    statusCode: null,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
}

test("Admin can manage classrooms, academic records and existing sessions but cannot create sessions", () => {
  for (const permission of [
    "rooms:read", "rooms:write",
    "groups:read", "groups:write",
    "students:read", "students:write",
    "lecturers:read", "lecturers:write",
    "courses:read", "courses:write",
    "attendance:read:all", "attendance:write:all",
    "sessions:read:all", "sessions:manage:all",
  ]) {
    assert.ok(ROLE_PERMISSIONS.admin.includes(permission), `Admin must receive ${permission}`);
  }
  assert.ok(!ROLE_PERMISSIONS.admin.includes("sessions:create:assigned"));
  assert.ok(ROLE_PERMISSIONS.admin.includes("room-checkin:create:own"));
  assert.ok(!ROLE_PERMISSIONS.admin.includes("performance:read:all"));
  assert.ok(!ROLE_PERMISSIONS.admin.includes("users:manage"));
});

test("Every active role has permission to scan the permanent classroom QR", () => {
  for (const role of ["admin", "administration", "staff", "lecturer", "mentor", "intern", "student"]) {
    assert.ok(ROLE_PERMISSIONS[role].includes("room-checkin:create:own"), `${role} must be allowed to scan a classroom QR`);
  }
});

test("Only Admin can write classroom records", () => {
  assert.ok(ROLE_PERMISSIONS.admin.includes("rooms:write"));
  for (const role of ["administration", "staff", "lecturer", "mentor", "intern", "student"]) {
    assert.ok(!ROLE_PERMISSIONS[role].includes("rooms:write"), `${role} must not write classroom records`);
  }
});

test("Administration has read-only Academy performance access and personal check-in", () => {
  assert.ok(ROLE_PERMISSIONS.administration.includes("performance:read:all"));
  assert.ok(ROLE_PERMISSIONS.administration.includes("attendance:read:all"));
  assert.ok(ROLE_PERMISSIONS.administration.includes("room-checkin:create:own"));
  assert.ok(!ROLE_PERMISSIONS.administration.includes("rooms:write"));
  assert.ok(!ROLE_PERMISSIONS.administration.includes("attendance:write:all"));
});

for (const role of ["staff", "lecturer", "mentor", "intern", "student"]) {
  test(`${role} can scan a room QR and view only own attendance`, () => {
    assert.ok(ROLE_PERMISSIONS[role].includes("room-checkin:create:own"));
    assert.ok(ROLE_PERMISSIONS[role].includes("attendance:read:own"));
    assert.ok(!ROLE_PERMISSIONS[role].includes("attendance:read:all"));
    assert.ok(!ROLE_PERMISSIONS[role].includes("rooms:write"));
  });
}

test("requirePermission permits a matching room permission", () => {
  const res = responseMock();
  let nextCalled = false;
  requirePermission("rooms:write")({ user: { role: "admin" } }, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, null);
});

test("requirePermission rejects a Student trying to read all attendance", () => {
  const res = responseMock();
  let nextCalled = false;
  requirePermission("attendance:read:all")(
    { user: { role: "student" } },
    res,
    () => { nextCalled = true; }
  );
  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test("requireRoles allows only Admin to enter the Admin account CRUD API", () => {
  const allowed = responseMock();
  let allowedNext = false;
  requireRoles("admin")({ user: { role: "admin" } }, allowed, () => { allowedNext = true; });
  assert.equal(allowedNext, true);
  assert.equal(allowed.statusCode, null);

  for (const role of ["administration", "staff", "lecturer", "mentor", "intern", "student"]) {
    const denied = responseMock();
    let nextCalled = false;
    requireRoles("admin")({ user: { role } }, denied, () => { nextCalled = true; });
    assert.equal(nextCalled, false, `${role} must not access Admin account CRUD`);
    assert.equal(denied.statusCode, 403);
  }
});

test("Only Admin can access the all-record attendance management API", () => {
  const roles = ["admin", "administration", "staff", "lecturer", "mentor", "intern", "student"];
  for (const role of roles) {
    const res = responseMock();
    let nextCalled = false;
    requireRoles("admin")({ user: { role } }, res, () => { nextCalled = true; });
    assert.equal(nextCalled, role === "admin");
    assert.equal(res.statusCode, role === "admin" ? null : 403);
  }
});

test("requirePermission rejects unauthenticated requests", () => {
  const res = responseMock();
  requirePermission("rooms:read")({}, res, () => assert.fail("next must not run"));
  assert.equal(res.statusCode, 401);
});

test("publicUser omits password data and retains the new role", () => {
  const user = publicUser({
    id: 7,
    email: "administration@academy.edu",
    role: "administration",
    fullName: "Academy Administration",
    status: "Active",
    password_hash: "must-never-be-exposed",
  });
  assert.equal(user.id, 7);
  assert.equal(user.role, "administration");
  assert.equal(user.status, "Active");
  assert.equal("password_hash" in user, false);
});

test("No role receives a permission for the removed UI Sketch page", () => {
  for (const permissions of Object.values(ROLE_PERMISSIONS)) {
    assert.ok(!permissions.includes("ui-sketch:read"));
  }
});

test("Admin can manage all session attendance while Administration remains read-only", () => {
  assert.ok(ROLE_PERMISSIONS.admin.includes("attendance:read:all"));
  assert.ok(ROLE_PERMISSIONS.admin.includes("attendance:write:all"));
  assert.ok(!ROLE_PERMISSIONS.administration.includes("attendance:write:all"));
});


test("Lecturer and Mentor (TA) can create and manage sessions only within assigned-group scope", () => {
  for (const role of ["lecturer", "mentor"]) {
    assert.ok(ROLE_PERMISSIONS[role].includes("groups:read:assigned"));
    assert.ok(ROLE_PERMISSIONS[role].includes("sessions:read:assigned"));
    assert.ok(ROLE_PERMISSIONS[role].includes("sessions:create:assigned"));
    assert.ok(ROLE_PERMISSIONS[role].includes("sessions:manage:assigned"));
  }
});

test("Staff, Student, Intern and Administration cannot create or manage class sessions", () => {
  for (const role of ["staff", "student", "intern", "administration"]) {
    assert.ok(!ROLE_PERMISSIONS[role].includes("sessions:create:assigned"));
    assert.ok(!ROLE_PERMISSIONS[role].includes("sessions:manage:assigned"));
    assert.ok(!ROLE_PERMISSIONS[role].includes("sessions:manage:all"));
  }
});
