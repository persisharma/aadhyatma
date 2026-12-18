# PRD-47 — Kundali precision, Rashis and chart views

**Draft · 16 December 2026 · baseline main `2d8f8200d`**
**Current milestone** — Phase 2 calculation work (18 December 2026). Phase 1 merged with release checks still open. The three original seeded D1 comparisons pass. A fourth sample found a Jupiter disagreement lasting about 62 minutes. See the [D9/D10 review and isolated trial](../conventions/kundali-divisions.md). Keep new views off the shipped UI pending approval and verification. This document owns scope, acceptance and progress across sessions. Later milestones are proposed. No release or change to default readings is implied.

## User outcome

A person can find their birth Moon, Sun and rising signs together, understand why they differ, and explore the same sky from several starting points. A user near a boundary should understand when a minute or a calculation convention could change the result. A parent looking up a naming sound should see all plausible matches without changing a saved birth profile.

Today [Overview](../../../mobile/src/components/KundaliLearning.tsx) presents Lagna, Moon and birth nakshatra/pada. Grahas already contains the natal Sun. Panchang's Sun belongs to the selected day. The interactive chart is whole-sign D1. Rashifal uses the active person's birth Moon or a manual sign, with additional saved-profile context. Namkaran already maps a Rashi to sounds.

Read [RULEBOOK §14](../../../RULEBOOK.md#14-kundali-and-rashifal-engine-prd-c), design.md §§51, 51a, 51c and 68, [PRD-20](20-personal-horoscope.md), [PRD-43](43-kundali-reading-synthesis.md), [Panchang wiki](../../../wiki/subsystems/panchang.md) and the [verification contract](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md). The [build checklist](../../engineering/vedansh-build-checklist.md) applies to each delivery.

## Working agreement

1. At handoff, fetch the latest work, read this checklist and the last evidence entry. Confirm the branch and inspect overlapping changes before editing. Start with the first open dependency in the authorised milestone.
2. Mark a box only with reproducible evidence. Log the date, code or test reference, result, open risk and next step here. Put the tested and remote SHAs in the draft review. Reopen invalidated checks after a change. Keep partial work unchecked.
3. Keep synthetic inputs and generators reproducible from the repository. Exclude personal birth data, local environments and ephemeris binaries. Preserve checkpoints remotely. Keep merge and release separate.

## Phase 0 — Measure and protect the existing engine

Keep one offline astronomy path, explicit UTC instants from India/IST profiles, the shared Lahiri convention, mean Rahu and opposite Ketu. Swiss Ephemeris is an independent development reference only. Preserve storage IDs, report schema, active person, startup graph, whole-sign D1, Dasha and daily Moon guidance. No new screen in this phase.

- [x] **0.1 Baseline.** Re-run existing engine checks, including the 150-chart Swiss comparison. Record tolerances and sample limitations.
- [x] **0.2 Reproduction.** Turn the exploratory 3,000-chart comparison into a deterministic audit. Verify reference hashes, flags, coordinates and seed. Count chart-level and position-level differences separately. Retain small independent edge fixtures in normal tests.
- [x] **0.3 Boundaries.** Cover sign, nakshatra, pada and finer divisions on both sides and at exact edges, including 360° wrap. Distinguish exact arithmetic from reference disagreement. Preserve the existing golden gates.
- [x] **0.4 Precision diagnosis.** Separate the shared ayanamsa contribution from remaining position errors. Reproduce both Sun disagreements, the Jupiter disagreement and the Venus tolerance outliers. Document options and cross-surface impact.
- [x] **0.5 Chart foundation.** Derive Lagna, Moon and Sun house views from a single natal chart. Test every origin, reverse house lookup, no mutation, same-sign origins and unaltered D1. Keep readings and Dasha tied to the natal chart.
- [x] **0.6 Time sensitivity.** Supply an on-demand calculation for a stated time perturbation. Cover both directions, date rollover, stable cases and changed divisions. Separate input uncertainty from model error. Defer presentation to the relevant chart.
- [ ] **0.7 Precision correction.** Reopened 18 December for the fourth sample. Validate any proposed correction against the independent baseline and wider corpus, including wrap and ingress cases. No per-person offsets, relaxed tolerances or replacing expected values with app output. Keep known disagreements visible until resolved or a documented uncertainty policy is agreed.
- [x] **0.8 Integration gate.** Verify all changed callers, including Panchang, Muhurat, Gochar, Guna Milan, Namkaran, reports and saved profiles if calculations change. Regenerate independent goldens and document user-visible date/sign changes for any policy change. Record final tests, CI and remaining checks before advancing.

Initial evidence to reproduce — 15 cities and 10 instants in the existing fixture. A separate synthetic sample of 3,000 instants found 3 charts with a D1 mismatch and 27/32/201 with D9/D10/D60 segment disagreements. These count charts where any of nine grahas or Lagna crossed an edge. They do not validate varga sign mapping, interpretive accuracy or population error rates.

### Boundary decision · 16 December 2026

Use the unrounded sidereal Lahiri longitude at the recorded instant. Signs start at their exact 30° edges, including for retrograde motion. Never move the recorded time, round into the next sign or override a placement to agree with an external result. Keep the audit strict. The [measured cases and reproduction steps](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md#sign-ownership-and-precision) distinguish exact segment arithmetic, ephemeris differences and sensitivity to the entered time.

## Phase 1 — Find and compare birth signs

- [x] **1.1 Overview.** Add natal Surya beside Lagna and Chandra with clear explanations. Retain nakshatra, pada and current Dasha. Distinguish birth Sun from Panchang and explain the Moon default on Rashifal.
- [ ] **1.1a Boundary explanation.** Use `rashiBoundaryReview` to identify placements within the 0.012° audit band and name the neighbouring sign. Explain that methods can differ close to ingress. Use `birthTimeSensitivity` separately to show whether a one-minute or stated time difference changes the sign. Avoid claiming time sensitivity from angle alone. Keep the original sign, time and house visible. Check all languages and report surfaces before shipping.
- [x] **1.2 Chart selector.** Default to Lagna. Chandra and Surya count house one from the selected sign. Keep graha signs and degrees fixed. Update picture, life areas, house details, accessibility and help together. Never label a rotated origin as the birth Lagna. Reset safely on person change and preserve Back.
- [x] **1.3 Naam Rashi.** Reuse Namkaran's sound table in reverse. Support sound selection and ambiguous transliterations, no match and multiple matches. Explain name-based results separately from Janma Rashi. Never infer or overwrite birth details.
- [x] **1.4 Sudarshan Chakra.** Combine the three checked views with a labelled, accessible text equivalent. Verify aligned signs even when origins coincide.
- [x] **1.5 Sensitivity guidance.** Where applicable, show which placement changes for the tested time variation and what remains stable. Avoid implying the recorded birth time is wrong.

### Approved extension · v4

The 17 December design approval includes the following implementation tasks. Checked boxes track implementation and feature tests. Release acceptance is tracked separately below. Keep release and merge separate from design approval.

- [x] **1.6 Readings.** Give adults a topic, one supportive point, a caution, an everyday example and the chart evidence. Explain Uchcha and Neecha separately from the combined reading. Preserve educational positions for younger profiles.
- [x] **1.7 Optional practices.** Open a focused sheet for one practice. Prove the exact Japam, Paath and Daan Punya destinations and Back behaviour. Keep seva and clothing advice local and optional.
- [x] **1.8 Gochar.** Add the fifth Kundali tab, Overview entry, daily basis, all nine transits, seven days, Sade Sati and upcoming changes. Check the 06:00 IST daily anchor separately from the precise Dasha instant. Invalidate pending work on blur, edits, person and date changes.
- [x] **1.9 Chart comparison.** Include the originally proposed 1.5 scope now. North, South and the text list must agree. The overlay uses the same daily snapshot as Gochar. Verify house → transit → practice and return, preserving the selected comparison.

The approved preview used the synthetic Chennai profile for 3 November 1966 at 11:45 IST and a 17 December 2026 Gochar snapshot. Use real profile data and the current app clock in production. Bhav Chalit, divisional charts and further interpretation rules remain in Phase 2.

### Phase 1 release checks

- [x] Compare the previous screens, the approved v4 design and the native implementation with the same Chennai chart. Retain the full dated timeline after the Dasha summary.
- [x] Exercise Japam, Paath, Daan Punya, Seva and clothing, then return through a Chandra house and its transit.
- [x] Exercise browser comparisons in all six languages at both app sizes, including 320 px and landscape.
- [x] Restore the active birth stamp’s saved-person picker and hide Share and Edit on Gochar. Verify a rejected selection preserves the active chart and permits retry.
- [x] Bound a cold ingress chunk to 16 longitude evaluations at most, check cancellation on tab exit and suspend the Dasha refresh timer while inactive. Test the first foreground refresh.
- [x] Keep Add visible at 320 dp and 1.3 system font scale. Open a blank form, leave without saving and reopen the same chart. Test the separate Add control for one and multiple saved profiles.
- [x] **17 December switcher revision.** Show the saved name or a birth-date fallback in the result chip. Show the full details and selected state in the picker. Keep people and tabs on one line each with horizontal scrolling and a fixed Add action. Reveal the selected tab after a linked action or resize.
- [x] Profile Android chart entry on the same release emulator before and after changing the diagram renderer. Compare North, South, transit marks, the wheel and house taps. Inspect frame times, memory and ANR logs during rapid tab changes. Physical device verification stays open.
- [ ] Complete native acceptance on both platforms, including enlarged system type, assistive technologies, compact screens, family switching, offline restart and failure paths.
- [ ] Finish the near-boundary text and report audit for every language. Confirm the saved Saturn placement remains Meena when illustrating adjacent Kumbha.
- [ ] Check the daily scan on a low-end physical Android device, finish editorial checks and resolve outstanding CI before promotion.

## Phase 2 — Advanced charts and interpretation

- [x] **2.1 Bhav Chalit.** Use the Sripati convention recorded below. Independently verify midheaven, house centres and boundaries, unequal spans, wrap and exact boundary ownership. Preserve natal sign, dignity and whole-sign readings.
- [ ] **2.1a Chart experience.** Approve the design, then verify changed and unchanged houses, exact natal signs, explainable comparisons and return to D1. Complete the user-facing gates below.
- [x] **2.1b Navigation review.** [Chart order, alternatives, journeys and measurement plan](../conventions/kundali-navigation.md). The browser comparison covers seven choices, three control patterns and two widths. The recommendation awaits approval.
- [ ] **2.1c Measurement.** Establish the existing layout baseline. Verify both event allowlists, privacy, deduplication, offline delivery, source attribution and performance. Evaluate the third chart shortcut separately from the result-tab order.
- [ ] **2.2 Navamsa and Dashamsa.** [Calculations and reference results](../conventions/kundali-divisions.md) are available. Wider exact sign parity remains open. Verify D9 and D10 separately against independent worked cases for all signs, ascendant and boundary ownership. Highlight relevant sensitivity. Do not reuse D1 descriptions as divisional readings.
- [ ] **2.3 Remaining classical divisions.** Stage D2, D3, D4, D7, D12, D16, D20, D24, D27, D30, D40, D45 and D60 separately. Record tradition, mapping, unequal divisions where applicable and per-chart evidence. Hold D60 until precision and birth-time limitations are explicit.
- [ ] **2.4 Optional comparison and guidance.** Compare placements with labelled origins. Separate Sun or Lagna guidance needs reviewed interpretation rules and examples, preserving the Moon default. Apply existing age, basis, editorial and sharing rules.

### 2.1 decision · 18 December 2026

Use **Sripati** for the optional Bhav Chalit projection for the existing Indian birth inputs. In the same apparent Lahiri frame as the natal chart, Lagna is the centre of house 1 and the upper meridian (MC) is the centre of house 10. Their opposites centre houses 7 and 4. Trisect each successive zodiacal arc between these four centres. Each boundary is halfway along the forward arc between adjacent centres. The house starting at that boundary owns it, including across 0°. Compare full-precision angles. The Lagna need not bisect the span of house 1.

Verify against [Swiss Ephemeris house systems](https://www.astro.com/swisseph/swephprg.htm) using sidereal Lahiri, Porphyry (O) for centres and Sripati (S) for starts. Require circular error ≤0.012° for every angle and exact house agreement for the synthetic reference matrix. A Chalit placement retains its natal sign, degree and whole-sign house for comparison. Never feed this projection to dignity, readings, Dasha, Gochar, reports or persistence. No new chart UI until reviewed.

## Acceptance for user-facing work

For each changed journey verify Home and Panchang entry, guest and saved profiles, switch/edit/remove, offline restart, invalid input, Back and identical results on re-entry. Compare previous, approved and implemented native screens side by side on iOS and Android, all supported languages, Standard/Large, compact and enlarged text. Verify accessible alternatives, actual exports and privacy where touched. Preserve on-device operation. International timezone support, new SDKs, publication and changes to existing interpretation policy are outside this draft.

## Session log

- **2026-12-16 · Planning** — Baseline and exploratory findings recorded. Begin with 0.1 and 0.2. No calculation change yet.
- **2026-12-16 · 0.1, 0.2, 0.4** — PASS baseline at `514fbf65f` (921 engine tests), reproducible comparison and isolated offset experiment. Independent ingress test passes and regenerated fixture matches byte for byte. **FAIL** wider accuracy gate, three D1 sign differences and three Venus outliers. Changing the mean offset alone leaves one sign difference. See [commands and measured residuals](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md#prd-47-wider-audit-16-december-2026). Keep 0.7 open. Next cover boundaries and the isolated chart helpers.
- **2026-12-16 · 0.3, 0.5, 0.6** — PASS [isolated projections and time sensitivity](../../../mobile/src/panchang/kundaliViews.ts) with [five regression tests](../../../mobile/src/panchang/__tests__/kundaliViews.test.ts). All 150 charts × three origins, coincident signs, 987 sector starts and their neighbours, both time directions and IST midnight. The 108-sector grid is shared by pada and D9. Helpers have no screen caller yet.
- **2026-12-16 · 0.7 in progress** — [Audit-only epoch and nutation experiment](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md#epoch-and-nutation-experiment--offline-only) reduced D1 sign disagreements from 3 and 5 charts to zero in two 3,000-chart samples. Finer disagreements remain. **Next session** — verify reference frames and exact sector ownership, test a shared-path candidate against the full Swiss contract, quantify downstream changes and document limitations before any activation. Do not infer production readiness from the trial. 0.8 remains open.

- **2026-12-16 · 0.7 PASS** — Adopted instant-based Lahiri and true obliquity in the shared production engine. Independent matrix and both seeded runs exit 0. Zero D1 and angular exceptions in 6,000 synthetic charts. All 19 independent regressions pass. The original corpus was regenerated and reviewed without changing the gates. Finer segments still disagree on some charts. See [production measurements](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md#production-correction).
- **2026-12-16 · 0.8 in progress** — Rebuilt both calendars and invalidated derived caches. Updated IST boundary checks, sharing and report tests. 932 engine and 467 focused Jest tests passed. Verify full observance sweep, native journeys and CI on the pushed head before closing the gate.

- **2026-12-16 · 0.7 reopened after additional holdout** — [Seed 20261218](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md#historical-sign-disagreement) found one new Saturn sign difference despite passing the angular limit. Across all 9,000 synthetic charts, D1 differences fell from 14 to 1. The audit remains strict. **Next** — investigate general model improvements or decide how to handle genuine uncertainty at ingress. No user-facing uncertainty policy has been adopted.
- **2026-12-16 · 0.8 verification completed at `3deddde88`** — [Native evidence](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md#native-regression-evidence-at-3deddde88) and [unreleased notes](../../releases/kundali-precision.md). PASS 932 engine, 467 targeted Jest, 319 data, 49 Ask and 59 widget tests, typecheck, repeat calendar generation and 624 observance checks. PASS focused iOS and Android journeys. Namkaran remains development-only. Android debug smoke failed on the low-memory emulator. [CI on the application commit](https://github.com/persisharma/aadhyatma/actions/runs/49780662485) passed engine tests and failed reader/component tests. Four failures reproduced on both baseline main and the application commit in RemainingContentDiscovery, kannadaTextKitSafe and SuvicharEntryCard. See the draft review for final CI. **Hold advancement** while 0.7 and required CI remain open. Recheck generated dates and cache versions after any parallel festival changes.

- **2026-12-16 · 0.7 completed under the boundary decision at `50291aee6`** — Refined shared precession and the existing Earth and Saturn series. The previously disputed birth is Meena. PASS original 150, 24 independent edge fixtures and three samples of 3,000 charts with zero D1 or angular exceptions. **Known limit** outside the seeded samples, a separate direct crossing differs by 49 seconds, giving different signs at 21:45 IST on 29 March 2025. The review helper flags it and the one-minute comparison changes signs. No changes to sign gates. [Measurements](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md#rerun-against-the-independent-reference). Finer grids remain unapproved.
- **2026-12-16 · 0.8 reverified at `50291aee6`** — [Verification and limits](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md#revised-head-verification-at-50291aee6). PASS fresh and saved chart journeys on iOS and Android, Android offline restart and Gochar, TypeScript, 935 engine tests, 467 targeted Jest tests, 319 data, 49 Ask, 59 widgets and 624 observance comparisons. Both calendar systems regenerated identically to the first revision. Integrated main `d4633d64e`. Required remote checks remain pending in the draft review. No release. Next authorised user-facing milestone starts at 1.1, including 1.1a.

- **2026-12-17 · Phase 1** — [Implementation and evidence](https://github.com/persisharma/aadhyatma/pull/870). The Chennai fixture spans the Moon, Lagna and Sun chart origins, nine grahas, a seven-day Gochar outlook and the recorded Saturn boundary. The iOS walkthrough reached the Sun counter and Surya Ashtakam and returned from Daan Punya. Chandra house 3 → Mars transit → practice → Back restored the house and overlay. Android retained the saved child profile and withheld practice on both Gochar and its transit sheet. The 288-case browser run includes responsive chart and graha checks. The reader retry failure reproduced on the baseline. Its revised test checks that a chapter list can open during storage retries without entering a reader or overwriting progress. The full Jest suite passes. Keep the release checks above open until verified.

- **2026-12-18 · 2.1 calculation PASS** — [Sripati evidence and reproducible tests](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md#sripati-bhav-chalit--18-december-2026). All 1,350 placements match the independent reference. D1, dignity, Dasha and the natal report stay unchanged. The prior iOS smoke had stale period dates. Corrected both IST expectations and kept the rerun pending. Next for 2.1a is design approval. Phase 1 acceptance and release checks remain open.

- **2026-12-18 · 2.2 calculation checkpoint `105981768`** — PASS both projections on 150 Swiss charts, 228 exact starts and offset checks. FAIL wider sign comparison on four samples of 3,000 charts each. The fourth sample also reopens 0.7 for D1 Jupiter. The [isolated four-planet trial](../conventions/kundali-divisions.md) resolves that sampled D1 difference but leaves D10 Saturn and Moon disagreements. Next review shared precision, performance and downstream changes. No trial or divisional chart is active in the app.

- **2026-12-18 · 2.1b product review** — [Navigation decision](../conventions/kundali-navigation.md) proposes Lagna, Chandra, Chalit and a fixed All action. A route visit cannot establish which chart someone chose. The preview distinguishes deliberate choices from defaults and links. Production selection data, native usability, design approval and the independent accuracy holds remain open.
