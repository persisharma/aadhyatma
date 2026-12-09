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
