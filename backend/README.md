# Vedansh device backend

This self-contained Next.js + Prisma service owns the Vedansh mobile device
registration and heartbeat source code. It runs beside the existing Maxify app
on the **same Oracle VM**, using the **same PostgreSQL database**, the **same
low-privilege key**, and the existing public URLs:

- `POST https://api.incardible.in/api/mobile/devices`
- `POST https://api.incardible.in/api/mobile/heartbeat`

This is a source-ownership move, not a domain, database, secret, or data
migration. Caddy sends only those two paths to this service on `127.0.0.1:3101`;
all other `api.incardible.in` requests continue to Maxify on port `3000`.

## Local development

```bash
cd backend
npm ci
cp .env.example .env.local
npx prisma generate
npm test
npm run build
```

Never copy production credentials into the repository. The checked-in env files
contain names and placeholders only.

## Contracts

Both endpoints require:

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

## Production layout

| Component | Existing value |
|---|---|
| VM | Existing Oracle x86_64 VM |
| Public API | `api.incardible.in` |
| Maxify fallback | `127.0.0.1:3000` |
| Vedansh device service | `127.0.0.1:3101` |
| Database | Existing PostgreSQL/Neon database |
| Server secret | Existing `DEVICE_REGISTRATION_API_KEY` |
| Tables | Existing `DeviceRegistration`, `DeviceHeartbeat` |

See [`deploy/oracle/README.md`](deploy/oracle/README.md) for deployment and
[`ops/cutover.md`](ops/cutover.md) for the reversible routing procedure.

## Adding another metric

Add one Prisma model, an idempotent migration, a route, contract tests, an
analytics query, and a metric document. Keep endpoints write-only and accept
only anonymous identifiers; do not add user PII or broaden the mobile key's
privileges.
