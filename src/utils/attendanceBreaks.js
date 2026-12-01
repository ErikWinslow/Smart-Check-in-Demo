function getQrScanAction(status, checkedInAt, hasOpenBreak) {
  if (status === "Not checked-in" && !checkedInAt) return "check_in";
  if (!["Present", "Late"].includes(status) || !checkedInAt) return null;
  return hasOpenBreak ? "break_end" : "break_start";
}

function calculateAttendanceTimes(checkedInAt, totalBreakSeconds, nowMs = Date.now(), sessionEndsAt = null) {
  if (checkedInAt === null || checkedInAt === undefined || checkedInAt === "") {
    return { elapsedSeconds: 0, totalBreakSeconds: 0, presentSeconds: 0 };
  }

  const startMs = new Date(checkedInAt).getTime();
  if (!Number.isFinite(startMs)) {
    return { elapsedSeconds: 0, totalBreakSeconds: 0, presentSeconds: 0 };
  }

  const sessionEndMs = sessionEndsAt ? new Date(sessionEndsAt).getTime() : Infinity;
  const boundedNowMs = Math.min(
    Number.isFinite(nowMs) ? nowMs : Date.now(),
    Number.isFinite(sessionEndMs) ? sessionEndMs : Infinity
  );
  const elapsedSeconds = Math.max(0, Math.floor((boundedNowMs - startMs) / 1000));
  const normalizedBreakSeconds = Math.max(0, Math.floor(Number(totalBreakSeconds) || 0));

  return {
    elapsedSeconds,
    totalBreakSeconds: normalizedBreakSeconds,
    presentSeconds: Math.max(0, elapsedSeconds - normalizedBreakSeconds),
  };
}

module.exports = { getQrScanAction, calculateAttendanceTimes };
