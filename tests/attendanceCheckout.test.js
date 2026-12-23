const test = require("node:test");
const assert = require("node:assert/strict");
const { recordCheckOut, checkOutResponse } = require("../src/utils/attendanceCheckout");
const { calculateAttendancePercentage } = require("../src/utils/attendanceBreaks");

const start = "2026-12-02T10:00:00.000Z";
const end = "2026-12-02T11:00:00.000Z";
const student = { id: 5, role: "student", studentId: 9 };

function clientMock(...results) {
  const calls = [];
  return {
    calls,
    async query(sql, values) {
      calls.push({ sql, values });
      return results[calls.length - 1] || { rowCount: 0, rows: [] };
    },
  };
}
const found = (entry) => ({ rowCount: 1, rows: [{ id: 3, checkedOutAt: null, tooSoon: false, sessionId: 4, groupId: 2, ...entry }] });

test("leaving early reduces the attendance percentage", () => {
  const base = { status: "Present", sessionStartsAt: start, sessionEndsAt: end, checkedInAt: start, nowMs: Date.parse(end) };
  assert.equal(calculateAttendancePercentage({ ...base, checkedOutAt: "2026-12-02T10:45:00.000Z" }), 75);
  assert.equal(calculateAttendancePercentage({ ...base, checkedOutAt: end }), 100);
  assert.equal(calculateAttendancePercentage(base), 100);
});

test("check-out writes the record and an audit event", async () => {
  const client = clientMock(found(), { rowCount: 1, rows: [{ status: "Present", checkedInAt: start, checkedOutAt: end, presentSeconds: 3600 }] });
  const result = await recordCheckOut(client, student, { method: "button" });
  assert.equal(result.outcome, "checked_out");
  assert.equal(result.attendance.presentSeconds, 3600);
  assert.equal(client.calls.length, 3);
  assert.match(client.calls[0].sql, /FROM attendance_records/);
  assert.equal(client.calls[0].values[0], 9);
  assert.match(client.calls[2].sql, /INSERT INTO audit_events/);
  assert.equal(checkOutResponse(result).status, 200);
});

test("Lecturer check-out uses the account check-in table", async () => {
  const client = clientMock();
  await recordCheckOut(client, { id: 6, role: "lecturer", lecturerId: 1 }, { method: "button" });
  assert.match(client.calls[0].sql, /FROM attendance_session_checkins/);
  assert.equal(client.calls[0].values[0], 6);
});

test("repeated, too early and missing check-ins are rejected without writing", async () => {
  const cases = [
    [found({ checkedOutAt: end }), "ALREADY_CHECKED_OUT"],
    [found({ tooSoon: true }), "CHECK_OUT_TOO_SOON"],
    [{ rowCount: 0, rows: [] }, "NOT_CHECKED_IN"],
  ];
  for (const [lookup, code] of cases) {
    const client = clientMock(lookup);
    const { status, body } = checkOutResponse(await recordCheckOut(client, student, { method: "button" }));
    assert.equal(status, 409);
    assert.equal(body.code, code);
    assert.equal(client.calls.length, 1);
  }
});
