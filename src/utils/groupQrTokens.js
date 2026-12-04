const crypto = require("node:crypto");

function hashGroupQrToken(token) {
  if (typeof token !== "string" || !/^gqr_[A-Za-z0-9_-]{40,80}$/.test(token)) {
    throw new TypeError("A valid group QR token is required.");
  }
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

function createGroupQrToken() {
  const token = `gqr_${crypto.randomBytes(32).toString("base64url")}`;
  return { token, tokenHash: hashGroupQrToken(token) };
}

module.exports = { createGroupQrToken, hashGroupQrToken };
