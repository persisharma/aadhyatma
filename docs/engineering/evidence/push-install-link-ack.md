# Push registration after an install-link write failure

Main at `f6d703aef65d38b03f4c4cbc5b510a013a74f712` and the draft ran the
same sequence on simulated iOS and Android. The fixture calls the real
`syncPushToken` and sends its request directly to the real devices `POST`
handler. It uses one synthetic Expo token, in-memory storage and Prisma stubs,
and a fake clock for the existing backoff. The stub accepts unique legacy
tokens throughout. The install upsert throws during the first sync and
succeeds on subsequent syncs.

| Caller and server | Sync | HTTP responses | Client result | Legacy rows | Linked installs | Fingerprint writes to date |
| --- | --- | --- | --- | ---: | ---: | ---: |
| Main | Outage | 200 | synced | 1 | 0 | 1 |
| Main | Recovered | No request | unchanged | 1 | 0 | 1 |
| Main | Next open | No request | unchanged | 1 | 0 | 1 |
| Draft | Outage | 503, 503, 503 | failed | 1 | 0 | 0 |
| Draft | Recovered | 200 | synced | 1 | 1 | 1 |
| Draft | Next open | No request | unchanged | 1 | 1 | 1 |

The final assertion checks the linked install ID, synthetic token and
platform against the captured registration. Counts represent fixture state.
No native push service, live database or external endpoint participates.

## Mixed versions

We also ran both mixed pairings with copies of the actual main caller and
route. Both produced the main trace on both platforms. An older client omits
the opt-in header. An older server ignores it. Deploy server support before
the client. A successful fingerprint already saved on v1 can represent only
the legacy write and will keep skipping an identical registration. This
change handles new and rotated registrations and performs no backfill.

PR #768 added this mapping for a planned join from anonymous app behaviour
to a push address. The repository's devices route writes it. Current
analytics reports query DeviceHeartbeat and AppEvent. No sender reading
Install was found in this revision. This trace measures registration state.

## Reproduce

With mobile and backend dependencies installed, from `backend/` run

```sh
npm test -- --runInBand --roots ../docs/engineering/evidence --runTestsByPath ../docs/engineering/evidence/push-install-link.test.cjs
```

For the baseline, run the same fixture in a checkout of the main commit
above with the fixture copied to the same path. Its recovery expectations
fail on both platforms and it prints the observed sequence before asserting.
For a mixed pairing, substitute just the main version of either
`mobile/src/notifications/pushToken.ts` or
`backend/src/app/api/mobile/devices/route.ts` in an isolated test checkout.
