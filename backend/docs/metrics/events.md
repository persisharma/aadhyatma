# App events (product analytics)

Tap/screen-level analytics for the Vedansh app. Anonymous — keyed to the
install UUID only. The closed event set + param allowlist live in
`src/lib/eventTaxonomy.ts` (keep the mobile client's `analytics/events.ts` in
sync).

## Endpoint

`POST /api/mobile/events`

- **Auth:** `Authorization: Bearer <DEVICE_REGISTRATION_API_KEY>` (same key as the
  other mobile endpoints; `503` if unset, `401` if missing/wrong).
- **Success:** `204 No Content`, only after the batch insert completes.
- **Body limit:** 1 MB (`413`); invalid JSON → `400`; any disallowed event or
  param → `400` and the whole batch is rejected (client retries).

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
(`YYYY-MM-DD`), optional `at` (epoch ms), optional `params`.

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
| Widget funnel | `widget_promo_seen`, `widget_add_tap`, `widget_setup_opened` | `surface` |
| Notification funnel | `notif_prompt_seen`, `notif_prompt_result`, `notif_settings_opened` | `surface`, `result` |
| Rating funnel | `rating_trigger_eligible`, `rating_prompt_shown`, `in_app_sentiment`, `store_review_requested` | `trigger`, `value` |
| Reliability | `app_start`, `app_foreground`, `js_error`, `unhandled_rejection`, `slow_frame` | `type`, `name`, `code_hash`, `ms_bucket` |

`widget_installed` is **derived** from `DeviceHeartbeat` (alarm/widget flag), not emitted.

## Install table

`Install` links the anonymous `installId` to its push token (`pushToken`,
`platform`) so behaviour can be push-targeted (join `AppEvent.installId` →
`Install.pushToken`). It is populated additively by `POST /api/mobile/devices`.
`phone` / `email` are **reserved, nullable, and NOT collected yet** — present
only so future contact-capture is an additive change.
