#!/usr/bin/env bash
# Executed over the authenticated SSH session. No environment files, service
# definitions, proxy config, scheduled jobs or schema changes in this release.
set -euo pipefail
umask 077
sha=$1
candidate=$2
base=/opt/vedansh-metrics
service=vedansh-metrics.service
[[ "$sha" =~ ^[a-f0-9]{40}$ ]] || exit 1
[[ "$candidate" =~ ^/opt/vedansh-metrics/releases/app-[a-zA-Z0-9]+$ ]] || exit 1
exec 9>"$base/releases/.application.lock"
flock -n 9
# Only the pre-cutover service can use this path.
[[ ! -e /etc/vedansh && ! -e /usr/local/libexec/vedansh-control.py ]] || exit 1
[[ "$(systemctl show -p User --value "$service")" == "$(id -un)" ]] || exit 1
[[ "$(systemctl show -p WorkingDirectory --value "$service")" == "$base/current/backend" ]] || exit 1
systemctl is-active --quiet "$service"
prior=$(readlink -e "$base/current")
[[ "$prior" =~ ^/opt/vedansh-metrics/releases/[a-zA-Z0-9_-]+$ ]] || exit 1
[[ "$prior" != "$candidate" && -d "$prior/backend/node_modules" ]] || exit 1
cd "$candidate/backend"
# Never install packages on the production host. Reuse only an identical
# dependency set and generated Prisma client, in an independent release tree.
for file in package-lock.json prisma/schema.prisma; do
  cmp -s "$prior/backend/$file" "$file" || { echo "Changed $file requires a separately prepared runtime." >&2; exit 1; }
done
grep -Fq "$sha" .next/routes-manifest.json
cp -a --reflink=auto "$prior/backend/node_modules" .
test -x node_modules/.bin/next

probe() {
  local route response
  for route in devices heartbeat events; do
    response=$(curl -qsS --max-time 3 --dump-header - --output /dev/null \
      "http://127.0.0.1:3101/api/mobile/$route" 2>/dev/null) || return 1
    grep -qE '^HTTP/[^ ]+ 405 ' <<<"$response" || return 1
    if [[ -n "$1" ]]; then
      tr -d '\r' <<<"$response" | grep -ixq "x-vedansh-release: $1" || return 1
    fi
  done
}
healthy() {
  local attempt
  for attempt in {1..25}; do
    if probe "$1"; then return 0; fi
    sleep 1
  done
  return 1
}
switch_to() {
  sudo -n ln -s "$1" "$base/.switch-$$" &&
    sudo -n mv -Tf "$base/.switch-$$" "$base/current" &&
    sudo -n systemctl restart "$service" 9>&-
}
recover() {
  trap - EXIT HUP INT TERM
  if [[ "$(readlink -e "$base/current")" == "$candidate" ]]; then
    if switch_to "$prior" && healthy ""; then
      echo "Restored prior healthy backend." >&2
    else
      echo "URGENT: could not verify rollback." >&2
    fi
  fi
  exit 1
}
probe ""
echo READY
read -rt 45 confirmation
[[ "$confirmation" == "activate $sha" && "$(readlink -e "$base/current")" == "$prior" ]] || exit 1
trap recover EXIT
trap 'exit 1' HUP INT TERM
switch_to "$candidate"
healthy "$sha"
echo VERIFY
read -rt 70 confirmation
[[ "$confirmation" == "confirm $sha" && "$(readlink -e "$base/current")" == "$candidate" ]] || exit 1
probe "$sha"
trap - EXIT HUP INT TERM
echo DONE
