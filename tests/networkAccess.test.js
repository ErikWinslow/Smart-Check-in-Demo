const test = require("node:test");
const assert = require("node:assert/strict");

const { checkNetworkAccess, isIpv4InCidr } = require("../src/utils/networkAccess");

function withEnvironment(overrides, callback) {
  const previous = {};
  for (const key of Object.keys(overrides)) previous[key] = process.env[key];

  try {
    for (const [key, value] of Object.entries(overrides)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
    callback();
  } finally {
    for (const [key, value] of Object.entries(previous)) {
      if (value === undefined) delete process.env[key];
      else process.env[key] = value;
    }
  }
}

test("network allowlist matches exact IPv4 addresses and CIDR ranges", () => {
  assert.equal(isIpv4InCidr("203.0.113.24", "203.0.113.24"), true);
  assert.equal(isIpv4InCidr("192.168.10.42", "192.168.10.0/24"), true);
  assert.equal(isIpv4InCidr("192.168.11.42", "192.168.10.0/24"), false);
  assert.equal(isIpv4InCidr("not-an-ip", "192.168.10.0/24"), false);
});

test("an empty allowlist is development-friendly but explicitly unconfigured", () => {
  withEnvironment({ CHECKIN_ALLOWED_CIDRS: undefined, NODE_ENV: "development" }, () => {
    assert.deepEqual(checkNetworkAccess("127.0.0.1"), { configured: false, allowed: true });
  });
});

test("production check-in fails closed when no Academy allowlist is configured", () => {
  withEnvironment({ CHECKIN_ALLOWED_CIDRS: undefined, NODE_ENV: "production" }, () => {
    assert.deepEqual(checkNetworkAccess("203.0.113.10"), { configured: false, allowed: false });
  });
});

test("configured network allowlist rejects unknown source IPs", () => {
  withEnvironment({ CHECKIN_ALLOWED_CIDRS: "10.20.0.0/16, 192.168.1.5", NODE_ENV: "production" }, () => {
    assert.deepEqual(checkNetworkAccess("10.20.9.3"), { configured: true, allowed: true });
    assert.deepEqual(checkNetworkAccess("192.168.1.5"), { configured: true, allowed: true });
    assert.deepEqual(checkNetworkAccess("203.0.113.8"), { configured: true, allowed: false });
  });
});
