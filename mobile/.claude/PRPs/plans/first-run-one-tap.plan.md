# Plan: PR-B — One tap to value (first-run)

## Summary
Cut first-run friction so a brand-new user reaches tappable content fast, **without** dropping the location/notification opt-ins. Three code changes + doc/test sync: (1) trim the 26-step forced FeatureTour to a 7-step **opt-in** tour, (2) add in-context "why" copy above the city + reminder permission asks in all 4 languages, (3) stop the launch promo from firing in the first session (land on content instead).

## User Story
As a **new Vedansh user**, I want to reach real content right after choosing my language/city/reminder, so that I'm not walked through a 26-step tour and a promo before I can tap a verse.

## Problem → Solution
Today: setup sheet (4 steps) → 2 native prompts with no reason → **26-step forced coach-mark tour** (several steps re-teach Settings rows setup just configured) → launch promo that can appear first session. → **Proposed:** same setup + opt-ins, each permission ask primed with a one-line reason, land on Home ready to tap, tour reduced to a **7-step opt-in** ("Show me around"), promo suppressed in the first session.

## Metadata
- **Complexity**: Medium
- **Source PRD**: `.context/ship-plan.md` → PR-B
- **PRD Phase**: PR-B (standalone ship)
- **Estimated Files**: ~6 source + 3 test + 2 docs

---

## UX Design

### Before
```
Setup(lang→city→reminder→widgets) → OS prompts (no why)
  → 26-step FORCED tour → launch promo (can fire session 1) → Home
```
### After
```
Setup(lang→city[+why]→reminder[+why]→widgets) → OS prompts (primed)
  → LAND ON HOME (content ready) ; tour = opt-in "Show me around" (7 steps)

```

### Interaction Changes
| Touchpoint | Before | After | Notes |
|---|---|---|---|
| City ask | plain | + reason line "so your Panchang matches your city" | 4 langs; ask unchanged |
| Reminder ask | plain | + reason line "so we can bring you back to your practice" | 4 langs; ask unchanged |
| After setup | auto-launch 26-step tour | land on Home | phase setup→done |
| Tour | 26 forced | 7 opt-in via `resetTour()` | Settings "Show App Tour" already exists |

---

## Mandatory Reading
| Priority | File | Lines | Why |
|---|---|---|---|
| P0 | `src/data/tour/steps.ts` | 44–370 | The 25-step `tourSteps` array to trim to 7; each step self-navigates via `navigateTo` |
| P0 | `src/contexts/TourContext.tsx` | 185–215 | `shouldShowFirstLaunchTour` gate + `resetTour`/`markTourCompleted`; phase machine (`setup`→`tour`→`done`) |
| P0 | `src/components/OnboardingSetupSheet.tsx` | 40–240 | 4 setup steps + the `q(lang, key)` localization table to extend with reason copy |
| P1 | `src/components/launchAskStore.ts` | 1–120 | `reminderDue()` cadence (2/3/7 days by declines) + `LaunchAskRecord` |
| P1 | `src/components/LaunchAskHost.tsx` | all | Host that decides when the promo shows; where to gate first session |
| P1 | `src/components/FeatureTour.tsx` | 38–60 | Self-mounts on `shouldShowFirstLaunchTour`; consumes `tourSteps` |
| P2 | `src/screens/MoreScreen.tsx` | 144 | Existing `resetTour()` entry ("Show App Tour") — the opt-in affordance |
| P2 | `design.md` §47 | — | Tour contract to update |

## External Documentation
No external research needed — feature uses established internal patterns (AsyncStorage store, `q(lang)` localization, `useTour()` context, `useTourTarget` anchors).

---

## Patterns to Mirror

### TOUR_STEP_SHAPE
```ts
// SOURCE: src/data/tour/steps.ts:62-78 — each step is self-contained, self-navigates
{ id: 'tab-bhakti', navigateTo: { name: 'DailyBhaktiTab' }, targetId?: ..., anchor: 'bottom', pointer: 'up', titleHi, titleEn, bodyHi, bodyEn }
```
### LOCALIZATION_TABLE
```ts
// SOURCE: src/components/OnboardingSetupSheet.tsx — q(lang, key) over a per-key {hi,en,gu,kn} table
q(lang, 'cityTitle')  // add 'cityWhy' / 'reminderWhy' keys with all 4 langs
```
### LAUNCH_STORE_RECORD
```ts
// SOURCE: src/components/launchAskStore.ts:4-10,14-26 — reminderDue() reads a persisted record; do NOT invent a new store
reminderDue(record, now): boolean   // gate first session via snapshot (firstDay === today && lastDay === null)
```
### TOUR_GATE
```ts
// SOURCE: src/contexts/TourContext.tsx:187-190
const shouldShowFirstLaunchTour = !isLoading && (replayRequested || (phase === 'tour' && tourCompletedVersion === null && isFreshInstall));
// opt-in: drop the fresh-install auto-arm; keep replayRequested
```
### TEST_STRUCTURE
```ts
// SOURCE: src/data/__tests__/tourContent.jest.test.ts, src/contexts/__tests__/TourContext.test.tsx — pure+behavioural jest
```

