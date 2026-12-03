const test = require("node:test");
const assert = require("node:assert/strict");
const { createGroupQrToken, hashGroupQrToken } = require("../src/utils/groupQrTokens");

test("group QR tokens are unique, prefixed and verifiable by hash", () => {
  const first = createGroupQrToken();
  const second = createGroupQrToken();
  assert.match(first.token, /^gqr_[A-Za-z0-9_-]{43}$/);
  assert.notEqual(first.token, second.token);
  assert.equal(first.tokenHash, hashGroupQrToken(first.token));
  assert.notEqual(first.tokenHash, second.tokenHash);
});

test("group QR hashing rejects malformed tokens", () => {
  for (const token of [null, "", "short", "room-token", "gqr_bad value"]) {
    assert.throws(() => hashGroupQrToken(token), /valid group QR token/);
  }
});
