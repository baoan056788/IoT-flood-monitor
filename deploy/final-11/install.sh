#!/usr/bin/env bash
set -euo pipefail
bundle=$1
host=$2
[[ $host =~ ^[a-z0-9.-]+$ ]]
if [[ -e /opt/iot-final11/node-red || -e /etc/iot-final11/gateway.env ]]; then
  printf 'Existing IoT deployment detected. Use the approved deployment and rollback runbook.\n' >&2
  exit 1
fi
tmp=$(mktemp -d)
trap 'rm -rf -- "$tmp"' EXIT
node_base=https://nodejs.org/dist/latest-v22.x
if ! test -x /usr/local/bin/node; then
  curl --fail --silent --show-error "$node_base/SHASUMS256.txt" -o "$tmp/sums"
  archive=$(awk '$2 ~ /^node-v[0-9.]+-linux-x64\.tar\.xz$/ { print $2; exit }' "$tmp/sums")
  test -n "$archive"
  curl --fail --silent --show-error "$node_base/$archive" -o "$tmp/$archive"
  (cd "$tmp"; awk -v a="$archive" '$2==a' sums | sha256sum --check --strict)
  tar -xJf "$tmp/$archive" --strip-components=1 -C /usr/local
fi
getent passwd iot-flood >/dev/null || useradd --system --home /var/lib/iot-final11 --shell /usr/sbin/nologin iot-flood
install -d -m 0755 /opt/iot-final11
install -d -m 0750 -o iot-flood -g iot-flood /var/lib/iot-final11
install -d -m 0750 -o root -g www-data /etc/iot-final11
install -d -m 0755 /var/www/iot-acme
install -o root -g root -m 0644 "$bundle/deploy/final-11/"iot-*.service /etc/systemd/system/
cp -a "$bundle/node-red" "$bundle/web" /opt/iot-final11/
(cd /opt/iot-final11/node-red && npm ci --no-audit --no-fund)
(cd /opt/iot-final11/web && npm ci --omit=dev --no-audit --no-fund)
printf 'IOT_ORIGIN=https://%s\nIOT_OPERATOR=operator\nIOT_VIEWER=viewer\n' "$host" \
  | install -o root -g root -m 0600 /dev/stdin /etc/iot-final11/gateway.env
sed "s/__HOST__/$host/g" "$bundle/deploy/final-11/nginx.conf" >/etc/nginx/sites-available/iot-final11
ln -sfn /etc/nginx/sites-available/iot-final11 /etc/nginx/sites-enabled/default
install -d /etc/systemd/journald.conf.d
printf '[Journal]\nSystemMaxUse=250M\nRuntimeMaxUse=64M\n' >/etc/systemd/journald.conf.d/60-iot-final11.conf
systemctl restart systemd-journald
nginx -t
systemctl reload nginx
systemctl daemon-reload
systemctl enable --now iot-gateway iot-node-red
systemctl is-active iot-gateway iot-node-red nginx
