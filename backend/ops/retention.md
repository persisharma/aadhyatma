# Analytics retention

The analytics DB is a short-window **funnel + debug** store, not a long-term
warehouse (owner decision 2026-12-13). The Neon instance is **shared with
Maxify**, so unbounded `AppEvent` / `DeviceHeartbeat` growth would eat the shared
quota. Each event is ~350 B (≈3M events/GB).

## What runs

`prune-analytics.mjs` deletes `AppEvent` and `DeviceHeartbeat` rows older than
**30 days** (own tables only — never Maxify data). It is the scheduled form of
the manual `DELETE` probes in `analytics.sql`.

Deployed on the Oracle VM and run nightly by cron:

```
30 2 * * * /usr/bin/node /home/ubuntu/vedansh-ops/prune-analytics.mjs >> /home/ubuntu/vedansh-ops/prune-analytics.log 2>&1
```

The VM copy lives at `~/vedansh-ops/prune-analytics.mjs`; this repo copy is the
source of truth — redeploy by copying it to the VM. It reads `DATABASE_URL` from
`/opt/maxify/.env` and the Prisma client under
`/opt/vedansh-metrics/current/backend`.

## Change the window

Edit `KEEP_DAYS` in `prune-analytics.mjs`, copy to the VM, done. Neon reclaims
space on autovacuum (the reported `pg_database_size` lags until then).
