# Plan: Rating flywheel — ask on reading-complete, cap over-asking

## Summary
Spend the OS-limited store-review prompts on the real value moment: finishing a reading. Add a `reading-complete` trigger, fire it once on the last page of every reader, cap re-asks (7-day cooldown, max 3 auto-asks), and stop the Android pure-usage ask from firing before the user has done anything.

## User Story
As a reader who just finished a chalisa/chapter, I want to be asked for a rating at that satisfied moment (not cold on launch), so the prompt feels earned and the app's few allowed asks are well spent.

## Problem → Solution
Prompt fires on bookmark/share/routine/mala but never on finishing a reading (the core value moment); re-ask has no ceiling and Android can ask on pure usage. → Add `reading-complete`; cap re-asks; gate Android usage-only path on a completed action.

## Metadata
- **Complexity**: Small–Medium
- **Source**: `.context/ship-plan.md` PR-A (owner decisions 8 Dec)
- **Estimated files**: ~4 source + tests + docs

---

## UX Design
Internal/behavioural change — no new UI. The existing themed sheet (Android) / StoreKit (iOS) is unchanged; only *when* it is allowed to appear changes.

| Touchpoint | Before | After |
|---|---|---|
| Finish a reading | nothing | eligible to ask (once, gated) |
| Re-ask after dismiss | 2 days, uncapped | 7 days, max 3 total |
| Android app open (no action yet) | can ask on 2 opens/2 active days | does NOT ask until a completed action |

---

## Mandatory Reading
| Priority | File | Lines | Why |
|---|---|---|---|
| P0 | `src/data/ratingPrompt.ts` | 34-44, 89-106, 202-254 | trigger union, gates, eligibility + afterAsked |
| P0 | `src/contexts/ratingAsk.ts` | all | `reportRatingAsk` global seam (no native imports) |
| P1 | `src/contexts/RatingPromptContext.tsx` | 219-260, 295-322 | requestAsk, iOS app-engaged suppression, subscribe |
| P1 | `src/screens/ChalisaReaderScreen.tsx` | 82-140, 300-367 | FlatList + currentIndex/total + onViewableItemsChanged |
| P1 | `src/data/__tests__/ratingPrompt.jest.test.ts` | all | pure-logic test patterns to mirror |
| P2 | `src/screens/JapamCounterScreen.tsx` | 311-322 | existing `requestRatingAskRef.current('mala-complete')` call pattern |

## External Documentation
No external research needed — internal patterns only. (Store-prompt OS caps are context, not code: iOS SKStoreReview ~3/yr, Google In-App Review quota — reinforces "spend asks on the value moment".)

---

## Patterns to Mirror

### TRIGGER_UNION  — SOURCE: `src/data/ratingPrompt.ts:34-44`
`RatingAskTrigger` string union + `RATING_ASK_TRIGGERS` array must stay in sync; existing IDs stay stable (stored `asksByTrigger` counts survive upgrades).

### COMPLETED_ACTION  — SOURCE: `src/data/ratingPrompt.ts:220`
`const completedAction = trigger !== undefined && trigger !== 'app-engaged';` — any non-`app-engaged` trigger is a completed action with no usage floor. So `reading-complete` needs only to be added to the union/array.

### REPORT_SEAM  — SOURCE: `src/contexts/ratingAsk.ts:21-27`
`reportRatingAsk(trigger)` fan-outs to subscribers; import it in a reader-side hook with NO RN/native imports (keeps reader unit tests light).

### PURE_LOGIC_TEST  — SOURCE: `src/data/__tests__/ratingPrompt.jest.test.ts`
Pure functions tested with explicit `now`, state objects, deterministic inputs.

---

## Files to Change
| File | Action | Justification |
|---|---|---|
| `src/data/ratingPrompt.ts` | UPDATE | add trigger; REASK 2→7; MAX_ASKS null→3; gate app-engaged usage path |
| `src/hooks/useReadingComplete.ts` | CREATE | shared once-per-open last-page fire via reportRatingAsk |
| reader screens (Chalisa, Gita, Sundarkand, Ramcharitmanas, Aarti, Stotram, Stuti, Ashtakam, Kavacham, Suktam) | UPDATE | call the hook with (currentIndex, total, sourceId) |
| `src/data/__tests__/ratingPrompt.jest.test.ts` | UPDATE | new-trigger eligibility, cap, 7-day cooldown, Android usage-only no-ask |
| `src/hooks/__tests__/useReadingComplete.test.ts` | CREATE | fires once on last page, not before, not twice |
| `design.md` / `RULEBOOK.md` | UPDATE | rating section: new trigger + cap |

