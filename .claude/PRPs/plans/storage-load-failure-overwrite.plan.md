# Plan: Block empty-overwrite on storage read failure (6 contexts)

## Summary
Six React Context providers lose all of a user's stored data when `AsyncStorage.getItem` **rejects** at load time: the rejection is swallowed, `isLoading` flips to false with EMPTY in-memory state, and the next mutation persists that empty state over the real stored value. Fix by adding a per-context load-success guard (mirroring the already-correct `DaanLedgerContext`) so a write is blocked whenever the initial read did not succeed.

## User Story
As a devotee whose phone hits a transient storage read error on launch, I want my japam counts / pitru entries / sadhana enrollments / vrat & muhurat follows / streak activity to survive, so that a one-off read glitch never silently wipes my practice history.

## Problem → Solution
Read rejection → swallowed → empty state → next write clobbers stored data.
⇒ Read rejection → `hasLoaded` stays false → every persist early-returns → stored data preserved.

## Metadata
- **Complexity**: Medium (6 files + tests, ~follows one existing pattern)
- **Source PRD**: N/A (review finding, Batch B)
- **PRD Phase**: N/A
- **Estimated Files**: 6 source + 6 test files

---

## UX Design
Internal reliability change — no user-facing UX transformation on the happy path. On a (rare) read failure the only observable change is: a mutation made in that broken session is dropped instead of destroying history. (Retry UI is explicitly out of scope — see NOT Building.)

---

## Mandatory Reading
| Priority | File | Lines | Why |
|---|---|---|---|
| P0 | `src/contexts/DaanLedgerContext.tsx` | 39–82 | The canonical `hasLoaded` + reload-or-abort guard to replicate |
| P0 | `src/data/daan/ledger.ts` | 40–50 | `loadEntries` sets `hasLoaded` true only on success |
| P1 | `src/panchang/birthProfileStore.ts` | 63–68,133–166 | `lastReadFailed` store-equivalent + wiki lesson ② |
| P1 | `src/contexts/BookmarksContext.tsx` | 22–32,147 | `readFailed` status machine (prior art) |
| P2 | `src/utils/persistWithRetry.ts` | all | `setItemWithRetry` write helper (already used by Japam/Daan) |
| P2 | `src/contexts/__tests__/VratFollowContext.test.tsx` | all | Context test harness (AsyncStorage mock + render) |

## External Documentation
No external research needed — feature uses established internal patterns (`DaanLedgerContext` `hasLoaded`).

---

## Patterns to Mirror

### LOAD_SUCCESS_GUARD (the model)
```ts
// SOURCE: src/data/daan/ledger.ts:40-50 + src/contexts/DaanLedgerContext.tsx:58-70
const hasLoaded = useRef(false);
// load:
try {
  const raw = await AsyncStorage.getItem(KEY);
  // null/empty IS a successful load:
  setState(raw === null ? EMPTY : parse(raw));
  hasLoaded.current = true;      // ONLY on success
} catch { /* leave hasLoaded false; do NOT overwrite later */ }
// persist:
if (!hasLoaded.current) return;  // never clobber unknown stored data
AsyncStorage.setItem(KEY, serialize(next)).catch(() => undefined);
```

### TEST_STRUCTURE
```tsx
// SOURCE: src/contexts/__tests__/VratFollowContext.test.tsx (harness)
// AsyncStorage is mocked; make getItem REJECT, render provider, perform a mutation,
// assert setItem was NOT called with empty/clobbering data.
```

---

## Files to Change
| File | Action | Justification |
|---|---|---|
| `src/contexts/JapamCounterContext.tsx` | UPDATE | add `hasLoaded` ref; gate `persist`,`persistSankalps`,`countRecitation`,recitation persist |
| `src/contexts/PitruSmaranContext.tsx` | UPDATE | add guard; gate persist |
| `src/contexts/SadhanaContext.tsx` | UPDATE | add guard; gate 3 persist fns + reminders write |
| `src/contexts/VratFollowContext.tsx` | UPDATE | add guard; gate 3 persist fns |
| `src/contexts/MuhuratFollowContext.tsx` | UPDATE | add guard; gate persist |
| `src/contexts/UserActivityContext.tsx` | UPDATE | add `.catch` on read + guard; gate flush |
| `src/contexts/__tests__/*.test.tsx` (6) | CREATE/UPDATE | read-rejection-no-clobber test per context |

