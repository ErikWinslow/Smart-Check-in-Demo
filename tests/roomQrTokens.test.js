const test = require("node:test");
const assert = require("node:assert/strict");
process.env.ROOM_QR_SECRET = "test-room-qr-secret-with-at-least-32-characters";
const { createRoomQrToken, hashRoomQrToken } = require("../src/utils/roomQrTokens");

test("the same classroom always produces the same permanent QR token", () => {
  const first = createRoomQrToken(42);
  const second = createRoomQrToken(42);
  const otherRoom = createRoomQrToken(43);
  assert.equal(first.token, second.token);
  assert.notEqual(first.token, otherRoom.token);
  assert.equal(first.tokenHash, hashRoomQrToken(first.token));
  assert.match(first.tokenHash, /^[a-f0-9]{64}$/);
});

test("permanent room QR generation requires a valid room ID and stable secret", () => {
  for (const roomId of [0, -1, "not-an-id", null]) {
    assert.throws(() => createRoomQrToken(roomId), /classroom ID/);
  }
  const previous = process.env.ROOM_QR_SECRET;
  delete process.env.ROOM_QR_SECRET;
  const sessionSecret = process.env.SESSION_SECRET;
  delete process.env.SESSION_SECRET;
  assert.throws(() => createRoomQrToken(1), /ROOM_QR_SECRET or SESSION_SECRET/);
  if (previous !== undefined) process.env.ROOM_QR_SECRET = previous;
  if (sessionSecret !== undefined) process.env.SESSION_SECRET = sessionSecret;
});

test("room QR hashing rejects missing, short and oversized values", () => {
  for (const token of ["", "short", "x".repeat(257), null, 42]) {
    assert.throws(() => hashRoomQrToken(token), /valid room QR token/);
  }
});
