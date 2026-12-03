-- Smart Check-In: Lecturer / TA session permissions and one-live-session rule.
-- Existing attendance history is preserved. Resolve any duplicate Live sessions before applying.

CREATE TABLE IF NOT EXISTS group_ta_assignments (
  group_id BIGINT NOT NULL REFERENCES groups(id) ON DELETE CASCADE,
  mentor_user_id BIGINT NOT NULL REFERENCES app_users(id) ON DELETE CASCADE,
  assigned_by BIGINT REFERENCES app_users(id) ON DELETE SET NULL,
  assigned_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (group_id, mentor_user_id)
);

CREATE INDEX IF NOT EXISTS group_ta_assignments_mentor_index
  ON group_ta_assignments (mentor_user_id, group_id);

DO $$
BEGIN
  IF EXISTS (
    SELECT group_id
    FROM attendance_sessions
    WHERE status = 'Live'
    GROUP BY group_id
    HAVING COUNT(*) > 1
  ) THEN
    RAISE EXCEPTION
      'Cannot add one-live-session-per-group constraint: duplicate Live sessions exist. Close or reconcile them first.';
  END IF;
END $$;

CREATE UNIQUE INDEX IF NOT EXISTS attendance_sessions_one_live_per_group_unique
  ON attendance_sessions (group_id)
  WHERE status = 'Live';

ALTER TABLE attendance_sessions
  ADD COLUMN IF NOT EXISTS room_id BIGINT REFERENCES rooms(id) ON DELETE RESTRICT;
CREATE INDEX IF NOT EXISTS attendance_sessions_room_index
  ON attendance_sessions (room_id, status);
