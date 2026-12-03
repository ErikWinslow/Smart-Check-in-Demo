const test = require("node:test");
const assert = require("node:assert/strict");
const { createRoomQrToken, hashRoomQrToken } = require("../src/utils/roomQrTokens");

test("room QR token is random and can be stored as a stable SHA-256 hash", () => {
  const first = createRoomQrToken();
  const second = createRoomQrToken();
  assert.notEqual(first.token, second.token);
  assert.equal(first.tokenHash, hashRoomQrToken(first.token));
  assert.match(first.tokenHash, /^[a-f0-9]{64}$/);
});

test("room QR hashing rejects missing, short and oversized values", () => {
  for (const token of ["", "short", "x".repeat(257), null, 42]) {
    assert.throws(() => hashRoomQrToken(token), /valid room QR token/);
  }
});
