# Plan: UX and usability resolution (audit of 9 December 2026)

## Summary

The 9 December audit found 28 improvements: 19 product-usability items (U1–U19) and 9 UI/UX items (X1–X9). This plan groups them into 25 workstreams, one pull request each, in four waves. It records what must be decided first, which open PRs each workstream depends on, and the checklist every PR has to pass.

Nothing here is implemented yet. Every finding came from reading code at `b00b298` (main, 9 December), not from a device run, so each workstream starts by reproducing its defect.

## Metadata

- **Audited at**: `b00b29897` (main, 9 December)
- **Work starts from**: `cd90c58` (main, 10 December). #810, #808, #807, #806, #805, #802 and #798 have merged since the audit, which settles Q1 and Q2 and unblocks W5–W25. #811 and #812 reworked the Library listings, so W1, W7 and W8 re-check `ReadingLibraryScreen` first.
- **Execution**: one session per wave, each on its own branch, then one integration and adversarial review pass.
- **Open PRs checked**: #810, #808, #807, #806, #805, #802, #798, #564, #553, #411, #398, #81, #73
- **Rules applied**: `docs/engineering/vedansh-build-checklist.md` (U1–U12, C1–C10), RULEBOOK §0, §0.1, §0.3, §0.5
- **Size key**: S = one screen or helper; M = several screens or a shared component; L = data shape, many screens, or outside review
- **Release**: no OTA, build or version bump is part of this plan (RULEBOOK §0.3). Each needs its own explicit request.

---

## 1. Decisions needed before work starts

| ID | Decision | Recommendation | Blocks |
| --- | --- | --- | --- |
| Q1 | Merge order with #810 (Telugu and Marathi). It widens `pick()` to six languages, so a new four-language string written on today's main fails typecheck once #810 merges. It also edits files in 23 of the 25 workstreams (all but W2 and W22). | Merge #810 first, then branch everything from the new main. If it cannot land soon, start only W1–W4. They add no strings, though W1, W3 and W4 edit files #810 also edits, so expect a small rebase. | W5–W25 |
| Q2 | #806 and #802 both rewrite `JapamCounterContext` for the same defect. One has to supersede the other. | Pick one before any Japam work. | W15; the resume part of W6 |
| Q3 | Who runs native checks. A cloud session can run typecheck, lint, Jest, the `tsx` suites and YAML parsing. It cannot run a simulator, so Maestro flows, visual checks, TalkBack/VoiceOver, Android Back and screen-timeout checks stay PENDING. | Name who runs them and when. Until then every UI PR stays draft, as the build checklist requires. | Readiness of every PR |
| Q4 | One name for saved verses. Today it is "संग्रह / Wishlist", "Saved Verses" and "विशलिस्ट". | "संग्रह / Saved verses". | W8 |
| Q5 | Stale NEW badges: remove, or clear on first visit. | Remove. The code comments say "for one release". | W4 |
| Q6 | Which Jyotish tools work without a birth time. | Allow saving a person without a time. Open the date-only tools. Label Lagna-dependent tools "needs birth time". Needs the jyotishi review the Kundali work already uses. | W22 |
| Q7 | Pitru Smaran month convention for amanta families. | Confirm with a domain reviewer before any code change. Saved entries must never move. | W24 |
| Q8 | Who reviews the copy that explains Panchang terms (RULEBOOK §9, §11). | Owner or editorial reviewer signs off the text before it ships. | W23 |
| Q9 | Settings reach: a gear on every tab root, and a City row in Settings. | Add both. Keep the tour anchors that #807 uses. | W25 |
| Q10 | Japam alarm exists for 3 mantras only, deliberate since #777. | Keep, but say why the button is absent and fix the design.md §35 drift. | W15 |

---

## 2. Dependencies on open PRs

