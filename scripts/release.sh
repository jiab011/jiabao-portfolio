#!/bin/bash
# Run via scripts/deploy.mjs. The only remote input on stdin is the release archive.
set -euo pipefail
umask 027
mode=$1
rev=$2
digest=$3
[[ $mode == --deploy || $mode == --check ]]
[[ $rev =~ ^[0-9a-f]{40}$ && $digest =~ ^[0-9a-f]{64}$ ]]
base=/srv/jiabao-portfolio
unit=jiabao-portfolio.service
node=$base/runtime/bin/node
url=http://127.0.0.1:14371
db=/var/lib/jiabao-portfolio/portfolio.sqlite
cd "$base"
[[ $(pwd -P) == "$base" && -d releases && ! -L releases && -L current && -x $node ]]
exec 9<"$base/releases"
flock -n 9 || { echo "Another release is running" >&2; exit 1; }
old=$(readlink -f current)
[[ $old == "$base"/releases/* && -f $old/app/server.mjs && -s $db ]]
[[ $(systemctl show "$unit" -p User --value) == jbportfolio ]]
[[ $(systemctl show "$unit" -p WorkingDirectory --value) == "$base/current" ]]
[[ $(systemctl show "$unit" -p ExecStart --value) == *"$node $base/current/app/server.mjs"* ]]
healthy() {
  local pid
  systemctl is-active --quiet "$unit" || return 1
  pid=$(systemctl show "$unit" -p MainPID --value) || return 1
  [[ $pid =~ ^[1-9][0-9]*$ ]] || return 1
  [[ $(readlink -f "/proc/$pid/cwd") == "$(readlink -f current)" ]] || return 1
  readlink "/proc/$pid/fd/"* | grep -Fx "$db" >/dev/null || return 1
  curl --noproxy '*' -fsS --max-time 4 "$url/" | cmp -s - current/简历主页选稿/A.html || return 1
  curl --noproxy '*' -fsS --max-time 4 "$url/assets/portfolio.js" | cmp -s - current/简历主页选稿/assets/portfolio.js || return 1
}
healthy || { echo 'Existing portfolio service or database path did not match' >&2; exit 1; }
echo "Verified $unit, loopback service and separate database."
if [[ $mode == --check ]]; then exit 0; fi
release=$(mktemp -d "$base/releases/$(date -u +%Y%m%d%H%M%S)-${rev:0:12}-XXXXXX")
switch_to() {
  ln -s "$1" "$release/.next" && mv -Tf "$release/.next" "$base/current"
}
rollback() {
  local code=$?
  trap - EXIT
  if [[ $(readlink -f "$base/current") == "$release" ]]; then
    echo "Restoring previous portfolio release" >&2
    switch_to "$old" && systemctl restart "$unit" || echo "Restore failed. Inspect $unit." >&2
  fi
  exit "$code"
}
trap rollback EXIT
cat >"$release/bundle.tar.gz"
printf '%s  %s\n' "$digest" "$release/bundle.tar.gz" | sha256sum --check --status
tar --no-same-owner --no-same-permissions -xzf "$release/bundle.tar.gz" -C "$release"
unlink "$release/bundle.tar.gz"
[[ -f "$release/app/server.mjs" && -f "$release/简历主页选稿/A.html" ]]
chgrp -R jbportfolio "$release"
chmod -R u=rwX,g=rX,o= "$release"
"$node" --check "$release/app/server.mjs"
for asset in "$release"/简历主页选稿/assets/*.js; do "$node" --check "$asset"; done
switch_to "$release"
systemctl restart "$unit"
for attempt in {1..15}; do
  if healthy 2>/dev/null; then
    trap - EXIT
    echo "Live release: $release"
    echo "Previous release: $old"
    exit 0
  fi
  sleep 1
done
echo "Health check failed" >&2
exit 1
