const pool = require("../db/pool");
const { normalizeTheme } = require("../utils/themePreference");

const ROLE_PERMISSIONS = Object.freeze({
  super_admin: [
    "dashboard:read", "students:read", "students:write", "groups:read", "groups:write",
    "courses:read", "courses:write", "sessions:read:all", "sessions:write:all",
    "attendance:read:all", "attendance:write:all", "reports:read:all", "analytics:read",
    "audit:read", "users:read", "users:manage", "rbac:read", "rbac:manage",
    "profile:read:own", "profile:update:own",
  ],
  admin: [
    "dashboard:read", "students:read", "students:write", "groups:read", "groups:write",
    "courses:read", "courses:write", "sessions:read:all", "sessions:write:all",
    "attendance:read:all", "attendance:write:all", "reports:read:all", "analytics:read",
    "audit:read", "users:read", "users:manage", "rbac:read",
    "profile:read:own", "profile:update:own",
  ],
  operator: [
    "dashboard:read", "groups:read", "sessions:read:all", "sessions:write:all",
    "attendance:read:all", "attendance:write:all", "reports:read:all",
    "profile:read:own", "profile:update:own",
  ],
  student: ["checkin:create:own", "breaks:read:own"],
});

async function requireAuth(req, res, next) {
  const userId = req.session?.userId;
  if (!userId) return res.status(401).json({ message: "Authentication is required." });

  try {
    const result = await pool.query(
      `SELECT app_users.id::int AS id, app_users.email, app_users.role,
              app_users.full_name AS "fullName", app_users.bio, app_users.theme,
              app_users.avatar_url AS "avatarUrl", app_users.status,
              app_users.student_id::int AS "studentId",
              students.student_code AS "studentCode",
              COALESCE(student_group.group_code, 'Unassigned') AS "groupCode"
       FROM app_users
       LEFT JOIN students ON students.id = app_users.student_id
       LEFT JOIN groups AS student_group ON student_group.id = students.group_id
       WHERE app_users.id = $1 AND app_users.status = 'Active'
         AND (app_users.role IN ('super_admin', 'admin', 'operator', 'staff')
           OR (app_users.role = 'student' AND students.status = 'Active'))`,
      [userId]
    );
    if (!result.rowCount) {
      req.session.destroy(() => {});
      return res.status(401).json({ message: "This account is inactive or no longer has access." });
    }
    const user = result.rows[0];
    user.permissions = ROLE_PERMISSIONS[user.role] || [];
    req.user = user;
    next();
  } catch (error) {
    console.error("Authentication lookup failed:", error.message);
    res.status(500).json({ message: "Could not verify the current session." });
  }
}

function requirePermission(...permissions) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: "Authentication is required." });
    const allowed = permissions.some((permission) =>
      (ROLE_PERMISSIONS[req.user.role] || []).includes(permission)
    );
    if (!allowed) return res.status(403).json({ message: "You do not have permission to perform this action." });
    next();
  };
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) return res.status(401).json({ message: "Authentication is required." });
    if (!roles.includes(req.user.role)) return res.status(403).json({ message: "Your role cannot access this resource." });
    next();
  };
}

function publicUser(user) {
  return {
    id: user.id, email: user.email, role: user.role, fullName: user.fullName,
    bio: user.bio || "", theme: normalizeTheme(user.theme), avatarUrl: user.avatarUrl || null,
    status: user.status || "Active", studentId: user.studentId || null,
    studentCode: user.studentCode || null, groupCode: user.groupCode || null,
    permissions: user.permissions || ROLE_PERMISSIONS[user.role] || [],
  };
}

module.exports = { ROLE_PERMISSIONS, requireAuth, requirePermission, requireRoles, publicUser };
