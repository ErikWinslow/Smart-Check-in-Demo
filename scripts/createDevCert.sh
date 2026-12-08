#!/usr/bin/env bash
# Creates a self-signed certificate for local HTTPS testing on the LAN
# (phone camera QR scanning needs a secure origin). Dev only — never deploy it.
set -euo pipefail

cd "$(dirname "$0")/.."
mkdir -p .certs

# Every IPv4 address of this machine goes into the certificate.
SAN="DNS:localhost,IP:127.0.0.1"
for ip in $(hostname -I 2>/dev/null || true); do
  [[ "$ip" == *.* ]] && SAN="$SAN,IP:$ip"
done

openssl req -x509 -newkey rsa:2048 -nodes -days 30 \
  -keyout .certs/dev-key.pem -out .certs/dev-cert.pem \
  -subj "/CN=Smart Check-In dev" -addext "subjectAltName=$SAN" 2>/dev/null

echo "Certificate created in .certs/ for: $SAN"
echo "Start with: npm run dev:https"
