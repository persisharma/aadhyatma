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

## Optional install-link acknowledgement

A token-bearing client can send `x-vedansh-install-link: required` with
its usual v1 body. Supply a printable install ID of 1–255 characters and a
`pushToken` that matches a submitted device ID after trimming. A malformed
opt-in request returns 400 before either write. A successful response has
the usual v1 counts and confirms both writes. If the token row exists but the
install upsert fails, the server returns 503. Replaying the request reuses
the token row and retries the link.

Clients without this header receive the existing v1 acknowledgement after the
legacy token write, including when the optional link fails. Deploy server
support first. Older servers ignore the header and their 2xx can still save a
client fingerprint after only the token write. Existing matching fingerprints
continue to skip registration until the token or install ID changes.
