# Historical Attendance Break Tracking

**Status: Legacy compatibility only.** This document describes the older rotating-session-QR break workflow. That workflow is not used by the current permanent-classroom-QR session flow.

## Current attendance behavior

- A Student scans the permanent classroom QR once to check in to the active session for their group and room.
- A second scan for the same session is rejected as a duplicate check-in.
- The permanent classroom QR does not toggle break start / break end events.
- New sessions do not use rotating session QR tokens.

## Historical data compatibility

The `attendance_breaks` table and attendance calculations remain in the schema so historical records are not deleted. Existing break intervals may still appear in legacy reports or historical calculations.

The old rotating session QR endpoint returns HTTP 410. The old rotating check-in permission is not granted to any current role. Do not extend this legacy workflow as part of the current session implementation.

## Break Notifications boundary

Break Notifications are a separate **Proposed Feature / Future Concept** for UI Sketch only. No notification route, notification table migration, scheduler, reminder deadline or delivery logic is active. Any future implementation requires a separate product decision and scope update.
