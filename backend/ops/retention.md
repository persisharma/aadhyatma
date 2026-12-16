# Analytics retention

The analytics DB is a short-window **funnel + debug** store, not a long-term
warehouse (owner decision 2026-12-13). The Neon instance is **shared with
Maxify**, so unbounded `AppEvent` / `DeviceHeartbeat` growth would eat the shared
quota. Each event is ~350 B (≈3M events/GB).

## What runs

`prune-analytics.mjs` keeps **30 calendar days** including today, comparing
device-local day keys with the database date. In one atomic SQL statement it
deletes older events and heartbeats and preserves their earliest observed day
per install and platform in `AnalyticsInstall`. If archiving fails, nothing is
deleted. No event details, alarm state or tokens are archived.

`AnalyticsInstall` retains those keys, dates and optional Android aliases
indefinitely. It grows per install, not per event. The reports combine live and
archived observations and group legacy Android IDs with their reinstall ID via
`COALESCE("androidAlias", "installId")`. Raw distinct IDs can still differ.
D1/D7 count lifecycle activity for retained cohorts; incomplete days are null.
Already deleted history and reinstalls before the first linked heartbeat
cannot be reconstructed.

## Rollout order

1. Run `npm run test:analytics` in `backend` against disposable PGlite.
2. Have the DB operator apply only the reviewed additive
   `prisma/migrations/20261214000000_add_analytics_install/migration.sql`.
   Automatic backend deployment does not apply migrations.
3. Replace the VM prune script before its next run and deploy the heartbeat
   handler and reports. Verify the cron log and aggregate first-seen counts.
4. Release the mobile change after the server accepts aliases. Older servers
   ignore the field and cannot link it. Verify disclosure coverage first.

The Oracle VM runs the separately installed script nightly by cron:

```
30 2 * * * /usr/bin/node /home/ubuntu/vedansh-ops/prune-analytics.mjs >> /home/ubuntu/vedansh-ops/prune-analytics.log 2>&1
```

The VM copy lives at `~/vedansh-ops/prune-analytics.mjs`; this repo copy is the
source of truth — redeploy by copying it to the VM. It reads `DATABASE_URL` from
`/opt/maxify/.env` and the Prisma client under
`/opt/vedansh-metrics/current/backend`.

## Change the window

Update `KEEP_DAYS` and the matching cohort cutoff in `analytics.sql`, run
the database checks, then replace the deployed script. Deleted space can be
reused without the reported database size immediately shrinking.