## NOT Building
- No new rating UI / copy (so no 4-language work).
- No streak/N-completion trigger (owner: ask on reading-complete, NOT after 3).
- No change to iOS StoreKit path, low-rating 30-day pause, or store-handoff terminal state.
- No change to existing triggers (bookmark/share/routine/mala).
- No analytics backend; `asksByTrigger` learning map stays as-is (gets the new key for free).

---

## Step-by-Step Tasks

### Task 1: Add the trigger (ratingPrompt.ts)
- **ACTION**: Add `'reading-complete'` to the `RatingAskTrigger` union (:34) and `RATING_ASK_TRIGGERS` (:36-44).
- **VALIDATE**: `parseAsksByTrigger` round-trips the new key; typecheck passes.

### Task 2: Cap over-asking (ratingPrompt.ts)
- **ACTION**: `REASK_COOLDOWN_DAYS` 2→7 (:94); `MAX_ASKS` `null`→`3` (:96).
- **GOTCHA**: `:218` already enforces the cap; `timeBasedRatingAskAt` (:203-209) uses REASK constant — the 7-day change flows through automatically.
- **VALIDATE**: after 3 auto-asks, `isEligibleForRatingPrompt` returns false; a dismissed ask is re-eligible only after 7 days (or a completed action).

### Task 3: Gate Android usage-only path (ratingPrompt.ts)
- **ACTION**: In `isEligibleForRatingPrompt` final `return` (:229), require a completed action for the first ask: `app-engaged`/usage alone must NOT earn it. Keep: a completed action earns it; existing cooldown-elapsed re-ask path (:225-228) unchanged.
- **GOTCHA**: iOS already suppresses `app-engaged` at `RatingPromptContext.tsx:230`, so this change is effectively Android-only. Don't touch the low-rating branch (:222-224) or handoff guard (:217).
- **VALIDATE**: `{trigger:'app-engaged', appOpens:5, activeDays:5, no prior response}` → false; `{trigger:'reading-complete', ...}` → true.

### Task 4: Shared last-page hook (useReadingComplete.ts)
- **ACTION**: `useReadingComplete(currentIndex: number, total: number, key: string)` — fires `reportRatingAsk('reading-complete')` exactly once when `currentIndex >= total - 1` (total>0). Guard with a ref keyed by `key` so re-entry/re-render doesn't refire; reset the fired-guard when `key` changes (new reading opened).
- **MIRROR**: REPORT_SEAM; no RN/native imports (pure hook over `reportRatingAsk`).
- **GOTCHA**: single-page readers (total===1) — fire on open is acceptable (the user has seen the whole text); keep it once-only.
- **VALIDATE**: unit test — no fire below last page; one fire at last page; no second fire on re-render; refire allowed after key change.

### Task 5: Wire the hook into readers
- **ACTION**: Call `useReadingComplete(currentIndex, total, <sourceId>)` in each reader that paginates: Chalisa, Gita, Sundarkand, Ramcharitmanas, Aarti, Stotram, Stuti, Ashtakam, Kavacham, Suktam.
- **GOTCHA**: readers differ in index naming; use each one's existing `currentIndex`/`total` (ChalisaReader `:84`,`total`). Don't add new state.
- **VALIDATE**: typecheck; existing reader tests still green.

### Task 6: Docs + rule test
- **ACTION**: Update `design.md` rating/engagement section (new trigger + 7-day/max-3 cap + Android gate) and the matching `RULEBOOK.md` rating rule; add the backing assertion in the jest test (RULEBOOK convention).
- **VALIDATE**: doc mirrors code; test asserts the cap/cooldown constants.

---

## Testing Strategy
| Test | Input | Expected | Edge |
|---|---|---|---|
| new trigger eligible | trigger=reading-complete, fresh state | true | — |
| MAX_ASKS cap | askCount=3 | false | boundary |
| 7-day cooldown | dismissed 6d ago, no action | false | boundary |
| 7-day cooldown elapsed | dismissed 7d ago | true | boundary |
| Android usage-only | app-engaged, 5 opens, no response | false | the behaviour change |
| completed action earns | reading-complete, 0 opens | true | no usage floor |
| low-rating pause intact | lowRatedAt 10d ago | false | regression guard |
| hook fires once | index→last | 1 call | not before, not twice |

### Edge Cases Checklist
- [x] total===1 single-page reader
- [x] re-render at last page (no double fire)
- [x] new reading opened (guard resets)
- [x] MAX_ASKS / cooldown boundaries
- [x] low-rating + handoff terminal states preserved

---

## Validation Commands
```bash
cd mobile
npm run typecheck
npx jest src/data/__tests__/ratingPrompt.jest.test.ts src/hooks/__tests__/useReadingComplete.test.ts
npm test   # full regression (baseline: 0 failures)
```
EXPECT: zero type errors, new + existing tests pass, no regressions.