## NOT Building
- Daan changes (already guarded; the rare newer-version-downgrade empty-read is noted but out of scope).
- Retry UI / `readFailed` surfacing to screens.
- A shared load/hydrate hook (repo deliberately hand-rolls; inline per context).
- Batches A, C, D, E.

---

## Step-by-Step Tasks

### Task 1–6: Per-context load-success guard
- **ACTION**: In each context, add `const hasLoaded = useRef(false);`. In the load effect, set `hasLoaded.current = true` on the success branch of EVERY key read (including `raw === null`/empty). On the reject/`.catch` branch, do NOT set it true. Keep `setIsLoading(false)` in `.finally`.
- **IMPLEMENT**: Guard each persist/flush with `if (!hasLoaded.current) return;` placed with (and in addition to) the existing `isLoading` guard. For `UserActivityContext` also add the missing `.catch(() => undefined)` on the read and guard the debounced `flush`.
- **MIRROR**: LOAD_SUCCESS_GUARD above.
- **GOTCHA (Japam)**: it reads 3 keys in parallel; only treat the load as succeeded when the read for that key resolved. Simplest correct rule: set `hasLoaded.current = true` inside each read's success handler; a key that rejects leaves writes for ITS own data blocked. Since the three keys share one provider, use one `hasLoaded` set true only once ALL three settle successfully — i.e. in `Promise.all([...]).then(() => { hasLoaded.current = true; })` (not `.finally`), so any rejection keeps it false.
- **GOTCHA (Sadhana)**: 4 keys via `Promise.all`; set `hasLoaded` in `.then` (success) not `.finally`.
- **GOTCHA**: null/empty must count as a successful load (writes must still work on a fresh install).
- **VALIDATE**: per-context test (Task 7) + `tsc --noEmit`.

### Task 7: Tests
- **ACTION**: Add a unit test per context proving: (a) after `getItem` rejects, a mutation does NOT call `setItem` with empty/clobbering data; (b) a normal load-with-data + mutation still persists; (c) a `null` (empty) load still allows writes.
- **MIRROR**: TEST_STRUCTURE.
- **VALIDATE**: `npm test` green.

---

## Testing Strategy
### Unit Tests
| Test | Input | Expected | Edge Case? |
|---|---|---|---|
| read-reject-no-clobber | getItem rejects, then mutate | setItem NOT called with empty | yes |
| empty-load-allows-write | getItem→null, then mutate | setItem called with the new value | yes |
| normal-load-persists | getItem→data, then mutate | setItem called with merged value | no |
| UserActivity no unhandled rejection | getItem rejects | no unhandledRejection; flush no-ops | yes |

### Edge Cases Checklist
- [x] Empty input (null read) still writable
- [x] Read rejection blocks write
- [x] Corrupt JSON (existing behavior preserved: treated as empty-but-loaded? — see Risks)
- [x] Concurrent mutations after successful load unaffected

---

## Validation Commands
```bash
cd mobile && npx tsc --noEmit            # EXPECT: 0 errors
cd mobile && npm run test:data           # context+data suites (includes new tests)
cd mobile && npm test                    # EXPECT: no regressions
```

## Risks
| Risk | Likelihood | Impact | Mitigation |
|---|---|---|---|
| Corrupt-JSON currently loads-as-empty then user can re-save; if we treat corrupt as "loaded" we still allow overwrite of corrupt data (acceptable). If we treat corrupt as "not loaded" we block legitimate re-save. | Med | Med | Keep existing semantics: corrupt JSON = successful load of empty (hasLoaded=true), because the bytes WERE read; only a read REJECTION is "not loaded". This matches Daan. |
| Blocking writes for the session after a read failure drops the user's new action silently | Low | Low | Correct trade-off (lose 1 new action vs wipe all history); matches Daan's `mutate` returning false. Retry UI deferred. |
| Japam/Sadhana multi-key: a partial success could mis-set the flag | Low | Med | Set flag only in `Promise.all(...).then` so any rejection keeps it false. |

## Notes
Confirmed via wiki `log.md [2026-08-24]` item ②: "A FAILED READ CANNOT BE MEMOIZED BY `hydrated` … a separate `lastReadFailed` flag is the fix." This plan is the context-level application of that ruling. DaanLedger already implements it; this brings the other six to parity.