| PR | State | Effect on this plan |
| --- | --- | --- |
| #810 | ready, 233 files | See Q1. Land first. |
| #806, #802 | draft | Own `JapamCounterContext`, `JapamCounterScreen`, `SadhanaContext`. W15 and the "resume a set-aside sankalp" part of W6 wait for them. |
| #808 | ready | Owns the Katha Vachan, Bhagavat Saptah and Gita Saar readers, and adds a policy test for outbound links. W13 follows it. The maps link in W20 must pass that policy. |
| #807 | ready | Owns tour steps and anchors. W25 must keep `settingsButton`, `languageRow` and `readingSizeRow`. |
| #805 | ready | Owns the reminder schedulers. W12 only reads their state; rebase after it. |
| #398 | ready | Touches `entryRoutes.ts`, `searchIndex.ts`, `HomeStackNavigator`. W1 and W7 conflict textually. Its Upanishad reader joins the W1 and W13 reader checks once merged. |
| #564 | draft, idle since 8 Nov | Touches `PanchangScreen`, `ObservanceDetailScreen`. W11, W20, W23 conflict textually. |
| #411 | draft, idle since 8 Nov | Touches `MoreScreen`, `MoreStackNavigator`. W4, W8, W25 conflict textually. Its registry test scans every `@vedansh` storage key, so any new key added here must be registered when it lands. |
| #798, #553, #81, #73 | — | No overlap. |

Every PR also edits `design.md` and `wiki/log.md`. Both are append-mostly; resolve by keeping both sides.

---

## 3. Checklist every PR must pass

Copy this into the PR body. Mark each line PASS, FAIL, PENDING or N/A with evidence.

