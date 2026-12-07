# Blueprint — Vedansh product-analytics & growth-funnel instrumentation

**Objective:** Add a privacy-safe, self-hosted product-analytics capability so the team can raise widget-add %, notification opt-in %, and 4/5-star ratings, and see most-visited/most-seen sections + a tap-level funnel to find drop-off and improve retention / active users.

**Status:** Deliverable #1 (this plan). Execute phase-by-phase; this document is not implementation.
**Mode:** git + GitHub (`persisharma`) present → branch + draft-PR + CI per phase, base `main`.
**Owner model:** Opus for the taxonomy/schema design steps; Sonnet for implementation steps.

---

## Resolved open questions (answered from the codebase, 2026-12-07)

1. **Self-hosted vs 3rd-party SDK → self-hosted.** We already own the `backend/` pipeline, so usage/access data stays first-party and joinable to the existing device/heartbeat tables. (`metaAppEvents.ts` is a Meta *attribution* SDK, ATT-gated — not a product-analytics pipeline; we mirror its structure, not reuse it.)
2. **Rating prompt already exists.** `src/contexts/RatingPromptContext.tsx` + `src/contexts/ratingAsk.ts` (+ `ratingInteraction.ts`, `data/ratingPrompt.ts`). Surfaces already call `reportRatingAsk(trigger)` (japam counter, celebration, share, bookmarks). → We **instrument the existing hooks**, we do not build a prompt. No `expo-store-review` dep today — confirm how the store review is actually invoked during Step 6.
3. **Sequencing → foundation-first** (pipeline before funnels).
4. **Homepage widget shipped.** `src/widgets/` module + home-widgets extension shipped in 1.4.7; homepage nudge surfaces exist (`HomeScreen.tsx`, `DailyBhaktiNudge.tsx`). → Instrument the existing promo surface; verify its entry point, do not build a new widget.

## Invariants (verified after every step)

- **DB safety:** only a **new** table (`AppEvent`, and any rollup table) or an **additive ALTER of `DeviceHeartbeat`**. Never touch another InCardible table. Never `prisma migrate dev` / `db push` / `migrate reset` against prod — hand-write additive `CREATE TABLE` SQL only.
- **Data scope (owner-set, 2026-12-07):** we track **usage/access behaviour** (screens, taps, funnels, dwell, retention, reliability) keyed to an **anonymous install UUID**, and we capture the **device / push token** needed to send push notifications (already done via `DeviceRegistration`). We do **not** collect contact PII — **no phone number, email, name, address, birth/Kundali details, precise location, or free-text user content** — for now. `phone`/`email` exist only as **reserved, nullable, unpopulated** columns on the `Install` table so future contact-capture is additive; populating them is a separate, explicit decision that re-triggers PII/consent handling. Event params still pass a **closed allowlist** (enum ids, fixed screen names, booleans, bucketed numbers) for data hygiene, not as a blanket ban. Reports/exports stay **aggregate**: never publish raw per-user identifiers in a shared report/dashboard, and no data to disallowed hosts (Lovable/Vercel/Netlify).
- **Write-only + rate-limited:** endpoints expose no read; the client key is extractable, so rate-limit at Caddy.
- **Zero startup regression:** all emission deferred behind `InteractionManager` (as `PushTokenRegistrar`/`DeviceHeartbeat` do); offline is the normal case (queue + retry, never block, never throw).
- **Crashless & ANR-free (repo-wide bar — every change, not just this plan):** no code path may crash the app or freeze the main/UI thread. Concretely, enforced per step: (a) **never throw on a user path** — wrap async in try/catch, guard storage/network/native-module reads (`requireOptionalNativeModule` pattern), React error boundaries around new trees, no throw in render or at module top-level; (b) **no main-thread block** — no large synchronous loops/JSON/`while` on the JS thread at startup or in render, defer heavy work (`InteractionManager`, lazy stacks like `lazyPanchangStack`), no synchronous native calls on the UI thread (ANR cause); (c) **startup budget held** — `widgets/__tests__/startup.test.ts` + the Vedansh checklist U10 stay green; (d) **native proof** — a crash/ANR smoke on a real iOS + Android build/sim per the build checklist (U9/native), not just unit tests; (e) **measured in the wild** — reliability telemetry (Step 0/7) tracks crash-free-session % so regressions are caught. The analytics pipeline itself is held to this: the event bus never throws, never blocks, and is a no-op on failure.
- **Never break a live client:** the BE serves every released app version at once (today 1.5.5–1.5.8). Every BE change is **additive/backward-compatible**, or it ships as a **new API version path** while the old path keeps serving old clients. A live version is retired only when heartbeat `appVersion` telemetry shows ~0 traffic needing it. Enforced by the compat gate (Step 10).
- `npm test` green in both `mobile/` and `backend/` after every step.

