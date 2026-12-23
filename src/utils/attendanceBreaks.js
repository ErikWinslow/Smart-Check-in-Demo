function calculateAttendanceTimes(checkedInAt, totalBreakSeconds, nowMs = Date.now(), sessionEndsAt = null) {
  if (checkedInAt === null || checkedInAt === undefined || checkedInAt === "") return { elapsedSeconds: 0, totalBreakSeconds: 0, presentSeconds: 0 };
  const startMs = new Date(checkedInAt).getTime();
  if (!Number.isFinite(startMs)) return { elapsedSeconds: 0, totalBreakSeconds: 0, presentSeconds: 0 };
  const sessionEndMs = sessionEndsAt ? new Date(sessionEndsAt).getTime() : Infinity;
  const boundedNowMs = Math.min(Number.isFinite(nowMs) ? nowMs : Date.now(), Number.isFinite(sessionEndMs) ? sessionEndMs : Infinity);
  const elapsedSeconds = Math.max(0, Math.floor((boundedNowMs - startMs) / 1000));
  const normalizedBreakSeconds = Math.max(0, Math.floor(Number(totalBreakSeconds) || 0));
  return { elapsedSeconds, totalBreakSeconds: normalizedBreakSeconds, presentSeconds: Math.max(0, elapsedSeconds - normalizedBreakSeconds) };
}
/**
 * Approved break time is not a penalty. Only time before check-in, time after
 * check-out and time beyond the per-break allowance plus grace period reduce
 * the session score.
 * Excused records are excluded from percentage averages (null).
 */
function calculateAttendancePercentage({
  status, sessionStartsAt, sessionEndsAt, sessionClosedAt = null, checkedInAt, checkedOutAt = null,
  breakIntervals = [], breakDurationMinutes = 10, breakGraceMinutes = 2, nowMs = Date.now(),
}) {
  if (status === "Excused") return null;
  const startMs = new Date(sessionStartsAt).getTime();
  const endMs = new Date(sessionEndsAt).getTime();
  if (!Number.isFinite(startMs) || !Number.isFinite(endMs) || endMs <= startMs) return null;
  const sessionBoundary = sessionClosedAt ? new Date(sessionClosedAt).getTime() : endMs;
  const requestedNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  const atMs = Math.min(Math.max(requestedNow, startMs), endMs, Number.isFinite(sessionBoundary) ? sessionBoundary : endMs);
  const elapsedSeconds = Math.max(0, Math.floor((atMs - startMs) / 1000));
  if (elapsedSeconds === 0) return null;
  const checkInMs = checkedInAt ? new Date(checkedInAt).getTime() : NaN;
  const missedBeforeCheckIn = Number.isFinite(checkInMs)
    ? Math.max(0, Math.min(elapsedSeconds, Math.floor((checkInMs - startMs) / 1000)))
    : elapsedSeconds;
  const checkOutMs = checkedOutAt ? new Date(checkedOutAt).getTime() : NaN;
  const missedAfterCheckOut = Number.isFinite(checkInMs) && Number.isFinite(checkOutMs)
    ? Math.max(0, Math.floor((atMs - Math.max(checkOutMs, startMs)) / 1000))
    : 0;
  const allowanceSeconds = Math.max(1, Number(breakDurationMinutes) || 10) * 60;
  const graceSeconds = Math.max(0, Number(breakGraceMinutes) || 0) * 60;
  const breakPenaltySeconds = breakIntervals.reduce((total, interval) => {
    const duration = Math.max(0, Number(interval.durationSeconds) || 0);
    return total + Math.max(0, duration - allowanceSeconds - graceSeconds);
  }, 0);
  const creditedSeconds = Math.max(0, elapsedSeconds - missedBeforeCheckIn - missedAfterCheckOut - breakPenaltySeconds);
  return Math.round((creditedSeconds / elapsedSeconds) * 1000) / 10;
}
module.exports = { calculateAttendanceTimes, calculateAttendancePercentage };
