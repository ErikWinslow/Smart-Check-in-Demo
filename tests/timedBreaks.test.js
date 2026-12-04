const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateAttendancePercentage } = require("../src/utils/attendanceBreaks");
const start = "2026-12-02T10:00:00.000Z";
const end = "2026-12-02T12:00:00.000Z";
const at = Date.parse("2026-12-02T11:00:00.000Z");

test("approved break allowance does not reduce attendance percentage", () => {
  assert.equal(calculateAttendancePercentage({ status: "Present", sessionStartsAt: start, sessionEndsAt: end, checkedInAt: start, breakDurationMinutes: 10, breakGraceMinutes: 2, breakIntervals: [{ durationSeconds: 600 }], nowMs: at }), 100);
});
test("only break time beyond allowance and grace reduces attendance percentage", () => {
  assert.equal(calculateAttendancePercentage({ status: "Present", sessionStartsAt: start, sessionEndsAt: end, checkedInAt: start, breakDurationMinutes: 10, breakGraceMinutes: 2, breakIntervals: [{ durationSeconds: 900 }], nowMs: at }), 95);
});
test("late arrival reduces the current attendance percentage", () => {
  assert.equal(calculateAttendancePercentage({ status: "Late", sessionStartsAt: start, sessionEndsAt: end, checkedInAt: "2026-12-02T10:15:00.000Z", breakIntervals: [], nowMs: at }), 75);
});
test("a student with no check-in receives zero for elapsed class time", () => {
  assert.equal(calculateAttendancePercentage({ status: "Not checked-in", sessionStartsAt: start, sessionEndsAt: end, checkedInAt: null, nowMs: at }), 0);
});
test("excused attendance is excluded from percentage averages", () => {
  assert.equal(calculateAttendancePercentage({ status: "Excused", sessionStartsAt: start, sessionEndsAt: end, checkedInAt: null, nowMs: at }), null);
});
test("open breaks accrue overrun only after allowance and grace elapse", () => {
  assert.equal(calculateAttendancePercentage({ status: "Present", sessionStartsAt: start, sessionEndsAt: end, checkedInAt: start, breakDurationMinutes: 10, breakGraceMinutes: 2, breakIntervals: [{ durationSeconds: 900 }], nowMs: at }), 95);
});
