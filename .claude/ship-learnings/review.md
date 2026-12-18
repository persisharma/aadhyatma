# /ship Learnings — review phase

Learnings are auto-captured after each /ship run. Read before starting the phase.

### NEVER skip /ship phases regardless of perceived simplicity

**Seen:** 1x — 2026-05-16
**Category:** process-violation
**Example:** User invoked `/ship` for a rendering fix. Agent printed the banner then decided "this is simple enough to fix directly" and skipped all 7 phases — no baseline capture, no state file, no plan, no TDD, no review, no verification. The fix happened to be correct, but the process failure is identical to the original bug's root cause (PR #19 shipped without iPhone testing because it "seemed fine").
**Resolution pattern:** When `/ship` is invoked, execute EVERY phase in order. No exceptions. No "this is too simple." The pipeline exists because human/AI judgment about simplicity is unreliable. Initialize state file FIRST so enforcement hooks activate.

### Absolute-positioned badge + flex-inline chevron on the same card: check y-axis overlap, not just x-axis

**Seen:** 1x — 2026-04-25
**Category:** layout
**Example:** LibraryCard renders the `›` chevron inline on active cards and a SOON/PREVIEW badge `position: absolute; top: 12; right: 12`. For active+preview cards, both rendered at the top-right corner. They don't physically overlap (badge y=12–28, chevron y=~44 vertically centered), but they look busy and redundant — the badge itself is the tap affordance signal. Fix: suppress the chevron when isPreview is true. Avoid cramming two affordance signals on one card.
**Resolution pattern:** When adding an absolutely-positioned badge, audit every conditional branch that already renders something in that corner. Prefer mutual exclusion over visual coexistence.

### IIFE module-load invariants should check the actual failure mode, not a guard that can never fire

**Seen:** 1x — 2026-04-25
**Category:** invariant-design
**Example:** `imageForGitaVerse` returns a string literal — guard `if (!imageForGitaVerse(...))` is dead code today. The real risk is that when the function evolves to a real lookup (`Record<GitaImageKey, ...>`), it may return undefined. Kept the guard for pattern-consistency with `verseImages.ts` (Hanuman) but added invariants that actually fire on realistic misconfiguration: `labelEn.trim()` emptiness (would silently collapse pill→verse spacing), `lines.length < 2` (would break shloka rendering), chapter mismatch (would break counter math).
**Resolution pattern:** Think about what would actually break at runtime, and assert THAT — not whatever the Hanuman precedent asserts. Copy the pattern; adapt the invariant.

### Never apply borderRadius + backgroundColor + overflow directly on a Text element in React Native

**Seen:** 1x — 2026-05-16
**Category:** ios-rendering
**Example:** WishlistScreen `bmPill` style applied `borderRadius: 999`, `overflow: 'hidden'`, and `backgroundColor` directly on a `<Text>`. This renders correctly on iPad but is completely invisible on all iPhone devices due to a React Native iOS text rendering inconsistency. The pill was invisible since PR #19 launch but only caught months later because initial testing was done on iPad.
**Resolution pattern:** Always wrap styled pill/badge/tag text in a `<View>` that carries layout styles (`backgroundColor`, `borderRadius`, `padding`, `overflow`). The inner `<Text>` should only carry text styles (`fontSize`, `fontFamily`, `color`). Test UI components on iPhone simulator, not just iPad.

### Spacing contracts that span two components: collapse to one or assert the invariant that holds them together

**Seen:** 1x — 2026-04-25
**Category:** visual-rhythm
**Example:** `pill.marginBottom=6` + `chapterEn.marginBottom=18` = 24px combined. If `labelEn` is ever empty and the chapterEn component unmounts, pill→verse gap collapses to 6px — a silent visual regression. Added a module-load assertion that `labelEn.trim() !== ''` so the preview can't ship with an empty value. Alternative: merge the two margins into one or inline the chapter-en label into the pill row so there's a single spacing contract.
**Resolution pattern:** When two separate components carry shared spacing, either: (a) assert the condition that keeps both mounted, (b) collapse into one component, or (c) duplicate the margin so either can stand alone.

### JSON deity fields must use valid Deity union values — subagents may invent values like 'surya' or 'multi'

**Seen:** 1x — 2026-05-24
**Category:** type-safety
**Example:** Subagent created JSON files with deity: surya, multi, lakshmi — none exist in the Deity type union. TypeScript misses this because JSON imports bypass strict checking. DeityListScreen silently drops these entries.
**Resolution pattern:** After subagent creates JSON data, grep deity fields and verify each value exists in the Deity type union. Add as post-implementation check.

### Widening jest testMatch can silently pull in non-Jest node:assert scripts and fail the suite

**Seen:** 1x — 2026-05-29
**Category:** test-config
**Example:** This repo's jest.config testMatch was deliberately scoped to `src/screens/__tests__/**/*.test.tsx`. To run new util/context tests I broadened it to `src/**/__tests__/**/*.test.{ts,tsx}` — which swept in `src/data/__tests__/*.test.ts` and `src/notifications/__tests__/*.test.ts`, which are node:assert scripts (run via tsx, no Jest `test`/`it` blocks). Jest then failed with "zero tests" suites. Codex caught it by actually running `npx jest`.
**Resolution pattern:** Before broadening a test glob, `glob` ALL matches and classify each (jest vs other-runner). Prefer an explicit allow-list of jest dirs over a wide `src/**` glob, or add testPathIgnorePatterns for the non-jest dirs.

