function ipv4ToNumber(address) {
  const normalized = String(address || "").replace(/^::ffff:/i, "");
  const parts = normalized.split(".");
  if (parts.length !== 4) return null;

  let value = 0;
  for (const part of parts) {
    if (!/^\d{1,3}$/.test(part)) return null;
    const octet = Number(part);
    if (octet < 0 || octet > 255) return null;
    value = (value * 256) + octet;
  }
  return value >>> 0;
}

function isIpv4InCidr(address, cidr) {
  const [networkAddress, prefixText] = String(cidr).trim().split("/");
  const ip = ipv4ToNumber(address);
  const network = ipv4ToNumber(networkAddress);
  if (ip === null || network === null) return false;

  const prefix = prefixText === undefined ? 32 : Number(prefixText);
  if (!Number.isInteger(prefix) || prefix < 0 || prefix > 32) return false;
  if (prefix === 0) return true;

  const mask = (0xffffffff << (32 - prefix)) >>> 0;
  return (ip & mask) === (network & mask);
}

function checkNetworkAccess(clientIp) {
  const networks = (process.env.CHECKIN_ALLOWED_CIDRS || "")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);

  if (networks.length === 0) {
    return {
      configured: false,
      allowed: process.env.NODE_ENV !== "production",
    };
  }

  return {
    configured: true,
    allowed: networks.some((network) => isIpv4InCidr(clientIp, network)),
  };
}

module.exports = { checkNetworkAccess, isIpv4InCidr };
