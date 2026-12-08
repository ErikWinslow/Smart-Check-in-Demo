const test = require("node:test");
const assert = require("node:assert/strict");

const { ALL_ROLES, planRoleChange } = require("../src/utils/roleChanges");

const student = { id: 7, role: "student", status: "Active" };
const lecturer = { id: 8, role: "lecturer", status: "Active" };
const admin = { id: 9, role: "admin", status: "Active" };
const intern = { id: 10, role: "intern", status: "Active" };

function plan(account, body, actorId = 1) {
  return planRoleChange({ actorId, account, body });
}

test("every Academy role can be chosen", () => {
  assert.deepEqual(ALL_ROLES, ["admin", "administration", "staff", "lecturer", "mentor", "intern", "student"]);
});

test("a Student promoted to Mentor retires the Student profile and attaches nothing", () => {
  const { plan: result } = plan(student, { role: " Mentor ", reason: "Hired as teaching assistant" });
  assert.equal(result.toRole, "mentor");
  assert.equal(result.retireStudent, true);
  assert.equal(result.retireLecturer, false);
  assert.equal(result.attach, null);
  assert.equal(result.reason, "Hired as teaching assistant");
});

test("a Student becoming a Lecturer gets a Lecturer profile", () => {
  const { plan: result } = plan(student, { role: "lecturer", reason: "Graduated and joined the faculty" });
  assert.equal(result.retireStudent, true);
  assert.equal(result.attach, "lecturer");
});

test("an Intern enrolling as a Student needs a group; the code is normalised", () => {
  assert.equal(plan(intern, { role: "student", reason: "Enrolled" }).status, 400);
  const { plan: result } = plan(intern, { role: "student", reason: "Enrolled", groupCode: "fe-24-a", studentCode: "st-0042" });
  assert.equal(result.attach, "student");
  assert.equal(result.groupCode, "FE-24-A");
  assert.equal(result.studentCode, "ST-0042");
  assert.equal(plan(intern, { role: "student", reason: "x", groupCode: "G1", studentCode: "bad code!" }).status, 400);
});

test("granting Admin requires the acting Admin's password", () => {
  assert.equal(plan(lecturer, { role: "admin", reason: "Head of studies" }).status, 400);
  const { plan: result } = plan(lecturer, { role: "admin", reason: "Head of studies", currentPassword: "secret" });
  assert.equal(result.requiresPasswordConfirmation, true);
  assert.equal(result.retireLecturer, true);
});

test("demoting an active Admin is flagged for the last-Admin check", () => {
  assert.equal(plan(admin, { role: "staff", reason: "Role change" }).plan.leavesAdminRole, true);
  assert.equal(plan({ ...admin, status: "Inactive" }, { role: "staff", reason: "x" }).plan.leavesAdminRole, false);
});

test("invalid requests are refused", () => {
  assert.equal(plan(student, { role: "superuser", reason: "x" }).status, 400);
  assert.equal(plan(student, { role: "student", reason: "x" }).status, 400);
  assert.equal(plan(student, { role: "mentor" }).status, 400);
  assert.equal(plan(student, { role: "mentor", reason: "   " }).status, 400);
  assert.equal(plan(student, { role: "mentor", reason: "x".repeat(501) }).status, 400);
  assert.equal(plan(student, null).status, 400);
});

test("an Admin cannot change their own role", () => {
  const result = plan(admin, { role: "staff", reason: "x" }, admin.id);
  assert.equal(result.status, 400);
  assert.match(result.error, /own role/);
});
