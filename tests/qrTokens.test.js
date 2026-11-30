const test = require("node:test");
const assert = require("node:assert/strict");

process.env.SESSION_SECRET = "test-smart-checkin-qr-secret";

const { createQrToken, verifyQrToken } = require("../src/utils/qrTokens");

test("QR token is valid within its rotation window", () => {
  const now = 1_800_000_000_000;
  const qr = createQrToken(42, 30, now);
  const claims = verifyQrToken(qr.token, now + 1000);

  assert.equal(claims.sessionId, 42);
  assert.equal(claims.rotationSeconds, 30);
  assert.ok(qr.expiresAt);
});

test("QR token is rejected after its short expiry grace", () => {
  const now = 1_800_000_000_000;
  const qr = createQrToken(42, 30, now);
  const claims = verifyQrToken(qr.token, now + 34_000);

  assert.equal(claims, null);
});

test("QR token is rejected after tampering", () => {
  const now = 1_800_000_000_000;
  const qr = createQrToken(42, 30, now);
  const altered = qr.token.slice(0, -1) + (qr.token.endsWith("a") ? "b" : "a");

  assert.equal(verifyQrToken(altered, now), null);
});

test("QR token is tied to a session and its rotation interval", () => {
  const now = 1_800_000_000_000;
  const qr = createQrToken(13, 45, now);
  const claims = verifyQrToken(qr.token, now);

  assert.equal(claims.sessionId, 13);
  assert.equal(claims.rotationSeconds, 45);
});

test("QR token accepts only supported rotation intervals", () => {
  assert.throws(() => createQrToken(1, 10), /between 30 and 60/);
});