---

## Files to Change
| File | Action | Justification |
|---|---|---|
| `src/data/tour/steps.ts` | UPDATE | Trim `tourSteps` to exactly 7 (tab-bhakti, tab-panchang, tab-vrat, vrat-follow, japa, settings, routine) |
| `src/contexts/TourContext.tsx` | UPDATE | Opt-in: drop fresh-install auto-arm of the tour; on setup complete advance phase→done + record tour version so the user lands on Home |
| `src/components/OnboardingSetupSheet.tsx` | UPDATE | Add `cityWhy` + `reminderWhy` reason lines (4 langs) above those two asks |
| `design.md` §47 + onboarding section | UPDATE | Reflect 7-step opt-in tour + reason copy + land-on-content |
| `RULEBOOK.md` | UPDATE (if contract) | If first-run/tour contract is specified there |
| `src/data/__tests__/tourContent.jest.test.ts` | UPDATE | Assert exactly the 7 steps, in order |
| `src/contexts/__tests__/TourContext.test.tsx` | UPDATE | Fresh install no longer auto-shows tour; replay still does; phase→done after setup |
| `src/components/__tests__/OnboardingSetupSheet.test.tsx` | UPDATE | Reason copy present per language on city + reminder steps |

## NOT Building
- NOT removing or deferring any setup step or OS permission ask (language, city, reminder, widgets all stay).
- NOT touching the launch promo at all (owner 9 Dec: leave 'Daily Practice' cadence as-is).
- NOT redesigning the Home header (that's PR-C).
- NOT adding analytics/experiments.

---

## Step-by-Step Tasks

### Task 1: Trim the tour to 7 steps
- **ACTION**: In `src/data/tour/steps.ts`, reduce `tourSteps` to exactly these 7 in order: `tab-bhakti`, `tab-panchang`, `tab-vrat`, `vrat-follow`, `japa`, `settings`, `routine`. Delete the other 18 objects.
- **MIRROR**: TOUR_STEP_SHAPE — leave each kept object byte-identical; only remove siblings.
- **GOTCHA**: Each kept step self-navigates; no kept step depends on a removed step. Keep the `_TabNameCheck` compile guard and `TAB_ORDER`. Verify kept `targetId`s are still registered on their screens via `useTourTarget` (they are, independent of tour length).
- **VALIDATE**: `tourContent` test asserts the 7 ids in order; `tsc` clean.

### Task 2: Make the tour opt-in (land on content) — COLLAPSE the vestigial `tour` phase
- **ACTION**: In `TourContext.tsx`:
  1. `shouldShowFirstLaunchTour` → drop the fresh-install auto-arm; keep ONLY `replayRequested` (`!isLoading && replayRequested`).
  2. `markOnboardingSetupCompleted` → set phase directly to `done` AND record BOTH version markers (`TOUR_COMPLETED_KEY` + `WHATS_NEW_SEEN_KEY` = `APP_TOUR_VERSION`), mirroring `markTourCompleted`'s writes. This is the critical fix: without setting `WHATS_NEW_SEEN_KEY`, a brand-new user lands `phase==='done' && whatsNewSeenVersion===null` → the What's New modal auto-fires (just swapping one forced surface for another).
  3. Phase-load migration (lines ~100-108): collapse saved `phase==='tour'` → `'done'` so EXISTING users mid-`tour` (tourCompletedVersion null) aren't stranded (never tour, never What's New). i.e. in the `nextPhase` computation, `savedPhase === 'tour'` must resolve to `'done'`, not stay `'tour'`.