## Dependency graph

```
Step 0 (taxonomy spec) ──▶ Step 1 (backend ingest) ──┐
                       └──▶ Step 2 (client event bus) ─┤ (2 needs 1's wire contract)
Step 2 ──▶ Step 3 (nav/retention) ─┐
Step 2 ──▶ Step 4 (notif funnel)   ├─▶ Step 7 (reporting) ──▶ Step 8 (docs/rollout)
Step 2 ──▶ Step 5 (widget funnel)  │
Step 2 ──▶ Step 6 (rating funnel) ─┘
Step 1 ──▶ Step 9 (CI/CD auto-deploy)      ← independent of the funnels; can land right after Step 1
Step 1 ──▶ Step 10 (API compat & version gate)  ← CI gate, blocks merges that break old clients
```
Steps 3–6 are **parallelizable** (disjoint files once the bus exists). Step 1 and Step 2 can start together once Step 0 fixes the wire contract. Steps 9–10 depend only on Step 1 and should land early (they protect every later BE change).

---

## Step 0 — Event taxonomy, param allowlist & funnel targets (design doc)

**Context:** The one artifact every later step consumes. No code. Lives at `backend/docs/metrics/events.md` + a shared constants source later.
**Tasks:**
- Define the closed set of `eventName`s and, per event, its allowed `screen`/`tab`/`params` keys and value domains (enums/bucketed).
- Define each funnel as an ordered list of events + the segment dimension (appVersion, platform) + a **target %** per step.
- Define `screen`/`tab` enumerations from the real 5-tab nav + section list (derive from `src/navigation` + `categories.ts`/`deities.ts`).
**Events (initial closed set):**
- Nav/retention: `app_open`, `screen_view{screen,tab}`, `screen_dwell{screen,ms_bucket}`, `tab_switch{from,to}`.
- Key taps: `content_open{section,item_type}`, `play_audio{section}`, `share_tap{surface}`, `search_run`, `cta_tap{id,screen}`.
- Widget: `widget_promo_seen{surface}`, `widget_add_tap`, `widget_setup_opened`, (`widget_installed` is **derived** from `DeviceHeartbeat.alarmEnabled`/widget flag, not emitted).
- Notification: `notif_prompt_seen{surface}`, `notif_prompt_result{result}`, `notif_settings_opened`.
- Rating: `rating_trigger_eligible{trigger}`, `rating_prompt_shown`, `in_app_sentiment{value}`, `store_review_requested`.
- **Reliability (to verify the crashless/ANR-free bar):** `app_start{cold|warm}` + `app_foreground` (session denominator), `js_error{name,screen,code_hash}`, `unhandled_rejection{name,screen}`, `slow_frame{screen,ms_bucket}` (ANR proxy). **No message text or stack strings** (they can contain arbitrary user content) — only error *name*, a hashed code location, and screen enum. A hard native crash/ANR that kills the process before flush is caught by a **persisted "dirty session" marker** written on `app_start` and cleared on clean background, reported on the next launch. (Self-hosted only — no Crashlytics/Sentry/3rd-party SDK; that would need explicit approval.)
**Verification:** peer/PM review of `events.md`; every event has an owner surface identified in code.
**Exit:** `events.md` merged; enumerations cross-checked against `design.md` (doc-sync rule).
**Model:** Opus. **Depends on:** — **Rollback:** doc-only.

## Step 1 — Backend: `AppEvent` table + write-only `POST /api/mobile/events`

