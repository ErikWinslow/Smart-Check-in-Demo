-- Persist the appearance preference on each authenticated account.
ALTER TABLE app_users
  ADD COLUMN IF NOT EXISTS theme VARCHAR(8) NOT NULL DEFAULT 'dark';

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conname = 'app_users_theme_check'
      AND conrelid = 'app_users'::regclass
  ) THEN
    ALTER TABLE app_users
      ADD CONSTRAINT app_users_theme_check CHECK (theme IN ('dark', 'light'));
  END IF;
END $$;