- **MIRROR**: TOUR_GATE + `markTourCompleted` write set.
- **GOTCHA**: `resetTour` already clears both markers + sets `replayRequested` → the 7-step tour runs, and its terminal `markTourCompleted` re-sets both markers. Keep `isFreshInstall` only if still consumed after removing the auto-arm (grep; remove if dead). The opt-in entry (`resetTour`) already exists in `MoreScreen` as "Show App Tour".
- **VALIDATE**: TourContext test — (a) fresh install after setup: `shouldShowFirstLaunchTour===false`, `shouldShowWhatsNew===false`, phase `done`; (b) saved `phase==='tour'` migrates to `done`; (c) `resetTour()` → `shouldShowFirstLaunchTour===true`.

### Task 3: Reason copy on city + reminder asks
- **ACTION**: In `OnboardingSetupSheet.tsx`, add `cityWhy` and `reminderWhy` keys to the `q()` localization table (hi/en/gu/kn) and render a one-line reason above the city (step 2) and reminder (step 3) controls. Do not touch language/widgets steps or the OS prompts.
- **MIRROR**: LOCALIZATION_TABLE; reuse the existing reason/subtitle text style in the sheet (no bespoke component).
- **GOTCHA**: Must render at Standard + Large text without clipping; 4 languages.
- **VALIDATE**: OnboardingSetupSheet test asserts both reason strings present for each of hi/en/gu/kn.

### Task 4: Docs + RULEBOOK sync
- **ACTION**: Update `design.md` §47 (tour) + the onboarding section to describe the 7-step opt-in tour, the reason copy, and land-on-content. Update `RULEBOOK.md` if it specifies a first-run/tour contract.
- **VALIDATE**: `design-doc-sync` rule satisfied; any rule change has a backing test (RULEBOOK convention).

---

## Testing Strategy
### Unit Tests
| Test | Input | Expected | Edge? |
|---|---|---|---|
| tour step identity | `tourSteps` | ids === the 7 in order; length 7 | — |
| removed steps gone | `tourSteps` | none of the 18 removed ids present | — |
| fresh install opt-in | phase=setup→complete | `shouldShowFirstLaunchTour===false`, phase `done` | ✓ |
| replay still works | `resetTour()` | `shouldShowFirstLaunchTour===true` | — |
| reason copy per lang | hi/en/gu/kn | cityWhy + reminderWhy non-empty, distinct | ✓ |

### Edge Cases Checklist
- [x] Fresh install vs returning user (phase machine)
- [x] Replay tour after opt-out of auto
- [x] All 4 languages for reason copy
- [x] Large text (no clip) — native sim check

---

## Validation Commands
### Static Analysis
```bash
cd mobile && npx tsc --noEmit
```
### Unit Tests (affected)
```bash
cd mobile && npx jest tour OnboardingSetupSheet TourContext
```
### Full Suite
```bash
cd mobile && npx jest
```
EXPECT: no regressions vs 5462-pass baseline.
### Native (Phase 5C)
- iOS simulator: fresh install → setup → land on Home (no forced tour); Settings "Show App Tour" runs the 7 steps; city/reminder show reason copy. Verify via on-device state + screenshots (hi + en), Standard + Large.

---

## Acceptance Criteria
- [ ] `tourSteps` = exactly the 7 named ids, in order; 18 removed; kept anchors resolve.
- [ ] Fresh install lands on Home (no auto tour); `resetTour` runs the 7-step tour.
- [ ] Both permission asks still appear; city + reminder show reason copy in hi/en/gu/kn; language + widgets untouched.
- [ ] 4 langs, Standard + Large, iOS + Android; tests green; coverage ≥ baseline.
- [ ] design.md §47 + onboarding updated; RULEBOOK synced if contract.

## Completion Checklist
- [ ] Follows existing patterns (tour step shape, q() table, launch store)
- [ ] No bespoke look-alike components
- [ ] No PII, no secrets, no EAS cloud builds (sim only)
- [ ] design-doc-sync satisfied

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Opt-in makes the tour undiscoverable | Med | Med | Keep Settings "Show App Tour"; owner decides on a Home "Show me around" chip |
| Phase machine change breaks What's New gating | Med | High | Preserve `markTourCompleted` "records version seen"; TourContext test covers fresh-user What's New |
| Removed tour steps strand an anchor | Low | Low | Each step self-navigates; verified via steps.ts `navigateTo` audit |

## Notes
- **DECISIONS LOCKED (owner, 9 Dec, Phase-1 gate):** (a) tour = **opt-in** (no forced tour); (b) entry = **Settings only** (reuse existing `resetTour` "Show App Tour"); (c) launch promo = **leave unchanged** (do not suppress).
- Owner decision source: memory `prd-b-firstrun-decisions`, before/after mock `.context/prototypes/first-run/before-after.html`.