- [ ] Branched from current main; open PRs re-checked for overlap (U1, U11)
- [ ] Defect reproduced; affected routes, states and acceptance criteria written before editing (U2)
- [ ] Regression test fails before the fix and passes after (U9)
- [ ] `npm test` in `mobile/` green: typecheck, widgets, three reader shards, engine, data, ask
- [ ] `npm run lint` reports 0 errors
- [ ] Maestro flow added or updated for the changed surface, and the YAML parses (RULEBOOK §0)
- [ ] Maestro flow run on a simulator or emulator, otherwise PENDING (Q3)
- [ ] Hindi, English, Gujarati, Kannada (plus Marathi, Telugu after #810) at Standard and Large, compact width, enlarged system text (U4)
- [ ] Every entry route, Back, and fresh and saved states walked (U5)
- [ ] Loading, error, cancel, background and cold restart checked where relevant (U6)
- [ ] Sibling screens checked for the same defect (U8)
- [ ] Startup budget tests still pass; saved data and IDs unchanged (U10)
- [ ] Freeze and ANR review recorded (U10.1)
- [ ] `design.md` section updated; RULEBOOK updated if the contract changed; wiki page and log updated (RULEBOOK §0.1)
- [ ] Committed and pushed early; PR stays draft while any required check is PENDING (U12)
- [ ] Completion report filled in (build checklist Part C)
- [ ] No OTA, build or version bump (RULEBOOK §0.3)

---

## 4. Workstreams

Paths are under `mobile/src/` unless shown otherwise.

### Wave 1 — small, high impact

**W1. Reading position is kept on every entry point** — U1, U6 · S–M
- Change: one shared open-with-resume path for Home featured tiles, Search title hits, Library search and Today's recommendations. A finished text opens from the start.
- Files: `components/home/FeaturedReadings.tsx`, `navigation/entryRoutes.ts`, `screens/SearchScreen.tsx`, `screens/ReadingLibraryScreen.tsx`, `components/TodayRecommendationsRow.tsx`, `screens/CategoryListScreen.tsx` and its three sibling lists, `components/ResumeReadingSheet.tsx`
- Accept: with a saved place deep in Valmiki Ramayan, none of those doors changes the saved place unless a page is turned. After the last verse, the primary action starts from the beginning.
- Guard: do not bump `updatedAt` or auto-clear progress; routine and sankalp completion derive from it (design.md §49).
- Tests: `FeaturedReadings.test.tsx`, `entryRoutes.test.ts`, new progress regression; flows `resume-reading-smoke`, `home-featured-readings`, `search-smoke`
- Docs: design.md §18, §36, §40; `wiki/subsystems/readers.md` · Checks: C1, C7

**W2. Read-aloud keeps the screen awake** — U2 · S
- Change: hold keep-awake while speech is playing; release on pause, stop, end, blur and background.
- Files: `contexts/ReadAloudContext.tsx` or `screens/_useReaderReadAloud.ts`
- Accept: a full Hanuman Chalisa is read aloud with a 30-second display timeout and no touches. The phone locks normally once speech stops.
- Tests: `readerReadAloud.test.tsx`; flow `read-aloud-smoke`; device check on both platforms
- Docs: design.md §56; `wiki/subsystems/audio.md` · Checks: C8, U10.1

**W3. Android Back closes Now Playing** — U3 · S
- Files: `screens/audio/NowPlayingScreen.tsx`
- Accept: with Now Playing open, Back closes it and the screen underneath is unchanged.
- Tests: Jest with a `BackHandler` mock; flow `bhajan-audio-smoke`; Android device check
- Docs: design.md §34 · Checks: C8, C9

**W4. Retire stale NEW badges** — X2 · S · Q5
- Files: `screens/HomeScreen.tsx` (lines 139, 152, 175), `screens/MoreScreen.tsx` (lines 447, 458, 521 and their accessibility labels)
- Accept: no permanent NEW on Kundali, Muhurat, Daan tiles or the Vastu, Daan, Widgets rows. Real new-content badges still work.
- Tests: Home and More screen tests; flows `new-content-badge-home-smoke`, `more-smoke`
- Docs: design.md §18, §19, §37, §44

**W5. Birth and family forms** — X1, X4, U12b, U5c, U15c · M · after #810
- Change: validators return codes and the UI shows localized messages; month chips use authored short names; the year list opens on the selected year; Guna Milan scrolls to the first error; Back on a changed form asks before discarding.
- Files: `panchang/birthProfiles.ts`, `panchang/gunaMilanState.ts`, `panchang/namkaranState.ts`, `screens/KundaliScreen.tsx`, `components/BirthDetailsForm.tsx`, `components/CalendarDatePicker.tsx`, `screens/GunaMilanScreen.tsx`, `screens/KulParamparaEditScreen.tsx`, `screens/PitruSmaranEditScreen.tsx`
- Accept: no English developer text in any non-English language; no month chip ends in a broken letter; a 1958 birth year is reachable without long scrolling; no calculation result changes.
- Tests: validator and picker unit tests; flows `kundali-smoke`, `guna-milan-smoke`, `namkaran-smoke`, `kul-parampara-smoke`, `pitru-smaran`
- Docs: design.md §12, §51, §52a, §58, §61, §63, §70 · Checks: C5, C9

**W6. Confirm destructive practice actions; honest sankalp reminder** — U4, U5b · S–M · after #810
- Change: confirm before setting a sankalp aside, deleting a routine or removing a routine item. The sankalp reminder switch uses the routine screen's permission flow and shows the actual time. A second step, after #802, lets a set-aside sankalp resume at its day.
- Files: `screens/SadhanaProgramDetailScreen.tsx`, `screens/RoutineDetailScreen.tsx`, later `contexts/SadhanaContext.tsx`
- Tests: screen tests; flows `sadhana-sankalp-smoke`, `routine-smoke`, `routine-reminder-smoke`
- Docs: design.md §38, §45, §46; `wiki/subsystems/routine.md` · Checks: C6, C7

### Wave 2 — finding and navigating

**W7. Search opens tools and settings** — U8 · M
- Change: one registry of feature doors shared by Search and the Library "All features" list, so they cannot drift. A deity hit opens the full deity page.
- Files: `screens/SearchScreen.tsx`, `screens/ReadingLibraryScreen.tsx`, `data/searchIndex.ts` or a new registry
- Accept: typing Rashifal, Guna Milan, alarm, reminder, widget or language (Hindi or English) shows a door that opens the right place. Launch budget unchanged.
- Tests: `searchIndex.test.ts` (tsx runner), `launchGraph.test.ts`, Search screen test; flows `search-smoke`, `ask-answer-smoke`
- Docs: design.md §36, §71; RULEBOOK §7; `wiki/subsystems/ask.md`

**W8. Saved verses** — U9 · M · Q4
- Change: one name; a second door from Library; Back from a saved verse returns to the list; full location labels through `formatLocation`; localized empty state.
- Files: `screens/WishlistScreen.tsx`, `screens/MoreScreen.tsx`, `screens/ReadingLibraryScreen.tsx`, navigation registration
- Tests: `tabTargets.test.ts`; flows `wishlist-smoke`, `saved-bhagavatam-reference`, `saved-vishnu-reference`
- Docs: design.md §24, §25, §37; RULEBOOK §6.0, §6.0.1 · Checks: C7

**W9. Valmiki Ramayan sarga navigation** — U10 · M
- Change: a sarga and shloka picker using the existing `valmikiSargaStartIndex`. The page picker stops rendering one button per page for large totals.
- Files: `components/PageJumpSheet.tsx`, `screens/ValmikiRamayanReaderScreen.tsx`, `data/valmiki-ramayan/index.ts`
- Accept: any sarga is reachable in three taps; opening the picker in a 5,693-page kanda does not stall on a low-end Android phone (device check).
- Tests: picker tests; flow `granth-smoke`
- Docs: design.md §53, §94; `wiki/subsystems/readers.md` · Checks: C1, U10.1

**W10. Stories remember your place** — U11 · M
- Change: Comic, Kids Stories and Vrat Katha save and reopen at the last page, with a start-over choice. Episode and story cards show progress.
- Files: `screens/ComicReaderScreen.tsx`, `screens/KidsStoryReaderScreen.tsx`, `screens/VratKathaReaderScreen.tsx`, `screens/ComicChaptersScreen.tsx`
- Guard: no story text or artwork changes, so frames and hashes stay untouched. The full native sequence is still walked at Standard and Large (AGENTS.md).
- Tests: reader tests; flows `kids-stories-smoke`, `comic-native-smoke`, `share-katha-smoke`
- Docs: design.md §33, §76; `wiki/subsystems/kids-stories.md`, `wiki/decisions/ramayan-comic-character-continuity.md` · Checks: C2, C7

**W11. Panchang month and year jump** — U12a, part of X7 · S–M
- Change: the month title opens the existing month and year picker; calendar cells reach 44pt.
- Files: `screens/PanchangScreen.tsx`, `components/CalendarDatePicker.tsx`
- Accept: a date ten months out is reachable in three taps; the day's panchang and observances are identical to before.
- Tests: Panchang screen tests; flows `panchang-smoke`, `panchang-next-day-listing-smoke`
- Docs: design.md §12, §33 · Checks: C5, C9

**W12. Reminders overview** — U13 · M
- Change: Reminder Settings lists every reminder family with its state, next time and a link to its own screen. Times are disabled when the daily verse is off. Quiet hours are parked.
- Files: `screens/ReminderSettingsScreen.tsx`
- Tests: screen tests; flow `reminders-smoke`
- Docs: design.md §38; `wiki/subsystems/notifications.md` · Checks: C6

### Wave 3 — readers and practice

**W13. One reader control layout** — X5 · M · after #808
- Change: every reader uses `ReaderControlRow`; "आरंभ" is added to the nine verse readers that lack it; the add-to-routine "＋" gets a label; Bhagavat Saptah gets Share.
- Files: reader screens, `components/ReaderControlRow.tsx`, `components/AddToRoutineButton.tsx`, `components/ShareButton.tsx`
- Accept: no overlap at 360dp in any language at Large.
- Tests: gate tables `readerTypeScale`, `readerAutoAdvance`, `readerReadAloud`; per-category smoke flows
- Docs: design.md §9, §16, §39, §40, §56; RULEBOOK §3 · Checks: C1, C9

**W14. Reader quick settings and copy verse** — U14, U15a · S–M
- Change: text size and read-aloud voice sheets open from the reader; a copy action sits in the share sheet.
- Files: `components/ReadingSizePickerSheet.tsx`, `components/ReadAloudSettingsSheet.tsx`, `components/ShareTargetSheet.tsx`, `utils/clipboard.ts`
- Tests: sheet tests; flows `share-target-smoke`, `read-aloud-smoke`
- Docs: design.md §39, §43, §56 · Checks: C4

**W15. Japam feedback and undo** — U5a, U15b · S–M · after #806/#802 · Q2, Q10
- Change: setting an alarm from the counter confirms the result or states the reason; an undo removes the last bead and its sankalp and streak credit.
- Files: `screens/JapamCounterScreen.tsx`, `contexts/JapamCounterContext.tsx`, `contexts/JapamAlarmsContext.tsx`
- Tests: context and screen tests; flows `japam-smoke`, `japam-alarms-e2e`, `japam-sankalp-smoke`
- Docs: design.md §35, §35.1; `wiki/subsystems/japam.md`, `wiki/subsystems/japam-alarms.md` · Checks: C6, C8, U10.1

**W16. Routine creation and editing** — U18, part of X7 · M
- Change: suggested name; a Done button that stays in view with a count; rename; reorder; rounds stepper; localized 44pt weekday chips.
- Files: `screens/CreateRoutineScreen.tsx`, `screens/RoutineAddItemsScreen.tsx`, `screens/RoutineDetailScreen.tsx`, `contexts/RoutineContext.tsx`
- Guard: the stored `@vedansh/routines` shape stays backward compatible.
- Tests: flows `routine-smoke`, `routine-weekday-smoke`
- Docs: design.md §45; `wiki/subsystems/routine.md` · Checks: C7

**W17. Audio controls** — U17 · M
- Change: sleep timer; speed chip on the existing rate setting; draggable seek; one meaning for the close icon; next respects the deity filter.
- Files: `contexts/AudioPlayerContext.tsx`, `screens/audio/NowPlayingScreen.tsx`, `components/audio/MiniPlayer.tsx`
- Tests: context tests; flow `bhajan-audio-smoke`; 20-minute continuous device run
- Docs: design.md §34; `wiki/subsystems/audio.md` · Checks: C8, U10.1

**W18. Jyotish person switching** — X8 · S–M
- Change: person chips on Gochar, Prashna and the Kundali Report; Guna Milan can fill either role from saved people.
- Files: `screens/GocharScreen.tsx`, `screens/PrashnaScreen.tsx`, `screens/KundaliReportScreen.tsx`, `screens/GunaMilanScreen.tsx`
- Guard: Guna Milan inputs stay private.
- Tests: flows `multi-profile-jyotish-smoke`, `gochar-smoke`, `prashna-smoke`, `kundali-report-smoke`, `guna-milan-smoke`
- Docs: design.md §51a, §58, §67, §68, §72 · Checks: C5

**W19. Touch-target sweep** — rest of X7 · S
- Files: `components/StepperColumn.tsx`, `components/video/DockedYouTubePlayer.tsx`, `screens/ProfileScreen.tsx`, `screens/KundaliScreen.tsx`
- Accept: each listed control has a 44pt target and an accessibility label.
- Docs: design.md §12 and each component's section · Checks: C9

**W20. Calendar and maps hand-offs** — U16 · M
- Change: share a followed muhurat or festival as an `.ics` file through the existing `expo-sharing` and `expo-file-system`; a directions link on Theerth detail using stored coordinates.
- Files: new export helper, `screens/MuhuratDetailScreen.tsx`, `screens/ObservanceDetailScreen.tsx`, `screens/TheerthDetailScreen.tsx`
- Guard: the maps link must pass the outbound-link policy (RULEBOOK §11.16 and #808's test).
- Accept: the exported event opens in the device calendar with the right date and time zone on both platforms.
- Tests: export helper unit tests; flows `muhurat-follow-smoke`, `theerth-smoke`
- Docs: design.md §27, §33, §60 · Checks: C4, C5

### Wave 4 — large or decision-gated

**W21. Screen-reader labels follow the reading language** — X3 · L · after #810
- Three steps, three or four PRs: a guard test that fails on new English-only labels; move Maestro selectors from English labels to `testID`; then localize by area (readers, Panchang and Jyotish, practice and audio, settings).
- Scope: about 420 of 850 labels in `screens/` and `components/`.
- Accept: a Hindi TalkBack and VoiceOver pass over each area hears no English control names.
- Docs: design.md §12; `wiki/runbooks/e2e-verification.md` · Checks: C9

**W22. Save a person without a birth time** — U7 · L · Q6
- Files: `panchang/birthProfiles.ts`, `screens/KundaliScreen.tsx`, the tools that read the roster
- Guard: saved profiles keep loading unchanged; no Lagna-dependent output is shown without a time.
- Docs: design.md §51, §51a, §70; `wiki/subsystems/panchang.md` · Checks: C5

**W23. Panchang terms explained** — X6 · M · Q8
- Change: tithi, nakshatra, yoga, karana, choghadiya, Rahu Kaal and the calendar-system toggle open a short explainer, reusing the Kundali learning sheet.
- Files: `screens/PanchangScreen.tsx`, `components/MuhuratCardBody.tsx`, `components/ChoghadiyaStrip.tsx`
- Docs: design.md §33 · Checks: C5, RULEBOOK §9 and §11

**W24. Pitru Smaran tithi convention** — U19 · S–M · Q7
- Change: the edit screen states the month convention, converts on entry when the app is set to amanta, and previews the next date before Save.
- Files: `screens/PitruSmaranEditScreen.tsx`, `panchang/pitruSmaran.ts`
- Guard: existing saved entries resolve to the same dates as before.
- Tests: engine tests with known reference dates; flow `pitru-smaran`
- Docs: design.md §63; `wiki/subsystems/pitru-shiksha.md` · Checks: C5

**W25. Settings reach and City row** — X9 · S–M · Q9
- Files: `screens/MoreScreen.tsx`, tab root headers, `screens/PanchangScreen.tsx`
- Guard: tour anchors from #807 keep working; the hidden `MoreTab` deep links keep working.
- Tests: flows `more-smoke`, `panchang-location-smoke`, `feature-tour-e2e`
- Docs: design.md §17, §33, §37

---

## 5. Master checklist

Tick an item only when its PR is merged with no required check PENDING.

### Product usability
- [ ] U1 Reading position kept on every entry point — W1
- [ ] U2 Read-aloud survives screen timeout — W2
- [ ] U3 Android Back closes Now Playing — W3
- [ ] U4 Destructive practice actions confirmed — W6
- [ ] U5a Japam alarm from counter gives feedback — W15
- [ ] U5b Sankalp reminder switch reflects permission — W6
- [ ] U5c Guna Milan shows why it did not calculate — W5
- [ ] U6 Finished text opens from the start — W1
- [ ] U7 Person can be saved without a birth time — W22
- [ ] U8 Search finds tools and settings — W7
- [ ] U9 Saved verses: name, second door, Back, labels — W8
- [ ] U10 Valmiki sarga navigation — W9
- [ ] U11 Comic, Kids Stories, Vrat Katha remember place — W10
- [ ] U12a Panchang month and year jump — W11
- [ ] U12b Birth-year list opens on the right year — W5
- [ ] U13 Reminders overview — W12
- [ ] U14 Text size and voice from the reader — W14
- [ ] U15a Copy verse — W14
- [ ] U15b Japam undo — W15
- [ ] U15c Unsaved-changes guard on family forms — W5
- [ ] U16a Add to calendar — W20
- [ ] U16b Theerth directions — W20
- [ ] U17 Audio sleep timer and speed — W17
- [ ] U18 Routine creation and editing — W16
- [ ] U19 Pitru Smaran month convention — W24

### UI/UX
- [ ] X1 Localized birth-form errors — W5
- [ ] X2 Stale NEW badges retired — W4
- [ ] X3 Screen-reader labels localized — W21
- [ ] X4 Month chips not cut mid-letter — W5
- [ ] X5 One reader control layout — W13
- [ ] X6 Panchang terms explained — W23
- [ ] X7 Touch targets at 44pt — W11, W16, W19
- [ ] X8 Jyotish person switching — W18
- [ ] X9 Settings reach and City row — W25

### Gates
- [x] Q1 #810 merged (10 December)
- [x] Q2 #806 and #802 both merged (10 December)
- [ ] Q3 Native verification owner named
- [ ] Q4–Q10 answered before their workstream starts

---

## 6. Order of work

1. Settle Q1–Q3.
2. Start W1, W2, W3, W4 on main. None adds strings; W2 has no overlap with any open PR.
3. After #810 merges: W5, W6, then Wave 2 (W7–W12).
4. After #808: W13. After #806 or #802: W15. The rest of Wave 3 in any order.
5. Wave 4 as each decision (Q6–Q9) is answered. W21 runs alongside in steps.

## 7. Parked, not scheduled

These need a product decision or were judged lower value. None is covered by an open PR.

- Quiet hours for reminders
- Daan entries: backdating and editing
- Profile: tapping a mantra row to resume it
- Screen awake during manual reading or a recording in Mala view
- Streak grace day
- Dark theme and a third text size
- A "continue reading" row on Home or in Library
- Fixed order for Home's "Explore more"
- 12-hour time entry with coarser steps
- Previous and next buttons in scripture readers
- Muhurat Finder range beyond three months; places outside India

## 8. Items the audit could not confirm in code

Reproduce these first; drop or resize the work if they do not reproduce.

- Page picker stall in long Valmiki kandas on low-end Android (W9)
- Guna Milan result appearing below the fold (W5)
- Reader controls overlapping at 360dp (W13)