**Context brief:** `backend/` is Next.js 16 + Prisma 6 on the shared InCardible Postgres. Mirror `src/app/api/mobile/heartbeat/route.ts` exactly (bearer auth via `DEVICE_REGISTRATION_API_KEY`, `readJsonBody` size cap, strict per-field validation, `createMany`, 204-only-after-write). Follow `backend/README.md` "Adding another metric".
**Tasks:**
- Prisma model `AppEvent` (NEW table): `id BigInt @id @default(autoincrement())`, `installId`, `eventAt DateTime`, `dayKey`, `eventName`, `screen?`, `tab?`, `params Json?`, `appVersion`, `platform`, `receivedAt DateTime @default(now())`. Indexes: `@@index([eventName, dayKey])`, `@@index([dayKey])`, `@@index([installId, eventAt])`.
- Hand-write additive migration `CREATE TABLE "AppEvent" (...)` + indexes (no diff tool).
- Route accepts a **batch**: `{ events: [...] }`, cap N (e.g. ≤200) + 1 MB; validate each event against the Step 0 allowlist (unknown `eventName` or param key → reject the batch 400); `createMany`. Return 204.
- Volume: raw retention window (e.g. 90 days) enforced by a scheduled `DELETE FROM "AppEvent" WHERE ...` (own table only); note monthly partitioning as a later scale option (YAGNI now).
- **Device-id ↔ behaviour link + install identity (owner wants targeted push):** add a NEW `Install` table keyed by `installId` holding `pushToken?`, `platform?`, `updatedAt`, plus **reserved optional contact fields `phone?` and `email?` (nullable, NOT collected/populated yet — present only so a future contact-capture is an additive, non-breaking change)**. New table = allowed; do **not** alter `DeviceRegistration`. Populate `pushToken`/`platform` from the existing devices-registration call (which already carries `installId` + the token). This lets us push-target by behaviour, e.g. "re-engage installs that dropped at funnel step X" — joining `AppEvent.installId` → `Install.pushToken`.
- Tests mirror `mobile-heartbeat.test.ts` (auth 401/503, 413, 400 per invalid field + disallowed event/param, happy-path batch insert, no-ack-on-failed-write).
**Verification:** `cd backend && npx jest` green; `npx tsc --noEmit` 0; `npx prisma validate`; `next build` shows `ƒ /api/mobile/events`.
**Exit:** draft PR; endpoint returns 204 for a signed valid batch, 400 for a disallowed event, in local run.
**Model:** Opus (schema/allowlist), Sonnet (impl). **Depends on:** 0. **Rollback:** drop the new table (own table only); revert route file.

## Step 2 — Mobile: typed event bus (offline queue + batched upload)

**Context brief:** Reuse the heartbeat/push upload discipline (`notifications/pushToken.ts`, `runUploadWithRetry`, 2xx-only, `InteractionManager`, swallow all errors). New dir `mobile/src/analytics/`.
**Tasks:**
- `events.ts`: the closed `EventName` union + typed `emit(name, {screen?,tab?,params?})`; a pure allowlist validator (drops/ô disallowed params) with its own tests.
- `eventBus.ts`: in-memory ring + AsyncStorage-backed queue; batch flush on foreground, on size threshold, and on interval; POST to `resolvePushEndpoint(EXPO_PUBLIC_EVENTS_URL, default)` with `DEVICE_REGISTRATION_API_KEY`; capture-only until endpoint+key configured; dedupe/idempotency guard; never throws/blocks.
- Wire a single `<AnalyticsFlusher/>` headless component at the App root (like `PushTokenRegistrar`), deferred behind `InteractionManager`.
- **Reliability capture (serves the crashless/ANR bar):** install a global `ErrorUtils` handler + `unhandledrejection` listener that emit `js_error`/`unhandled_rejection` (name + screen + code-hash only) **then delegate to the previous handler** — never swallow a fatal or change existing crash behaviour. Write a persisted dirty-session marker on `app_start`, clear it on clean background, report it on next launch. Add a lightweight `slow_frame` sampler (ANR proxy). All of this must itself be no-throw/no-block.
- Tests: pure (allowlist, batching, dayKey) + jest (offline→queued, flush→synced, 4xx→dropped, no startup work before idle, error handler chains to prior handler and never suppresses fatals).
**Verification:** `cd mobile && npm test` green; a startup test asserts no analytics work before first interaction.
**Exit:** draft PR; emitting N events offline then foregrounding produces one batched 204 against a local Step-1 endpoint.
**Model:** Sonnet. **Depends on:** 1 (wire contract). **Rollback:** remove the root flusher (one line) → capture-only, nothing sent.

