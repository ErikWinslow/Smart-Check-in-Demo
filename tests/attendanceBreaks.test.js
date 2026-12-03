const test = require("node:test");
const assert = require("node:assert/strict");
const {
  getQrScanAction,
  calculateAttendanceTimes,
} = require("../src/utils/attendanceBreaks");

test("first scan checks a student in", () => {
  assert.equal(getQrScanAction("Not checked-in", null, false), "check_in");
});

test("a repeated session QR scan never starts or ends a break", () => {
  const checkedInAt = "2026-12-01T10:00:00.000Z";
  assert.equal(getQrScanAction("Present", checkedInAt), null);
  assert.equal(getQrScanAction("Late", checkedInAt), null);
});

test("students who are absent, excused or already checked in cannot scan again", () => {
  assert.equal(getQrScanAction("Absent", null, false), null);
  assert.equal(getQrScanAction("Excused", null, false), null);
  assert.equal(getQrScanAction("Not checked-in", "2026-12-01T10:00:00.000Z", false), null);
});

test("counted class time subtracts cumulative break time", () => {
  const result = calculateAttendanceTimes(
    "2026-12-01T10:00:00.000Z",
    15 * 60 + 30,
    Date.parse("2026-12-01T11:00:00.000Z")
  );
  assert.deepEqual(result, {
    elapsedSeconds: 3600,
    totalBreakSeconds: 930,
    presentSeconds: 2670,
  });
});

test("class time is capped at the scheduled session end", () => {
  const result = calculateAttendanceTimes(
    "2026-12-01T10:00:00.000Z",
    300,
    Date.parse("2026-12-01T12:00:00.000Z"),
    "2026-12-01T11:30:00.000Z"
  );
  assert.deepEqual(result, {
    elapsedSeconds: 5400,
    totalBreakSeconds: 300,
    presentSeconds: 5100,
  });
});

test("invalid or missing check-in timestamps produce zero time", () => {
  assert.deepEqual(calculateAttendanceTimes(null, 600, Date.now()), {
    elapsedSeconds: 0,
    totalBreakSeconds: 0,
    presentSeconds: 0,
  });
});

test("break time greater than elapsed time never produces negative class time", () => {
  const result = calculateAttendanceTimes(
    "2026-12-01T10:00:00.000Z",
    900,
    Date.parse("2026-12-01T10:05:00.000Z")
  );
  assert.equal(result.presentSeconds, 0);
});
