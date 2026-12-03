const express = require("express");
const bcrypt = require("bcryptjs");
const pool = require("../db/pool");
const { requireAuth, publicUser } = require("../middleware/auth");

const router = express.Router();

router.post("/login", async (req, res) => {
  const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
  const password = typeof req.body?.password === "string" ? req.body.password : "";

  if (!email || !password) {
    return res.status(400).json({ message: "Email and password are required." });
  }

  try {
    const result = await pool.query(
      `SELECT id, email, role, full_name AS "fullName", password_hash, status
       FROM app_users
       WHERE LOWER(email) = LOWER($1)
         AND status = 'Active'
         AND (
           role IN ('admin', 'administration', 'staff', 'mentor', 'intern') OR
           (role = 'student' AND EXISTS (SELECT 1 FROM students WHERE students.id = app_users.student_id AND students.status = 'Active')) OR
           (role = 'lecturer' AND EXISTS (SELECT 1 FROM lecturers WHERE lecturers.id = app_users.lecturer_id AND lecturers.status = 'Active'))
         )
       LIMIT 1`,
      [email]
    );

    const account = result.rows[0];
    const passwordMatches = account
      ? await bcrypt.compare(password, account.password_hash)
      : false;

    if (!account || !passwordMatches || account.status !== "Active") {
      return res.status(401).json({ message: "Email or password is incorrect." });
    }

    req.session.regenerate((sessionError) => {
      if (sessionError) {
        console.error("Session regeneration failed:", sessionError.message);
        return res.status(500).json({ message: "Could not start a secure session." });
      }

      req.session.userId = account.id;
      req.session.save(async (saveError) => {
        if (saveError) {
          console.error("Session save failed:", saveError.message);
          return res.status(500).json({ message: "Could not save the session." });
        }

        try {
          const userResult = await pool.query(
            `SELECT
               app_users.id::int AS id, app_users.email, app_users.role,
               app_users.full_name AS "fullName", app_users.bio, app_users.theme,
               app_users.avatar_url AS "avatarUrl",
               app_users.student_id::int AS "studentId",
               app_users.lecturer_id::int AS "lecturerId",
               students.student_code AS "studentCode",
               COALESCE(student_group.group_code, 'Unassigned') AS "groupCode",
               COALESCE((
                 SELECT STRING_AGG(g.group_code, ', ' ORDER BY g.group_code)
                 FROM groups AS g WHERE g.lecturer_id = app_users.lecturer_id
               ), 'Unassigned') AS "assignedGroups"
             FROM app_users
             LEFT JOIN students ON students.id = app_users.student_id
             LEFT JOIN groups AS student_group ON student_group.id = students.group_id
             WHERE app_users.id = $1`,
            [account.id]
          );

          const user = userResult.rows[0];
          user.permissions = require("../middleware/auth").ROLE_PERMISSIONS[user.role];
          res.status(200).json({ user: publicUser(user) });
        } catch (error) {
          console.error("Could not load signed-in profile:", error.message);
          res.status(500).json({ message: "Signed in, but the profile could not be loaded." });
        }
      });
    });
  } catch (error) {
    console.error("Login failed:", error.message);
    res.status(500).json({ message: "Could not complete the login request." });
  }
});

router.post("/logout", (req, res) => {
  if (!req.session) {
    return res.status(200).json({ message: "You are signed out." });
  }

  req.session.destroy((error) => {
    if (error) {
      return res.status(500).json({ message: "Could not end the session." });
    }

    res.clearCookie("smartcheckin.sid", {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    });
    res.status(200).json({ message: "You are signed out." });
  });
});

router.get("/me", requireAuth, (req, res) => {
  res.status(200).json({ user: publicUser(req.user) });
});

module.exports = router;