## Step 3 — Navigation & retention instrumentation

**Context brief:** A `navigationRef` already exists (`notifications/deepLink.ts`, attached to `NavigationContainer` in `App.tsx`). Hook `NavigationContainer.onStateChange`.
**Tasks:** emit `app_open` (cold/warm), `screen_view{screen,tab}` + `tab_switch` from `onStateChange` (map route→enum from Step 0), `screen_dwell{ms_bucket}` on blur. Reuse `DeviceHeartbeat` first-seen for DAU/WAU/MAU and Dn cohorts (no new client work for those).
**Verification:** jest for the route→event mapper; manual sim run shows screen_view per navigation; no re-render/perf regression (`startup.test.ts` still green).
**Exit:** draft PR; section-visit events flow end-to-end.
**Model:** Sonnet. **Depends on:** 2. **Rollback:** remove the `onStateChange` subscriber.

## Step 4 — Notification opt-in funnel

**Context brief:** Permission is owned by `NotificationPreferencesContext` / `RoutineDetailScreen` / the daily-verse provider; ground-truth state is `DeviceHeartbeat.notifPermission` (today ~58% granted; 1.5.5 converts worse than 1.5.6/1.5.7).
**Tasks:** emit `notif_prompt_seen{surface}`, `notif_prompt_result{granted|denied}`, `notif_settings_opened` at those surfaces. Do **not** add/alter prompts. `analytics.sql`: prompt→grant funnel segmented by `appVersion`.
**Verification:** jest at the instrumented call sites; funnel query returns per-version rates.
**Exit:** draft PR; notif funnel visible.
**Model:** Sonnet. **Depends on:** 2. **Rollback:** remove the emit calls.

## Step 5 — Widget-add funnel

**Context brief:** Homepage promo surfaces: `HomeScreen.tsx`, `DailyBhaktiNudge.tsx`, `src/widgets/`. `widget_installed` is derived from heartbeat, not emitted.
**Tasks:** first **verify** the homepage widget-promo entry point exists (it should). Emit `widget_promo_seen{surface}`, `widget_add_tap`, `widget_setup_opened`. `analytics.sql`: promo→tap→setup funnel, with installed-rate joined from `DeviceHeartbeat`.
**Verification:** jest at call sites; funnel query runs; note the biggest drop step.
**Exit:** draft PR; widget funnel visible.
**Model:** Sonnet. **Depends on:** 2. **Rollback:** remove the emit calls.

## Step 6 — Rating funnel (instrument existing system)

**Context brief:** Reuse `ratingAsk.reportRatingAsk` / `RatingPromptContext`. Confirm how the store review is actually triggered (no `expo-store-review` dep today). StoreKit returns **no star value** — measure the funnel + an in-app sentiment gate, correlate with the store console.
**Tasks:** emit `rating_trigger_eligible{trigger}` (at `reportRatingAsk`), `rating_prompt_shown`, `in_app_sentiment{positive|negative}` (if a pre-gate exists; else add a lightweight sentiment gate is OUT OF SCOPE — flag for a follow-up), `store_review_requested`. `analytics.sql`: trigger→shown→requested funnel.
**Verification:** jest at call sites; funnel query runs.
**Exit:** draft PR; rating funnel visible; store-review trigger path documented.
**Model:** Sonnet. **Depends on:** 2. **Rollback:** remove the emit calls.

## Step 7 — Reporting (extend `backend/ops/analytics.sql`)

**Context brief:** Reports are **aggregate** — never emit raw per-user identifiers or contact PII in shared output.
**Tasks:** add queries for top sections (views + dwell), each funnel's step counts + drop-off %, DAU/WAU/MAU (heartbeat), Dn retention cohorts, and version segmentation. **Add reliability queries:** crash-free-session % (clean vs dirty-marker sessions), `js_error`/`unhandled_rejection` rate by screen + appVersion, `slow_frame` (ANR-proxy) rate by screen — so a crash/ANR regression in any release is visible and attributable. Add a short runbook: how/where to run them (psql on the VM), and retention-delete cadence.
**Verification:** each query runs against a seeded local DB and returns sane shapes; no column leaks `installId` lists or params free-text.
**Exit:** draft PR; a one-page "how we read the funnels" runbook.
**Model:** Opus (query correctness). **Depends on:** 3–6 (data flowing). **Rollback:** docs/SQL only.