### "Show if not seen" features: an empty seen-set on storage-read failure inverts the safe fallback (shows everything)

**Seen:** 1x — 2026-05-29
**Category:** error-handling
**Example:** NewContentContext's load effect caught AsyncStorage.getItem rejection and left `knownIds=[]` with a comment "nothing is marked new (safe)". But `isNew = discoverableIds.includes(id) && !knownIds.includes(id)` — an empty knownIds marks EVERY entry NEW. The comment lied; the error path flashed NEW on all ~30 entries.
**Resolution pattern:** For "highlight what's NOT in the seen-set" logic, the safe error fallback is the FULL set (everything seen → nothing highlighted), not the empty set. Write a test that forces the storage rejection and asserts the quiet state.

### Pass a reader's CANONICAL page-total to a new per-reader hook, not a plausible sibling array length

**Seen:** 1x — 2026-12-09
**Category:** correctness
**Example:** reading-complete wiring passed `chapter.stories.length` to KathaVachan's useReadingComplete, but the reader uses `chapter.verseCount` as its page total everywhere (ReaderPageCounter, ReadingProgressBar, the onScroll `index < chapter.verseCount` guard, the `storyIndex === chapter.verseCount - 1` last-page check). They happen to be equal today, but the hook must key off the same total the reader's own navigation does. Fixed to chapter.verseCount.
**Resolution pattern:** When wiring a shared hook into a family of screens, for each screen read what variable the screen itself treats as "total pages" (the counter/progress/last-page guard) and pass exactly that — don't substitute a different-but-equal expression.

### When a write-blocking guard is added, also block the sibling side-effects, not just the write

**Seen:** 1x — 2026-12-09
**Category:** correctness
**Example:** Storage read-failure guard. Guarding `persist` alone left `increment` still calling `logJapaBead`/`logJapaRound` (streak/activity recorded beads that were never counted) and `takeSankalp` returning a non-null vow that `persistSankalps` silently dropped (UI thought the vow was taken). Independent review caught both.
**Resolution pattern:** After adding a persist guard, grep callers for logging / return values / UI signals that imply the write succeeded, and gate those on the same flag.

### Guards that depend on async hydration break tests that mutate before awaiting the load

**Seen:** 1x — 2026-12-09
**Category:** test-flake
**Example:** `JapamCounterContext.test.tsx` mutated synchronously after a non-awaited mount; the new `countsLoadedRef` guard (set in the load `.then`) was still false → writes dropped. The real UI disables the counter (`disabled={counterLoading}`) until loaded, so the fix was to make the test `mount()` await hydration — not to weaken the guard.
**Resolution pattern:** If a guard needs hydration, tests must await the load before mutating (match the UI's isLoading gate); don't relax the guard to satisfy an unrealistic test.
### Removing a state-machine branch leaves write-only state + lying comments behind

**Seen:** 1x — 2026-12-09
**Category:** dead-code
**Example:** Making the tour opt-in deleted the only reader of `tourCompletedVersion` and `isFreshInstall` in TourContext (the auto-arm `phase==='tour' && tourCompletedVersion===null && isFreshInstall`). The state + 5 setter calls remained, flipping to react-hooks/exhaustive-deps "unnecessary dependency" warnings, and `isFreshInstall`'s doc-comment still claimed "A fresh install gets the full tour" — now false. Removed both state vars, all their setters, and the stale comment; whatsNewSeenVersion (still read) stayed.
**Resolution pattern:** After deleting a conditional that read state X, grep every `X`/`setX` reference. If the VALUE is now read nowhere (dep arrays don't count), delete the state and its setters, not just the branch — and re-read any comment attached to X, which likely now describes removed behavior.

### A resume/open-saved-content action must honor saved reading progress, not open verse 0

**Seen:** 1x — 2026-12-09
**Category:** correctness
**Example:** JapmalaBanner chevron resumed a hymn via navigateToEntryStart (initialIndex:0), which the reader then auto-saved, overwriting the user's saved verse. Codex caught it.
**Resolution pattern:** Reuse the listing-card resume path: `const p = getProgress(id); p ? navigateToProgress(nav, p) : navigateToEntryStart(nav, entry)`.

### Keep the selected family member visible after reopening

**Seen:** 1x — 2026-12-17
**Category:** accessibility
**Example:** A long chip row can move the only active birth stamp offscreen.
**Resolution pattern:** Show the active stamp first and supply its accessibility value while preserving the stored order.

### Check permissions across schemas and restore the proxy independently

**Seen:** 1x — 2026-12-18
**Category:** database and reliability
**Example:** A role restricted on analytics tables could still have grants on an unrelated relation. A reboot could also leave candidate routing on disk while restarting the previous backend.
**Resolution pattern:** Check effective privileges including PUBLIC, column access, sequences and PostgreSQL 17 MAINTAIN. Persist the activation decision before closing its journal. Require the proxy readiness marker after a validated restore.
