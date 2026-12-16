# Runbook — Query product-analytics (`AppEvent`) live

How to read the Vedansh product-analytics events on demand. All outputs are
**aggregate / anonymous** (install-UUID only); never select raw `installId`
lists or `params` free-text into a shared report (org "no PII" rule).

## Where the data lives

- Table: `AppEvent` (+ `DeviceHeartbeat`, `DeviceRegistration`, `Install`) on the
  shared Neon Postgres, reachable **only from the Oracle VM** (`ubuntu@140.238.229.60`).
- The production `DATABASE_URL` lives on the VM at `/opt/maxify/.env` — it is **not**
  on any dev machine and must not be copied off the box.
- **Retention: 30 days.** `backend/ops/prune-analytics.mjs` (cron `30 2 * * *`)
  deletes older `AppEvent`/`DeviceHeartbeat` rows. This is a short-window funnel
  store, not a warehouse — "all-time" = last 30 days.

## How to run a query (no secret leaves the VM)

Write a small Prisma script on the VM that loads `DATABASE_URL` from
`/opt/maxify/.env` without printing it, imports the deployed Prisma client, runs
`$queryRawUnsafe`, prints JSON, and self-deletes:

```bash
KEY=~/Downloads/ssh-key-2026-08-24.key   # Oracle VM SSH key (local only)
ssh -i "$KEY" -o BatchMode=yes ubuntu@140.238.229.60 'cat > /tmp/ev.mjs << "EOF"
import fs from "node:fs";
for (const line of fs.readFileSync("/opt/maxify/.env","utf8").split("\n")){const m=line.match(/^(DATABASE_URL|DIRECT_URL)=(.*)$/);if(m){let v=m[2].trim();if(v.startsWith(String.fromCharCode(34))&&v.endsWith(String.fromCharCode(34)))v=v.slice(1,-1);process.env[m[1]]=v;}}
const { PrismaClient } = await import("/opt/vedansh-metrics/current/backend/node_modules/@prisma/client/default.js");
const p=new PrismaClient();const j=(o)=>JSON.stringify(o,(k,v)=>typeof v==="bigint"?Number(v):v,2);
try { console.log(j(await p.$queryRawUnsafe(`SELECT "eventName", COUNT(*)::int AS n FROM "AppEvent" GROUP BY 1 ORDER BY n DESC`))); }
finally { await p.$disconnect(); }
EOF
cd /opt/vedansh-metrics/current/backend && node /tmp/ev.mjs 2>&1; rm -f /tmp/ev.mjs'
```

Swap the SQL for any query in `backend/ops/analytics.sql` (DAU/WAU/MAU, top
screens, funnels, D1/D7 retention). Column names: `installId, eventName, screen,
tab, params (jsonb), appVersion, platform, dayKey, eventAt, receivedAt`.

## Gotchas when interpreting

- **`dayKey` is the device-local day**; `receivedAt`/`eventAt` are server/client
  UTC. DAU/WAU/MAU in `analytics.sql` key off `dayKey` vs `CURRENT_DATE`.
- **Per-install "first day" ≠ acquisition.** It is the first day analytics
  *reported*, so an OTA/build rollout that enables analytics on existing devices
  shows up as a fake install/cohort spike. De-contaminate by joining
  `DeviceRegistration.createdAt`. Do **not** read D1/D7 retention for ~a week
  after any analytics rollout.
- **Not every taxonomy event is wired** — see `wiki/subsystems` / the analytics
  instrumentation gap. Absent rows for an event may mean "not instrumented", not
  "users didn't do it".

## Related

- Taxonomy + param allowlist: `backend/docs/metrics/events.md`,
  `mobile/src/analytics/eventsPure.ts`, `backend/src/lib/eventTaxonomy.ts`.
- Reporting SQL: `backend/ops/analytics.sql`.
- Plan: `plans/vedansh-analytics-growth-funnel-instrumentation.md`.
