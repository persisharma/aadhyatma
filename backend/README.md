# Vedansh device backend

This self-contained Next.js + Prisma service owns the Vedansh mobile device
registration, heartbeat and event source code. It runs beside the existing Maxify app
on the **same Oracle VM**, using the **same PostgreSQL database**, the **same
low-privilege key**, and the existing public URLs:

- `POST https://api.incardible.in/api/mobile/devices`
- `POST https://api.incardible.in/api/mobile/heartbeat`
- `POST https://api.incardible.in/api/mobile/events`

This is a source-ownership move, not a domain, database, secret, or data
migration. Caddy sends those three paths to this service on `127.0.0.1:3101`;
all other `api.incardible.in` requests continue to Maxify on port `3000`.

## Local development

```bash
cd backend
npm ci
cp .env.example .env.local
npx prisma generate
npm test
npm run test:analytics
npm run build
```

Never copy production credentials into the repository. The checked-in env files
contain names and placeholders only.

## Contracts

All three endpoints require:

```text
Authorization: Bearer <DEVICE_REGISTRATION_API_KEY>
Content-Type: application/json
```

`/api/mobile/devices` accepts a non-empty `deviceIds` array, normalizes and
deduplicates it, and inserts only new IDs. The database primary key makes
retries idempotent. See
[`docs/metrics/device-registration.md`](docs/metrics/device-registration.md).

`/api/mobile/heartbeat` accepts the daily anonymous install snapshot documented
in [`docs/metrics/heartbeat.md`](docs/metrics/heartbeat.md). It upserts on
`(installId, dayKey)` and returns `204` only after the database write succeeds.
For upgraded Android installs, an optional derived alias joins analytics across
reinstalls without reassigning push tokens. Apply the additive `AnalyticsInstall`
migration before enabling aliases or running reports. Deletion remains disabled.
The 30-day window is for reporting. See [retention and rollout](ops/retention.md).

`/api/mobile/events` accepts a batch of up to 200 anonymous app events documented
in [`docs/metrics/events.md`](docs/metrics/events.md). Events are validated one
by one: a fully valid batch returns `204`; a batch with invalid events inserts
the valid ones and returns `200 { accepted, rejected: [{ index, name, reason }] }`.
Only a structurally invalid request returns `400`.

## Production layout

| Component | Existing value |
|---|---|
| VM | Existing Oracle x86_64 VM |
| Public API | `api.incardible.in` |
| Maxify fallback | `127.0.0.1:3000` |
| Vedansh device service | `127.0.0.1:3101` |
| Database | Existing PostgreSQL/Neon database |
| Server secret | Existing `DEVICE_REGISTRATION_API_KEY` |
| Tables | `DeviceRegistration`, `Install`, `DeviceHeartbeat`, `AppEvent`, `AnalyticsInstall` |

See [`deploy/oracle/README.md`](deploy/oracle/README.md) for deployment and
[`ops/cutover.md`](ops/cutover.md) for the reversible routing procedure.

## Database safety (shared InCardible database)

This service shares the existing InCardible PostgreSQL database with Maxify. It
is allowed to touch **only** its own tables:

> **Rule:** Only ever **create a new table** or **alter the `DeviceHeartbeat`
> table**. Never modify, drop, rename, or re-own any other existing table
> (`User`, `Account`, `Session`, and every Maxify table), and do not alter
> `DeviceRegistration` beyond its current shape.

Prisma Migrate treats `schema.prisma` as the source of truth for the **whole**
database, so a full-schema diff against the shared DB will delete every table
not modeled here. The following are therefore **forbidden against any
InCardible / production database** (they are fine only against a throwaway local
scratch DB):

```text
npx prisma migrate dev      # diffs whole schema → DROPs unmodeled tables
npx prisma db push          # same
npx prisma migrate reset    # drops & recreates everything
```

Safe operations:

- Runtime reads/writes via Prisma Client only touch the modeled tables.
- `npx prisma generate` — code generation only, no DB changes.
- For code-only updates to the existing service, use [Backend deploy → application](deploy/oracle/README.md) on protected main.
- `deploy/oracle/deploy-existing-vm.sh` requests activation of a separately
  approved build. It runs no migrations.

## Adding another metric

1. **Model** — add one Prisma model to `prisma/schema.prisma`.
2. **DDL** — hand-write an **additive** migration under `prisma/migrations/`:
   a `CREATE TABLE "<NewTable>"` for a new metric, or
   `ALTER TABLE "DeviceHeartbeat" ADD COLUMN ...` to extend heartbeat. Never a
   statement that touches another table. Apply it to production as a single
   reviewed SQL statement (e.g. `psql`), not via a full-schema diff.
3. **Route / test / analytics / doc** — add the route under `src/app/api/`,
   contract tests, analytics queries in `ops/analytics.sql`, and a doc from
   `docs/metrics/_template.md`.

Keep endpoints write-only and accept only anonymous identifiers; do not add user
PII or broaden the mobile key's privileges.
