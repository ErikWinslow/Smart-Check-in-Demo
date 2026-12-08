// Pure rules for an Admin changing an account's role. The route does the
// database work; this module decides what is allowed and which profile
// (Student / Lecturer record) has to be retired or attached.

const ALL_ROLES = Object.freeze(["admin", "administration", "staff", "lecturer", "mentor", "intern", "student"]);
const PROFILE_ROLES = Object.freeze({ student: "student", lecturer: "lecturer" });
const STUDENT_CODE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9-]{0,29}$/;

function text(value) {
  return typeof value === "string" ? value.trim() : "";
}

/**
 * Validates a role-change request.
 * @returns {{ error: string, status: number } | { plan: object }}
 */
function planRoleChange({ actorId, account, body }) {
  const input = body || {};
  const toRole = text(input.role).toLowerCase();
  const reason = text(input.reason);

  if (!ALL_ROLES.includes(toRole)) {
    return { status: 400, error: "Choose one of the Academy roles." };
  }
  if (account.id === actorId) {
    return { status: 400, error: "You cannot change your own role. Ask another Admin." };
  }
  if (toRole === account.role) {
    return { status: 400, error: "The account already has this role." };
  }
  if (!reason || reason.length > 500) {
    return { status: 400, error: "Enter a reason for the role change (up to 500 characters)." };
  }

  const plan = {
    fromRole: account.role,
    toRole,
    reason,
    retireStudent: account.role === "student",
    retireLecturer: account.role === "lecturer",
    attach: PROFILE_ROLES[toRole] || null,
    requiresPasswordConfirmation: toRole === "admin",
    leavesAdminRole: account.role === "admin" && account.status === "Active",
  };

  if (plan.requiresPasswordConfirmation && typeof input.currentPassword !== "string") {
    return { status: 400, error: "Confirm your own password to grant the Admin role." };
  }

  if (plan.attach === "student") {
    const groupCode = text(input.groupCode).toUpperCase();
    const studentCode = text(input.studentCode).toUpperCase();
    if (!groupCode) {
      return { status: 400, error: "Choose the Student group for this account." };
    }
    if (studentCode && !STUDENT_CODE_PATTERN.test(studentCode)) {
      return { status: 400, error: "Student code may contain letters, digits and dashes (up to 30)." };
    }
    plan.groupCode = groupCode;
    plan.studentCode = studentCode || null;
  }

  return { plan };
}

module.exports = { ALL_ROLES, planRoleChange };
