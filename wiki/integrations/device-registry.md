---
title: Device registry and daily heartbeat
type: integration
sources: [.github/workflows/backend-deploy.yml, backend/deploy/oracle/release-app.py, backend/deploy/oracle/release-app.sh, backend/ops/retention.md, backend/ops/prune-analytics.mjs, backend/deploy/oracle/activation.py]
last_verified_date: 2026-12-18
confidence: high
status: current
---

# Device registry and daily heartbeat

## Ownership

The Vedansh mobile app owns the outbound callers and this repository owns the
matching server implementation under `backend/`.

The ownership move intentionally preserves production infrastructure:

- Oracle VM: the existing x86_64 production host
- external routes: `https://api.incardible.in/api/mobile/devices` and
  `https://api.incardible.in/api/mobile/heartbeat`
- standalone listener: `127.0.0.1:3101`
- existing Neon tables: `DeviceRegistration` and `DeviceHeartbeat`
- existing low-privilege `DEVICE_REGISTRATION_API_KEY`

Caddy selects the standalone service for devices, heartbeat and events. The Maxify
application remains on port 3000 for unrelated routes. No data copy is part of
the source-ownership move.

## Data contracts

`DeviceRegistration` stores globally unique Expo push tokens. The client may
include additive `installId`, `platform`, and `pushToken` fields, but the
backward-compatible `deviceIds` array remains the durable push-address input.

`DeviceHeartbeat` stores one row per `(installId, dayKey)`. A same-day
permission/alarm change updates that row. The install ID is opaque and stable
per app installation; it is not an account or identity claim.

### Install identity and retention

The registrar and heartbeat share one pending `getInstallId` lookup. Existing
AsyncStorage IDs survive updates. Optional native modules are checked before
use. iOS Keychain recovery after uninstall is best effort. Fresh Android
installs can derive an ID from the app-scoped seed. An upgraded Android app
keeps its old ID and sends the derived handle as `androidAlias` on heartbeat.
The raw seed is not transmitted. Both handles are device identifiers.

Use `backend/ops/analytics.sql`, not raw distinct IDs, for funnel counts.
The first alias links legacy and reinstall activity for reporting only; it
does not reassign a push token. The link requires a successful heartbeat
before uninstall. The 30-day window is for reporting. The retention runner
defaults to a read-only diagnostic. A separately approved archive can move
first dates earlier without changing aliases. Deletion stays disabled.
See `backend/ops/retention.md`. Older deleted history is not recoverable.

## Operational contract

- `2xx` means the database write completed and the client may persist its local
  fingerprint.
- `5xx`, `429`, `408`, `425`, or transport failure are retryable.
- Other `4xx` responses are rejected for that attempt.
- Missing or incorrect Bearer credentials return `401`.
- The endpoints expose no read operation.

## Deployment

For an application update on the existing service, run **Backend deploy**
from GitHub Actions on protected `main` and choose **application**. Only manual
dispatch can switch this service. The main-only environment uses GitHub secrets.
The workflow refuses dependency or Prisma schema drift. It checks the new commit
on all three routes through `api.incardible.in` before confirming the restart.
A missing confirmation triggers rollback. See `backend/deploy/oracle/README.md`.

The separate **approved-cutover** templates in `backend/deploy/oracle/README.md` require
separate runtime and archive identities, approved release digests, restricted
SSH and independently supervised recovery. Keep automation closed until
operator verification. See `backend/ops/cutover.md` for rollback.

## Domain boundary

Repository ownership does not require a client URL change. `api.vedansh.app`
can be added later, but requires DNS/TLS and a dual-host adoption window because
released clients retain `api.incardible.in` until updated.

## Product analytics (events)

A third mobile endpoint, `POST /api/mobile/events`, ingests anonymous tap/screen
events in batches (same bearer key, write-only, `AppEvent` table; taxonomy +
allowlist in `backend/src/lib/eventTaxonomy.ts` / `backend/docs/metrics/events.md`).
The client side is `mobile/src/analytics/` (offline queue + batched flush via
`AnalyticsFlusher`, wired in `App.tsx`). Params are allowlisted (no free text /
PII). The new `Install` table links `installId → pushToken` (reserved nullable
`phone`/`email`, not collected) for behaviour-targeted push. Funnel / section /
retention / reliability queries live in `ops/analytics.sql`. v1 request contracts
are frozen by `backend/contract/` + the compat gate; breaking changes ship as
`/api/mobile/v2/...`. CI tests backend changes. Infrastructure activation requires independent approval via
`.github/workflows/backend-deploy.yml`.

**Partial acceptance (Dec 2026).** Events are validated one by one. A fully valid
batch returns `204`; a batch with invalid events (unknown name, timestamp out of
range, disallowed param, ...) inserts the valid ones and returns
`200 { accepted, rejected: [{ index, name, reason }] }`, with one aggregate
`console.warn` line (`reason:name=count`, no install id). Only a structurally
invalid request is `400`. The mobile queue persists overflow in local pages and retries service
failures on resume and cold start. It requires a complete receipt for a `200`
response. Explicit `400/413/422` payload rejections remain terminal.
See [event delivery and limits](../../backend/docs/metrics/events.md). Ship new event names to
`eventTaxonomy.ts` and deploy the backend before (or with) the OTA that emits
them, or those events are skipped. Open follow-ups: event-id dedupe (needs a
schema migration; the deploy runs no `prisma migrate deploy`), `Retry-After`
handling, push-token ownership, rate limiting.
