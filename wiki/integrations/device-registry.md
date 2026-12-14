# Device registry and daily heartbeat

## Ownership

The Vedansh mobile app owns both outbound callers and this repository owns the
matching server implementation under `backend/`.

The ownership move intentionally preserves production infrastructure:

- Oracle VM: the existing x86_64 production host
- external routes: `https://api.incardible.in/api/mobile/devices` and
  `https://api.incardible.in/api/mobile/heartbeat`
- standalone listener: `127.0.0.1:3101`
- existing Neon tables: `DeviceRegistration` and `DeviceHeartbeat`
- existing low-privilege `DEVICE_REGISTRATION_API_KEY`

Caddy selects the standalone service for only those two paths. The Maxify
application remains on port 3000 for unrelated routes. No data copy is part of
the source-ownership move.

## Data contracts

`DeviceRegistration` stores globally unique Expo push tokens. The client may
include additive `installId`, `platform`, and `pushToken` fields, but the
backward-compatible `deviceIds` array remains the durable push-address input.

`DeviceHeartbeat` stores one row per `(installId, dayKey)`. A same-day
permission/alarm change updates that row. The install ID is opaque and stable
per app installation; it is not an account or identity claim.

### Install ID sourcing (reinstall-stable)

`getInstallId` (`mobile/src/notifications/installId.ts`) resolves one id per
physical device, in this order (first hit wins):

1. **AsyncStorage** (`@vedansh/install-id`) — the fast path; survives app
   *updates*, so existing/updating installs never churn their id.
2. **iOS Keychain** (SecureStore key `vedansh.install-id`) — our own UUID,
   persisted so it outlives an uninstall. A reinstalled iOS app recovers the
   same id. Every resolve backfills the Keychain for already-known installs.
3. **Android `ANDROID_ID`** (`expo-application`) — hashed via
   `deriveInstallIdFromSeed` into a `vd-d-…` id; the same device derives the
   same id after a reinstall. The raw SSAID never leaves the device.
4. **Fresh mint** — `makeInstallId(Crypto.randomUUID())`, written to both
   AsyncStorage and the Keychain.

So a device counts as **one** user across both update and reinstall. The durable
sources (`durableInstallId.ts`) are injected into `getInstallId` so the suite
drives every branch without native modules. `ANDROID_ID` and the persisted
Keychain id are device identifiers and must stay covered by the app's privacy /
data-safety disclosure (alongside the already-captured device/push token); no
contact PII is read. Takes effect only in a new native build (adds
`expo-secure-store` + `expo-application`).

## Operational contract

- `2xx` means the database write completed and the client may persist its local
  fingerprint.
- `5xx`, `429`, `408`, `425`, or transport failure are retryable.
- Other `4xx` responses are rejected for that attempt.
- Missing or incorrect Bearer credentials return `401`.
- The endpoints expose no read operation.

## Deployment

Follow `backend/deploy/oracle/README.md`. Releases are versioned beneath
`/opt/vedansh-metrics/releases`, with `current` switched atomically. The new
process reuses the existing protected `/opt/maxify/.env`; secrets must never
enter Git, build output, command logs, or PR text.

The legacy CreditScore routes may remain during the first rollout as routing
rollback. Once Caddy has served the standalone service successfully and traffic
is verified, future device-registry development and deployment happens only
from this repository.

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
`/api/mobile/v2/...`. CI auto-deploys the backend on change / OTA / build via
`.github/workflows/backend-deploy.yml`.

**Partial acceptance (Dec 2026).** Events are validated one by one. A fully valid
batch returns `204`; a batch with invalid events (unknown name, timestamp out of
range, disallowed param, ...) inserts the valid ones and returns
`200 { accepted, rejected: [{ index, name, reason }] }`, with one aggregate
`console.warn` line (`reason:name=count`, no install id). Only a structurally
invalid request is `400`. Gotcha: the client (`analytics/eventBus.ts`) deletes a
sent batch on any `2xx` and on `400/413/422` without reading the body, so before
this change one OTA-shipped event name the backend did not know yet, or one
wrong phone clock, discarded up to 199 good events. Ship new event names to
`eventTaxonomy.ts` and deploy the backend before (or with) the OTA that emits
them, or those events are skipped. Open follow-ups: event-id dedupe (needs a
schema migration; the deploy runs no `prisma migrate deploy`), `Retry-After`
handling, push-token ownership, rate limiting.
