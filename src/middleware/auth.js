const pool = require("../db/pool");
const { normalizeTheme } = require("../utils/themePreference");

const ROLE_PERMISSIONS = Object.freeze({
  admin: [
    "dashboard:read",
    "rooms:read", "rooms:write",
    "groups:read", "groups:write",
    "students:read", "students:write",
    "lecturers:read", "lecturers:write",
    "courses:read", "courses:write",
    "attendance:read:all", "attendance:write:all",
    "room-checkin:create:own", "attendance:read:own",
    "sessions:read:all", "sessions:manage:all",
    "profile:read:own", "profile:update:own",
  ],
  administration: [
    "dashboard:read",
    "performance:read:all", "attendance:read:all",
    "room-checkin:create:own", "attendance:read:own",
    "profile:read:own", "profile:update:own",
  ],
  staff: [
    "dashboard:read:own",
    "room-checkin:create:own", "attendance:read:own",
    "profile:read:own", "profile:update:own",
  ],
  lecturer: [
    "dashboard:read:own",
    "groups:read:assigned",
    "sessions:read:assigned", "sessions:create:assigned", "sessions:manage:assigned",
    "attendance:read:assigned", "attendance:write:assigned",
    "room-checkin:create:own", "attendance:read:own",
    "profile:read:own", "profile:update:own",
  ],
  mentor: [
    "dashboard:read:own",
    "groups:read:assigned",
    "sessions:read:assigned", "sessions:create:assigned", "sessions:manage:assigned",
    "attendance:read:assigned", "attendance:write:assigned",
    "room-checkin:create:own", "attendance:read:own",
    "profile:read:own", "profile:update:own",
  ],
  intern: [
    "dashboard:read:own",
    "room-checkin:create:own", "attendance:read:own",
    "profile:read:own", "profile:update:own",
  ],
  student: [
    "dashboard:read:own",
    "room-checkin:create:own", "attendance:read:own",
    "profile:read:own", "profile:update:own",
  ],
});

async function requireAuth(req, res, next) {
  const userId = req.session?.userId;

  if (!userId) {
    return res.status(401).json({ message: "Authentication is required." });
  }

  try {
    const result = await pool.query(
      `SELECT
         app_users.id::int AS id,
         app_users.email,
         app_users.role,
         app_users.full_name AS "fullName",
         app_users.bio,
         app_users.theme,
         app_users.avatar_url AS "avatarUrl",
         app_users.status,
         app_users.student_id::int AS "studentId",
         app_users.lecturer_id::int AS "lecturerId",
         students.student_code AS "studentCode",
         COALESCE(student_group.group_code, 'Unassigned') AS "groupCode",
         COALESCE((
           SELECT STRING_AGG(assigned_group.group_code, ', ' ORDER BY assigned_group.group_code)
           FROM groups AS assigned_group
           WHERE
             (app_users.role = 'lecturer' AND assigned_group.lecturer_id = app_users.lecturer_id)
             OR (app_users.role = 'mentor' AND EXISTS (
               SELECT 1 FROM group_ta_assignments AS ta_assignment
               WHERE ta_assignment.group_id = assigned_group.id
                 AND ta_assignment.mentor_user_id = app_users.id
             ))
         ), 'Unassigned') AS "assignedGroups"
       FROM app_users
       LEFT JOIN students ON students.id = app_users.student_id
       LEFT JOIN groups AS student_group ON student_group.id = students.group_id
       LEFT JOIN lecturers AS lecturer_profile ON lecturer_profile.id = app_users.lecturer_id
       WHERE app_users.id = $1
         AND app_users.status = 'Active'
         AND (
           app_users.role IN ('admin', 'administration', 'staff', 'mentor', 'intern') OR
           (app_users.role = 'student' AND students.status = 'Active') OR
           (app_users.role = 'lecturer' AND lecturer_profile.status = 'Active')
         )`,
      [userId]
    );

    if (result.rowCount === 0) {
      req.session.destroy(() => {});
      return res.status(401).json({ message: "This account is inactive or no longer exists." });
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

// A route may accept several permissions; any one of them is sufficient.
function requirePermission(...permissions) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication is required." });
    }

    const allowed = permissions.some((permission) =>
      (ROLE_PERMISSIONS[req.user.role] || []).includes(permission)
    );

    if (!allowed) {
      return res.status(403).json({ message: "You do not have permission to perform this action." });
    }

    next();
  };
}

function requireRoles(...roles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({ message: "Authentication is required." });
    }

    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Your role cannot access this resource." });
    }

    next();
  };
}

function publicUser(user) {
  return {
    id: user.id,
    email: user.email,
    role: user.role,
    fullName: user.fullName,
    bio: user.bio || "",
    theme: normalizeTheme(user.theme),
    avatarUrl: user.avatarUrl || null,
    status: user.status || "Active",
    studentId: user.studentId || null,
    studentCode: user.studentCode || null,
    groupCode: user.groupCode || null,
    lecturerId: user.lecturerId || null,
    assignedGroups: user.assignedGroups || null,
    permissions: user.permissions || ROLE_PERMISSIONS[user.role] || [],
  };
}

module.exports = {
  ROLE_PERMISSIONS,
  requireAuth,
  requirePermission,
  requireRoles,
  publicUser,
};
