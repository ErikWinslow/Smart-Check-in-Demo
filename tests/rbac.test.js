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

test("Admin has full CRUD and session-management permissions", () => {
  for (const permission of [
    "rooms:read", "rooms:write",
    "students:read", "students:write",
    "groups:read", "groups:write",
    "courses:read", "courses:write",
    "lecturers:read", "lecturers:write",
    "users:manage",
    "sessions:read:all", "sessions:write:all",
    "attendance:read:all", "attendance:write:all",
  ]) {
    assert.ok(ROLE_PERMISSIONS.admin.includes(permission), `Admin must receive ${permission}`);
  }

  assert.ok(!ROLE_PERMISSIONS.admin.includes("room-checkin:create:own"));
  assert.ok(!ROLE_PERMISSIONS.admin.includes("session-checkin:create:own"));
  assert.ok(!ROLE_PERMISSIONS.admin.includes("group-checkin:create:own"));
  assert.ok(ROLE_PERMISSIONS.admin.includes("attendance:read:own"));
  assert.ok(!ROLE_PERMISSIONS.admin.includes("performance:read:all"));
});

test("Only Admin can manage rooms, people, groups, courses and sessions", () => {
  const writePermissions = [
    "rooms:write", "students:write", "groups:write",
    "courses:write", "lecturers:write", "sessions:write:all",
    "attendance:write:all", "users:manage",
  ];

  for (const permission of writePermissions) {
    assert.ok(ROLE_PERMISSIONS.admin.includes(permission), `Admin must receive ${permission}`);
    for (const role of ["administration", "staff", "lecturer", "mentor", "intern", "student"]) {
      assert.ok(!ROLE_PERMISSIONS[role].includes(permission), `${role} must not receive ${permission}`);
    }
  }
});

test("Administration has read-only Academy performance access and can scan group QR", () => {
  assert.ok(ROLE_PERMISSIONS.administration.includes("performance:read:all"));
  assert.ok(ROLE_PERMISSIONS.administration.includes("attendance:read:all"));
  assert.ok(ROLE_PERMISSIONS.administration.includes("group-checkin:create:own"));
  assert.ok(!ROLE_PERMISSIONS.administration.includes("room-checkin:create:own"));
  assert.ok(!ROLE_PERMISSIONS.administration.includes("rooms:write"));
  assert.ok(!ROLE_PERMISSIONS.administration.includes("attendance:write:all"));
});

for (const role of ["administration", "staff", "lecturer", "mentor", "intern", "student"]) {
  test(`${role} can scan the permanent group QR and view only own attendance`, () => {
    assert.ok(ROLE_PERMISSIONS[role].includes("group-checkin:create:own"));
    assert.ok(!ROLE_PERMISSIONS[role].includes("room-checkin:create:own"));
    assert.ok(!ROLE_PERMISSIONS[role].includes("session-checkin:create:own"));
    assert.ok(ROLE_PERMISSIONS[role].includes("attendance:read:own"));
    if (role !== "admin" && role !== "administration") {
      assert.ok(!ROLE_PERMISSIONS[role].includes("attendance:read:all"));
    }
    if (role !== "admin") {
      assert.ok(!ROLE_PERMISSIONS[role].includes("rooms:write"));
    }
  });
}

test("Only Students and Lecturers can check out of a session", () => {
  for (const role of ["admin", "administration", "staff", "lecturer", "mentor", "intern", "student"]) {
    const res = responseMock();
    let nextCalled = false;
    requirePermission("group-checkout:create:own")({ user: { role } }, res, () => { nextCalled = true; });
    const allowed = role === "student" || role === "lecturer";
    assert.equal(nextCalled, allowed, role);
    assert.equal(res.statusCode, allowed ? null : 403, role);
  }
});

test("Admin cannot scan permanent room, group or live-session QR codes", () => {
  for (const permission of ["room-checkin:create:own", "group-checkin:create:own", "session-checkin:create:own"]) {
    const res = responseMock();
    let nextCalled = false;
    requirePermission(permission)({ user: { role: "admin" } }, res, () => { nextCalled = true; });
    assert.equal(nextCalled, false);
    assert.equal(res.statusCode, 403);
  }
});

test("requirePermission permits a matching room permission", () => {
  const res = responseMock();
  let nextCalled = false;
  requirePermission("rooms:write")({ user: { role: "admin" } }, res, () => { nextCalled = true; });
  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, null);
});

test("Only Lecturers can read their assigned groups for the start-session scanner", () => {
  assert.ok(ROLE_PERMISSIONS.lecturer.includes("groups:read:assigned"));
  for (const role of ["admin", "administration", "staff", "mentor", "intern", "student"]) {
    assert.ok(!ROLE_PERMISSIONS[role].includes("groups:read:assigned"));
  }
});

test("Only Admin can list all attendance sessions", () => {
  assert.ok(ROLE_PERMISSIONS.admin.includes("sessions:read:all"));
  for (const role of ["administration", "staff", "lecturer", "mentor", "intern", "student"]) {
    assert.ok(!ROLE_PERMISSIONS[role].includes("sessions:read:all"));
    assert.ok(!ROLE_PERMISSIONS[role].includes("sessions:read:assigned"));
  }
});

test("Only Admin can manage attendance sessions", () => {
  for (const role of ["admin", "administration", "staff", "lecturer", "mentor", "intern", "student"]) {
    const res = responseMock();
    let nextCalled = false;
    requirePermission("sessions:write:all")({ user: { role } }, res, () => { nextCalled = true; });
    assert.equal(nextCalled, role === "admin");
    assert.equal(res.statusCode, role === "admin" ? null : 403);
  }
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

test("Admin can manage all attendance while Administration remains read-only", () => {
  assert.ok(ROLE_PERMISSIONS.admin.includes("attendance:read:all"));
  assert.ok(ROLE_PERMISSIONS.admin.includes("attendance:write:all"));
  assert.ok(ROLE_PERMISSIONS.administration.includes("attendance:read:all"));
  assert.ok(!ROLE_PERMISSIONS.administration.includes("attendance:write:all"));
});
