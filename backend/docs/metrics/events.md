# App events (product analytics)

Tap/screen-level analytics for the Vedansh app. Anonymous — keyed to the
install UUID only. The closed event set + param allowlist live in
`src/lib/eventTaxonomy.ts` (keep the mobile client's `analytics/events.ts` in
sync).

## Endpoint

`POST /api/mobile/events`

- **Auth:** `Authorization: Bearer <DEVICE_REGISTRATION_API_KEY>` (same key as the
  other mobile endpoints; `503` if unset, `401` if missing/wrong).
- **Success (every event valid):** `204 No Content`, only after the batch
  insert completes. Unchanged from the original contract.
- **Partial acceptance (some events invalid):** each event is validated on its
  own. Valid events are inserted; invalid ones are skipped. The response is
  `200` with a JSON body (only sent when at least one event was skipped):

  ```json
  {
    "accepted": 2,
    "rejected": [
      { "index": 1, "name": "brand_new_event", "reason": "unknown_event" },
      { "index": 2, "name": "app_open", "reason": "invalid_timestamp" }
    ]
  }
  ```

  `index` is the event's position in the request's `events` array. `name` is
  echoed only when it looks like an event identifier (`^[a-z][a-z0-9_]{0,63}$`),
  otherwise `null`. `reason` is one of `invalid_event` (not an object),
  `unknown_event`, `invalid_screen`, `invalid_tab`, `invalid_day_key`,
  `invalid_timestamp` (before 2026-01-01 or more than 48 h ahead),
  `invalid_params`, `param_not_allowed`, `invalid_param_value`. If every event is
  invalid the response is still `200` with `accepted: 0` and nothing is written.
  The server logs one aggregate `console.warn` line per such batch
  (`reason:name=count`, no install id).
- **Whole-request rejection (`400`):** only for a structurally invalid request —
  invalid JSON, body not an object, bad `installId` / `platform` / `appVersion`,
  or `events` not a 1–200 array. Body limit is 1 MB (`413`).
- **Client handling:** mobile stores sanitized events in a device-local FIFO.
  The original queue remains readable. After 500 entries, new events spill into
  additional local pages. Only one uploader drains batches of up to 200, oldest
  first, with the original event dates and times. Queue pages stay out of backups.
- **Recovery:** offline, timeout, server, authentication and routing failures keep
  the batch for later. Launch, foreground and periodic flushes retry. Resuming
  waits for any in-flight upload, then retries even during a configuration cooldown.
  The client consumes 204, legacy 201, or a 200 receipt whose accepted and rejected
  counts cover the batch. A maintenance page cannot serve as that receipt.
  Explicit whole-payload rejections (400, 413, 422) and permanently rejected
  entries in a partial receipt are terminal. Ship new event names server-first.
- **Limits:** delivery depends on available device storage. A failed write is
  retried from memory while the process survives. Clearing app data removes
  pending events. Losing the response after a successful insert can cause
  duplicate events on retry because v1 has no server-side event ID.

## Request body (batched)

```json
{
  "installId": "vd-...",
  "platform": "ios",
  "appVersion": "1.5.7",
  "events": [
    { "name": "screen_view", "screen": "GitaReader", "tab": "library",
      "dayKey": "2026-12-07", "at": 1765108800000, "params": {} }
  ]
}
```

`installId` / `platform` / `appVersion` are shared across the batch. Per event:
`name` (allowlisted), optional `screen`/`tab` (printable ≤64), `dayKey`
(ASCII `YYYY-MM-DD` (Gregorian years 0001–9999)), optional `at` (epoch ms), optional `params`.

## Data scope / privacy

Anonymous install UUID only. A param value may only be a **bounded printable
string (≤64), a boolean, or an integer**, and its key must be in the event's
allowlist — so no free text, names, stack strings, or PII can be stored. Reports
stay aggregate.

## Event taxonomy

| Group | Events | Params |
|---|---|---|
| Nav / retention | `app_open`, `app_start`, `app_foreground`, `screen_view`, `screen_dwell`, `tab_switch` | `type`, `ms_bucket`, `from`, `to` |
| Key taps | `content_open`, `play_audio`, `share_tap`, `search_run`, `cta_tap` | `section`, `item_type`, `surface`, `id` |
| Home social banner | `home_social` | `action` (fixed values below) |
| Widget funnel | `widget_promo_seen`, `widget_add_tap`, `widget_setup_opened` | `surface` |
| Notification funnel | `notif_prompt_seen`, `notif_prompt_result`, `notif_settings_opened` | `surface`, `result` |
| Rating funnel | `rating_trigger_eligible`, `rating_prompt_shown`, `in_app_sentiment`, `rating_feedback`, `store_review_requested` | `trigger`, `value`, `stars`, `reason` |
| Reliability | `app_start`, `app_foreground`, `js_error`, `unhandled_rejection`, `slow_frame` | `type`, `name`, `code_hash`, `ms_bucket` |

`widget_installed` is **derived** from `DeviceHeartbeat` (alarm/widget flag), not emitted.

### Android rating feedback

Deploy the backend allowlist before the mobile update. Older servers reject the
new reason event and the additional stars field. No database migration is required.

- The rating sheet starts with five stars. Star and reason edits stay local. Back
  and Maybe later discard the draft. Only Submit queues a response.
- `in_app_sentiment` records the submitted `stars` and the bucket `value` (1–3
  negative, 4–5 positive). `used_default` is true only when the user submits five
  stars without tapping a star. Earlier builds counted taps and lack this flag.
