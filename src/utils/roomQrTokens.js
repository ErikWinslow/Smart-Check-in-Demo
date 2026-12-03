const crypto = require("node:crypto");

function hashRoomQrToken(token) {
  if (typeof token !== "string" || token.length < 32 || token.length > 256) {
    throw new TypeError("A valid room QR token is required.");
  }
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

function createRoomQrToken() {
  const token = crypto.randomBytes(32).toString("base64url");
  return { token, tokenHash: hashRoomQrToken(token) };
}

module.exports = { createRoomQrToken, hashRoomQrToken };
