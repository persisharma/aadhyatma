#!/usr/bin/env bash
# Local socket only. Never use a configured DATABASE_URL or an existing cluster.
set -euo pipefail
cd "$(dirname "$0")/.."
bin=${PG_BIN:-$(pg_config --bindir)}
unset DATABASE_URL DIRECT_URL PGHOST PGSERVICE PGOPTIONS PGUSER
socket=$(mktemp -d "${TMPDIR:-/tmp}/vr.XXXXXX")
socket=$(cd "$socket" && pwd -P)
"$bin/initdb" -D "$socket/db" -U fixture -E UTF8 --locale=C --auth-local=trust --auth-host=reject >/dev/null
trap '"$bin/pg_ctl" -D "$socket/db" -m fast -w stop >/dev/null && rm -rf -- "$socket"' EXIT
"$bin/pg_ctl" -D "$socket/db" -l "$socket/log" \
  -o "-c listen_addresses='' -k $socket -p 55874 -c unix_socket_permissions=0700 -c neon.branch_id=branch_fixture -c neon.project_id=project_fixture -c neon.max_cluster_size=1GB" -w start
TS_NODE_COMPILER_OPTIONS='{"module":"commonjs","moduleResolution":"node"}' \
  node ops/postgres.checks.cjs "$socket"