- 1–3 stars require a reason and also queue `rating_feedback` with `stars` and
  one of `content`, `audio`, `navigation`, `performance`, `reminders` or `other`.
  These two events describe one response. No free text enters analytics.
- 4–5 stars request the Play listing. `store_review_requested` measures the
  attempt. The app cannot prefill or confirm a published rating.

## Install table

`Install` links the anonymous `installId` to its push token (`pushToken`,
`platform`) so behaviour can be push-targeted (join `AppEvent.installId` →
`Install.pushToken`). It is populated additively by `POST /api/mobile/devices`.
`phone` / `email` are **reserved, nullable, and NOT collected yet** — present
only so future contact-capture is an additive change.

## Home social banner

The `home_social` event uses the existing batched endpoint, anonymous install ID,
`screen=Home` or `screen=SocialGallery`, `tab=home` and a single fixed `action`. Deploy the server allowlist
before shipping the client. An older server skips the new event. No migration,
third-party analytics SDK, new account permission or per-device Meta call is needed.

| Action | Meaning |
| --- | --- |
| `gallery_tap`, `gallery_view` | Home entry activation and first successful gallery display respectively. |
| `instagram_reported_new`, `facebook_reported_new` | Explicit “Just followed” after an accepted profile handoff and foreground return. |
| Platform suffixes `_reported_existing`, `_later` | Existing follower or postponed answer, excluded from self-reported new follows. |
| `banner_view` | At least half the card or its footer entered the focused, foreground Home viewport, or a control was activated. |
| `instagram_view`, `facebook_view` | The gallery first displayed with that unconfirmed platform offered. Gallery-capable Home cards have no profile buttons. Legacy Home counts a visible button when half its footer enters the viewport or the button is activated. |
| `instagram_tap`, `facebook_tap` | An accepted tap on a Follow link. |
| `media_tap`, `facebook_media_tap` | An accepted tap to watch today's item: `media` opens the exact Instagram post or reel, `facebook_media` opens the Facebook page (its Reels tab for a reel). |
| Same four prefixes with `_opened` or `_failed` | The OS accepted or rejected the URL handoff. |
| `dismiss` | The close control was activated. |

The client deduplicates views while the same item and local day remain on Home.
Layout is a proxy for exposure. It cannot detect overlays or attention. The
development fixture is excluded. The client sends the response category only. It omits the URL, media ID, handle and social account identity.
Report distinct installs per surface and response date. Someone can visit both surfaces, so never sum their counts.
A matched-day estimate covers the combined feature and is directional. A successful handoff does not establish a follow.

### Run the report

From `backend/` with the generated Prisma client and a read-only `DATABASE_URL`
in the environment, run the following command with an inclusive range of up to 90 days.

```sh
node ops/home-social.mjs 2027-01-01 2027-01-28
```

The Markdown report gives daily and whole-period **distinct install** counts.
A repeat tap or a retried batch counts once. One install tapping both buttons
counts once in the combined column. A retry can put an install in both the
failure and successful handoff columns. The tap rate divides installs tapping
that button by installs exposed to it. A tap implies exposure. No denominator
produces a dash. Missing days have no recorded activity. Allow for late uploads.
Only aggregates leave PostgreSQL. Do not run the unrelated cutover SQL.

### Optional comparison with Insights

1. Choose the same time zone as the daily Insights totals. The default is
   `Asia/Kolkata`. Set `SOCIAL_REPORT_TZ` for both calendar and report commands
   if needed. For platforms with different day boundaries, run separate experiments.
2. Before the start date, generate and retain one plan. The example covers
   two fortnights. Each weekday pair is one week apart with the enabled day
   chosen randomly. These commands do not change Cloudflare.

```sh
node ops/home-social.mjs plan 2027-01-01 2 > /tmp/social-plan.json
node ops/home-social.mjs calendar /tmp/social-plan.json
```

3. To start a comparison after rollout approval, paste the calendar output
   into the feed's optional Cloudflare KV key `home-social-holdouts-v1` once.
   Leave `home-social-banner-enabled` set to `true`. The calendar only hides the
   card on control days, beginning six minutes before midnight for cache expiry.
   The publisher maintains its regular refresh cadence. The master switch still
   overrides everything. The calendar ends automatically. Delete its key to
   cancel early. Invalid ranges suppress display.
4. Check the feed and analytics delivery for each day. Mark `confirmed` true
   only for completed, correctly assigned days. Record each platform's **gross
   new follows** from Insights in the `instagram` and `facebook` fields. Use
   `null` for missing data. Do not substitute net growth or profile opens.
   Exclude outages and exceptional campaigns according to criteria set before
   the experiment. Keep the completed file private and outside the repository.
5. Run the same report with the completed plan as the third argument.

```sh
node ops/home-social.mjs 2027-01-01 2027-01-28 /tmp/social-plan.json
```

The report skips incomplete pairs, enabled days without recorded exposure and
control days with exposure. For each platform, it sums new follows on enabled
days minus new follows on their paired control days. It also gives the mean
difference per enabled day. Negative results are retained. Estimates remain
pending below seven usable pairs. This is a descriptive comparison of days
with visible content. Variation in reach, posting, ads and delayed follows can
bias it. It cannot attribute a particular follow or establish significance.
The commands use manually supplied Insights totals and make zero Meta API calls.

Run `npm run test:home-social` to exercise the actual migration and aggregate SQL
in temporary PostgreSQL, along with the matching and calendar rules.
