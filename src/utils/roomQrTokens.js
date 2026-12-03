const crypto = require("node:crypto");

function hashRoomQrToken(token) {
  if (typeof token !== "string" || token.length < 32 || token.length > 256) {
    throw new TypeError("A valid room QR token is required.");
  }
  return crypto.createHash("sha256").update(token, "utf8").digest("hex");
}

// Deterministic HMAC token: the same classroom always produces the same QR.
// The raw token is never stored; only its SHA-256 hash is persisted.
function createRoomQrToken(roomId) {
  const id = Number(roomId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new TypeError("A valid classroom ID is required.");
  }
  const secret = process.env.ROOM_QR_SECRET || process.env.SESSION_SECRET;
  if (typeof secret !== "string" || secret.length < 32) {
    throw new Error("ROOM_QR_SECRET or SESSION_SECRET must contain at least 32 characters.");
  }
  const signature = crypto
    .createHmac("sha256", secret)
    .update(`smart-checkin:permanent-room:${id}`, "utf8")
    .digest("base64url");
  const token = `room_${id}_${signature}`;
  return { token, tokenHash: hashRoomQrToken(token) };
}

module.exports = { createRoomQrToken, hashRoomQrToken };
