# Vedansh analytics report and execution plan

**16 December 2026 · 1:36 PM IST** · [Full report](#full-report) · [What needs to be done](#what-needs-to-be-done) · [Delivery checks](#delivery-checks)

## Full report

**4,159 of 6,299 active installs had notifications enabled (66.0%).** We can confirm permission much more broadly than remote push delivery. Only 11 active installs with permission had a token linked in the current install table, all on iOS. Android accounts for 3,965 grants, making Android registration the most important delivery question.

**Four installs appear to have created a custom Nitya Sadhana.** None subsequently opened Today’s Practice in this window. Four widget taps led to the gallery. Neither the number of routines with content nor the number of widgets actually installed is measurable yet.

**The strongest navigation signals are daily utilities and reading.** The shared Panchang/Vrat screen reached 106 of 156 event reporters. Of 22 Muhurat Finder visitors, 19 reached results. These small samples support testing discoverability. They cannot establish which features drive retention.

### 1. Audience and data quality

These tables use one read-only production database snapshot. An install is an anonymous identifier and may survive a reinstall. One person may use several devices. Activity windows use device-local dates and include the partial day of 16 December. Server intake uses the rolling 24 hours ending at the report cutoff.

| Activity window | Active installs | Android | iOS | Permission granted | Japam alarm on |
| --- | ---: | ---: | ---: | ---: | ---: |
| 30 days | 6,299 | 5,958 | 341 | 4,159 | 105 |
| 7 days | 2,600 | 2,530 | 70 | 1,847 | 66 |
| 16 Dec so far | 451 | 443 | 8 | 352 | 22 |

The 30-day window starts 17 November. The seven-day window starts 10 December. The last complete day had 790 active installs. Today’s partial count should not be compared with a full day as a trend.

| Measurement | Installs or events | Interpretation |
| --- | --- | --- |
| Daily heartbeat, last 24 hours | 738 installs | Active devices reporting permission and alarm state |
| Detailed events, last 24 hours | 138 installs | All 138 matched a heartbeat in that interval |
| Matched coverage | 138 / 738 (18.7%) | 600 active installs had no detailed events in that interval |
| Detailed events, 8–16 Dec | 5,179 events on 156 installs | 131 Android and 25 iOS installs |
| Active on multiple event days | 10 / 156 (6.4%) | Too early for an acquisition retention estimate |

#### Daily coverage during rollout

| December | Heartbeat installs | Event installs | Events | Screen views |
| --- | ---: | ---: | ---: | ---: |
| 08 | 504 | 1 | 199 | 149 |
| 09 | 618 | 1 | 96 | 67 |
| 10 | 644 | 1 | 204 | 119 |
| 11 | 622 | 7 | 220 | 149 |
| 12 | 632 | 2 | 24 | 8 |
| 13 | 710 | 7 | 140 | 81 |
| 14 | 716 | 7 | 218 | 151 |
| 15 | 790 | 24 | 411 | 300 |
| 16 (partial) | 451 | 123 | 3,667 | 2,726 |

Detailed reporting expanded rapidly on 16 December. Treat first event dates as first observations. They do not establish acquisition or the cause of the increase. The event sample has a different platform mix from the wider audience. Avoid projecting its conversions onto all active installs.

#### Engagement and telemetry

| Recorded activity | Installs | Share of 156 |
| --- | ---: | ---: |
| Opened app | 156 | 100.0% |
| At least one screen view | 136 | 87.2% |
| No screen view recorded | 20 | 12.8% |
| At least five screen views | 116 | 74.4% |
| At least five distinct screens | 98 | 62.8% |
| At least two active event days | 10 | 6.4% |

There were 24 screen views per reporting install on average and 12 at the median. A missing initial route can explain some blind opens. Repeated route callbacks can inflate views. These counts cannot measure attention or bounce rates.

| Event recorded | Rows | Distinct installs |
| --- | ---: | ---: |
| `screen_view` | 3,750 | 136 |
| `app_foreground` | 572 | 128 |
| `app_open` | 373 | 156 |
| `app_start` | 373 | 156 |
| `notif_prompt_result` | 51 | 51 |
| `notif_prompt_seen` | 51 | 51 |
| `rating_prompt_shown` | 5 | 3 |
| `widget_add_tap` | 4 | 4 |

Only these eight event names appeared. There is no usable production evidence here for tab switches, foreground dwell, playback completion, shares, CTA conversion, errors or slow frames. Check instrumentation and coverage before treating an absent event as a zero outcome.

### 2. Notification permission and delivery

#### Latest known OS permission

| Window | Granted | Denied | Undetermined | Total | Granted % |
| --- | ---: | ---: | ---: | ---: | ---: |
| 30 days | 4,159 | 588 | 1,552 | 6,299 | 66.0% |
| 7 days | 1,847 | 223 | 530 | 2,600 | 71.0% |
| 16 Dec so far | 352 | 36 | 63 | 451 | 78.0% |

| 30-day audience | Granted | Denied | Undetermined | Total | Granted % |
| --- | ---: | ---: | ---: | ---: | ---: |
| Android | 3,965 | 510 | 1,483 | 5,958 | 66.5% |
| iOS | 194 | 78 | 69 | 341 | 56.9% |

Use each install’s latest heartbeat and, when newer, the permission result event. Heartbeats alone showed 4,158 grants. A newer result added one. Device clocks can differ from server time. A status can change after the last observation. Undetermined includes unclassified status and cannot be counted as a refusal.

#### Permission requests and existing grants

| Event sample | Granted | Denied | Undetermined | Total | Granted % |
| --- | ---: | ---: | ---: | ---: | ---: |
| Request logged | 43 | 7 | 1 | 51 | 84.3% |
| No request logged | 60 | 9 | 36 | 105 | 57.1% |
| All event reporters | 103 | 16 | 37 | 156 | 66.0% |

All 51 requests had a recorded response. Android had 43 grants and 7 denials in 50 requests (86.0%). The one iOS response was undetermined. There is too little evidence to compare request conversion across platforms.

| Among the 105 with no request event | Installs |
| --- | ---: |
| Granted before first tracked day and still granted | 35 |
| Granted now, no earlier heartbeat to establish when | 25 |
| Denied now, including one previously granted | 9 |
| Undetermined now | 36 |

The original 145-install analysis had 96 without a recorded request. Of those 96, 54 last reported granted and 31 had evidence of a grant before their first tracked day. **The earlier 34% figure measured request logging.** The mandatory onboarding step can appear even when permission is already granted. Its exposure and the user’s choice are unmeasured.

#### Remote push and local reminders

| Evidence | Count | What it establishes |
| --- | ---: | --- |
| Granted permission in 30-day audience | 4,159 | Last known OS state |
| Expo-format tokens in legacy registry | 280 | Registry inventory across time, possibly stale |
| Explicit token links among active grants | 11 | 11 on iOS and 0 on Android in the current link table |
| Eligible for a specific reminder type | Unknown | Requires preference and scheduling state |
| Provider accepted, received, tapped, intended action | Unknown | Each needs its own evidence |

Do not divide registry inventory by active grants. The populations differ. Missing links may reflect legacy registration or missing linkage. Locally scheduled reminders can work independently of remote push. The higher permission rate among recent visitors does not establish a retention effect.

### 3. Nitya Sadhana and guided Sankalp

| Custom practice step | Installs | Interpretation |
| --- | --- | --- |
| Opened New Routine | 17 | 10.9% of 156 event reporters |
| New Routine → Add Content directly | 4 | 23.5% of 17 setup visitors. Creation inferred |
| Successful save to local storage | Unknown | No write acknowledgement in analytics |
| Added at least one पाठ or Japam | Unknown | Add Content may remain empty |
| Later opened Today’s Practice after inferred creation | 0 of 4 | Any later visit through the cutoff |
| First practice completed, streak, return on next due day | Unknown | No completion or due-day event |

[New Routine](../mobile/src/screens/CreateRoutineScreen.tsx) opens Add Content after receiving a routine ID. [Routine storage](../mobile/src/contexts/RoutineContext.tsx) initializes an empty routine and writes asynchronously. The four transitions are evidence of creation attempts that returned an ID. A short follow-up window and missing events make abandonment uncertain.

| Guided practice step | Installs | Interpretation |
| --- | ---: | --- |
| New Routine → program list directly | 4 of 17 | An alternative path from setup |
| Visited program list from any entry | 10 | Includes people who bypassed New Routine |
| Program list → program details | 4 of 10 | 40.0% |
| Program list → details → Today’s Practice consecutively | 4 of 4 | Includes existing or resumed programs |
| New enrollment, day one completed, program finished | Unknown | These outcomes need separate tracking |

One setup visitor tried both paths. Ten of the 17 had neither direct transition. Five installs reached Today’s Practice through any path. Do not sum custom and guided counts or infer four new enrollments.

### 4. Widgets, Japam and ratings

| Widget step | Observed | Meaning |
| --- | ---: | --- |
| Home recorded | 114 installs | A visit does not prove card visibility |
| Onboarding or Home widget promotion seen | Unknown | No impression event |
| Home widget card tapped | 4 installs | All Android |
| Tap → gallery | 4 of 4 | All four reached setup instructions |
| Pin requested from launcher | Unknown | Separate action inside setup |
| Confirmed placement by kind, active, removed, opened | Unknown | Missing configuration snapshots |

The [Home card](../mobile/src/screens/HomeScreen.tsx) logs `widget_add_tap` on View. Only two taps had a recorded preceding Home view within the same launch and 30 minutes. Avoid a card click-through rate until impressions are measured. The [native widget helper](../mobile/src/widgets/native.ts) can distinguish configured kinds from an unavailable read on supported builds.

| Japam alarms | Active installs | With alarm | Adoption | Alarms enabled | Also granted¹ |
| --- | ---: | ---: | ---: | ---: | ---: |
| 30 days | 6,299 | 105 | 1.7% | 150 | 100 |
| 7 days | 2,600 | 66 | 2.5% | 92 | 64 |
| 16 Dec so far | 451 | 22 | 4.9% | 32 | 21 |

¹ Installs with at least one enabled alarm and notification permission granted. The association with recent activity makes a reminder experiment worth testing. Whether an alarm fired or brought someone back remains unknown.

| Rating step | Observed |
| --- | ---: |
| Eligible for prompt | Unknown |
| Prompt shown | 5 displays on 3 Android installs |
| Positive / negative sentiment events | 0 / 0 recorded |
| Store review requests | 0 recorded |
| Submitted reviews or actual store stars | Unknown |

Three prompted installs are insufficient for a rating decision. An in-app sentiment choice and a public store review are separate outcomes.

### 5. Feature reach and ordered journeys

Reach counts installs that visited each screen at least once across 8–16 December. The denominator is 156 event reporters. The list covers screens with at least ten visitors plus smaller screens relevant to the audited funnels. Rows overlap.

| Screen | Installs | Reach |
| --- | ---: | ---: |
| Home | 114 | 73.1% |
| Panchang / Vrat shared screen | 106 | 67.9% |
| Panchang tab | 80 | 51.3% |
| Daily Card | 51 | 32.7% |
| Audio Library | 50 | 32.1% |
| Category List | 45 | 28.8% |
| Rashifal | 42 | 26.9% |
| Kundali | 41 | 26.3% |
| Reading Library | 36 | 23.1% |
| Vrat tab | 30 | 19.2% |
| More | 29 | 18.6% |
| Observance Detail | 29 | 18.6% |
| Bhajan List | 28 | 17.9% |
| Gita Saar Chapters | 28 | 17.9% |
| Japam Counter | 27 | 17.3% |
| Sundarkand Chapters | 27 | 17.3% |
| Bhajan Reader | 26 | 16.7% |
| Gita Chapters | 22 | 14.1% |
| Muhurat Finder | 22 | 14.1% |
| Sundarkand Reader | 22 | 14.1% |
| Chalisa Reader | 19 | 12.2% |
| Gita Reader | 19 | 12.2% |
| Muhurat Results | 19 | 12.2% |
| Stuti Reader | 19 | 12.2% |
| New Routine | 17 | 10.9% |
| Deity Index | 16 | 10.3% |
| Gita Saar Reader | 14 | 9.0% |
| Suvichar | 14 | 9.0% |
| Valmiki Ramayan Chapters | 14 | 9.0% |
| Janma Tithi List | 12 | 7.7% |
| Pitru Smaran List | 12 | 7.7% |
| Valmiki Ramayan Reader | 12 | 7.7% |
| Vastu Disha | 12 | 7.7% |
| Aarti Reader | 11 | 7.1% |
| Vidhi Catalog | 11 | 7.1% |
| Deity Detail | 10 | 6.4% |
| Sankalp programs | 10 | 6.4% |
| Saptashati Core | 10 | 6.4% |
| Kids Story Library | 8 | 5.1% |
| Search | 7 | 4.5% |
| Today’s Practice | 5 | 3.2% |
| Add Content | 4 | 2.6% |
| Sankalp details | 4 | 2.6% |
| Widget Gallery | 4 | 2.6% |
| Japam Alarms | 3 | 1.9% |
| Kundali Report | 2 | 1.3% |

#### Discovery from Home

The second event must follow the first in the same launch within 30 minutes. Intervening screens are allowed. Each install counts once per journey. A path can include several taps.

| Ordered journey | Started | Reached | Rate |
| --- | ---: | ---: | ---: |
| App open → Home | 156 | 113 | 72.4% |
| Home → Panchang / Vrat shared screen | 114 | 65 | 57.0% |
| Home → Audio Library | 114 | 34 | 29.8% |
| Home → Panchang tab | 114 | 33 | 28.9% |
| Home → Daily Card | 114 | 32 | 28.1% |
| Home → Kundali | 114 | 23 | 20.2% |
| Home → Rashifal | 114 | 21 | 18.4% |
| Home → Japam Counter | 114 | 19 | 16.7% |
| Home → Widget card tap | 114 | 2 | 1.8% |

The earlier 79% Home-to-Panchang estimate counted overlapping visitors. The ordered figure is now **65/114 (57.0%)** for the shared route. Panchang and Vrat can both open that route. Count them separately only after tab and mode are available.

#### Utilities, content and habit paths

| Ordered journey | Started | Reached | Rate |
| --- | ---: | ---: | ---: |
| Garud Puran Chapters → Garud Puran Reader | 8 | 7 | 87.5% |
| Muhurat Finder → Muhurat Results | 22 | 19 | 86.4% |
| Valmiki Ramayan Chapters → Valmiki Ramayan Reader | 14 | 11 | 78.6% |
| Sundarkand Chapters → Sundarkand Reader | 27 | 21 | 77.8% |
| Gita Chapters → Gita Reader | 22 | 17 | 77.3% |
| Vidhi Catalog → Vidhi Detail | 11 | 8 | 72.7% |
| Reading Library → Any reader | 36 | 25 | 69.4% |
| Bhajan List → Bhajan Reader | 28 | 16 | 57.1% |
| Search → Any reader | 7 | 4 | 57.1% |
| Gita Saar Chapters → Gita Saar Reader | 28 | 14 | 50.0% |
| Kids Story Library → Kids Story Reader | 8 | 4 | 50.0% |
| Sankalp programs → Sankalp details | 10 | 4 | 40.0% |
| Muhurat Results → Muhurat Day Detail | 19 | 6 | 31.6% |
| Panchang / Vrat shared screen → Observance detail or Muhurat tools | 106 | 30 | 28.3% |
| New Routine → Add Content | 17 | 4 | 23.5% |
| Kundali → Kundali Report | 41 | 2 | 4.9% |
| Japam Counter → Japam Alarms | 27 | 0 | 0.0% |

- **Reading** — The Gita and Sundarkand paths support a continue-reading test. Opening the reader does not prove that a chapter was read.
- **Kundali** — Only 2 of 41 went to the optional report. Generation happens on the Kundali screen, so the generation success rate is unknown.
- **Audio and Search** — The audio library reached 50 installs. Playback and listening time are unknown. A reader opened after Search may have been reached another way.
- **Japam** — Three installs saw the alarms screen, but none followed the counter in this window. This does not conflict with the wider heartbeat count of 105 installs with alarms.

### 6. Infrastructure and retention

| Production measurement | Observed |
| --- | --- |
| Neon configured cluster limit | 1 GB, shared with Maxify |
| All visible databases / connected database | 40.04 MB / 17.15 MB |
| AppEvent including indexes | 5,179 rows · 1.47 MB · about 283 bytes/row |
| DeviceHeartbeat including indexes | 14,395 rows · 3.33 MB · about 232 bytes/row |
| Oracle VM free disk | 11 GB on 45 GB disk, separate from Neon |
| Event receipts over last 24 hours | 4,031 from 138 installs · 29.2 per reporter |
| Peak event receipts / minute | 43 |
| Heartbeat rows created over last 24 hours | 813 new daily rows, including date rollover |
| Scheduled cleanup | 02:30 UTC daily · 08:00 IST |
| 16 December run | 234 heartbeat rows and 0 event rows deleted |

Both tables currently delete dates earlier than the database date minus 30. The inclusive boundary can retain 31 calendar dates. The 30-day KPI above uses exactly 30 dates. The live job deletes raw data without first creating a long-term summary. Verified against the deployed schedule, job and recent logs.

#### Storage scenarios

| Events/day | 30 days both | 45 days both | 60 days both | 90 days both | 30d events + 90d heartbeats |
| --- | ---: | ---: | ---: | ---: | ---: |
| 4,031 | 48 MB | 73 MB | 97 MB | 145 MB | 61 MB |
| 24,000 | 258 MB | 387 MB | 516 MB | 774 MB | 270 MB |
| 48,000 | 510 MB | 765 MB | 1020 MB | 1530 MB | 522 MB |
| 60,000 | 636 MB | 954 MB | 1272 MB | 1908 MB | 648 MB |

The first row uses observed traffic. The next two assume 800 reporting installs generating 30 or 60 daily events each. The last is a growth scenario. Estimates use 350 bytes/event and 813 heartbeat rows/day at 250 bytes each, rounded to decimal MB. These exclude other workloads, rollups, temporary space and maintenance. Visible database size is an estimate of use. The project billing meter may differ.

**Capacity conclusion** — Current traffic would fit 90 days of both tables by this estimate. At 48,000 daily events that would require about 1.53 GB. Keep detailed events at 30 days and extend heartbeats only after checking headroom. An immediate upgrade is unnecessary at the measured volume. Billing plan, project-wide compute and egress remain unverified.

## What needs to be done

**Start by protecting history and investigating Android push registration.** The first prevents further loss of cohort evidence. The second can proceed read-only while the data work runs. Wait for outcome tracking before redesigning onboarding or Home.

| Order | Priority | Deliverable | Decision unlocked |
| --- | --- | --- | --- |
| 1 | Critical | Summarize before deletion and monitor capacity | Can we compare releases and measure D30/D90? |
| 2 | Critical | Validate identity, coverage, sessions, navigation and reliability | Which counts are trustworthy? |
| 3 | Critical | Trace onboarding and push through delivery and open | Where does Android registration or delivery break? |
| 4 | High | Separate custom Sadhana saves, content, completion and Sankalp enrollment | Do users finish setup and return on due days? |
| 5 | High | Confirm widget placement and continued presence | Which widget and entry point lead to return visits? |
| 6 | High | Instrument feature outcomes, search, sharing and ratings | Which activities deliver value beyond a screen visit? |
| 7 | High | Publish a recurring business and product report | What drives acquisition, activation and repeat usage? |
| 8 | After baseline | Test one product change at a time | Which change improves repeat practice? |

**Proposed primary KPI** — Count installs completing a qualifying action in both the last seven complete local days and the preceding seven. Divide by the preceding week’s qualifying installs for the return rate. Start with a completed nonempty daily practice, mala, reading, audio track or successful Muhurat result. Count each install once and report the activity mix. The KPI is pending until completion events have adequate coverage.

Use the [original blueprint](vedansh-analytics-growth-funnel-instrumentation.md) for background. The event pipeline, compatibility fixtures, deployment workflow and scheduled pruning exist on `origin/main` at `d8b3cbc5f`. The [navigation draft](https://github.com/persisharma/aadhyatma/pull/863) adds the [query runbook](../wiki/runbooks/analytics-query.md), dwell and tab changes. Native verification and production rollout remain pending.

Each numbered item produces a usable deliverable. Include its query, tests, tracking coverage and dashboard row in the same increment. Start read-only push diagnosis during step 1. Gate new mobile events on step 2 and the storage checks.

### 1. Preserve history before the next cleanup change · Backend and operations

- Reconcile the deployed job with [retention policy](../backend/ops/retention.md) and [pruner](../backend/ops/prune-analytics.mjs). Both tables currently use 30 days. Check the inclusive cutoff, UTC cron and device-local dates explicitly.
- Backfill the surviving window. Preserve earliest credible observed day and platform per anonymous install, with source and incomplete-history flags. Keep a compact activity record sufficient for exact rolling distinct counts, weekly overlap and D1/3/7/14/30/60/90 returns. Never reconstruct acquisition dates from event rollout, token registration or expired records.
- Build daily counts and ordered funnel numerators and denominators by platform and release. Keep 24 months of feature, permission, widget, Sadhana and cohort summaries, plus long-term aggregate business KPIs. Minimize and expire install-level history separately under the approved data policy. Do not sum daily unique counts into monthly counts.
- Apply reviewed additive SQL separately from service deployment. Backfill, compare against raw queries, then install a single scheduled job. Make aggregation and deletion atomic for each processed window. Reject overlaps, recompute late arrivals, and fail closed on missing or inconsistent summaries. Alert on missed runs. If validation fails, disable deletion and repair the rollup before replay.
- **Exit** — Replaying a day gives identical results. Forced failure deletes zero rows. A test cohort survives raw pruning, incomplete D90 stays unknown, and the first scheduled execution reconciles. Already expired history stays marked unavailable.

#### Proposed retention policy

| Data | Retention | Rule |
| --- | --- | --- |
| Raw screen, tap, engagement and reliability events | 30 days | Preserve summaries before pruning |
| Daily heartbeats | 90 days proposed | Stay at 30 until capacity and policy review |
| Earliest observed date and anonymous cohort membership | Long-term where approved | Minimize per-install history and define expiry before release |
| Feature adoption and notification, widget and Sadhana summaries | 24 months | Preserve counts and eligible denominators |
| Retention cohort summaries | 24 months | Report only mature cohorts |
| Aggregate daily business indicators | Long-term | No install-level rows in reports |

Recalculate weekly and after each rollout using measured bytes including indexes, peak writes and a 30-day forecast. At **60%** project use or projected use, defer optional high-volume signals and evaluate isolating Vedansh. At **80%**, halt volume increases and arrange capacity or migration before resuming. Preserve existing data. Verify backups and recovery before moving stores.

### 2. Establish reliable counts and session tracking · Backend and mobile

- Publish the first coverage report from [analytics SQL](../backend/ops/analytics.sql). Compare matched heartbeat and event installs over identical windows by platform, build and OTA update. Show missing and stale states. Investigate the audit's 138 event reporters versus 738 heartbeat reporters in 24 hours. This ratio alone cannot diagnose lost events.
- Check install continuity across simultaneous startup calls, upgrades, old OTA runtimes, storage errors and reinstalls. Preserve existing push identity. Add retry-safe event IDs, bounded offline replay and aggregate counts for rejected, dropped, duplicated and late events. Verify partial acceptance and retry delays against the [wire contract](../backend/docs/metrics/events.md).
- Verify the navigation draft, capture app ready and first visible route once, distinguish Panchang from Vrat by tab and mode, and track source, tab changes, foreground dwell and session length. Exclude background time. Treat unobserved exits as incomplete. Test repeated callbacks, Back, deep links, cold starts and warm returns.
- Add error, rejection and slow-frame signals with bounded sampling. Compare with native crash and ANR evidence separately. Never infer crash-free operation from silence.
- **Exit** — Replay seeded journeys with retries and repeated navigation. Counts match known actions, legacy batches still work, background time is excluded and first-screen gaps are quantified.

### 3. Measure onboarding, permission and actual notification reach · Mobile and backend

- Trace fresh start → ready → language → each visible onboarding step → completed → first meaningful action. Include decline, skip where offered, interruption and resume. Record the reminder step impression and choice separately from OS requests. Preserve the existing meaning of `notif_prompt_seen` as a request attempt. Include surface and prior status, including already granted.
- Show latest permission among active installs from heartbeat plus newer trustworthy results, with observation age and unknowns. Separately show grant rate among requests, Settings recovery, alarm permissions and preferences for each reminder type. Investigate undetermined states by OS, app build and onboarding progress.
- Audit granted → eligible → token obtained → registration acknowledged → current link → provider accepted → receipt where available → opened → intended action. Check Android and iOS credentials, legacy registrations, cached success, token rotation, ownership, revocation and invalid tokens. Separate local scheduling, firing where observable and taps from remote push. Label provider acceptance and unavailable delivery evidence explicitly.
- **Exit** — Authorized test devices cover fresh, pre-granted, denied, permanently denied, Settings return and token refresh. A test notification opens the intended destination once on warm and cold launch. No production campaign is part of this work.

### 4. Measure Nitya Sadhana and Sankalp separately · Mobile and product

- Custom routine flow through Home, list and reader entry points → choose custom → name step complete → schedule chosen → successful persistence → first item persisted → setup done → first scheduled practice → day completed → next scheduled return. Record empty routines, cancellations, failures, reminders, streaks and deletions separately. Never capture the routine name.
- Guided flow through program list → detail → confirmed enrollment → day one → next eligible day → completion. Separate pause, resume, restart and abandonment. Count only due days. Track manual and automatic completion once across Home and Today.
- Report saves per setup starter, nonempty routines per save, first completed day per due routine and D7 return by path. Include a known/unknown heartbeat snapshot of existing nonempty routines and active enrollments so earlier adopters are visible.
- **Exit** — A failed write cannot count as a save. An empty save cannot count as activation. Verify cold restart, weekday schedules, add/remove, multiple routines, missed days and prior enrollments against stored state.

### 5. Confirm widget adoption · Mobile and backend

- Measure eligible exposure → visible promo → choice → gallery or setup → pin request where supported → confirmed placement → later presence → widget open → return. Cover onboarding, Home, Daily Bhakti, gallery and manual additions. Preserve the legacy Home card tap as a gallery entry.
- Extend the daily heartbeat and its change fingerprint with optional confirmed widget kinds from `readConfiguredWidgets()`. Track verse, Panchang, Japam, multiple kinds, removal and unknown capability. A failed native read stays unknown. Only infer removal from two valid snapshots. Alarm status is unrelated to placement.
- **Exit** — Compare Android launcher and iOS Home Screen against the report after add, cancel, manual placement, removal and restart. Report coverage, adoption, seven-day persistence and D7 return with and without widgets.

### 6. Measure feature outcomes · Mobile and product

| Order | Funnel | Decision it supports |
|---|---|---|
| 6a | Home card impression → CTA → destination → meaningful action. Separate Daily Card, Rashifal, Panchang, Vrat, social links and entry sources. | Which Home slots earn repeat use? |
| 6b | Panchang date → observance → reminder. Muhurat finder → valid result or empty/error → detail. Kundali start → generation outcome → report → save/share. | Separate utility success from an optional report visit. |
| 6c | Reading discovery → open → 25/50/75/100% progress → completion → resume. Audio play request → actual start → listening milestones → finish/repeat/error. | Rank content by completion and repeat use by language and section. |
| 6d | Japam start → first count → completed mala → reminder offered → alarm saved → fired/opened where observable → next-day return. | Decide when to offer an alarm. |
| 6e | Search submitted → result count bucket → result opened → consumed. Share intent → handoff or cancel. Rating eligible → shown → response/dismiss → review request. | Find zero-result searches and friction. Store submissions remain external aggregate data. |

**Exit** — Validate one success, cancellation and failure path per applicable funnel. Reconcile existing rating and social hooks before adding any new ones. Keep content IDs allowlisted and progress milestones bounded. Never send per-scroll, per-japa-count or per-frame events.

### 7. Publish the business and product dashboard · Analytics and growth

| Dashboard | Measures | Review |
| --- | --- | --- |
| Data quality | Matched installs, freshness, missing screens, upload errors, version coverage, capacity | Daily |
| Business | DAU, WAU, MAU, DAU/MAU, acquisition, activation and weekly returning practice | Daily and weekly |
| Acquisition | Spend → attributed install → activation → retained install and cost per outcome | Weekly |
| Onboarding and push | Reminder step, choice, OS state, current token, accepted send, receipt, open, action | Daily |
| Widgets | Placement by kind, continued presence, removal, widget opens and D7 return | Weekly |
| Nitya Sadhana and Sankalp | Persisted saves, first content, due day, completion, streak, pause and return | Daily and weekly |
| Content and utilities | Reach, foreground time, progress, completion, repeat use and entry paths | Weekly |
| Search, sharing and ratings | Zero results, result opens, handoff, sentiment, review requests and aggregate store trends | Weekly |
| Reliability | Errors per observed session, slow frames and separate native crash and ANR rates | Daily and per release |
| Retention | D1, D3, D7, D14, D30, D60, D90 by eligible cohort, platform and source | Weekly |

- **Daily** — Data freshness, coverage, rejection rates, storage, DAU/WAU/MAU, DAU/MAU, first observed versus acquired, activation, granted permissions, linked push reach, widget presence, nonempty Sadhana and reliability. Include a repeatable aggregate refresh command and timestamp.
- **Weekly** — Primary KPI, D1/3/7/14/30/60/90 cohorts, channel returns, session depth, paths between tabs, feature reach, completion, repeat use, drop-offs and content leaderboards. Split by platform, version, language and source where supported. Label partial days, small samples and unavailable metrics.
- **Acquisition** — Compare ad spend → attributed installs → activation → D7 return. Report cost per install, activated install and retained install only where attribution supports the same cohort. Keep unassigned traffic separate. Do not send private feature activity to ad networks.
- **Exit** — Every rate shows counts, eligibility, time window and source. Use matched ordered sequences within the same launch and 30 minutes for navigation. Use explicit longer windows for setup, reminders and returns. Report first-observed cohorts separately, suppress immature outcomes, and verify dashboard totals against the underlying SQL.

### 8. Run one product experiment at a time · Product and design

1. If saved routines stay empty, test a shorter path to the first practice. Measure first due-day completion and D7 return.
2. If eligible users request a widget but placement fails, test platform-specific setup guidance. Measure confirmed placement and seven-day persistence.
3. Test contextual reminders after a completed mala or practice. Measure subsequent practice days, opt-outs and dismissals.
4. Test Home placement of daily utilities, Muhurat and continue-reading. Measure incremental meaningful returns, displacement of other activities and launch performance.

Set the baseline, minimum worthwhile improvement, cohort size, guardrails and end date before each test. Use a holdout where feasible. Avoid causal claims from existing adopter comparisons. Expand only after the primary outcome improves without unacceptable regressions.

## Delivery checks

- Update the server allowlist and compatibility fixtures before mobile emitters. Apply reviewed migrations separately, verify ingest on supported binaries, then stage rollout and monitor volume. Stop new emission on regressions while preserving old clients and existing data.
- Keep reports aggregate and first-party. Exclude raw identifiers, push tokens, search text, personal names, birth or profile data, location, user content and stack text. Review retention and disclosure changes before release.
- Follow the [Vedansh checklist](../docs/engineering/vedansh-build-checklist.md), especially U1–U12 and C6–C8. Run relevant backend, mobile, compatibility, offline, native and startup checks. Include current-head evidence and mark missing evidence pending. Review UI changes separately across supported languages, sizes and devices.
- Update the taxonomy, SQL, retention runbook, wiki and applicable design contracts with each change. Record implementation, testing, deployment, observed production events and decision readiness separately.