## Step 8 — Docs, doc-sync & rollout

**Tasks:** update `design.md` (new analytics section), `wiki/integrations/device-registry.md` (or a new analytics page) + `wiki/overview.md`, and any `RULEBOOK.md` integration contract per the design-doc-sync rule. Confirm each phase shipped as a draft PR with CI green; keep draft until native/device checks pass. Add Caddy rate-limit note for `/api/mobile/events`.
**Verification:** doc-sync rule satisfied (code↔doc); CI green on each head.
**Exit:** all phases merged or draft-with-pending documented.
**Model:** Sonnet. **Depends on:** 1–7. **Rollback:** docs only.

## Step 9 — Backend CI/CD: auto-deploy on BE change, OTA push & new build

**Context brief:** The BE deploys to the existing Oracle VM via `backend/deploy/oracle/deploy-existing-vm.sh` (uploads `backend/`, `npm ci` + `prisma generate` + build, restarts `vedansh-metrics.service`, localhost health-check; releases under `/opt/vedansh-metrics/releases` with an atomic `current` symlink). Wire this into GitHub Actions so a BE change — and every client ship — redeploys the server **before/with** the clients that depend on it.
**Tasks:**
- `.github/workflows/backend-deploy.yml`:
  - **Triggers:** (a) `push` to `main` with `paths: ['backend/**']`; (b) `repository_dispatch` types `ota-push` and `new-build`; (c) `workflow_dispatch` (manual).
  - **Gate:** run `backend` tests + `tsc` + the Step-10 compat gate first; deploy only if green.
  - **Deploy job:** SSH to the VM using repo secrets (`ORACLE_SSH_KEY`, `ORACLE_SSH_TARGET`), run `deploy-existing-vm.sh`; then **health-check** `curl -fsS https://api.incardible.in/api/mobile/heartbeat` expecting 405 (GET-not-allowed = route live) and a signed smoke POST → 204; on failure, **roll back** by repointing `current` to the previous release + `systemctl restart` (and surface the failure).
  - Never runs DB migrations (per the shared-DB rule) — new DDL is a separate, reviewed manual SQL apply.
