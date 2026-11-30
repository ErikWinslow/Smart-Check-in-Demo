const crypto = require("node:crypto");

const DEVELOPMENT_SECRET = "local-smart-checkin-session-secret-change-before-deploy";
const EXPIRY_GRACE_MS = 3000;

function signingSecret() {
  const secret = process.env.SESSION_SECRET || DEVELOPMENT_SECRET;
  if (process.env.NODE_ENV === "production" && !process.env.SESSION_SECRET) {
    throw new Error("SESSION_SECRET is required for QR token signing.");
  }
  return secret;
}

function signatureFor(encodedPayload) {
  return crypto
    .createHmac("sha256", signingSecret())
    .update(encodedPayload)
    .digest("base64url");
}

function createQrToken(sessionId, rotationSeconds, now = Date.now()) {
  const id = Number(sessionId);
  const rotation = Number(rotationSeconds);

  if (!Number.isSafeInteger(id) || id <= 0) {
    throw new TypeError("A valid session ID is required.");
  }
  if (!Number.isInteger(rotation) || rotation < 30 || rotation > 60) {
    throw new TypeError("QR rotation must be between 30 and 60 seconds.");
  }

  const slot = Math.floor(now / (rotation * 1000));
  const expiresAt = (slot + 1) * rotation * 1000 + EXPIRY_GRACE_MS;
  const payload = { v: 1, sid: id, rot: rotation, slot, exp: expiresAt };
  const encodedPayload = Buffer.from(JSON.stringify(payload)).toString("base64url");
  const token = encodedPayload + "." + signatureFor(encodedPayload);

  return {
    token,
    expiresAt: new Date(expiresAt).toISOString(),
    rotationSeconds: rotation,
    secondsRemaining: Math.max(0, Math.ceil((expiresAt - now) / 1000)),
  };
}

function verifyQrToken(token, now = Date.now()) {
  if (typeof token !== "string" || token.length > 2048) return null;

  const parts = token.split(".");
  if (parts.length !== 2 || !parts[0] || !parts[1]) return null;

  const [encodedPayload, suppliedSignature] = parts;
  const expectedSignature = signatureFor(encodedPayload);
  const supplied = Buffer.from(suppliedSignature, "base64url");
  const expected = Buffer.from(expectedSignature, "base64url");

  if (supplied.length !== expected.length ||
      !crypto.timingSafeEqual(supplied, expected)) {
    return null;
  }

  try {
    const payload = JSON.parse(Buffer.from(encodedPayload, "base64url").toString("utf8"));
    const validShape =
      payload?.v === 1 &&
      Number.isSafeInteger(payload.sid) && payload.sid > 0 &&
      Number.isInteger(payload.rot) && payload.rot >= 30 && payload.rot <= 60 &&
      Number.isSafeInteger(payload.slot) &&
      Number.isSafeInteger(payload.exp);

    if (!validShape) return null;

    const rotationMs = payload.rot * 1000;
    const expectedExpiry = (payload.slot + 1) * rotationMs + EXPIRY_GRACE_MS;
    const currentSlot = Math.floor(now / rotationMs);

    if (payload.exp !== expectedExpiry ||
        payload.slot > currentSlot ||
        currentSlot - payload.slot > 1 ||
        now > payload.exp) {
      return null;
    }

    return {
      sessionId: payload.sid,
      rotationSeconds: payload.rot,
      slot: payload.slot,
      expiresAt: payload.exp,
    };
  } catch {
    return null;
  }
}

module.exports = { createQrToken, verifyQrToken };
