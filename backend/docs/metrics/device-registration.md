# Device registration

Write-only registration of Expo push-token identifiers used to address a
specific app installation after notification permission is granted.

## Endpoint

`POST https://api.incardible.in/api/mobile/devices`

- Auth: the existing `DEVICE_REGISTRATION_API_KEY`, sent as a Bearer token.
- Body: `{ "deviceIds": ["ExponentPushToken[...]"] }`.
- Up to 100 values per request; each value is 1–255 printable characters.
- Values are trimmed and deduplicated before insertion.
- The `deviceId` primary key makes repeated submissions idempotent.

The response reports submitted, accepted, created, in-request duplicate, and
already-registered counts. The endpoint offers no read operation.

The mobile client may include additive `installId`, `platform`, and `pushToken`
fields; the backward-compatible `deviceIds` array remains the durable input.
