const test = require("node:test");
const assert = require("node:assert/strict");

const {
  subscribeAttendance,
  publishAttendanceEvent,
} = require("../src/utils/attendanceEvents");

function createResponse() {
  return {
    writes: [],
    destroyed: false,
    writableEnded: false,
    write(chunk) {
      this.writes.push(chunk);
      return true;
    },
  };
}

test("attendance events are delivered only to subscribers of the matching session", () => {
  const firstSession = createResponse();
  const secondSession = createResponse();
  const stopFirst = subscribeAttendance(41, firstSession);
  const stopSecond = subscribeAttendance(42, secondSession);

  assert.equal(publishAttendanceEvent(41, { type: "attendance_updated", sessionId: 41 }), 1);
  assert.equal(firstSession.writes.length, 1);
  assert.equal(secondSession.writes.length, 0);
  assert.match(firstSession.writes[0], /event: attendance/);
  assert.match(firstSession.writes[0], /"sessionId":41/);

  stopFirst();
  stopSecond();
  assert.equal(publishAttendanceEvent(41, { type: "attendance_updated", sessionId: 41 }), 0);
});

test("closed event streams are removed during publish", () => {
  const response = createResponse();
  response.writableEnded = true;
  subscribeAttendance(43, response);

  assert.equal(publishAttendanceEvent(43, { type: "session_closed", sessionId: 43 }), 0);
});
