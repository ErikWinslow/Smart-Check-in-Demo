function getBreakAccessScope(user) {
  if (!user || typeof user.role !== "string") return null;

  if (user.role === "admin" || user.role === "administration") {
    return { sql: "", values: [] };
  }

  if (user.role === "student" && Number.isSafeInteger(Number(user.studentId)) && Number(user.studentId) > 0) {
    return { sql: "AND records.student_id = $1", values: [Number(user.studentId)] };
  }

  if (user.role === "lecturer" && Number.isSafeInteger(Number(user.lecturerId)) && Number(user.lecturerId) > 0) {
    return { sql: "AND groups.lecturer_id = $1", values: [Number(user.lecturerId)] };
  }

  return null;
}

module.exports = { getBreakAccessScope };
