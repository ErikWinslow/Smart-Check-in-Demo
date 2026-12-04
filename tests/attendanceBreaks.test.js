const test = require("node:test");
const assert = require("node:assert/strict");
const { calculateAttendanceTimes } = require("../src/utils/attendanceBreaks");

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
