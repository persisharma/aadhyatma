#!/usr/bin/env bash
# Deploy a checked-out Vedansh repository to the existing Oracle VM.
# Required: SSH_TARGET (for example ubuntu@203.0.113.10) and SSH_KEY.
set -euo pipefail

: "${SSH_TARGET:?Set SSH_TARGET to the existing Oracle VM SSH target}"
: "${SSH_KEY:?Set SSH_KEY to the existing Oracle VM private-key path}"

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../../.." && pwd)"
RELEASE_ID="$(date -u +%Y%m%d%H%M%S)"
REMOTE_RELEASE="/opt/vedansh-metrics/releases/${RELEASE_ID}"
SSH=(ssh -i "$SSH_KEY" -o BatchMode=yes "$SSH_TARGET")

"${SSH[@]}" "sudo mkdir -p /opt/vedansh-metrics/releases && sudo chown ubuntu:ubuntu /opt/vedansh-metrics/releases && mkdir -p '${REMOTE_RELEASE}'"
COPYFILE_DISABLE=1 tar -C "$REPO_ROOT" \
  --exclude='backend/node_modules' \
  --exclude='backend/.next' \
  --exclude='backend/.env*' \
  -czf - backend | "${SSH[@]}" "tar -xzf - -C '${REMOTE_RELEASE}'"

"${SSH[@]}" "cd '${REMOTE_RELEASE}/backend' && npm ci && npx prisma generate && npm run build"

# The database already contains both tables and their original migration
# records. This source-ownership deployment performs no schema or data move.
"${SSH[@]}" "sudo ln -sfn '${REMOTE_RELEASE}' /opt/vedansh-metrics/current && sudo cp '${REMOTE_RELEASE}/backend/deploy/oracle/vedansh-metrics.service' /etc/systemd/system/vedansh-metrics.service && sudo systemctl daemon-reload && sudo systemctl enable --now vedansh-metrics && sudo systemctl restart vedansh-metrics"

LOCAL_STATUS="000"
for _attempt in {1..30}; do
  LOCAL_STATUS="$("${SSH[@]}" "curl --silent --output /dev/null --write-out '%{http_code}' http://127.0.0.1:3101/api/mobile/heartbeat || true")"
  [[ "$LOCAL_STATUS" != "000" ]] && break
  sleep 1
done
if [[ "$LOCAL_STATUS" != "405" ]]; then
  echo "Unexpected localhost heartbeat GET status: HTTP ${LOCAL_STATUS}" >&2
  exit 1
fi

echo "Release ${RELEASE_ID} is running on localhost:3101 (HTTP ${LOCAL_STATUS})."
echo "Validate and install deploy/oracle/Caddyfile to route the two paths."