### Manual / sim
- [ ] (if sim available) open a short chalisa, swipe to last page → prompt eligibility logged. Simulator only; NO EAS cloud build.

---

## Acceptance Criteria
- [ ] reading-complete fires once on last page and makes the prompt eligible (no usage floor)
- [ ] 7-day re-ask cooldown; max 3 auto-asks; 1–3★ 30-day pause intact; handoff terminal
- [ ] Android pure-usage (no action) does NOT earn the first ask; a completed action does
- [ ] existing rating + reader tests green; new tests cover all rows above
- [ ] design.md + RULEBOOK updated; no PII; no EAS cloud builds

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Gating app-engaged removes a legit usage-based ask path | Med | Med | It's Android-only (iOS already suppresses); owner wants value-moment asks; covered by tests; reversible one-liner |
| Reader index/total names differ per screen | Med | Low | Use each reader's existing vars; typecheck + per-reader test |
| Double-fire on re-render | Low | Low | ref guard keyed by reading id; unit test |

## Notes
Owner decisions (8 Dec): ask on reading-complete, NOT after 3 completions; keep reopen (`app-engaged`) but gated, not every reopen/update (OS caps anyway); cap re-asks.

---

## Adversarial Review Resolutions (Codex, 9 Dec) — these SUPERSEDE the above where they conflict

1. **P1 — Android usage-gate conflicts with shipped rule/tests/docs → DROP it.** `isEligibleForRatingPrompt` usage path (:229), test :85, RULEBOOK:377 and design.md:3106 all codify "usage OR completed action". Removing change #3 (the Android app-engaged usage gate) keeps PR-A minimal and non-conflicting. "Not every reopen/update" is already satisfied by the 7-day cooldown + MAX_ASKS=3 + the existing iOS app-engaged suppression. **Net: do NOT change the usage path.**
2. **P1 — MAX_ASKS semantics made explicit.** MAX_ASKS=3 is a **lifetime auto-ask cap across all triggers** (matches Apple's ~3/yr norm; an unhappy user who dismisses/low-rates 3× should not be auto-asked again — manual Settings + share paths remain). Document in design.md/RULEBOOK; assert in tests. No slot-reservation (over-engineering for this app).
3. **P1 — Fire only on *progressed* arrival at the last page.** Hook captures the initial index for the visit and fires only when `currentIndex` reaches `total-1` AND `initialIndex < total-1`. So single-page texts (`total===1`), resume-at-end, and deep-link-to-end do NOT fire. (This also fixes the language-toggle remount case in P2-6: a remount at the last page has `initialIndex===last` → no refire.)
4. **P1 — Key by the completion unit, not source alone.** Caller passes `key = sourceId` for flat readers and `key = \`${sourceId}:${chapter}\`` for chaptered (Gita, Sundarkand). Completion = finishing the chapter/section currently in view.
5. **P1 — Inventory ALL paged readers; pass CONTENT index/total, exclude transition cards.** Readers with `NextTransitionItem`/`PrevTransitionItem` (GaneshStotram, GitaSaar, VishnuSahasranama, ValmikiRamayan, etc.) must pass the content verse index/count, NOT the raw FlatList length. Phase 2 enumerates every paged reader and wires each with the correct content index/total; verify the last index is final content, not a boundary card.
6. **P2 — Effect-based, guard-before-report.** Fire from `useEffect` (never during render); set the once-guard ref before calling `reportRatingAsk`. Visit identity = the `key`; the initial-index guard (res. #3) handles remount/refire.
7. **P2 — Keep 4-language + a11y + overlay guards.** No new copy, but the ask now can surface at end-of-reader: verify it still honours `blockedBySurface` (no modal pile-up over immersive reading) and the existing sheet's four-language/accessibility checks.

### Revised change set (what Phase 2 implements)
- A. `ratingPrompt.ts`: add `reading-complete` to union + array; `REASK_COOLDOWN_DAYS` 2→7; `MAX_ASKS` null→3. **(No usage-path change.)**
- B. `src/hooks/useReadingComplete.ts`: effect-based, fires once per visit on *progressed* arrival at last content page, keyed by completion unit.
- C. Wire into every paged content reader with correct content index/total (exclude transition cards).
- D. Tests: new-trigger eligibility, MAX_ASKS=3 lifetime cap, 7-day cooldown, hook progressed-arrival-only + once + no-fire-on-open-at-end/single-page; keep all existing rating tests green (no usage-only test changes needed since that path is unchanged).
- E. design.md + RULEBOOK: add `reading-complete` trigger + 7-day/max-3 cap semantics.
