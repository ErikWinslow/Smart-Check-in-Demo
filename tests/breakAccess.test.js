const test = require("node:test");
const assert = require("node:assert/strict");
const { getBreakAccessScope } = require("../src/utils/breakAccess");

test("Admin and Administration can read the Academy-wide active-break queue", () => {
  for (const role of ["admin", "administration"]) {
    assert.deepEqual(getBreakAccessScope({ role }), { sql: "", values: [] });
  }
});

test("Student access is restricted to their own attendance records", () => {
  assert.deepEqual(
    getBreakAccessScope({ role: "student", studentId: 42 }),
    { sql: "AND records.student_id = $1", values: [42] }
  );
});

test("Lecturer access is restricted to assigned groups", () => {
  assert.deepEqual(
    getBreakAccessScope({ role: "lecturer", lecturerId: 17 }),
    { sql: "AND groups.lecturer_id = $1", values: [17] }
  );
});

test("Staff, Mentor and Intern cannot access the active-break oversight queue", () => {
  for (const role of ["staff", "mentor", "intern"]) {
    assert.equal(getBreakAccessScope({ role }), null);
  }
});

test("Missing or invalid participant IDs do not create an unscoped query", () => {
  assert.equal(getBreakAccessScope({ role: "student", studentId: null }), null);
  assert.equal(getBreakAccessScope({ role: "lecturer", lecturerId: 0 }), null);
  assert.equal(getBreakAccessScope(null), null);
});
