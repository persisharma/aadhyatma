# Analytics queue recovery after an ingest outage

Mounted the shipping `AnalyticsFlusher` in Jest. Its idle callback emitted `app_start` and `app_open`, then its real queue and retry code called a mocked HTTP endpoint. Each run returned the indicated error once and HTTP 204 on subsequent requests. The AsyncStorage mock retained writes. A fake clock drove the component’s ten-second interval for 330 seconds.

| First response | Events posted initially | Events on disk immediately after error, main → draft | Events accepted after recovery, main → draft | Total requests, main → draft |
| --- | ---: | ---: | ---: | ---: |
| 401 | 2 | 0 → 2 | 0 → 2 | 1 → 2 |
| 403 | 2 | 0 → 2 | 0 → 2 | 1 → 2 |
| 404 | 2 | 0 → 2 | 0 → 2 | 1 → 2 |

On the draft, the next 29 interval ticks issued zero requests. At five minutes the endpoint accepted both original events with their timestamps and fields intact. Three more ticks produced zero additional requests. A separate cold-restart test reloaded a retained queue from storage, submitted it once on recovery, then reopened the empty queue.

At the 500-event cap, another test held the first 200-event POST open while one new event arrived. On main, the next batch skipped original event 200 (zero-based). On the draft all 501 events reached the mock across the batch sequence. The persisted queue held at most 500 events.

## Reproduce

Base commit: `60a13c565ccab606ed7e2a42d3f42de5fac5dd71` (#769). In an isolated checkout of that commit, copy [the regression suite](../../../mobile/src/analytics/__tests__/eventDelivery.jest.test.tsx) from this draft to the same path. In `mobile`, install the locked dependencies and run the command below. Repeat in the draft checkout.

```sh
./node_modules/.bin/jest --runInBand --runTestsByPath src/analytics/__tests__/eventDelivery.jest.test.tsx
```

The five-minute cooldown is per process. A relaunch can probe immediately using a corrected build configuration. The existing oldest-first eviction policy still applies during a prolonged outage. A confirmed payload rejection (400, 413, 422) drops that attempted batch so later batches can progress. An ambiguous network outcome can still result in replay because the endpoint has no event-level idempotency token. These measurements cover simulated responses and storage in Jest. Production delivery rates and native-device behavior were outside the measurement.
