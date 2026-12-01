const express = require("express");
const crypto = require("crypto");
const fs = require("fs");
const path = require("path");
const multer = require("multer");
const pool = require("../db/pool");
const { requireAuth, publicUser } = require("../middleware/auth");
const { isSupportedTheme } = require("../utils/themePreference");

const router = express.Router();
const avatarDirectory = path.join(__dirname, "../../public/uploads/avatars");
fs.mkdirSync(avatarDirectory, { recursive: true });

const allowedImageTypes = {
  "image/jpeg": ".jpg",
  "image/png": ".png",
  "image/webp": ".webp",
};

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, callback) => callback(null, avatarDirectory),
    filename: (_req, file, callback) => {
      const extension = allowedImageTypes[file.mimetype];
      callback(null, `${crypto.randomUUID()}${extension}`);
    },
  }),
  limits: { fileSize: 3 * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, callback) => {
    if (!allowedImageTypes[file.mimetype]) {
      return callback(new Error("Avatar must be a JPG, PNG, or WebP image."));
    }
    callback(null, true);
  },
});

router.use(requireAuth);

router.get("/", (req, res) => {
  res.status(200).json({
    profile: publicUser(req.user),
    privileges: req.user.permissions,
  });
});

router.patch("/", async (req, res) => {
  const { fullName, bio, theme } = req.body || {};

  if (fullName === undefined && bio === undefined && theme === undefined) {
    return res.status(400).json({ message: "Send a name, bio or theme to update." });
  }

  if (fullName !== undefined && (
    typeof fullName !== "string" || !fullName.trim() || fullName.trim().length > 120
  )) {
    return res.status(400).json({ message: "Name must contain 1–120 characters." });
  }

  if (bio !== undefined && (
    typeof bio !== "string" || bio.length > 500
  )) {
    return res.status(400).json({ message: "Bio must be text and no longer than 500 characters." });
  }

  if (theme !== undefined && !isSupportedTheme(theme)) {
    return res.status(400).json({ message: "Theme must be dark or light." });
  }

  const client = await pool.connect();

  try {
    await client.query("BEGIN");
    const cleanName = fullName === undefined ? null : fullName.trim();
    const cleanBio = bio === undefined ? null : bio.trim();
    const cleanTheme = theme === undefined ? null : theme;

    const updateResult = await client.query(
      `UPDATE app_users
       SET full_name = COALESCE($1, full_name),
           bio = COALESCE($2, bio),
           theme = COALESCE($3, theme),
           updated_at = NOW()
       WHERE id = $4
       RETURNING theme`,
      [cleanName, cleanBio, cleanTheme, req.user.id]
    );
    const savedTheme = updateResult.rows[0]?.theme || "dark";

    if (cleanName && req.user.studentId) {
      await client.query("UPDATE students SET full_name = $1, updated_at = NOW() WHERE id = $2", [cleanName, req.user.studentId]);
    }

    if (cleanName && req.user.lecturerId) {
      await client.query("UPDATE lecturers SET full_name = $1, updated_at = NOW() WHERE id = $2", [cleanName, req.user.lecturerId]);
    }

    await client.query(
      `INSERT INTO audit_events (actor_user_id, entity_type, entity_id, action, reason)
       VALUES ($1, 'profile', $1, 'profile.updated', 'User updated their own profile.')`,
      [req.user.id]
    );

    await client.query("COMMIT");
    res.status(200).json({ message: "Profile updated.", profile: {
      ...publicUser({ ...req.user, theme: savedTheme }),
      ...(cleanName ? { fullName: cleanName } : {}),
      ...(cleanBio !== null ? { bio: cleanBio } : {}),
      theme: savedTheme,
    }});
  } catch (error) {
    await client.query("ROLLBACK");
    console.error("Profile update failed:", error.message);
    res.status(500).json({ message: "Could not update the profile." });
  } finally {
    client.release();
  }
});

router.post("/avatar", (req, res) => {
  upload.single("avatar")(req, res, async (uploadError) => {
    if (uploadError) {
      return res.status(400).json({ message: uploadError.message || "Avatar upload failed." });
    }

    if (!req.file) {
      return res.status(400).json({ message: "Choose an image to upload." });
    }

    const avatarUrl = `/uploads/avatars/${req.file.filename}`;

    try {
      await pool.query(
        "UPDATE app_users SET avatar_url = $1, updated_at = NOW() WHERE id = $2",
        [avatarUrl, req.user.id]
      );

      res.status(200).json({ message: "Profile photo updated.", avatarUrl });
    } catch (error) {
      fs.unlink(req.file.path, () => {});
      console.error("Avatar update failed:", error.message);
      res.status(500).json({ message: "Could not save the profile photo." });
    }
  });
});

module.exports = router;
