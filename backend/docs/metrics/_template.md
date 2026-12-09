# <Metric name>

> Copy this file to `docs/metrics/<metric>.md` when adding a metric.

## Endpoint

`POST /api/<path>`

- **Auth:** `Authorization: Bearer <KEY_NAME>`
- **Success:** `204 No Content`, only after the DB write completes.

## Request body

| Field | Type | Rules |
|---|---|---|
| `exampleField` | string | 1–255 printable chars |

## Storage

- Model: `prisma/schema.prisma` → `model <Name>`
- Key / idempotency: `<natural key>` (client retries must be safe)

## Privacy

- Identifiers used and why they are not PII.

## Analytics

- Queries live in `ops/analytics.sql`.

## Client

- Which app surface emits it, when, and the EAS/env variables it reads.
