BEGIN;
ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_check;
ALTER TABLE app_users
  ADD CONSTRAINT app_users_role_check
  CHECK (role IN ('super_admin', 'admin', 'operator', 'staff', 'lecturer', 'student'));
ALTER TABLE app_users DROP CONSTRAINT IF EXISTS app_users_role_profile_check;
ALTER TABLE app_users
  ADD CONSTRAINT app_users_role_profile_check CHECK (
    (role IN ('super_admin', 'admin', 'operator', 'staff') AND student_id IS NULL AND lecturer_id IS NULL) OR
    (role = 'student' AND student_id IS NOT NULL AND lecturer_id IS NULL) OR
    (role = 'lecturer' AND lecturer_id IS NOT NULL AND student_id IS NULL)
  );
UPDATE app_users SET role = 'super_admin', updated_at = NOW() WHERE role = 'staff';
UPDATE app_users SET status = 'Inactive', updated_at = NOW()
WHERE role = 'lecturer' AND status <> 'Inactive';
COMMIT;
