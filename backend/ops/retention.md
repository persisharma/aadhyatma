# Analytics retention safety

**Deletion is disabled.** Keep raw history. The reporting window in `analytics.sql`
is D−29 through D. It does not determine how long records live. The independent
read-only storage monitor can alert, never authorize a write. Leave legacy cron
disabled. Do not install this runner as its replacement.

## What the commands mean

From an independently provisioned service environment, `node ops/prune-analytics.mjs`
or the explicit `check` argument starts a read-only repeatable-read diagnostic.
There is no destructive mode. Extra arguments, overrides and the old prune verb fail
before a connection is opened. The legacy SQL survives solely in an in-memory test.
Exclude all fixtures from releases.

Run diagnostics separately with the candidate runtime and pinned archive client.
Each reports its own role and readiness. Both must succeed. Missing tables,
privilege drift, an unsafe ID sequence or malformed dates block readiness. A failure
has unavailable coverage, never zero missing pairs. Calendar failures give only
aggregate counts by source. Preserve verified backups, investigate collisions
and alias history, and obtain separate authorization before any repair. Never
infer an invalid first day. A failed hold must be recovered even if data still
needs repair.

D is the UTC date at transaction start. Compare device-local ASCII Gregorian
date keys as written, years 0001–9999. Only dates **strictly before D−30** are
eligible for first-observation archival. On December 17, November 16 qualifies
and November 17 stays protected. Coverage gives the cutoff, oldest candidate,
candidate counts by source, distinct install/platform pairs, pairs without
later evidence through D, pairs lacking an equal or earlier archive date,
future raw rows and event intake by received time over 24 hours. Future keys
provide no evidence of later activity. Counts are snapshot observations.

Only the separately authorized, drained maintenance helper may request
`archive`. It takes the host and database locks, checks capacity and stages
transaction-local snapshots. It inserts missing minima or moves dates earlier.
It compares all archive rows including aliases and both full raw tables before
commit. An error or mismatch rolls back. A lost commit response requires a fresh
check before retry. Freeze direct writers, competing maintenance, grants,
schema and sequence changes for the entire rehearsal. Repeat on any suspected
change, day rollover or incomplete evidence. This is an idempotent first-day
archive. It does not preserve per-event or per-day histories on its own.

Reports combine raw and archive dates and group Android aliases via
`COALESCE("androidAlias","installId")`. Already removed history and reinstalls
before a linked heartbeat cannot be reconstructed. Incomplete D1/D7 days stay null.

## Pressure and future policy

The check estimates cluster usage by summing PostgreSQL database sizes and
reading the configured Neon cluster byte limit. Missing access, invalid sizes,
partial readings or a stale sample yield UNKNOWN. Readiness is separate.
Exact byte ratios of 70%, 80% and 90% correspond to WARNING, HIGH and CRITICAL.
Even CRITICAL preserves every row. Check `vedansh-storage-monitor.timer`,
the service result and freshness of its separate journal reading. A missed
run needs investigation. This is a branch estimate, not the Neon project
meter. Compute hours and billing do not enter the calculation.

Future removal would require an approved policy, independently confirmed
same-project pressure, a fresh live recheck, age beyond each applicable
retention period, tested restoration, summaries and exact archive coverage.
Require separate expiring authorization for bounded batches and stop when
pressure subsides. This delivery provides no deletion tool, grant or schedule.

## Local verification and separate rollout

Run `npm run test:analytics` and `bash ops/test-postgres.sh` in backend.
The latter creates and stops a disposable socket-only PostgreSQL cluster
using local binaries from pg_config or PG_BIN. It never uses the application URL.
See [deployment controls](../deploy/oracle/README.md) and [cutover](cutover.md).
Any missing AnalyticsInstall migration requires separate DBA review of the
existing additive SQL. No automatic migration, shared-database diff or live
change is part of these tests.
