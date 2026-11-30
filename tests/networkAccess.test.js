const test = require("node:test");
const assert = require("node:assert/strict");

const { checkNetworkAccess, isIpv4InCidr } = require("../src/utils/networkAccess");

test("network allowlist matches exact IPv4 addresses and CIDR ranges", () => {
  assert.equal(isIpv4InCidr("203.0.113.24", "203.0.113.24"), true);
  assert.equal(isIpv4InCidr("192.168.10.42", "192.168.10.0/24"), true);
  assert.equal(isIpv4InCidr("192.168.11.42", "192.168.10.0/24"), false);
  assert.equal(isIpv4InCidr("not-an-ip", "192.168.10.0/24"), false);
});

test("network restriction is explicitly marked unconfigured when no allowlist exists", () => {
  const previous = process.env.CHECKIN_ALLOWED_CIDRS;
  delete process.env.CHECKIN_ALLOWED_CIDRS;
  assert.deepEqual(checkNetworkAccess("127.0.0.1"), { configured: false, allowed: true });
  if (previous === undefined) delete process.env.CHECKIN_ALLOWED_CIDRS;
  else process.env.CHECKIN_ALLOWED_CIDRS = previous;
});

test("configured network allowlist rejects unknown source IPs", () => {
  const previous = process.env.CHECKIN_ALLOWED_CIDRS;
  process.env.CHECKIN_ALLOWED_CIDRS = "10.20.0.0/16, 192.168.1.5";
  try {
    assert.deepEqual(checkNetworkAccess("10.20.9.3"), { configured: true, allowed: true });
    assert.deepEqual(checkNetworkAccess("192.168.1.5"), { configured: true, allowed: true });
    assert.deepEqual(checkNetworkAccess("203.0.113.8"), { configured: true, allowed: false });
  } finally {
    if (previous === undefined) delete process.env.CHECKIN_ALLOWED_CIDRS;
    else process.env.CHECKIN_ALLOWED_CIDRS = previous;
  }
});
