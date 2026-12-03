# Proposed Feature / Future Concept: Break Notifications

**Status: Proposed Feature / Future Concept — UI Sketch only**

This document describes a possible future UI Sketch concept only. It is not part of the current Smart Check-In implementation.

## Design intent

A future design may show:
- A Lecturer / TA view of student break status.
- A Student view of a possible return reminder.
- A review screen for manually resolving an unconfirmed return.

These are design explorations, not approved runtime behavior.

## Explicit implementation boundary

The current product does **not** implement Break Notifications. Do not add or activate:
- Break Notifications REST endpoints.
- Notification tables or notification-specific PostgreSQL migrations.
- Background schedulers, timers or deadline jobs.
- Reminder delivery, in-app notifications, desktop notifications or push notifications.
- Return-deadline business rules or notification-related attendance automation.

Existing historical attendance-break records and attendance calculations are retained for compatibility. They are separate from the proposed notification concept. The current session attendance workflow uses the permanent classroom QR; rotating session QR codes are retired.

## Status

**Implementation status: Not implemented**

Any future implementation requires a separate product decision and an explicit scope update. Until then, keep this concept in UI Sketch only.
