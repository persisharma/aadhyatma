# /ship Learnings — test phase

Learnings are auto-captured after each /ship run. Read before starting the phase.

### Clean test pass on first run validates TDD approach

**Seen:** 1x — 2026-05-24
**Category:** process-success
**Example:** Sanskar smoke test passed on first Phase 4A run. Test pattern copied from BajrangBaan worked perfectly.
**Resolution pattern:** For new reader screens, copy existing smoke test pattern. Only change: module import, route params, assertion text.

### A shared widget added to multiple components needs a test PER component — one integration test silently leaves siblings at 0%

**Seen:** 1x — 2026-05-29
**Category:** coverage-gap
**Example:** The NEW badge was added to BOTH LibraryCard and CategoryCard. I wrote a LibraryCard+provider integration test, ran per-file coverage, and CategoryCard showed 0% (no test rendered it) — its badge branch + " New." label were entirely unverified, despite the aggregate being >80%. Added a pure-props CategoryCard test → 100%.
**Resolution pattern:** When one feature touches N components, write a focused render test for EACH. Always check PER-FILE coverage (`--collectCoverageFrom` the changed files), not just the aggregate — the aggregate hides a 0% sibling.

### Run the real jest suite in Phase 4A before trusting tsc-only "GREEN" — and the regression diff confirmed zero new failures

**Seen:** 1x — 2026-05-29
**Category:** process-success
**Example:** Phase 2 used `tsc --noEmit` as the GREEN proxy (jest gate-blocked). Phase 4A jest run: 27/27 pass across 7 suites, baseline was 3 → zero regressions. The async-provider tests (act + microtask flush ×5) and stateful AsyncStorage mock worked first try.
**Resolution pattern:** Keep deferring jest to 4A when the gate blocks it, but treat 4A's run as authoritative; write the `.ship-4a-regression-check.json` verdict from the real diff, not the tsc proxy.


### `npm test` here is a composite &&-chain; reaching the last group's summary proves the earlier groups passed

**Seen:** 1x — 2026-12-09
**Category:** test-flake
**Example:** mobile `npm test` = typecheck && test:widgets && test:readers && test:engine && test:data && test:ask. A plain `| tail` shows only the final (ask) group's 49 tests, which looks alarming vs the 5403 baseline. The && chain means the final group running at all proves every prior group passed; confirm with the overall exit code (0) and grep each group's `fail 0`.
**Resolution pattern:** For composite test scripts, capture full output to a file, grep all pass/fail tallies, and trust the process exit code — don't judge from the tail of one group. The ask engine also prints `✗ …` near-miss DIAGNOSTICS inside passing tests; those are not failures (group still reports fail 0).

### Guard changes ripple into any test that mutates a context without hydrating

**Seen:** 1x — 2026-12-09
**Category:** test-flake
**Example:** Adding `hasLoaded`/`countsLoadedRef` guards broke 6 existing JapamCounterContext tests that called `increment` after a synchronous, non-awaited mount. Fix was to hydrate in the test harness (await the load), matching the real screen's `disabled={counterLoading}` gate.
**Resolution pattern:** After adding a hydration-dependent guard, run the whole affected suite (`./node_modules/.bin/jest src/contexts`), expect timing failures in pre-existing tests, and fix them by awaiting hydration — not by weakening the guard.
### Opt-in behavior change breaks the integration test that drove the old handoff — not just the unit tests

**Seen:** 1x — 2026-12-09
**Category:** test-coverage
**Example:** Making the tour opt-in was unit-covered (TourContext/tourContent), but the full regression surfaced QuietCompanion.integration.test.tsx: 10 tests whose shared `finishTour()` helper asserted `shouldShowFirstLaunchTour === true` right after setup and then called `markTourCompleted()`. That is exactly the retired setup->tour handoff. Fixed by renaming the helper to `landOnContent()` and asserting the opt-in terminal state (no tour, no setup, no What's New) — and updating 3 test titles that still said "hands off to tour".
**Resolution pattern:** After a behavior change, grep the integration/*.test for the old behavior's vocabulary (here "tour", "handsOff", "markTourCompleted") in addition to running the unit tests. A shared helper is the highest-leverage fix — one rewrite cleared all 10.

### Heavy RN integration suites flake on timeout under full jest parallelism; re-run isolated before calling a regression

**Seen:** 1x — 2026-12-09
**Category:** test-flake
**Example:** The first two full runs reported 6 then 12 failed suites (a shifting set: Daan/Darshan/Jyotish/Namkaran/JapamCounter/ClockTimePicker...), none touching the changed code. All passed in `--runInBand` isolation and the full suite passed clean at `--maxWorkers=50%`. The varying count + unrelated spread + long per-suite times (12-37s) is the parallel-resource-contention signature on this machine (cf. Metro OOM memories).
**Resolution pattern:** Treat a full-parallel failure set as suspect until reproduced. Re-run the failing suites with `--runInBand`; the real regressions reproduce, the flakes don't. For the authoritative verdict run the whole suite at `--maxWorkers=50%`.

### Load regional data in Vite component checks

**Seen:** 1x — 2026-12-17
**Category:** config
**Example:** The Kundali preview reached English and Hindi, then stalled at the first regional resource loaded with require.
**Resolution pattern:** Adapt lazy Metro imports to ESM in the browser harness. Exclude generated HTML from the watcher and report page errors.

### Reproduce the interrupted activation at the actual failure point

**Seen:** 1x — 2026-12-18
**Category:** integration
**Example:** A reboot test that only swapped the release link left the old Caddyfile in place and missed the risk of serving candidate routing.
**Resolution pattern:** Install the candidate proxy in the fixture before failing validation. Assert that startup is gated and a later recovery restores the old file and starts the stopped proxy.
