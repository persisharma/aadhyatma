# Device heartbeat

Privacy-safe daily activity snapshot from the Vedansh mobile app. One row is
stored per anonymous install and device-local day; a later heartbeat on the
same day updates that row.

## Endpoint

`POST https://api.incardible.in/api/mobile/heartbeat`

- Auth: the existing `DEVICE_REGISTRATION_API_KEY`, sent as a Bearer token.
- Success: `204 No Content` after the Prisma upsert resolves.
- Invalid/missing key: `401`; missing server configuration: `503`.
- Maximum body: 1 MB.

## Body

| Field | Type | Rules |
|---|---|---|
| `installId` | string | 1–255 printable characters; anonymous per-install ID |
| `platform` | string | `ios` or `android` |
| `appVersion` | string | 1–64 printable characters |
| `notifPermission` | string | `granted`, `denied`, or `undetermined` |
| `notifCanAskAgain` | boolean | Whether the OS permits another prompt |
| `alarmEnabled` | boolean | Whether any Vedansh alarm is enabled |
| `alarmCount` | integer | 0–10000 |
| `dayKey` | string | Valid `YYYY-MM-DD` device-local date |

The client sends this on the first foreground after installation and then once
per local day, or when the permission/alarm fingerprint changes. It uses
`EXPO_PUBLIC_DEVICE_REGISTRATION_API_KEY`; no new client secret or URL is needed.

## Storage and privacy

The existing `DeviceHeartbeat` table uses `(installId, dayKey)` as its composite
primary key. The payload contains no account, name, contact information,
advertising identifier, location, or notification content.

Reporting queries live in `ops/analytics.sql`.