- **Couple to EAS:** add an `eas update` post-publish hook and an `eas build` on-success hook (in `eas.json` / EAS webhooks) that call the GitHub API to fire `repository_dispatch` (`ota-push` / `new-build`). Document the webhook secret setup. Ordering intent: **server deploys before clients start hitting new behaviour** (deploy BE on build/update start, or make the client contract additive so order can't break anything — see Step 10).
- Secrets: store SSH key + any webhook token as GitHub Actions secrets; never in Git (org rule).
**Verification:** a no-op `backend/**` commit on a test branch triggers the workflow; deploy to a staging/VM target succeeds; a deliberately failing health-check triggers the rollback path; `workflow_dispatch` works manually.
**Exit:** merged workflow; a documented runbook for the EAS→`repository_dispatch` wiring.
**Model:** Sonnet. **Depends on:** 1 (+ 10 as the gate). **Rollback:** disable/remove the workflow; manual `deploy-existing-vm.sh` still works.

## Step 10 — API backward-compatibility & versioning gate

**Context brief:** Old binaries live for months; OTA can't update a native build's pinned contract. So the server must stay compatible with the **oldest live client** or serve a new version alongside the old one.
**Tasks:**
- **Versioning convention:** current unversioned paths (`/api/mobile/heartbeat`, `/devices`, `/events`) are the implicit **v1** and their request contract is frozen. A breaking change ships as `/api/mobile/v2/<name>` with the v1 handler untouched; the client picks its version at build time. Document in `backend/README.md` + `wiki`.
- **Golden-contract tests:** add `backend/contract/` holding a frozen, per-live-app-version set of representative request payloads (captured from real client code: heartbeat, devices, events). A CI job replays each against the route handlers and asserts the previously-valid payload still returns 2xx. Removing a field, tightening validation, or renaming → test fails.
- **Additive-only lint for v1:** a check that flags removals/renames in the v1 route validators and Prisma columns backing them (columns are only added, never dropped/retyped for a live table).
- **Retirement rule:** a version/endpoint is retired only when heartbeat `appVersion` telemetry shows traffic from clients needing it has reached ~0; document the query (reuse `ops/analytics.sql`).
**Verification:** CI compat job green on main; a deliberate breaking edit to a v1 validator fails the job; adding `/v2` with v1 intact passes.
**Exit:** compat gate wired into the Step-9 workflow and required on PRs.
**Model:** Opus (contract design), Sonnet (impl). **Depends on:** 1. **Rollback:** gate is CI-only; disabling it doesn't touch runtime.

---

## API compatibility & versioning policy (one-paragraph summary)

Treat each endpoint's v1 request contract as frozen the moment a build ships it. Only **add** optional fields / new events / new columns. Anything that could make a previously-valid old-client request fail — removing a field, tightening a rule, changing a status-code meaning, dropping/retyping a backing column — is a **breaking change** and must instead ship as a new `/api/mobile/v2/...` path with v1 still serving. CI (Step 10) replays frozen old-client payloads and fails the build on any regression; CD (Step 9) deploys the server on every BE change and on every OTA push / new build, with a health-check + atomic rollback, so the server is always at least as new as the clients calling it.

---

## Scope boundaries (DO NOT)

- Touch any InCardible table other than the new `AppEvent`/rollup tables or `DeviceHeartbeat`.
- Collect **contact PII** (phone, email, name, address, birth details) or free-text user content; publish raw per-user identifiers in a shared report; or send data to a disallowed host (Lovable/Vercel/Netlify). (Anonymous usage data + the device/push token are in scope.)
- **Build growth features** (new prompts, new widgets, new rating gates) — this is measurement + gap-finding only. (A missing in-app sentiment gate in Step 6 is flagged as a follow-up, not built here.)
- Ship a product change to the homepage widget — verify presence only.

## Acceptance (whole plan)

- Documented event taxonomy + funnel definitions with a target % per goal (Step 0).
- Working write-only `/api/mobile/events`, tests green, no PII, rate-limited (Step 1).
- Client event bus emitting nav + 4 funnels, offline-safe, no startup regression (Steps 2–6).
- `analytics.sql` produces top sections, each funnel's drop-off, DAU/WAU/MAU, Dn retention — all anonymous (Step 7).
- CI/CD auto-deploys the BE on any `backend/**` change and on OTA push / new build, with health-check + rollback (Step 9).
- A compat gate replays frozen old-client payloads and blocks any breaking change to a live (v1) endpoint; breaking changes ship as `/v2` (Step 10).
- **Crashless & ANR-free** upheld per step (no-throw/no-block + error-path tests + native crash/ANR smoke per the build checklist) and **measured** via reliability telemetry (crash-free-session %, js_error/ANR-proxy rates).

## Pre-flight / sequencing notes

- Backend lives on branch `persisharma/vedansh-heartbeat-handoff` (draft PR #766 establishes `backend/`). Merge #766 first, then branch each phase off `main`; otherwise stack phases on that branch and rebase.
- Reuse `DEVICE_REGISTRATION_API_KEY` for the events endpoint (one client key; add `EXPO_PUBLIC_EVENTS_URL` only).
- **Dual-host `vedansh.app` on the same VM (owner wants this; InCardible barely used):** add a second Caddy site block for `api.vedansh.app` reverse-proxying the mobile paths to `:3101` (auto-TLS) — no new VM/service/DB. DNS: `api.vedansh.app → VM IP` on Cloudflare, **DNS-only** (grey cloud) or switch Caddy to the Cloudflare DNS-01 plugin so ACME works. Serve **both** domains at once; keep `api.incardible.in` live until heartbeat `appVersion` telemetry shows ~0 old-client traffic (same retirement rule as API versions). New builds point `EXPO_PUBLIC_*_URL` at `api.vedansh.app`. Maxify (`:3000`) can be stopped once vedansh.app is primary, but keep its domain serving the mobile endpoints until old clients age out. Capture the Caddyfile change in `backend/deploy/oracle/` + Step 8 docs.
