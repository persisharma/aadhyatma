# Wiki Log

Append-only. Entries: `## [YYYY-MM-DD] <op> | <description>`
Ops: `ingest`, `query`, `lint`, `gap`, `prune`.

## [2026-06-09] ingest | bootstrap — initial repo scan, created overview + index
## [2026-06-09] ingest | cataloged existing docs in place (RULEBOOK.md, design.md, docs/roadmap, docs/superpowers) — not moved
## [2026-06-09] ingest | fixed chaptered-reader auto-advance gap (Durga/Ganesh/Saraswati/Vishnu); created subsystems/readers.md; added RULEBOOK §3 rule + readerAutoAdvance.test.tsx
## [2026-06-09] gap | reader screens have no shared shell — auto-advance must be hand-applied per reader (tracked by readerAutoAdvance.test.tsx); Ramcharitmanas single-chapter today, latent auto-advance need when a 2nd kāṇḍa lands
## [2026-06-09] ingest | re-verified readers.md against source (4 stotram screens, RULEBOOK §3, chapter counts, readerAutoAdvance.test.tsx) — all accurate, no changes
## [2026-06-13] ingest | post-#105 catch-up (5 merges): Daily Routine subsystem #87/#109 → new subsystems/routine.md; home rework #110 (Crest→HomeWordmark, docked RoutineBanner); every reader gained AddToRoutineButton; ReadingProgress.clearChapterProgress (#108); unique reminder times (#107); 9 new Maestro flows + "unit-tested instead" table — overview.md, readers.md, index.md refreshed

## [2026-06-13] ingest | Gujarati + Kannada reading-language support: new concepts/languages.md (Lang union, runtime Devanagari→gu/kn transliteration, localize/langType helpers, meaning policy, Noto serifs); overview.md fonts + reading-languages note; index.md Concepts entry. Code: utils/transliterate.ts + localize.ts + langType.ts (new), 4-lang LanguageToggle/MoreScreen radios/titleByLanguage, full app sweep; .maestro/language-smoke.yaml verified on iOS sim (gu/kn + hi/en regression via more-smoke). RULEBOOK §1/§3 + design.md §3/§3.1/§16 updated.

## [2026-06-13] verify | transliteration cross-checked vs independent authority (indic_transliteration/sanscript) over full 5,548-string corpus → 99.8% match both gu/kn; remaining diffs are sanscript Devanagari-leaks (engine correct). Corrected Kannada mapping to faithful ISO-15919 (candrabindu→ಁ, nukta→಼ preserved, क़…य़→base+಼) after verifying Noto Serif Kannada renders U+0C81/U+0CBC; updated transliterate.test.ts + design spec + concepts/languages.md. Flagged ~6 malformed nukta-on-matra source strings in Gita JSON as a separate §10 content fix.

## [2026-06-13] ingest | "everything in selected script" follow-up: meaning/commentary policy changed so gu AND kn re-script the Hindi meaning into their script (kn no longer falls back to English); meaningSourceLang now identity; fixed GitaVersePage kn fallback note + ShareCard kn meaning font + localize.test. Daily-verse notification localized: formatNotificationContent(verse, lang) + scheduler.ts lang param + NotificationPreferences provider threads persisted lang and reschedules on language change; scheduler.test asserts per-language output. Docs updated (spec, RULEBOOK §1, design.md, concepts/languages.md). Caveat recorded: meaning text is transliterated Hindi, not native translation.
## [2026-06-26] ingest | native gu/kn meaning scale-out guard: concepts/languages.md refreshed for verified `meaningGu`/`meaningKn` overrides plus transliteration fallback; contentCorrectness.test now pins completed native sections to fusion provenance and complete native rows.
## [2026-07-03] ingest | Documented Sadhana waiting-preview behavior: calendar-gated prebuilt sankalps now show the next selected unit in Today's Practice without enabling completion until active.
## [2026-07-04] ingest | Sadhana card redesign to app design language (design.md §46): RoutineShell gained an optional `background`; catalog/detail now sit on deity sketch backgrounds; program cards are warm LibraryCard-style (added `thumb` glyph to each program, both-language titles, status pill, chevron); font-face + token fixes on SankalpTodayCard/detail. New e2e sadhana-calendar-preview-smoke.yaml; both sadhana flows green on iOS sim.
## [2026-07-06] ingest | Post-1.4.3 catch-up (6 merges). New subsystem pages: subsystems/panchang.md (PRD-14 Daily Muhurat — Choghadiya/Rahu Kaal/Abhijit engine, useMuhurat hook, MuhuratDetailScreen, 4 tsx engine tests) and subsystems/japam-alarms.md (repeat days, one-time, skip-next; native AlarmKit/AlarmManager tier; expo fallback slot-cap). Sadhana fix (#173): routine.md updated with sadhana-sankalp-smoke.yaml. overview.md: module map + contexts + Maestro count refreshed (18+ flows). Assets: PNGs→WebP conversion and WAV compression are mechanical — no wiki entry.
## [2026-07-06] ingest | Sadhana/Sankalp UX review fixes: sankalp catalog gained 3 standing entry points (RoutineToday + RoutineList browse buttons, Home संकल्प spotlight — was orphaned behind the create-routine chooser); RoutineList/ModeCard cards moved to the warm §8 gradient language; app-wide Indic typography sweep (Cormorant-fallback wrong-face on hi captions, letterSpacing splitting shirorekha in chips — TheerthDetail deity pill "शि व", theerth card meta, Search headers, Japam/Reminder labels, Profile/More stats, ShareCard, Home wordmark/mantra), lineHeight ≥1.5× on Devanagari buttons/captions; checklist rows pin circle/chevron to the title line; hanuman-41 intro no longer restates the grace-rule footer. New guards: utils/__tests__/typographySafety.test.ts, screens/__tests__/SankalpTouchpoints.test.tsx, progress.test.ts intro assertion. design.md §26/§27/§31/§32/§45/§46 synced; routine.md gotchas updated.
## [2026-07-09] ingest | Kshaya tithi capture + kshaya-aware festival matching: engine detects the sunrise-to-sunrise tithi-index +2 jump and fills `PanchangData.kshayaTithi` (e.g. Ekadashi 10 Jul 2026 — 8:16 AM → 5:22 AM next day, at no sunrise); PanchangScreen Tithi tile renders it as a second row and all anga end-times past midnight gain a short-date suffix. festivalEngine `matchesLunarTithiRuleOnDate` gained a kshaya fallback (observe the day the tithi prevails, month from the kshaya day's own sunrise except month-opening pratipada) — regenerating precomputedObservances recovered ~170 silently-missing observances 2024–2031 (Yogini Ekadashi 2025/2026, Holi 2028, Vasant Panchami 2025, Karwa Chauth 2024) with zero moved/removed dates. subsystems/panchang.md + design.md §33 synced; engine/observance tests added.
## [2026-07-09] ingest | Review fixes for kshaya work: CACHE_VERSION→2 (stale per-city observance stores now purge+rescan), adhik guard no longer pre-empts the kshaya month-opening-pratipada borrow, vriddhi dedupe (monthly vrat fires once, first day — 74 duplicate dates removed 2024–2031), kshayaNakshatra added alongside kshayaTithi (engine + tiles + Muhurat card क्षय rows), shared sunriseCache kills the duplicate next-day solve, formatEndInstant/isSameLocalDay centralised in muhuratFormat.ts and consumed by tiles + MuhuratCardBody, chunked scanner warms one day past both year edges.
## [2026-07-10] ingest | Japam-alarm ring-tune fix: alarms for hare-krishna-mahamantra + gayatri-mantra rang the default chime because only om-namah-shivaya.wav was bundled. Generated 28 s WAV excerpts from the audio-library takes, registered in japam-alarm-sounds/index.ts + app.json sounds[]; japam-alarms.md gained the ring-tune section + double-registration gotcha; design.md §35 ring-tune bullet added. om-namo-bhagavate-vasudevaya still has no recording (default tone).

## [2026-07-22] ingest | Added runbooks/e2e-verification.md — Maestro authoring rules, isolated-sim verification recipe, gotchas, and the ship-with-e2e policy. Prompted by the Home redesign (#198/#200/#202) e2e audit: all Home selectors verified correct against current source; fixed _launch.yaml to dismiss onboarding before the Home canary (What's New full-modal). wiki index Runbooks section populated.

## [2026-07-22] ingest | Android alarm-volume fix: japam alarms rang on the notification stream (USAGE_NOTIFICATION v1 channels) — silenced by vibrate/silent/DnD/zeroed notification slider ("volume not coming" complaints). Moved both Android tiers to the alarm stream (USAGE_ALARM) under new -v2/:v2 channel ids (v1 deleted on ensure); Kotlin channel sound URI switched to name-based android.resource path (int raw ids renumber across updates). japam-alarms.md gotchas + design.md §35 synced.

## [2026-07-22] ingest | Android media-playback silence fix (OnePlus 15R / Android 16 reports): audioSession.ts passed both interruptionMode (iOS mixWithOthers) and interruptionModeAndroid (duckOthers); expo-audio resolves interruptionMode ?? interruptionModeAndroid, so Android got mixWithOthers → native module never requests audio focus → Android 12+ system force-mutes focus-less players when any other app holds focus (enforced hardest on Android 16 / OxygenOS 16; older devices played fine). Fixed by branching the single interruptionMode field per platform (android→duckOthers). New guard: src/audio/__tests__/audioSession.jest.test.ts (+ src/audio glob in jest testMatch). design.md §"Audio" playback-state para synced.

## [2026-07-24] ingest | Deity icons unified onto the design icon language: all 21 DeityIconKeys now render hand-drawn View-composition glyphs (17 converted from the interim emoji path; the emoji map and design.md §42 emoji exception are deleted). New structure: components/deityGlyphs/ — one file per key + palette.ts (baked illustration colors) + total Record registry (missing glyph = typecheck error); DeityIcon is a thin router with a uniform 36×36 canvas and deity-glyph-<key> testIDs. Tests: 21-key totality loop (zero Text nodes), part-testID assertions for chakra/shani/navagraha/trishul/lakshmi/narasimha; TrackCard/MiniPlayer 🏹 assertions → testID. design.md §42 rewritten; 2026-05-08 deity-icons spec gained a dated addendum. New page: concepts/deity-icons.md.
## [2026-07-24] ingest | PRD-C Kundali + Daily Rashifal: extended the pure Panchang astronomy foundation with Lahiri graha longitudes, sidereal Lagna, whole-sign houses, Vimshottari Dasha, beginner insights, and deterministic all-sign transit guidance; added permanent Home Kundali launcher, Panchang/Jyotish landing, local IST birth profile, North Indian chart, graha/Dasha views, existing-reader practice links, Swiss Ephemeris golden fixtures, targeted Jest, and an isolated-simulator Maestro smoke. Synced subsystems/panchang.md, design.md §51, and RULEBOOK §13.
## [2026-07-24] ingest | Native Maestro verification path: converted PRD-C kundali-smoke.yaml from Expo Go to the real `com.prashantsharma.vedansh` iOS debug build, with app-state reset and an explicit English-language setup; added the isolated native prebuild/install/run recipe to runbooks/e2e-verification.md and the flow catalog.
## [2026-07-24] lint | Native Kundali smoke verified on the installed iOS bundle with `RCT_jsLocation` isolation; clarified Expo Go vs native-build coverage. Wiki links have no dead targets or orphan pages.
## [2026-07-24] ingest | Stabilized the Panchang peer-mode selector: Panchang / Vrat & Parv / Jyotish is now the fixed first control in every mode, while location, lunar-system, and My Vrat controls render beneath it only in the two Panchang-derived modes. Added a structural regression test, synced design.md §33/§51 and subsystems/panchang.md, and visually compared Vrat/Jyotish on the native iOS build.
## [2026-07-24] ingest | Expanded Kundali correctness verification from three goldens to a reproducible 150-chart Swiss Ephemeris 2.10.03/Lahiri corpus (15 Indian cities × 10 IST instants, 1950–2026). Pinned official ephemeris commit/file hashes, added an isolated Python generator and engine regression test, recorded strict measured bounds and the Moon-explained Dasha-date caveat in panchang/KUNDALI_VERIFICATION.md, and synced RULEBOOK §13 plus the PRD-C TRD.
## [2026-07-24] ingest | Google Play alarm-permission remediation: Android Japam alarms no longer declare USE_FULL_SCREEN_INTENT or auto-granted USE_EXACT_ALARM and no longer attach a full-screen intent. Precise scheduling now uses user-controlled SCHEDULE_EXACT_ALARM with an explanatory Alarms & reminders banner/settings bridge; denied access keeps the existing inexact Doze-tolerant fallback. Added a policy regression test and synced design.md §35 plus subsystems/japam-alarms.md.
## [2026-07-25] ingest | Final Jyotish experience synced to the approved prototype: explicit loading/guest/saved/recovery states; no default profile or city; saved daily-first Favour/Pause/Reflect landing; actionable translated Kundali insights; Dasha progress, due time, current Antardasha and full timeline; consistent practice treatment; and privacy-distinct 4:5 Kundali/Rashifal sharing. Updated subsystems/panchang.md, design.md §51, RULEBOOK §13, tests, and native Maestro coverage.
## [2026-07-25] lint | Rechecked the 10-page wiki after the Jyotish ingest: no dead wikilinks, orphan pages, needs-review pages, or contradictions. The existing shared-reader-shell gap remains intentionally tracked.
## [2026-07-25] ingest | Single-chapter texts no longer cost two taps to open: `buildEntryStartTarget` sent every text in `stotramChaptersRouteById` to its Chapters screen, so the four that ship exactly ONE chapter (bajrang-baan, hanuman-ashtak, ram-stuti + its ram-aarti alias, ramcharitmanas) rendered a one-row "Section 1" index that had to be tapped through — on the Home आज के लिए row, the By-Purpose discovery lists, search, category/deity lists, and Rashifal alike, since all of them funnel through this one helper. Those now open their reader at `{chapter: 1, initialIndex: 0}`; 2+ chapter texts keep their index. Chapter counts derive from each text's shipped `*ChaptersManifest` (`chapterCountBySourceId`), never hand-mirrored, so a text that gains a chapter regains its index for free — the manifests were already in `texts.ts`'s import graph, so this costs no bundle weight. `navigateToProgress` follows the same rule (no one-row index pushed under the reader on resume/deep-link); `isChapteredEntry` deliberately unchanged (it reports the `<sourceId>::<chapter>` progress-key shape, which these texts keep). design.md §38 + §19 item 4 and RULEBOOK §2 row 10 synced; new `.maestro/single-chapter-open-smoke.yaml` plus entryRoutes.test.ts cases.
## [2026-07-25] ingest | Home first-touch isolation: the native splash now waits for layout-critical font-scale/language hydration; the Panchang stack is lazy-loaded; Home observance/muhurat work waits for active interactions; TodayStrip and inline RoutineBanner reserve stable height; and launcher presses recover the iOS ScrollView no-drag cancellation case. Purpose and Kundali one-touch flows passed from clean Expo Go starts; their Maestro scroll targets are centered above the tab bar. Updated overview.md and subsystems/panchang.md.
## [2026-07-25] ingest | Implemented the Claude Design "Mobile Design Review" (1 bug, 3 high, 6 medium, 3 low) against the Vedansh mobile app. Fixed the shipped font bug (4 call sites named `NotoSansDevanagari_600SemiBold`, a family never installed or loaded, so those nodes silently fell back to the system font — worst on the exported Jyotish share card). Extracted `ReaderHeader.tsx` and deleted the top bar from 20 reader + 12 chapters screens, which had drifted to two gutters, three bottom paddings, two back-button sizes and an off-token title size; added a `variant` for the reader-16 vs index-22/20 title scales. Raised 50 chrome sites to a 10pt floor, growing the two fixed chips that would have clipped. Migrated 125 raw font-family literals and 14 hand-rolled shadows to tokens, widening `elevation` to the five clusters the audit actually found and killing the off-palette `#0a0604` + `#3c1e0a` casing drift. Collapsed three text-input specs into `TextField.tsx` (`search` 44/Cormorant for content, `form` 48/Inter for data entry). Added `spacing.readingGutter` (22) and `radii.xl`, making radii a coherent 10/14/18/22. Fixed the MuhuratCardBody 600-file + `fontWeight:'700'` Android fallback risk, the no-op `letterSpacing: 0.02` on tab labels, and redrew the Bhajan tab's filled SVG note in the siblings' stroked-View grammar. All three silent-failure rules are now enforced by `no-restricted-syntax` in `mobile/eslint.config.js`, and lint is at 0 errors (6 pre-existing `react/jsx-key` false positives on `test.each` fixtures resolved so the new RULEBOOK §4 gate is honest). Three review claims did not survive verification and are recorded as corrections: the sub-44 controls all had compensating `hitSlop` (effective 64/54/72, so H-2 was visual consistency, not accessibility); JapamAlarms' "18/22/24 in one screen" is a gutter, a card's padding and a modal inset; and the "~10 components pairing 600-files with `fontWeight:'600'`" set no `fontFamily` at all. Two 40pt back buttons the review missed (Rashifal, and a 36pt one in KathaLibrary) were found. Synced design.md §2/§3/§3.0/§4/§9/§12/§15/§17/§42/§51/§52 and RULEBOOK §3/§4, plus overview.md and subsystems/readers.md.
## [2026-07-30] ingest | First-run language & size selection: the walkthrough now ends on the More hub's Language and Reading Size rows (new `languageRow`/`readingSizeRow` spotlight targets, each wrapped in a measurable View with a `scrollNodeIntoView` reveal), and the moment the tour closes `OnboardingSetupSheet` asks the fresh installer to pick both — four `LANGUAGES` radios in their own scripts + the §43 M/L pills, applied live via the shared `setLang`/`setScale`, previewed with the reader's own `verseToken`. Gated by a third `TourContext` key (`@vedansh/onboarding-setup-v`) with its own arming flag: suppressed while the tour is up, fires on complete *or* skip, never for a returning user, and re-armed by `resetTour()` so More → Show App Tour replays the full first-run sequence. `markTourCompleted` deliberately never writes the setup key. Size-pill a11y labels are qualified ("Standard reading size") because Maestro's `snapshotKeyHonorModalViews:false` reads the More rows behind the sheet. Synced design.md §37/§43/§47, RULEBOOK §6.1, concepts/languages.md; new OnboardingSetupSheet jest suite + TourContext gating tests, `_launch.yaml` dismisses the sheet, and feature-tour-e2e walks the two new steps then drives the sheet to Begin.
## [2026-07-31] ingest | Read Aloud (पाठ सुनें): on-device TTS via `expo-speech` ~14.0.8 on the Gita and chalisa readers, answering "can we read using Apple TTS, and is there an Android equivalent" — one code path over `AVSpeechSynthesizer` and `android.speech.tts.TextToSpeech`, no config plugin or permission entry (the package ships its own `TTS_SERVICE` `<queries>` manifest). It complements rather than replaces PRD-02's bundled recitation, which has 5 real recordings for 13 catalog tracks: TTS is the fallback for the ~15 sections that will never get one. New pure `src/readAloud/` layer (`verseAdapter` duck-types all 7 verse shapes and rejects chapter sentinels first, `verseScript` emits one utterance per verse line so the inter-utterance gap lands where a reciter breathes, `pronounce` maps dandas to sentence stops **only** on the synthesizer string, `voices` resolves locale+voice); `ReadAloudPrefsContext` (`@vedansh/read-aloud`, meaning ON by default per the product call) split from the per-utterance-volatile `ReadAloudContext`; `_useReaderReadAloud` + `ReadAloudButton` in `ReaderHeader.right`; a More → Read Aloud row + sheet mirroring `ReadingSizePickerSheet` and reusing its `READING_SIZE_SAMPLE` as the spoken preview; `RateStepper` extracted from `JapamAudioPlayer`'s tempo block (second use site earned it). Mutual exclusion between the three sound sources moved into a new module-singleton `src/audio/playbackArbiter.ts` rather than a context field — deliberately, because a context field would have broken all 6 screen suites that stub `useAudioPlayerContext`. Four decisions worth remembering: (1) v1 resolves TWO speech locales, not four — gu/kn speak the Devanagari source and `meaningHi` with a `hi` voice even where authored `meaningGu`/`meaningKn` exists, because their on-screen script is a runtime transliteration a Hindi voice cannot pronounce at all; disclosed in-script in the sheet. (2) `Speech.pause`/`resume` are never called on either platform — Android's native module has neither, so pause is built from the chunk loop and is line-granular everywhere. (3) Both platforms fall back to the device default voice for a missing language SILENTLY, so availability comes from a probe plus a 3s `onStart` watchdog and never from `onError`; "unavailable" is a first-class muted state with an Android TTS-settings hop. (4) `speakOptionsFor` omits Android's `language` whenever a probed voice id exists, because Java's single-arg `Locale('hi-IN')` yields language "hi-in" → `LANG_NOT_SUPPORTED` → silent en-US fallback. Two real bugs were caught while testing: an uncleared probe-timeout timer that setState'd after unmount, and 4 reader suites failing to *run* once `expo-audio` became a transitive import (both `expo-speech` and `expo-audio` are now globally stubbed in `jest.setup.js`). 68 new tests across 7 files (710 total, all green), `read-aloud-smoke.yaml` with its device-voice-dependent half marked optional, and design.md §53/§54 + §34/§37/§43 cross-refs, RULEBOOK §3 bullets + new §11.14 "synthetic recitation is assistive, never authoritative", new wiki/subsystems/audio.md. Ships as a store release (1.4.6) — native module, no OTA.
## [2026-07-31] ingest | Read-aloud reworked to speak only genuinely supported languages, per the product call to drop the Hindi-substitution compromise. `speechLangFor` is now identity (hi→hi-IN, en→en-IN, gu→gu-IN, kn→kn-IN) and `SPEECH_LOCALE` gained gu/kn, so the spoken text comes straight from the same `verseLinesByLang`/`meaningByLang` the page renders with — authored `meaningGu`/`meaningKn` included, which the old collapse-to-Hindi path silently discarded. A language the device has no voice for now reports **unavailable**, named in its own script (new `languageName(lang)` helper off `LANGUAGES.nativeLabel`) with the Android TTS-settings hop, instead of being read in another language's voice; `voiceByTarget` holds one slot per reading language and `parsePrefs` is driven off a new `SPEECH_TARGETS` list so a future language can't be silently dropped. Two real defects surfaced while writing the tests for this, both of which would have re-opened exactly the failure the rework exists to prevent: (1) `resolveVoice` honoured a saved `preferredIdentifier` **without checking it still speaks the requested language**, so a stale/reused id could read Kannada text in a Gujarati voice — it now requires a primary-subtag match; (2) the controller's `start()`/`speakPreview()` never checked availability at all, so an unsupported language was still handed to the engine, which (per the documented silent-fallback behaviour of both platforms) would read it aloud in the device default voice with no error — they now refuse outright via an `availabilityRef`. The earlier "never calls speak while unavailable" test had been too weak to catch this: it asserted only that `availability` stayed `unavailable`, not that `speak` went uncalled. Net: 723 tests green (up from 710), 13 new/rewritten cases covering per-language resolution, the no-cross-language-fallback guarantee, and the four-target prefs shape. design.md §53.1/§53.4/§53.5, RULEBOOK §3 (new no-substitution bullet), and subsystems/audio.md updated; the gu/kn "you will hear Hindi" disclosure is gone from the settings sheet, replaced by a line naming which language the voice list configures. Trade-off now documented rather than hidden: gu/kn read-aloud depends on that voice being installed, which is less common than Hindi.
## [2026-07-31] ingest | Added the Vālmīki Rāmāyaṇa Granth section (`valmiki-ramayan`): a **declared curated selection** of 27 internet-verified ślokas across 6 kāṇḍa chapters (Bāla 7 · Ayodhyā 4 · Araṇya 3 · Kiṣkindhā 3 · Sundara 4 · Yuddha 6), on the standard chaptered-Granth pipeline (chapters index → paged reader with the kāṇḍa-boundary auto-advance contract). Content constraint worth recording: the session's egress policy blocked every Rāmāyaṇa text host (valmiki.iitk.ac.in, valmikiramayan.net, sanskritdocuments.org, sa.wikisource.org, ambuda.org, gretil, archive.org — only GitHub is reachable), so each verse was verified through web-search result text quoting ≥2 independent sources rather than direct fetch; **Uttarakāṇḍa was deliberately omitted** because no śloka in it cleared that bar, and padding the count with unverified text would violate §10.5. That produced a new RULEBOOK §10.5 carve-out: an over-large text may ship as a selection only if `sub`/`subEn` say `चयनित`/`selected`, each JSON's `source.notes` says it is a selection, and every verse still clears §10.1–§10.4 — what stays banned is a partial text the UI implies is complete. Two edition-numbering variants are recorded in `source.notes` rather than silently picked (3.37.2 also circulates as 6.16.21; 6.109.25 is 6.99.39 in the critical edition), and the one verse whose in-sarga index differs between editions cites the sarga only (`श्लोक · ३.५०`). Reader background is per-kāṇḍa via `stanza = kāṇḍa`. `ValmikiRamayanVersePage.tsx` is the RULEBOOK §2-row-4 explicit re-export of `SundarkandVersePage`. Wired into texts/entryRoutes/HomeStack/backgrounds/searchIndex/versePool/formatLocation; new per-kāṇḍa reader smoke test plus cases added to readerAutoAdvance, readerTypeScale, chapteredTotals, searchIndex, entryRoutes and contentCorrectness (the last asserts the §10.5 declaration, ≥2 sources per file, and lines↔linesEn parity). Synced design.md §53 (new) plus the §15 chapters-index note and the data-shape-families / search-index-coverage / verse-pool / last-read-vocabulary mirrors, RULEBOOK §8/§10.5, and `.maestro/granth-smoke.yaml` + its README row. E2E not run: this container has no simulator/emulator and no `maestro` binary.
## [2026-07-31] ingest | Vālmīki Rāmāyaṇa follow-ups from review. (1) All **7 kāṇḍas** now ship, not 6 — Uttarakāṇḍa was added once Rāma's boon to Hanumān (`मत्कथाः प्रचरिष्यन्ति यावल्लोके हरीश्वर…`) was attested in Devanagari on the sanskritdocuments Rāmāyaṇa mirror; it is cited at sarga level (`७.१०८`) because the Gita Press family numbers that sarga 108 while the mirror groups it as 98. Chapter depth is deliberately uneven (Uttara = 1 śloka) and RULEBOOK §10.5 now says uneven depth is correct when that is what verification supported — padding a subsection to even the counts is the reject. (2) **Naming is Vālmīki's, not Tulsidas's:** kāṇḍa 6 is युद्धकाण्ड; लंकाकाण्ड is the Rāmcharitmānas name for the same book and is recorded as an alias in chapter-06's `source.notes` rather than displayed. (3) Real UI defect found by dumping the rendered tree: `ValmikiRamayanChaptersScreen` used `GitaChapterCard`'s **defaults**, so kāṇḍas rendered as `अध्याय 1 · … · 7 श्लोक`. The card already had `chapterLabelHi/En` + `unitLabelHi/En` props — the screen just wasn't passing them. Now passes काण्ड / Kanda. Worth generalising: any new chaptered section whose unit is not the Gita's अध्याय must pass these four props, and rendering the tree (not just asserting a verse string) is what surfaces this class of bug. (4) New RULEBOOK §10.2 clause: cite only what you actually read. The user supplied the Gita Press edition (archive.org scan + ISKCON Desire Tree PDF) as the verification source, but both hosts are 403 through the egress proxy — so they are recorded as `source.canonicalEdition` / `canonicalEditionUrls` / `canonicalEditionStatus` (page-level check OUTSTANDING) instead of being listed in `referenceUrls` as though consulted, and contentCorrectness.test.ts now fails if that pending block is deleted rather than cleared. Section total 27 → 28 ślokas.
## [2026-08-01] ingest | Expanded Vālmīki Rāmāyaṇa from 28 anchors to the complete declared Southern-recension digital corpus: 23,289 unique verse records across 648 sargas and seven kāṇḍas, with Sanskrit, deterministic IAST, Hindi and English meanings. Added a pinned corpus generator and explicit repair provenance; moved Home/Daily/search to a 28-row projection while loading reader data one kāṇḍa at a time; verified all records structurally, both platform bundles, and a native Maestro path through all seven counts into Uttara Kāṇḍa 7.1.1. Updated overview, readers, and e2e-verification.
## [2026-08-01] lint | Rechecked all 10 wiki pages after the complete Vālmīki ingest: no dead wikilinks, orphan pages, needs-review pages, duplicate coverage, or contradictions; historical curated-selection log entries remain append-only and are superseded by the new ingest entry.
## [2026-08-05] ingest | Fixed the trimmed bottom line on the Kundali share card (user report, Hindi). Two independent causes, both now guarded. (1) Three 10 pt micro lines in `JyotishShareCard` shipped at `lineHeight === fontSize`, which sits the first baseline high enough to slice the top off the line — the method footer lost its shirorekha and the header rendered `जन्म कुंडली` as "जन्म कुंडला". Raised to 14 (1.4×, the ratio design.md §3.0 already recorded for the calendar `dateTag`), and the header meta — which named Inter, a face with no Indic glyphs, so its true metrics came from an unpredictable OS fallback — now routes through `scriptTitleFont` via a new `CardMeta`. (2) The chart was sized `min(208, width × 0.61)` inside a card whose height is pinned at 4:5 with `overflow: 'hidden'`, while all surrounding chrome is fixed-point-size type; on any card below ~334 dp (a 360 dp Android gets 312) the stack overran the box and the `marginTop: 'auto'` footer was the piece pushed out. `kundaliChartSize()` now gives the diagram the leftover height (content height − a 196 dp chrome budget) under the same historic cap. Both invariants pinned by a new `jyotishShareCardFit.test.tsx` (13 cases, all four languages; verified failing against the old code) and the footer line is asserted in `kundali-smoke.yaml`. Synced design.md §3.0 + §51. Recorded gap: the Rashifal card's chrome is entirely fixed-height (~375 dp) so it has no comparable slack on ≤ 360 dp phones — it fits at 334 and its leading is fixed, but the guidance-row block wants the same treatment. E2E not run: this container has no simulator/emulator and no `maestro` binary (flow parses under js-yaml).
## [2026-08-07] ingest | Location selector grew from 52 entries to 394: `MAJOR_CITIES` (the previous nationwide list, Ujjain still first because `DEFAULT_LOCATION` is `CITIES[0]`) plus a new `panchang/rajasthanTehsils.ts` carrying 342 Rajasthan tehsil headquarters across all 33 revenue districts. Data provenance matters here because this container's egress allows only package registries — no gazetteer, census or Wikipedia host is reachable — so coordinates were resolved from two datasets pulled off npm (GeoNames `cities.json` admin1=24 first, then the All-India Pincode Directory's 11,032 Rajasthan post offices) and every row was gated on the Rajasthan bounding box, its own district's 2nd–98th-percentile office box (+0.35°), lat≠lon, and coordinate uniqueness. Those gates matter: the postal directory geocodes some offices onto a same-named town in another district (Uchchain landed 5° west of Bharatpur) and snaps others onto their district HQ, so 28 tehsils ship absent rather than approximated — a wrong coordinate would serve another district's sunrise under the user's own town name. Elevations are inverse-distance interpolations from 51 published town elevations (exact for those towns); elevation only feeds sunrise's horizon-dip term, where 100 m moves sunrise well under a minute. `City` gained optional `districtHi`/`districtEn`, which is both the tier discriminator (the picker splits `CITIES` at the first entry carrying a district) and the row's disambiguator, since tehsil names repeat across the state (Rajgarh, Ramgarh, Shahpura, Kishangarh, Raipur) — ids are therefore `rj-<slug>` plus `-<district>` only on collision, and they are AsyncStorage + observance-cache keys, so they must never be renamed. New shared `cityMatchesQuery` searches name in either script plus district, so "alwar" surfaces all 21 Alwar tehsils; both pickers use it. `LocationPickerModal` now renders two labelled groups instead of one flat 394-row scroll, and the Kundali birth-city sheet moved from a mapped `ScrollView` (which mounted every row) to a `FlatList`. No `CACHE_VERSION` bump — adding cities changes no matching logic. Synced design.md §33's Location Picker section and subsystems/panchang.md; six new cases in `location.test.ts` pin the tier split, the rj- id prefix, 33 districts, in-state coordinates, coordinate uniqueness and district search. Full suite green (619 jest + 107 engine + 43 data, typecheck clean). E2E not run: this container has no simulator/emulator and no `maestro` binary.
## [2026-08-07] ingest | New default-ON festive reminders: a fourth local-notification family (`festive-reminder`) that pushes one notification on each of 18 famous festivals with festival-specific copy inviting the user to read a named bundled text, and opens that text on tap. Shape follows the three existing families exactly — data-only curated catalog (`notifications/festiveReminders.ts`, no imports from festivals.ts/texts.ts so the planner stays pure) → pure planner (`festiveReminderPure.ts`) → thin expo glue (`festiveScheduler.ts`) → headless `<FestiveReminderScheduler>` in App.tsx. Decisions worth recording: (1) the cap is **soonest-first**, the inverse of the vrat planner's followed-first rule — nobody opted into these, so a festival three days out must not lose its slot to a more famous one four months out, and fame order is only the same-instant tie-break; (2) title = the festival's own name, never concatenated, because §3.0's 10pt/conjunct-slicing trap makes a truncated Devanagari title read as a bug — the customised message lives in the body as `<greeting> · <invite>`, through `contentByLang` so gu/kn re-script; (3) fire time is 07:30, thirty minutes off the 07:00 daily-verse default so the two never land in the same instant; (4) a 120-day window (vs the daily verse's 30) because festivals are ~monthly and a six-week-absent user should still get Diwali; (5) **a festive tap opens a reader on purpose** — the opposite of the daily-verse rule that deliberately stays on the Daily Bhakti tab to protect the resume position — because the body is an explicit invitation to read a named text, and it routes through `buildEntryStartTarget` so it behaves exactly like tapping that text's own card, with a `library.find` validation + ObservanceDetail fallback since a notification armed four months ago can outlive an OTA rename; (6) festivals with no honest content match (Raksha Bandhan, Bhai Dooj) are simply absent rather than aimed at a loosely-related text. `festiveRemindersEnabled` defaults true and an absent key in a pre-feature prefs blob also resolves true, so upgraders are enabled like fresh installs; a hard OS denial flips it off alongside the daily verse. Narrowed the daily-verse reconcile effect from the whole `prefs` object to `dailyVerseEnabled` + `times` so an unrelated toggle can't reschedule the 30-day window. Own Android channel `festive-reminders` (fresh id — attributes are pinned at creation). New `wiki/subsystems/notifications.md` covers all four families, including the recorded gap that they are collectively over-subscribed against iOS's 64 pending limit in the worst case (daily verse alone can claim all 64) with festive deliberately the smallest slice and re-arming last. Synced design.md §38. Tests: festiveReminderPure.test.ts + festiveReminders.test.ts (tsx, wired into test:data), festiveScheduler.jest.test.ts, four new deepLink.jest cases; all suites pass (674 jest + 107 engine + 45 data, typecheck clean, lint unchanged at the one pre-existing `react/no-children-prop` error in TilePressContext.test.tsx). **Pre-existing gap found, not introduced here:** `npm test` exits 1 after `test:readers` and therefore never reaches `test:engine`/`test:data`, because `LocationPickerModal.test.tsx` leaks a VirtualizedList `_updateCellsToRender` timer and emits four "Cannot log after tests are done" warnings; reproduced identically on a stashed tree (108 suites / 663 tests all passing, exit 1). The tsx suites were run directly to verify. Fixing that leak is its own change. `reminders-smoke.yaml` asserts the new card's presence only — Maestro can neither drive a notification tap nor flip a toggle without raising the native permission dialog. E2E not run: this container has no simulator/emulator and no `maestro` binary.
## [2026-08-07] gap | `npm test` (RULEBOOK §0's unit gate) exits 1 after `test:readers` and never runs `test:engine`/`test:data`: `components/__tests__/LocationPickerModal.test.tsx` leaves a VirtualizedList `_updateCellsToRender` timer pending, so four `console.error` act(...) warnings arrive after the suite finishes and Jest fails the run even though all 108 suites/663 tests pass. Predates the festive-reminders change (reproduced on a stashed tree). Fix is to flush/unmount the FlatList inside `act` (or fake timers) in that suite; until then the engine and data suites must be run directly.
## [2026-08-07] ingest | Festive-reminder follow-up — the tap now lands on **Home**, and Home's FOR TODAY row leads with that festival's content. Three changes. (1) `deepLink.ts`: `festive-reminder` dispatches `HomeTab → { screen: 'Home' }` instead of `buildEntryStartTarget(sourceId)`; the message copy is untouched. Rationale, same instinct as the `daily-verse` rule: a tap made from a lock screen should not run a reader's `setProgress` effect and clobber the resume position, the day's Panchang strip and routine banner arrive with the reading, and a notification armed four months ago cannot strand the user on OTA-renamed content because Home recomputes today from today. `{ screen: 'Home' }` is explicit — focusing `HomeTab` alone restores whatever screen the stack was left on, possibly several readers deep. The payload guard now gates on `ruleId` only; `sourceId` stays as the record of what the message promised but no longer routes. (2) `getTodayRecommendationsForDate` reordered into four explicit tiers — curated festive catalog → observance `linkSectionId` → `bestFestivals` metadata → vaar deity — so a festival day leads with the occasion while an ordinary day is byte-identical to before (the weekday tier used to run first, which on a festival day pushed the festival's own reading toward the tail of a list capped at 8 and rendered at 6). Also wrapped the observance lookup in try/catch so a day the calendar cannot solve degrades to the weekday tier instead of throwing through Home's render. (3) New `getTodayRecommendationDetails` returns `{ entry, festivalHi?, festivalEn? }` so the card can render `आज दीपावली है` / `Today is Diwali` in place of the generic recommended line; `getTodayRecommendationsForDate` survives as a `.map(r => r.entry)` view so existing callers and `contentCorrectness.test.ts` are untouched. The catalog is now load-bearing in both `festiveScheduler` and `data/discoveryMeta.ts` — that is the point (one source, so the notification and the homepage cannot disagree) and it is why `festiveReminders.ts` must stay import-free: `discoveryMeta` already pulls in `texts.ts` and `festivalEngine`, so any back-reference would close a cycle. Pinned by a new loop in `festiveReminders.test.ts` that resolves each of the 18 festivals' own date and asserts the FOR TODAY row both contains its `sourceId` (attributed to the festival) and leads with a festival card, plus an ordinary-Tuesday control; `sourceId`s are now also asserted `active` and not `hidden`, since the row silently drops either. `deepLink.jest.test.tsx` rewritten for the Home landing (including a stale/absent `sourceId`), `TodayRecommendationsRow.test.tsx` gains a festival-copy case and its mock renamed `mockRecommendations` (jest.mock factories only reach `mock*`-prefixed out-of-scope variables). Synced design.md §38 (both the festive block and the deep-link table) and §50's For Today. 675 jest + 107 engine + 45 data pass; typecheck clean; lint unchanged. No Maestro change: the row's festival branch only fires on a festival date, so it is not deterministically assertable — `_launch.yaml` asserts only the unchanged `आज के लिए|FOR TODAY` eyebrow.
## [2026-08-08] ingest | Festive Toran shipped (Option A of the four prototyped festive-Home treatments; festive-theme-preview.html rewritten as the pre-implementation gallery showing the header for all 18 festivals with real catalog greetings + engine-resolved next dates, republished to the same artifact). New `components/FestiveToran.tsx`: on each of the 18 catalog festivals Home hangs a garland below the wordmark — one stretched SVG string (`M-4 6 Q150 44 304 6`, preserveAspectRatio none), 5 View-composed marigolds (8 rotated petals, cardThumbActiveFrom/To around a saffronDeep core — pushpa-varsha's blossom grammar, no emoji) alternating with 4 gold leaves at stations `y = 6 + 19·sin(πx/300)`, and a goldChipBg chip carrying the catalog greeting at 12pt via titleScriptFont/contentByLang. Motion: single ±0.7° sway, 6 s alternate, transformOrigin '50% 0%', native driver; useReducedMotion hangs it still. Fixed TORAN_HEIGHT=74 so it can never nudge the Today strip; scrolls away with the wordmark (deliberately unpinned). Garland is a11y-decorative; the chip text is the one accessible element. Driver: new `getTodayFestival(date)` in discoveryMeta — first observance in the festive catalog, walking getObservancesForDate in the same order as the FOR TODAY tier-1 loop, so toran, leading card, and the morning notification always name the same festival even when two catalog festivals share a civil day; engine throw → null → no garland. HomeScreen keys it off useTodayKey so day rollover re-resolves without relaunch. Scope locked with the user: all 18 festivals (not star-marker majors only), no pushpa-varsha one-shot (Option C parked), utsav banner rejected as duplicating the FOR TODAY card. Gotcha worth keeping: a jest suite mounting FestiveToran MUST fake timers (the sway's Animated.loop otherwise holds a real timer and jest never exits — same trap RoutineCelebration.test.tsx already documents); and TestRenderer findAll on testIDs needs a host-element filter (`typeof n.type === 'string'`) or every ornament counts twice. Tests: FestiveToran.test.tsx (6 cases: ornament census, reserved height, hi face, en/gu re-scripting + faces, decorative a11y, reduce-motion mount) + a getTodayFestival block in festiveReminders.test.ts (all-18 date loop asserting catalog greeting + FOR TODAY-lead agreement, Diwali → diwali, ordinary Tuesday → null). Synced design.md §18 item 2, §38 festive block, new §55; wiki notifications page. E2E deliberately none — festival dates are non-deterministic under clearState (same rationale as the §54 auto path). Suite: 681 jest + 107 engine + 45 data pass, typecheck clean, lint unchanged (the one pre-existing TilePressContext error).
## [2026-08-08] ingest | CI on PR #241 was red with all 681 tests passing — root-caused and fixed the 2026-08-07 "npm test exits 1" gap. Mechanism confirmed by minimal repro (3 suites, 26 tests, all green, exit 1): `LocationPickerModal.test.tsx` never unmounted its rendered trees, so the picker FlatList's VirtualizedList cell-batching timeouts outlived the suite and fired into later ones as "Cannot log after tests are done" — which this Jest setup treats as a run-level failure even when every test passes. Fix: track every rendered tree and unmount in afterEach inside act (unmount clears VirtualizedList's pending timer) — the same leak class as the FestiveToran Animated.loop, now documented twice: ANY suite that mounts a timer-scheduling component (VirtualizedList/FlatList, Animated.loop) must either unmount its trees or fake timers, or it can fail the whole run from outside itself. The in-test JapamCounterProvider act() warnings in the CI log were verified to be buffered console noise attributed to a running test, not run-failing — left alone. Second, independent flake hardened in the same pass: `dayAngaResolver.jest.test.ts`'s two full-window tests do 31 days of real sunrise+tithi bisection and blew jest's 5 s default on a loaded container (passed on CI, failed locally under load) — both now carry explicit 30 s timeouts. Consequence worth recording: `npm test` completes end-to-end for the first time, so CI now actually runs `test:engine` (107) and `test:data` (45) — the jest exit-1 had been short-circuiting the && chain, meaning those suites were silently absent from every previous CI run.
## [2026-08-09] ingest | PRD-16 Event Muhurat Finder Phase 1: pure eventMuhurat/abujhMuhurat engines (draft rule tables pinned unverified, chaturmas kshaya-safe + amanta-normalised, asta via kundali longitudes), useMuhuratFinder chunked scan, 4 Panchang-stack screens (ranked results with empty-with-reason; answer-first day detail), Home मुहूर्त tile (grid 15→16, नित्य साधना full-width closer) + Panchang door, 12 tsx engine tests + 5 jest smokes + muhurat-finder-smoke.yaml (sim run pending). design.md §18/§33/§53, RULEBOOK §14 synced.
## [2026-08-09] ingest | PRD-16 slice 2: finder share card (MuhuratFinderShareCard, off-screen capture, non-excluded days only) + month-view muhurat overlay (PanchangHome muhuratOverlay param → ringed days on the shipped calendar grid, auto-expand, dismissable chip). Jest smokes extended; e2e flow gains share-visible + overlay-chip steps.
## [2026-08-10] ingest | Dotted-circle (U+25CC) root cause + Devanagari well-formedness gate. A reader-reported `◌` in BG 14.26 (`भक्ितयोगेन`, i-matra after the virama) turned out not to be a regression: replaying the validator over every commit that ever touched content shows the defect count strictly monotonic — 98 from the first Gita import (#191), 155 after the full Valmiki corpus (#232) — **no commit ever reduced it**. Root cause is structural, not a bad edit: every script check in the repo is a *character-set membership* test (`contentCorrectness` §5's `DEVANAGARI_RANGE`, RULEBOOK §11.12's gate, `build-valmiki-ramayan.py`'s "non-Sanskrit export artifact" guard all ask only whether a codepoint sits in U+0900–U+097F), and an orphaned matra is a legal codepoint in an illegal position, so it passes all of them. There is no U+25CC in the data to grep for; the defect is the sequence. Compounding it: §11.12 gated only the romanization *direction*, which is why the Valmiki builder's `ऺ→र` map went into `devanagari_to_iast()` and left the Devanagari `lines` corrupt (7.16.48 shipped `linesEn "kṣhatritrayān"` beside `lines "क्षत्ऺित्रयान्"`), and why the two `fix-gita-*corruption.mjs` passes (which did fix `?`-as-comma, Bengali danda `৷`, missing spaces from the same dirty scrape) never touched this class. The July gu/kn spec surfaced the nukta subset, sized it at "~6 Gita source strings", and deferred it — actual shipped count 47. Inventory: **205 instances** — 107 in shipped `mobile/src/data` (23 files), 98 in the generator inputs (`BhagwadGita/chapters/*.md` 49, raw scrape 49); six kinds, dominated by matra-after-virama (91, a legacy visual-order encoding converted without reordering the i-matra past the conjunct) and nukta-after-matra (89, legacy `ृ`+nukta faking `ॄ`, plus stray nukta in Hindi prose). New: `data/devanagariWellFormed.ts` (one canonical cluster-grammar rule), `data/__tests__/devanagariWellFormed.test.ts` (sweeps every string in every content JSON, reports the exact field path, wired into `test:data`), `devanagariWellFormed.baseline.json` (shrink-only debt ledger of the 107, fails on stale entries so it cannot rot), `mobile/scripts/verify-devanagari.mts` + `npm run verify:devanagari` (scans the generator *inputs*). `parse-gita.mjs` — a whitespace-only pass-through, which is why hand-patching its JSON never held — now refuses to regenerate while the source markdown is dirty; `build-valmiki-ramayan.py` gained `assert_devanagari_well_formed()` per verse. Deliberate non-fix: the `ऺ→र` map is NOT applied to the Devanagari path, because it would yield `क्षत्रित्रयान्` where the verse means `क्षत्रियान्` — normalizing a defect away converts visibly-broken scripture into invisibly-wrong scripture (§11.3). New RULEBOOK §11.14; §11.12 now states it gates the romanization only. The 107 existing instances are quarantined, not yet fixed.
## [2026-08-10] ingest | Added Guna Milan as a fourth Jyotish tool. The versioned, pure Ashtakoota engine uses the existing Lahiri sidereal Moon and pinned North-Indian matrices; birth inputs are IST-only and require no location. Unknown time enumerates all score-relevant boundaries across the complete IST civil day and returns an exact result only when every combination agrees, otherwise a min–max range without a band or share action. Storage is explicit opt-in, diagnostics stay local, and the share model is an allow-list that cannot accept birth date/time/location. Added independent published golden rows, exhaustive longitude-boundary and pair-matrix tests, an accessible screen test, and one platform-neutral Maestro flow to run separately on iOS and Android.
## [2026-08-10] lint | Rechecked wiki links and review markers after the Guna Milan ingest; no dead wikilinks, unresolved review markers, or contradictions found.
## [2026-08-10] ingest | Guna Milan review correction: restored B. V. Raman's directional Yoni matrix instead of treating it as symmetric (Horse-row/Deer-column 3 vs reverse 1; Lion-row/Buffalo-column 2 vs reverse 1). Unknown-time ranges now list localized possible nakshatras for each affected role, and exact expanded rows translate every class, animal, lord, rashi, and nakshatra rather than exposing enum keys or zero-based indexes. Regression tests pin both matrix orientations and all four reading scripts.
## [2026-08-10] ingest | Guna Milan persistence privacy follow-up: draft saves and clears now use a failure-resilient serialized queue plus generation invalidation. Every explicit Remember-off action queues removal even if the UI has not yet observed a completed save, so a delayed AsyncStorage write cannot resurrect opted-out birth details. A deferred-write regression test pins the save-in-flight → opt-out → save-resumes race.
## [2026-08-10] ingest | Added the Home Widgets subsystem: one fail-closed v1 document planned in JavaScript (14-day IST Panchang + deterministic verses + Japam snapshot), atomic Android SharedPreferences/iOS App Group transport, generated WidgetKit/AppWidget targets, exact cold/warm deep links, gallery/pin UX, and the boundary between Maestro app-flow coverage and real launcher/widget rendering evidence. New `subsystems/home-widgets.md`; index updated.
## [2026-08-13] ingest | Added the PRD-17 Namkaran Phase 1 scaffold to the Panchang/Jyotish stack: a pure Lahiri Moon-longitude → charana engine, whole-IST-day unknown-time bisection, session-default newborn privacy, id-only shortlist, exact/range answer grammar, lazy dev corpus, rashi/muhurat/deity/share doors, and a 27-choice Home-style launcher grid fixed at 3 columns × 9 rows (one-point width slack prevents iOS pixel rounding from wrapping the third tile). The grid is name-first: each current-language nakshatra name fits inside its tile over at most two lines, with no ordinal-number title. The iOS smoke journey passed on a fresh iPhone 17 Pro Max / iOS 26.5 and also exposed/fixed the name-row shortlist control being swallowed by its accessible parent. Release remains blocked: the 108-cell religious convention is `verified:false` and the small development corpus is `releaseEligible:false`; Android smoke is still required separately.
## [2026-08-13] lint | Rechecked wiki links, review markers, and contradiction markers after the Namkaran ingest; all 10 wikilink targets resolve, no page is marked needs-review, and no contradiction marker is open.
## [2026-08-13] ingest | Customer-copy boundary: removed on-device/offline/internet/account/storage/version/DRAFT-review implementation disclosures from Namkaran, Guna Milan, Kundali/Jyotish, reminder, and share surfaces while retaining internal privacy and release gates. RULEBOOK §3 now requires action/outcome copy, PRD-17 Phases 2–3 inherit the rule, and the Panchang wiki records that Namkaran release eligibility remains test- and metadata-gated rather than shown to customers.
## [2026-08-13] ingest | Completed Namkaran prototype points 4–8 in the result experience: fixed-box hero with a collapsed Lahiri disclosure; independent 44 pt shortlist star with fill/tint state; bilingual name-detail sheet with copy-only-name and deity navigation; nine-sound rashi grid; and the existing Namkaran Muhurat hand-off. Targeted Jest, engine/data tests, typecheck, lint (baseline warnings only), and direct iOS simulator inspection covered the path.
## [2026-08-13] lint | Rechecked wiki links, page status, and contradiction markers after the Namkaran result update; all indexed wikilink targets resolve, no page is marked needs-review, and no contradiction marker is open.
## [2026-08-13] ingest | Namkaran screenshot follow-up: capped dynamic-type expansion for navigation and dense controls, strengthened the ReaderHeader line box, made empty filter states resettable, and added the approved Ashwini/Chu → Chudamani prototype record so that path has a real result. Targeted screen tests now pin both recoveries.
## [2026-08-13] ingest | Documented the Annual Answer UI reuse boundary: shared quiet Observance detail/list and Panchang timeline primitives now serve Pitru Smaran without adopting Muhurat's promotional ListCard treatment. The civil-date branch now reuses CalendarDatePicker while the lunar tithi selector remains purpose-built; the dedicated day chip, local annual fact panels, routes, calculations, content, and persistence remain unchanged.
## [2026-08-13] ingest | Completed the Pitru Smaran prototype inventory: per-person opt-in annual reminders, default-on public Pitru Paksha notices, pinned Panchang catalog row, Home and Panchang public/private day chips, and annual plus mapped-Paksha matching. Kept all family data on-device and identifier-prefixed; verified the native iOS Release build and expanded Maestro flow on the dedicated Aadhyatma-Saskatoon-Pitru-Verify simulator.
## [2026-08-13] lint | Rechecked wiki links and review markers after the Pitru Smaran completion ingest; no dead wikilinks or unresolved review markers found.
## [2026-08-13] ingest | Clarified Pitru Smaran discovery and reminder defaults: added an always-present Home DISCOVER card, made the zero-entry Panchang ledger non-dismissible, and defaulted new per-person reminders on only after the shared OS notification grant succeeds. Also strengthened the add-mode segmented control with a separately bounded active half.
## [2026-08-13] lint | Rechecked wiki links and unresolved review markers after the Pitru Smaran discovery/default ingest; no dead links or review markers found.
## [2026-08-13] ingest | Documented Puja Vidhi's occurrence-scoped preparation accordion and swipe-only Daily Bhakti-style conduct reader. Source/convention metadata stays mandatory for review but private in every UI; conduct uses bottom reader dots with no previous/next controls or swipe-helper copy, and completion has no dots.
## [2026-08-13] ingest | Completed the six-entry Puja Vidhi v1 registry: added Diwali Lakshmi-Ganesha, Ganesh Chaturthi Sthapana, Navratri Ghatasthapana, Karwa Chauth, and Maha Shivaratri alongside Satyanarayan (92 guided steps total), wired all festival-day hooks, pinned shipped katha/aarti refs and registry-wide source privacy, and retained pending canonical checks honestly in internal metadata.
## [2026-08-14] ingest | Recorded the Namkaran nakshatra-grid typography incident: `adjustsFontSizeToFit` on a multi-line, fixed-`lineHeight` label collapsed scattered iOS tiles (हस्त · चित्रा · स्वाती) to a few points while ignoring `minimumFontScale`. The in-tile launcher label now holds one fixed, multiplier-capped size across all 27 tiles, pinned by a test.
## [2026-08-14] ingest | Recorded the second Namkaran typography pass: the hero syllable's fixed 58/78 (54/70 on the share card) leading cropped above-shirorekha matras, and five micro labels carried Inter + Latin tracking over Devanagari. Heroes now pin no leading and rely on the container's minHeight; labels route through pillTextStyle. Also noted the name list's header clearance, which the first card's shadow was bleeding across.
## [2026-08-14] ingest | Merged main (PR #263's rashi peer-entry work) into the Namkaran typography branch. Recorded that the same tracked-Inter-over-Devanagari defect arrived on three new labels (`दिन की एक सम्भावना`, `राशि चुनें`, `राशि के नौ चरण`, `इस दिन की सम्भावना`) plus the new rashi screen, so the fix now covers them and the guard asserts over every Devanagari line on the screen instead of a named list. Added `indicSafeTag` to `utils/langType.ts` for mixed-case micro tags.
## [2026-08-14] ingest | Recorded the daily-panchang re-solve fix: the persisted day window ENDED at tomorrow (Home reads yesterday/today/tomorrow and persisted exactly those three), so the first launch after every midnight found its own "tomorrow" cold and — because `composeSolved` returns null on any miss — the Today strip fell back to `—` while a purge sweep, a multiGet and a fresh solve ran off the render path. Persistence was working; its window was one day short. New `panchangDayPrewarm.ts` rolls the window `PREWARM_DAYS` = 7 past today after the day's own solve lands, and the keyspace purge sweep is now once per session instead of once per cold range. Also recorded the two testing traps: engine-call assertions must be scoped to the days a surface RENDERS (the roll-forward legitimately solves beyond them), and the rollover gate fakes `Date` alone via jest's `doNotFake` because faking timers would deadlock the hooks' deferred chain — Maestro cannot express it, since a flow cannot move the device clock.
## [2026-08-14] ingest | Added the build-change derived-cache reset: `utils/derivedCacheReset.ts` compares a fingerprint (OTA updateId · runtimeVersion · bundle version · native build number, read in the isolated `utils/buildFingerprint.ts`) against the last build this device ran and clears the derived caches before anything reads them, so a bug baked into cached output cannot outlive the release that fixes it. Recorded the three things that make it safe rather than destructive: the sweep is an ALLOWLIST of recomputable engine output only (panchang days, observance scans, the widget write-dedupe key) with the chosen city/calendar system, OS-notification bookkeeping and all practice/follow/birth-detail/Pitru-Smaran keys explicitly excluded and pinned by a test that enumerates them; `App.tsx` registers at module scope while both caches await the gate on hydrate AND persist; and the expo-updates/expo-constants read stays out of the cache dependency graph because Jest cannot parse them. Also recorded the AsyncStorage-mock trap that surfaced while testing it — spying on a method that is already a jest.fn means a call-through recurses forever.
## [2026-08-14] ingest | Narrowed the build-change reset to computed-calendar output only, per the product intent: it sweeps the panchang/muhurat day solves (`panchang-days:`, legacy `muhurat-days:`) and the festival/vrat date scans (`observances:`), and nothing else. The widget's write-dedupe key was dropped from the allowlist — derived, but not calendar output, and redundant anyway since `WidgetCoordinator` re-plans on every pass and rewrites whenever the payload actually changes. It now sits in the test's must-survive list rather than being omitted, so a future change that starts sweeping it fails a test instead of passing silently.

## [2026-08-14] ingest | PRD-19 Phase 2B shipped: vidhi search rows (searchIndex + SearchScreen routing), Observance Detail "How to observe" card, Home DISCOVER spotlight, keep-awake in conduct (expo-keep-awake dep), 'vidhi' RoutineItemKind + AddToRoutineButton on recurring vidhis. Content: liturgy hand-offs (ganesh-stotram, durga-stotram, sandhya-deepam), inline Panchakshara on Shivaratri japa — registry now 96 steps / 12 mantras. Updated subsystems/puja-vidhi + subsystems/routine.

## [2026-08-14] gap | Canonical-edition sign-off for all six vidhis + Phase 3 shraddha vidhi remain blocked on an authoring environment with content egress (archive.org/DrikPanchang unreachable here; dated attempts recorded in each entry's canonicalEditionStatus).

## [2026-08-15] ingest | Closed the third and last shape of "today's panchang loads slower than the homepage". The first two reports were about the cache being cold when it shouldn't be (#265, persisted window ended at tomorrow) and about work queued in front of the read (#268, an InteractionManager gate and a whole-keyspace purge sweep). Both were fixed and the card still arrived late, because the remaining problem was WHEN the read was allowed to begin: the scope key needs both panchang preferences, and the calendar system was read lazily by its first subscriber — Home's Today strip, which only mounts after `AppReadyGate` opens the splash on the font-scale/language reads. So the multiGet answering "what is today's panchang" was the launch's THIRD serial storage round trip, behind a screen that had already painted everything else from bundled JS. New `panchangPrefs.ts` owns both preferences behind one memoized multiGet (they are read together because together they ARE the scope key) and `panchangLaunchPrefetch.ts` turns that into warm days from App.tsx module scope, concurrently with the splash gate; the location provider and calendar-system store both seed from that one read, so `useMuhurat`'s cache-only useState seed composes on the FIRST render. Recorded the four traps: the prefetch must stay hydrate-only (moving I/O earlier must not drag astronomy onto the launch path), it must warm exactly the shared `todayMuhuratDayKeys()` because `composeSolved` returns null on any miss, `panchangPrefs` may import only AsyncStorage + locations.ts since both the expo-location-bearing context and the prefetch import it, and the memoized read must be reset between Jest tests. The new suite carries a deliberate non-vacuity case asserting the first render IS blank without the prefetch.

## [2026-08-15] ingest | Fixed the reported "15 August is a Saturday but the app says Tuesday". The engine was innocent — `computePanchangForDate`'s vara and `buildCalendarMonth`'s cell order were both correct. Both calendars (the Panchang month grid and the Jyotish `CalendarDatePicker`) rendered all 42 cells into ONE `flexWrap: 'wrap'` row and produced columns with `width: ${100 / 7}%`. Yoga resolves percentages in 32-bit float, so on some container widths seven cells sum to a hair OVER the container (320.000008 pt inside 320 pt) and Yoga's bare `>` line-break test wraps the seventh — six columns under a seven-column header (the header has no flexWrap and kept all seven), sliding every date off its weekday. 15 Aug 2026 is grid index 20, `20 % 6 == 2` → column 2 → मंगलवार. Verified against the real Yoga (`yoga-layout`): the month grid broke at 390/411 dp and the picker at 375 dp, while 360/393/412/428 were fine, which is why it read as intermittent. New `calendarWeeks()` chunks the month into six rows of seven `flex: 1` cells, so the column count is structural at any width (checked 200–600 dp). Recorded in subsystems/panchang Gotchas alongside the Namkaran tile-width sibling, and pinned by `calendarGrid.test.ts` (column index == getDay() across 96 months + a source guard on both files) and two CalendarDatePicker render cases.

## [2026-08-16] ingest | Added a nationwide pincode tier to the location picker, growing the resolvable locations from 394 to 18,860. Origin: Kolhapur — a Shakti Peeth already pinned in the Theerth catalog — was absent from `MAJOR_CITIES`, so a Kolhapur user's GPS fix snapped to Panaji, 135 km away and in another state, and got Goa's sunrise. The picker now takes a 6-digit pincode as well as a city name. Data comes from joining two npm datasets (the container's egress is package registries only, same constraint as the Rajasthan tehsil pass): `india-pincode-search` for pincode→state/district/taluka and `pincode-lat-long` for coordinates, 99.0% joining, gated on no-geocode / 0,0 null island / India bbox to 18,466 rows, reproducible via a committed `scripts/build-pincodes.mjs`. Unlike the Rajasthan postal extract this data needed no district-box gate — only 18 coordinates are shared by more than one pincode, so the mass snapping-onto-district-HQ that forced the percentile box there is simply absent. Three findings shaped the design and are the reason it is not just "a bigger CITIES". (1) COVERAGE IS UNEVEN AND CAN REGRESS USERS: the geocoder carries 1 of the directory's 207 Jammu & Kashmir pincodes and 19 of 48 in Arunachal, so a Srinagar fix's nearest pincode is 156 km away in Doda while the bundled `srinagar` entry sits on top of it — `snapToNearestLocation` therefore takes whichever of the two tiers is genuinely closer (ties to the city, which has the better label) rather than always preferring a pincode, and both directions are pinned. (2) NO HINDI PLACE NAMES EXIST in either dataset and `transliterate.ts` runs Devanagari→gu/kn rather than Latin→Devanagari, so pincodes cannot satisfy the `nameHi` Devanagari invariant every `City` row carries; instead of machine-transliterating 18k names into plausible-but-wrong spellings the tier labels itself `४१६००१ · महाराष्ट्र` from Devanagari digits plus one of 36 hand-authored state names, which is real Devanagari and so transliterates into gu/kn for free. (3) BOTH directory name fields are needed and both are misleadingly named — its `city` is the district and its `district` is the taluka, and neither alone is the familiar name (416001 is Kolhapur/Karvir, 781001 is Kamrup/Guwahati), so both ship and the row collapses them when equal. The 700 KB table sits behind a lazy `require` and is warmed only after the picker opens, so it never reaches the launch path #268/#269/#272 cleared; `panchangPrefs` imports only the `isPincodeCityId` regex and validates a stored `pin-` record structurally (range-checked labels + coordinates) because it cannot look one up. Two assumptions were measured rather than trusted: elevation is inherited from the nearest bundled city and can be 543 m wrong (Kolhapur takes coastal Panaji's 7 m), but against `astronomy-engine` that moves sunrise 7.5 seconds, so no elevation dataset is worth 18k rows; and the dataset is vintage enough to spell Chhattisgarh "CHATTISGARH", predate the Ladakh split, and put Kolhapur's own centroid 19 km off — all cosmetic, since coordinates are what feed sunrise. Two existing GPS tests legitimately changed contract (a Varanasi and a Mumbai fix now resolve to nearer pincodes) and were updated rather than worked around. Full suite green: typecheck, 1108 Jest, 233 engine, 71 data. E2E not run — no simulator or `maestro` binary in this container.

## [2026-08-16] ingest | Fixed Puja Vidhi's back-navigation: Home's DISCOVER card (and the search rows / routine items) reached the catalog with a cross-tab `navigate('PanchangTab', …)`, so back popped to the Panchang calendar — a tab the user never chose, whose default mode carries no vidhi door, leaving the flow they had just opened unreachable. The three vidhi routes are now declared once in a shared `VidhiStackParamList` that both `HomeStackParamList` and `PanchangStackParamList` intersect, and registered in BOTH navigators; the screens type against the shared list so one component serves both mountings. Every door now pushes in place. The one genuine cross-stack hop left — conduct → shipped readers, which live only on the Home stack — goes through the new `navigateToHomeStackTarget`, which checks `getState().routeNames` and pushes in place or falls back to `HomeTab`. Recorded as RULEBOOK §6.0 (the general rule for a flow with doors on two tabs), design.md §62, and updated subsystems/puja-vidhi + subsystems/routine.

## [2026-08-16] ingest | Audited every Home entry point for the vidhi back-navigation defect and found a worse, distinct one: the DISCOVER widgets spotlight hand-rolled `navigate('MoreTab', { screen: 'WidgetGallery' })` with NO `initial: false` — the only such site in the codebase, while 10+ others carried it. The tab bar is lazy, so tapping that card before ever opening More made WidgetGallery the More stack's INITIAL route: dead back button, and the whole hub (Wishlist, Profile, Reminders, Japam Alarms, Pitru Smaran) unreachable until app restart. The Pitru Smaran day chip — which renders on Home's Today strip, a common first touch of the More tab — had the same defect on its detail hand-off. Added `moreTabTarget` mirroring `panchangTabTarget`, routed all six MoreTab callers through it, and both helpers now type `params` as required-when-the-route-requires-it (the old `params?:` return only compiled because most callers went through an untyped `useNavigation<any>()`). New `navigation/__tests__/tabTargets.test.ts` scans all source for the hand-rolled form; HomeTab is exempt (eagerly mounted as the first Tab.Screen) and that exemption is asserted against TabNavigator's order rather than assumed. Verified non-vacuous by reintroducing the bug. The other Home cross-tab cards (व्रत, मुहूर्त, कुंडली tiles; Pitru Smaran and Daily Verse spotlights) are NOT the vidhi defect: their landing screens each carry a door back into the flow (Panchang calendar hosts MuhuratFinderDoor and the day's observance cards; MoreHome has rows for both More flows), so back is recoverable — recorded as a deliberate finding, not fixed. RULEBOOK §6.0 (new) states the helper rule; §6.0.1 is the former §6.0. design.md §32 gained a "where a card's target lives" para.

## [2026-08-18] ingest | Built PRD-16 Phases 3+4 (lagna-grade windows; personalised Tarabala/Chandrabala), completing the Event Muhurat Finder short of Phase 5/Vivah. Phase 3: instead of adopting the PRD's seeded-root-search sweep, a closed-form ascendant (`ascendantSiderealLongitude` in kundali.ts — the standard RAMC/obliquity formula IS the rising ecliptic-horizon intersection computeLagna bisects for; agreement verified <1e-12° over 5,000 samples) made the lagna sweep nearly free: 12–13 spans/day at ~200 trig evals, measured +3.6% on computeDayInputs against the ≤25% gate, so `DayInputs.lagnas` persists (cache v3). Window pass now splits at lagna AND anga boundaries before grading (kshaya-aware; <24-min parts dropped, never clipped) — the 17 Aug 2026 morning Amrit now *starts* at its 6:07:57 lagna boundary because the 4-min lead falls under the floor. Two traps worth remembering: ① the hora layer is "tie-break only" and the first implementation sorted (tier, hora) — which silently flipped 17 Aug's best window from Amrit to Abhijit and broke three pinned suites; the correct key order is tier → preferred lagna → window priority → hora, i.e. a tie-break breaks TIES, it does not reorder the Phase-1 priority. ② Landing late-onset Vishti (PanchangData.lateVishti — the karana after the sunrise karana, one extra bisection on ~13% of days) re-flipped a published Phase-2 pin: 27 Aug 2026 was "offered via its Purnima windows", but Purnima's first half IS Vishti (the eve-of-Raksha-Bandhan Bhadra, 9:09 AM–9:32 PM) — Phase 2's flip table was itself blind to the afternoon Bhadra, so the pin was rewritten to assert the exclusion, not deleted. The Phase-1 drikfixture debt landed with rows from the PUBLISHED Nov-2026 Griha Pravesh list as recorded in the PRD/TRD (this container has no content egress — drikpanchang.com is proxy-blocked), and the known Chaturmas-reading divergence (11/14 Nov listed publicly, excluded by the shipped tithi-span reading) is asserted AS a divergence naming `chaturmas`, so a future convention change fails the test loudly. Lagna preference tables ship EMPTY (inert) with candidate rows in conventions/muhurat-lagna-v1.md; दिशा शूल ships populated-DRAFT (यात्रा needs it to function — the Upanayana-masa precedent). Phase 4: taraChandraBala.ts is deliberately NOT the Guna Milan Tara koota (bidirectional half-scores) — one-directional, nine named classes, जन्म contested; a guard test asserts the two conventions disagree on the जन्म case so nobody "unifies" them. The strip annotates only; share-card and reminder-copy absence are pinned. Jest gotcha: the day detail's cold-store solve under the instrumented engine can exceed 100ms, so MuhuratPersonalStrip.test polls (waitFor) instead of sleeping a fixed settle — a fixed 120ms still raced. Docs synced same PR: design.md §60, RULEBOOK §17.2/9/10/12, both PRD status lines, this page. Maestro phase3/phase4 smokes authored; no simulator in this container — device runs owed.

## [2026-08-19] ingest | Closed the standing content-egress gap across the recent PRDs. All eight Upvas entries now carry two-plus sources and are verified; monthly Shivaratri/Janmashtami rules no longer inherit annual procedures. Opened Drik, Dharma Sindhu chs. 17–18 and B. V. Raman to correct six conservative Event Muhurat rule intersections and replace stale URLs, while retaining `verified:false` until all 12 occasions have independent city/year goldens. Namkaran now pins two complete 108-pada tables plus Gana/deity references, but keeps the human variant decision and 12+12 corpus gates closed. Opened Gita Press code 592 to verify four puja canonical chapters, bounded Karwa Chauth and Satyanarayan edition gaps precisely, and added the Shraddha/Tarpana source dossier distinguishing narrow tila-tarpana from full parvana-shraddha. Typecheck, 252 engine tests and 75 data/content tests passed.

## [2026-08-19] lint | Rechecked all indexed wikilinks, page statuses, contradiction markers and prior gap entries after the source ingest. No dead/orphan indexed pages, needs-review pages or contradiction markers found. The 2026-08-14 content-egress gap is superseded: access is restored; remaining gates are two exact-edition/editorial reviews, Event Muhurat goldens, Namkaran variants/corpus, and the Shraddha scope decision rather than blocked networking.

## [2026-08-20] ingest | Registered the narrow, source-backed household tila-tarpana remembrance as the seventh Vidhi (106 steps / 12 mantras overall), with no inline formula or claim of complete Shraddha. Wired personal-detail, Pitru-Paksha overview and public Sarvapitri doors, personal-tithi occurrence scoping, More-stack navigation, local Gita 15/2 hand-offs, search/catalog discovery, tests and the extended Pitru Maestro flow.

## [2026-08-20] lint | All 12 indexed wikilinks resolve to the 12 current pages; refreshed Puja Vidhi, Panchang and index coverage; no needs-review/stale pages or open contradiction markers. The 2026-08-19 Shraddha scope decision is superseded by the implemented narrow household boundary; device Maestro evidence remains a release gate rather than a sourcing gap.

## [2026-08-20] ingest | Native verification: generated a fresh iOS Release build from this checkout and passed the full extended Pitru Maestro flow on iPhone 17 Pro Max / iOS 26.4. The run covered the sourced guide, Gita 15 hand-off, local Back to conduct at step 8/10, guide/person Back chain, cache re-entry, delete cleanup and civil-date branch. Android remains the separate device gate.

## [2026-08-20] lint | Rechecked the indexed pages and integration wording after native verification; all 12 links resolve, no needs-review/stale page or open contradiction marker exists, and iOS-pass versus Android-pending evidence is stated consistently.

## [2026-08-24] ingest | Built multi-person Jyotish: birth details are now a ROSTER (`@vedansh:kundali-profiles:v1` = `{activeId, people[]}`, cap 8) with one active selection that every personalised surface reads — Kundali result, the Jyotish landing's Rashifal card and chart glance, Daily Rashifal, and the muhurat finder's आपके लिए Tarabala/Chandrabala strip. Shape follows the existing split: `panchang/birthProfiles.ts` is the pure model (it also became the home of `BirthProfile`/`validateBirthProfile`/`birthProfileToInput`/`parseStoredBirthProfile`, re-exported from `useKundali.ts` so no importer moved) and `birthProfileStore.ts` is AsyncStorage + one snapshot + subscribers + a serialized write queue — the panchangDayStore ⇄ panchangDayCache pattern one layer up. `useKundali()` deliberately KEEPS its single-profile shape (`profile` is the active person; `saveProfile`/`clearProfile` act on them), so Guna Milan autofill and the landing compiled unchanged, and grew `people`/`activeId`/`selectPerson`/`addPerson`/`updatePerson`/`removePerson`; `useBirthProfileRoster()` is the shared subscription, which is how a chip tap on the landing reaches `useMuhuratBala` on the same render instead of via its old focus listener. Four decisions worth remembering. ① MIGRATION DELETES THE LEGACY KEY: a valid `@vedansh:kundali-birth-profile:v1` becomes person one and the old record is removed, because leaving it would keep a readable copy of their birth details that survives removing that person; an UNREADABLE legacy record is never deleted and still reaches the shipped corrupt-profile recovery state (the strip suite pins that case through the migration path). ② A FAILED READ CANNOT BE MEMOIZED BY `hydrated`: the store publishes `hydrated: true` on a read failure so surfaces show recovery rather than spinning, which made `hydrated` a false retry gate — a test written for the `panchangPrefs` lesson caught it, and a separate `lastReadFailed` flag is the fix. ③ "Who is active" must be resolved INSIDE the write queue (`saveActivePerson`/`removeActivePerson`), or a read-then-write saves into a person another surface just removed. ④ COPY IS GATED ON `people.length > 1` AND a name, never on the roster existing, so a one-person device is byte-identical to what shipped ("आपके लिए", "From your Kundali") while a shared phone names the person — the banned-implementation-copy engine test also caught the cap message's "इस उपकरण पर" and it was rewritten. UI is one new control, `components/PersonChips.tsx` (chips not a dropdown: whose chart it is must be visible state, 44 pt floor, 1.25 font cap, name-or-birth-date label); `+ जोड़ें` opens a blank `Kundali { newPerson: true }` form beside the saved people, removing one of several lands on a survivor, removing the last returns the guest state. Green: typecheck, 158 Jest suites / 1176 tests (new `birthProfiles.jest.test.ts` + `MultiProfileJyotish.test.tsx`, extended `MuhuratPersonalStrip`/`KundaliExperience`/`derivedCacheReset`), 296 engine, 23 widget, 75 data, lint 0 errors. `.maestro/multi-profile-jyotish-smoke.yaml` authored; no simulator or maestro binary in this container, so the iOS/Android device runs are owed. Docs synced same change: design.md §51 + new §51a, RULEBOOK §14.4/§14.5/§17.12, subsystems/panchang.

## [2026-08-25] ingest | Built PRD-23 Bhog, Naivedya and Vrat Food: ten verified bilingual profiles with two-plus independent sources, private provenance and explicit regional/sectarian variance. Added the verified-only `bhogId` hook, shared Observance/Vidhi guidance panel, a namespaced occurrence-scoped kitchen checklist that does not alter samagri progress, and shared-list integration. Source adjudication rejected the candidate brief's universal Tulsi-plucking and durva prohibitions, preserved the ordinary-Ganesha versus Ganesh-Chaturthi Tulsi exception, and kept Shivaratri abhisheka ingredients distinct from food. Added [[bhog-naivedya]], RULEBOOK §21, design §65.1, PRD/tests and an extended Vidhi Maestro path; iOS/Android device runs remain the release gate.

## [2026-08-25] lint | Rechecked the 13 indexed pages and all wikilinks after PRD-23 ingest: no orphan/dead link, needs-review page, duplicate subsystem or contradiction marker found. Historical gap entries remain as append-only evidence and are superseded by their later ingest/lint records where resolved; device Maestro evidence is the only new PRD-23 release gate.

## [2026-08-25] ingest | Closed PRD-23's verification gates: the full mobile command passed typecheck, 25 widget tests, 1,217 Jest tests in 163 suites, 303 engine tests and 75 data tests; lint stayed at zero errors. The same [[bhog-naivedya]] Vidhi flow passed separately on iOS 26.4 and Android 16/API 36, with Android using an embedded release bundle and disabled network to exclude unrelated Metro or OTA content. The deterministic Panchang catalog door now keeps its final Puja tile reachable, and the E2E verifies independent Bhog-kitchen versus ritual-samagri checked states through conduct-mode completion.

## [2026-08-25] lint | Refreshed [[bhog-naivedya]] and [[e2e-verification]] with the completed cross-platform evidence; indexed-page and wikilink checks remain clean with no current review, duplicate, orphan, dead-link or contradiction finding.

## [2026-08-26] ingest | Completed all PRD-23 content phases: 39 verified bilingual profiles now cover every genuine vrat/upavas rule (68/68) through 108 published URLs on 50 domains. Added recurring, annual, advanced and regional guidance while keeping fast food, naivedya, ancestor offerings, abhisheka and parana distinct. Corrected Chandra Darshan, Ishti/Anvadhan and Shraddha Dates from fasting categories to ritual-calendar records; Shraddha retains the narrow sourced `pitru-offering` profile. Added an exhaustive live-catalogue coverage gate so any future vrat/upavas row without verified content fails tests.

## [2026-08-26] lint | Rechecked 15 wiki pages and 60 wikilinks after the PRD-23 all-phases ingest: no dead link or current review/contradiction marker was found. Full static/content validation passed against the merged `main` (304 engine and 77 data/content tests), and the expanded bundle passed `vidhi-smoke.yaml` on iOS 26.4 after one XCUITest launch-driver retry. Android all-phases execution remains a separate release gate; the 2026-08-25 Android result covers the earlier v1 bundle only.
## [2026-08-25] ingest | Fixed the Kundali Dasha card reporting the Mahadasha's window under an Antardasha headline: `KundaliScreen` computed its date range, progress bar and elapsed/left from `currentDasha.maha`, so a Rahu Antardasha displayed Mercury's full 17-year span (`29 Apr 2016 — 29 Apr 2033`, `10 y 3 m elapsed`). Both spans now get their own labelled line, all three readings track `antar ?? maha`, and `formatDuration` gained a sub-month day branch. Synced design.md §51, subsystems/panchang.md (Dasha detail + new gotcha), the Jest regression and the Maestro smoke.

## [2026-08-25] ingest | Dasha current-period card now shows BOTH running windows: since Mahadasha and Antardasha are nested and simultaneously current, the card renders two labelled rows — each with its own dates, progress bar and elapsed/left (testIDs `dasha-progress-maha`/`dasha-progress-antar`) — plus the earlier level captions on the Antardasha chip row and the MAHADASHA TIMELINE eyebrow. Synced design.md §51, subsystems/panchang.md, Jest and Maestro.
## [2026-07-31] ingest | Added the source-candidate manifest for 20 missing Chalisas and 19 missing Aartis that map only to the existing 21 deity ids. Captured identity anchors, two-source candidates where available, and explicit holds for variant, provenance, and rights risks; competitor content remains taxonomy-only and no reader/library data was activated.
## [2026-07-31] lint | Rechecked the 10-page wiki after the content-parity ingest: no dead wikilinks, orphan pages, or needs-review pages.
## [2026-07-31] ingest | Expanded the existing-deity content-parity research beyond Chalisa and Aarti. Captured an 826-row competitor catalog snapshot, separated 768 other-form records, identified present/partial/variant-review states, documented semantic deity-mapping exclusions, and proposed a one-item-per-existing-deity first acquisition wave. No devotional text or app registry was activated.
## [2026-07-31] ingest | Integrated Rudrashtakam as the first independently sourced parity acquisition, reusing the existing Shiva deity, Ashtakam registry, shared reader, discovery/routine/search/progress surfaces, and Shiva background. The complete 8-verse hymn plus phalashruti has line-matched IAST and original editorial Hindi/English meanings; data/type/reader gates and first-to-last iOS + Android reader flows passed.
## [2026-07-31] lint | Rechecked the 10-page wiki after Rudrashtakam integration: no dead wikilinks, orphan pages, needs-review pages, or contradictions. The existing shared-reader-body gap remains intentionally tracked.
## [2026-08-26] lint | Rechecked the wiki after merging current main into the Rudrashtakam content-parity branch: preserved both the Ashtakam and Vālmīki reader documentation, with no dead wikilinks, orphan pages, needs-review pages, or contradictions introduced by conflict resolution.

## [2026-08-30] ingest | Integrated 12 approved 1024×1024 WebP background plates: dedicated Lakshmi, Surya, Radha–Krishna, Kubera, Ganga, Parvati/Bhavani, Narasimha–Prahlad, Dattatreya, Shani, Kali and symbolic Navagraha art plus the Kavacham category plate. Wired deity and reader registries, corrected Konark to the Surya deity mapping, and added exact identity assertions; the 12 production assets add 2,314,372 bytes (2.207 MiB) before store-level packaging. Refreshed [[overview]] with the typed background registry contract.

## [2026-08-30] ingest | Fixed Sankashti Chaturthi and Karwa Chauth resolving one day late. Both are moonrise (chandrodaya-vyapini) vrats — the fast ends with the moon sighting and arghya — but the matcher had only a sunrise rule, so Bhadrapada 2026 landed on 1 Sep (moonrise 9:22 PM, in Panchami) rather than 31 Aug (moonrise 8:39 PM, inside Chaturthi). Added `ObservanceRule.dayRule` with a `chandrodaya` case (first-of-two-moonrises dedupe, udaya fallback when no moonrise falls inside the tithi) over a gated `tithiAtMoonrise` in `engine.ts`, retagged the two rules, and regenerated `precomputedObservances.ts` — Sankashti moved in 6 of 12 lunations in 2025 and 5 of 13 in 2026, Karwa Chauth only in 2027 and 2031, and nothing else changed. Also closed the "तिथि तक H:MM leaves the rest of the day unnamed" report: `successorTithiToday` adds a handover line to the Muhurat glance-card kicker and the Tithi tile, and a moonrise-vrat line names the parana instant on chandrodaya observance cards. Synced design.md §33, RULEBOOK §23 (new), `panchang/VERIFICATION.md`, and this page.
## [2026-08-30] ingest | Added the two missing Teej vrats: the catalog carried only Hartalika Teej (Bhadrapada Shukla 3), so Hariyali Teej (Shravana Shukla 3) and Kajari/Badi Teej (Bhadrapada Krishna 3 — 31 Aug 2026, the reported "no vrat on Tritiya" day) rendered "no vrat or festival". Both are udaya-tithi rules verified against published 2024–2026 dates (Hariyali 7 Aug 24 / 27 Jul 25 / 15 Aug 26; Kajari 22 Aug 24 / 12 Aug 25 / 31 Aug 26), each with a sourced bhog profile (ghewar; neem pooja + sattu/Satudi parana) to satisfy the PRD-23 coverage gate (now 70/70 rules, 41 profiles). Bumped observanceCache CACHE_VERSION 2→3 — it also covers the chandrodaya matcher change, which had shipped without the bump — and regenerated precomputedObservances.ts (only the two new ids added). Synced the bhog wiki page counts.
## [2026-08-30] ingest | Added Bahula Chaturthi (Bol Choth) — the named children's-welfare vrat on Bhadrapada Krishna Chaturthi that the generic monthly Sankashti card did not convey. Chandrodaya day rule like its Sankashti sibling (fast concludes after the evening Godhuli cow-and-calf puja and moonrise; published 12 Aug 2025 / 31 Aug 2026 match the engine), with a sourced bhog profile (millet fare, milk products abstained in honour of the cow) — coverage now 71/71 rules, 42 profiles. Precomputed table regenerated (only the new id added); RULEBOOK §23, VERIFICATION.md and the panchang/bhog wiki pages updated to name all three chandrodaya rules.
## [2026-08-30] ingest | Fixed the madhyahna half of the Class B day-shift: Ganesh Chaturthi, Ram Navami, and the monthly Vinayaka Chaturthi are fixed by the tithi at MIDDAY (sthapana/janma worship), and udaya matching named the next day whenever the tithi opened shortly after sunrise — Ganesh Chaturthi 2026 resolved to 15 Sep against the published 14 Sep, Ram Navami 2026 to 27 Mar against 26 Mar. Added `tithiAtMadhyahna` (sunrise–sunset midpoint, gated like `tithiAtMoonrise`, shared sunset memo) and generalized the chandrodaya matcher into `matchesInstantVyapiniRuleOnDate`, parameterized by the instant solver. Published-date anchors pinned for 2024–2026 plus the Vinayaka-rides-Ganesh-Chaturthi invariant; precomputed table regenerated (only the three rules moved: ganesh 2026, ram-navami 2026/2028, ~20 Vinayaka lunations). verify:observances Class B shrank 9 → 7 (only pradosh Diwali/Dhanteras and nishita Maha Shivaratri remain). Synced RULEBOOK §23, VERIFICATION.md, this page.
## [2026-08-30] ingest | Titled Sankashti day cards with the occurrence's published name: the generic "संकष्टी चतुर्थी व्रत" hid that 31 Aug 2026 is the big Heramba Sankashti. New pure `sankashtiNames.ts` maps the occurrence day's purnimant month to the Ganapati form (हेरम्ब/लम्बोदर/वक्रतुण्ड …, विभुवन for an adhik lunation, अंगारकी flag on Tuesdays), verified against the published lists including Vibhuvana on 3 Jun 2026 and Angarki on Tue 29 Sep 2026; the day-panel ObservanceCard uses it with a rule-name fallback, all other surfaces unchanged. Synced design.md §33.5 and the panchang wiki page.
## [2026-08-30] ingest | Added Bhadwa Chauth (चौथ माता व्रत) — the Rajasthani identity of Bhadrapada Krishna Chaturthi, distinct from the Gujarati Bol Choth on the same tithi: a suhag vrat to Chauth Mata and Vinayak Ji (Chauth Ka Barwara, Sawai Madhopur), day fast concluded with the evening moon arghya and the bayana to the mother-in-law. Chandrodaya day rule shared with its three siblings (equality with Bahula pinned 2024–2028), sourced churma-laddu bhog profile (coverage 72/72, 43 profiles), precomputed table regenerated with only the new id. RULEBOOK §23.2, VERIFICATION.md and both wiki pages updated to the four-rule chandrodaya set.

## [2026-08-31] ingest | PRD-27 शुभ योग shipped: pure `shubhYoga.ts` (सर्वार्थ/अमृत सिद्धि vāra×nakshatra tables, रवि योग inclusive Sun→Moon count, द्विपुष्कर/त्रिपुष्कर tithi×vāra×nakshatra) over kshaya-aware anga segments of the vāra-day; annotate-only pinned structurally (eventMuhurat must not import it). Surfaces: ShubhYogaCard on the Panchang day panel + finder day detail, शुभ योग rows on MuhuratCardBody, chips on finder result cards via the shared MuhuratChip (dosha tone reused on excluded answers). The nitya-yoga field relabelled नित्य योग everywhere (the सिद्धि naming collision). All window ends through formatEndInstant; 26:12 banned. Tables DRAFT (verified:false, release-gating) in conventions/shubh-yoga-v1.md — snippet-sourced, §10 outstanding. Synced design.md §33/§60/§69, RULEBOOK §24, [[panchang]]; suites shubhYoga.test.ts + ShubhYogaCard.test.tsx; .maestro/shubh-yoga-smoke.yaml authored (device run owed).
## [2026-09-02] ingest | Built PRD-41 जिज्ञासा (Ask Vedansh), Phases 0–3: `mobile/src/ask/` deterministic resolver (fold with abugida inherent vowel + Hindi schwa deletion, registry-derived lexicon with recurring-observance classes, specificity floor, hard slot gate, stance guard that declines predictive questions), 13 intents over existing engines, 199-question golden corpus at 100%/0 wrong, launch-path import guard; answer-first SearchScreen with AskAnswerCard/AskAbstainCard and rotating placeholder; TodayVidhanScreen briefing of standing questions via Home DISCOVER card; ObservanceDetail ask-from-context. Recorded the two false-tag classes the prototype found (class-vs-instance, over-eager stemming) and the Hindi/Sanskrit fold gotcha. design.md §71, RULEBOOK §25, wiki [[ask]].
## [2026-09-02] ingest | Removed full verse-pool materialisation from Home routines, widgets, reminders, and Daily Bhakti; cold widget links now mount their target tab directly.
## [2026-09-03] ingest | PRD-28 पर्व-अर्क Phase A shipped: additive `arcId`/`arcRole`/`arcOrdinal` on eight existing rules (Ganesh Chaturthi → Anant Chaturdashi, Navratri → Dussehra, Diwali's four days) with the arc shape in pure `panchang/arcs.ts`; the sthapana → visarjan solver (1½/3/5/7 by civil-day count, 10 binds Anant Chaturdashi — 12 civil days in 2026); occurrence-scoped choice at `@vedansh/parv-arc` (checklist-store shape, stale year = no choice); visarjan reminders riding the vrat family via `visarjanReminderInputs` + a `titleHi` planner override; `ArcStrip` on Observance Detail (chooser with NO default, honest day counts from dates, Kanya Pujan hand-off into the shipped navratri vidhi/PRD-23 bhog list three days before Vijayadashami, verified-only visarjan-vidhi door). Phase B: `VidhiEntry.status` + verified-only registry accessors; `ganesh-visarjan-uttar-puja` and `durga-visarjan` authored as DRAFT (network refused in-session — review scheduled in the PRD). design.md §33/§62/§65.2, RULEBOOK §19/§26, `.maestro/parv-arc-smoke.yaml` (device run owed), 17 tsx + 18 Jest tests added.
## [2026-09-03] ingest | cold-start notification tap now resolved pre-mount like the widget URL (shared `StartTarget`, `coldStartTargetFromNotification`) — notifications.md + home-widgets.md updated
## [2026-09-03] ingest | cold-start resolution extended to every notification family — `resolveNotificationTarget` is the single warm+cold table, `StartTarget` is now `{ name, params }` over TabParamList; notifications.md + home-widgets.md updated
## [2026-09-03] ingest | widget-landing audit: all three widget URL shapes verified planner→native→parser→StartTarget; fixed HomeTab notification targets (RoutineToday, JapamCounter) missing `initial: false` as cold-start initialParams
## [2026-09-03] ingest | root-caused the stuck Panchang widget tap: nested targets passed as a tab's `initialParams` are re-consumed on every tab focus, pushing duplicate PanchangHome screens; cold starts now use NavigationContainer `initialState` (`buildInitialNavigationState`)
## [2026-09-03] ingest | Panchang widget tap still reported stuck (not weight: the panchang-only module delta is 0.82 MB / 70 modules); ruled out cycles, react-freeze, runaway renders, lazy gate; hardened the one path unique to it — preload the lazy chunk pre-mount + StackLoadBoundary + Home fallback
## [2026-09-03] ingest | root-caused the dead Panchang widget tap (iOS): the `.accessoryInline` branch had no `.widgetURL`, so the advertised Lock Screen Panchang widget was inert — tap did nothing. Fixed + per-branch guard in catalog.test.ts
## [2026-09-04] ingest | Read-aloud fan-out: wired `useReaderReadAloud` + the toggle-row `ReadAloudButton` pill into the 19 readers that v1 (July 2026) had left without TTS — Aarti, Ashtakam, Kavacham, Stuti, Suktam, Sanskar, Vrat Katha (prose branch, `katha-<id>` sourceId), Bajrang Baan, Hanuman Ashtak, Krishna Stotram, Ram Stuti, Ramcharitmanas, Shiva/Durga/Ganesh/Saraswati Stotram, Sundarkand, Vishnu Sahasranama, Vālmīki Rāmāyaṇ. No adapter or controller change was needed: every shape was already covered, so the gap was pure wiring, invisible because the hook is lenient. `readerReadAloud.test.tsx` now tables all 21 readers (106 cases), expecting the first *non-empty* line since stotram intro pages are skipped. Japam stays the sole exception (a counter, not a reader). Synced design.md §56 (scope, §56.2 slot geometry), RULEBOOK §3 (read-aloud is part of the reader shell), [[audio]], [[readers]], and `.maestro/read-aloud-smoke.yaml` (a stotram reader leg; device run owed).

## [2026-09-04] ingest | Added the return-reminder family (वापसी स्मरण): default-on, no setting, re-armed from every app open as a 3/6/9/12/15-day ladder at 08:00 with weekday-deity copy (`returnReminderPure.ts` / `returnScheduler.ts` / `<ReturnReminderScheduler>`), own Android channel, tap → Home. Reviewed the rating prompt (§54): no code defect found that prevents the sheet; the gate (5 opens · 3 active days · 20 reader page-turns · 5-day cooldown · no blocking surface) plus zero analytics means "was it ever shown" is unanswerable from the repo, and `rated` is terminal on hand-off even when no review is written.
## [2026-09-05] ingest | Night-choghadiya sequence fix (`panchang/muhurat.ts`). `buildChoghadiya` now takes a stride: day `+1`, night `+5` (≡ −2) — the night order is its own cycle (Shubh → Amrit → Char → Rog → Kaal → Labh → Udveg) and the old `+1` walk from the `+5` start matched only the first night period. Reported as the Panchang glance card "showing two stale chaughariya" — at 10:30 PM on a Saturday it named Kaal (now) and Shubh (next), the morning's first two periods, where the night actually runs Shubh then Amrit. `muhurat.test.ts` pins all 7 day + 7 night sequences in full plus the reported Bengaluru instant; subsystems/panchang.md engine bullet + a new gotcha; TRD-14 rule line corrected.

## [2026-09-06] ingest | Regional wave 1 — 17 observance-catalog additions after the "Goga Navami is missing" report. Root cause was two-layered: twelve observances were absent outright, and five Rajasthani ones (गणगौर, सकट चौथ, शीतला सप्तमी, बछ बारस, आशा दशमी) shipped a full katha + bhog while their rule was `hidden()`/`catalog-only`, so they resolved to no day at all. Added Rajasthan (गोगा नवमी, रामदेव जयंती, तेजा दशमी, शीतला अष्टमी·बसोड़ा, दशा माता), Bihar/Mithila (चैती छठ, मधुश्रावणी, सामा-चकेवा, चित्रगुप्त पूजा) and the pan-Hindu gaps the same audit surfaced (कार्तिक पूर्णिमा, चैत्र नवरात्रि प्रारंभ, महावीर जयंती). Regional aliases (जलझूलनी, सतुआनी, पोंगल…) went on the existing rules, not new ones. Every rule cites two published sources, is pinned to a published civil date in `observanceDates.test.ts`, and is re-derived independently in `verify-observances.mts`; `bachh-baras` carries a documented pradosh Class B shift. Precomputed table regenerated (only new ids, no shipped date moved), `CACHE_VERSION` 3→4. New RULEBOOK §23a (adding an observance), design.md §33 regional-coverage block, VERIFICATION.md, and `docs/roadmap/prds/42-regional-parv.md` — the plan for the Jain calendar and the per-state lens mechanism.
## [2026-09-07] ingest | PRD-24 Phase 2 R1+R2 built (गृह वास्तु): useCompassHeading gains the fused→magnetometer→none source ladder (expo-location watchHeadingAsync, permission QUERIED never requested, trueHeading −1 → magHeading+declination, 2s silent-subscription watchdog), tilt honesty (>20°/5 samples, magnetometer rung only, outranks unreliable), Hold pill (freeze = subscription removal) + useDikFeedback (throttled haptic + VoiceOver per dik change); coords-first getDeclination over a bundled 1°×1° WMM-2025 grid (integer tenths, 6–38°N/66–100°E, per-city table as ±0.2° oracle). गृह वास्तु: homeRecord/homeRecordStore (NON-cache @vedansh:vastu-homes:v1, cap 12, save-after-capture), pure five-class assessHome (frozen group order, no score anywhere), drag-first VastuMandalaGrid (drop-point sketch `at` never enters the engine; a11y-grouped in reading mode ONLY), Setup walk (templates = seed lists; counts; compass-or-chips facing), assessment (five pills incl. zeros), roster (living pinned; door → roster whenever a home exists — it owns + नया घर), compare (2–3 considering homes, no winner, verbatim closing line), homeHandoff full-text share (JSON model tail), Ask vastu.myhome (living home via useAsk context; possessive blockers on vastu.direction; corpus 207/207), buildGharVastuDoorTarget + muhurat-ghar-door. doorPadas registry (32, all four walls DRAFT → ring/pada surfaces invisible, facing-only) + doorPada on the record + DishaChakra padaRing/size props. GharVastu screens load via getComponent require() thunks (launchGraph byte budget). design.md §66–§66.6, RULEBOOK §22 rules 5/7/10 amended + 11–17 added, [[vastu-disha]] rewritten; suites: useCompassHeading (10 ladder pins), useDikFeedback, declinationGrid, GharVastuScreens, GharVastuPadaRing, homeHandoff, myhome (tsx) + corpus fixtures; .maestro/ghar-vastu-{setup,compare}-smoke.yaml green on the iOS sim (Android run owed — no adb on this machine). Device gate owed: fused-vs-mag agreement, tilt feel, haptics, VoiceOver (two phones, RULEBOOK §22.10).

## [2026-09-07] ingest | Android 1.4.8 release configuration: blocked the unused `android.permission.ACTIVITY_RECOGNITION` injected by expo-sensors' bundled Pedometer support. Vastu uses fused heading, Magnetometer and Accelerometer, but never Pedometer/activity data; the permission is now an explicit store-policy invariant in [[vastu-disha]].

## [2026-09-12] ingest | Fixed Home's Today-strip headline staying on the sunrise tithi after its end time. The focused Home strip now uses `useMuhurat`'s minute tick and the existing kshaya-aware `prevailingTithi` chain, including paksha rollover at Purnima/Amavasya, without re-solving astronomy; visible and accessibility labels advance together. Synced design.md §48 and [[panchang]].

## [2026-09-18] ingest | PRD-42 W2 built — क्षेत्रीय पंचांग, the regional & sampradaya lens mechanism. 22 calendars (20 regional + `jain`, `sindhi`) the user turns on; `ObservanceRule.lens?: ObservanceLens[]` with **absent ⇒ universal**, so an empty set is today's app byte for byte. The gate sits at the QUERY layer, never at resolution: `resolveObservancesForYear` runs with `ALL_LENSES` so a toggle cannot invalidate an astronomy solve, and `getObservancesForDate/Month`, `getUpcomingObservances` and `getObservanceCatalog` each take a lens set **defaulting to empty** — which is what keeps every notification path unchanged (a lensed rule can never title a notification) and why `searchObservances` stays lens-blind. Upcoming lenses before it slices, or hidden rules eat the count. Seeding is silent, post-launch and once, with three load-bearing holes: Ujjain (the default nobody chose), Delhi and Chandigarh seed nothing, and `jain`/`sindhi` appear in no seeding map at all — a tradition is never inferred from a postcode, and a test fails the build if it becomes reachable. The seed marker is a separate key from the set so "empty because I chose empty" and "empty because we have not looked yet" stay distinguishable; both are enumerated as non-swept in `derivedCacheReset.test.ts`. `visibility: 'regional'` is retired (left in the union with no occupants); `karthigai-vrat` → `tamil` and `rohini-vrat` → `jain` are now `default` + a lens. Merging #344 made both RESOLVE — that PR had fixed their `recurrence` (`catalog` short-circuits the matcher) and their 1-indexed `nakshatra` values and said they would start producing dates the day the W2 lens existed — so the precomputed table gains 214 rows (only those two ids; no shipped date moved) and `CACHE_VERSION` goes 6 → 7. Entry points: the क्षेत्र ledger row (व्रत-पर्व, third, naming the active calendars not counting them), a non-dismissible quiet-day row on the पंचांग day card (the tab opens on पंचांग and the lens changes पंचांग, but the ledger row lives on the other segment — that was the discoverability gap), the More row, and one dismissible seed line naming the CITY's calendar. Launch-path split repeats the `pincodes.ts` lesson: `lenses.ts` is I/O-free (ids + in-memory set) because `panchangPrefs` reads the stored value in the launch `multiGet`; `lensRegistry.ts` and `lensStore.ts` are `require()` thunks and `LensPickerSheet` is `React.lazy`. `LAUNCH_GRAPH_BUDGET_BYTES` 7,000,000 → 7,050,000 **after** that work, because `main` had 558 bytes of headroom and the budget had become unspendable — reasoning recorded on the constant. **Almost no content ships here**: the only days a lens adds today are the monthly रोहिणी व्रत and कार्तिगई व्रत; the 149 registered observances are W3–W8. design.md §73, RULEBOOK §23a.5 rewritten + §23a.11–12, [[panchang]]; `lens.test.ts` (23 cases) + `observances.test.ts` updated. Maestro leg owed.

## [2026-09-19] ingest | PRD-44 पितृ पक्ष परिचय Phase 1 built — the education layer beside the Pitru reminder and vidhi: `data/pitru/` registry (verified-only accessors behind require() thunks; drafts dark), `PitruPakshaShikshaScreen` + `PitruKathaScreen` on the More stack, a `hasPitruShiksha()`-gated door on the Pitru Paksha overview, Jest registry/screen suites incl. reader-ref resolution against the bundled Gita/Valmiki JSON and a stance guard. Session had no outbound network: verified rows limited to the 2026-08-19 dossier facts, the engine, and bundled corpora; per-tithi assignments, three-debts, Mahalaya, गोत्र and the Karna folk katha stay draft. design.md §63.5/§74, RULEBOOK §28, PRD + HTML prototype added.

## [2026-09-19] ingest | PRD-44 content round 2 — gathered the full परिचय corpus: 58 rows authored / 38 verified (was 24/17). Outbound egress is policy-blocked (403 on every source domain; WebFetch EGRESS_BLOCKED; search works but a search summary cannot verify), so the expansion came from the BUNDLED corpora — a Valmiki/Gita sweep for पितृ·श्राद्ध·तर्पण·पिण्ड·जलाञ्जलि yielded two new verified kathas (Bhagiratha and the sixty thousand, Bala 38–44; Jatayu's last rites, Aranya 67–68), three new verses (Gita 9.16 स्वधा, 10.29 अर्यमा, Valmiki 1.41.19 Garuda), two concept lessons (जल ही क्यों, किसके लिए), six glossary terms and four प्रश्नोत्तर. All 16 fortnight tithis are now authored with a coverage test. Dropped the Ravana maraṇāntāni verse — corpus defect at 6.114.100. RULEBOOK §28.4 gained the verification ladder and §28.8 the coverage rule.

## [2026-09-21] ingest | Clarified the Home category close: replaced the unclear overlapping-hand Daan glyph with a clean native daan-patra + three gold offerings, made Daan-Punya the full-width closing card, and removed the duplicate Nitya Sadhana category card because the dedicated RoutineBanner already owns that Home entry point. Added icon/grid regression coverage and refreshed [[daan-punya]]'s previously stale educate-home, journey, stack and door contracts.

## [2026-09-21] ingest | Home Panchang cold work now yields within computation: shared cooperative queue, phased day solves, asynchronous Pitru Paksha scan, and Home follow/Pushya integration. Complete records only, shared in-flight day solves, cancellation, and unchanged synchronous engine results. See [[panchang]].

## [2026-09-21] ingest | Lens filter now offers only calendars with content, answers "what did जैन add?", and gains bulk controls — after the report that selecting Jain "still shows everything" with no select-all. Root cause: 20 of the 22 registered calendars carry no rule (W3–W8 unshipped), so most switches changed nothing and nothing marked what the two real ones changed. `vratCatalog.getLensesWithContent()` (today `tamil`, `jain`) is what every surface offers; `withContentOnly` narrows the stored set for display in `useLenses` (via a `require()` thunk — More is on the launch graph); `availableCount` 0 hides the ledger column, quiet-day row and More row entirely; seeding and सभी चुनें use offered ids only. `getRulesForLens`/`getLensAdditions` print each calendar's additions on the sheet row and in the new व्रत-पर्व `आपके पंचांग से` card (tappable, next date). `lensStore.setAllLenses` + सभी चुनें / सभी हटाएँ pills that hide when a no-op; ledger/More say `सभी n`. design.md §73 (new "Offered ≠ registered" block), RULEBOOK §23a.5, [[panchang]] lens block + retired-`regional` gotcha corrected; `lens.test.ts` +8 (pinned offered list — shipping a calendar's first rule must update it); `.maestro/regional-lens-smoke.yaml` authored, device run owed.

## [2026-09-21] ingest | Home first-tap follow-up: persisted widget windows, 14 cooperative solves, numerical search yields, and cached cooperative reminder scans. Updated Home/widgets design and startup integration invariant. Device latency still requires Hermes verification.

## [2026-09-21] ingest | More tab first-interaction follow-up

MoreHome still ran synchronous annual Pitru/Janma scans in zero-delay timers after
#358, bypassing the persisted occurrence cache; its birthday hook also derived
rules during render. More now reads raw counts, hydrates the tithi-only cache,
and derives/solves cooperatively with focus-scoped cancellation. Closed language,
reading-size and read-aloud sheets mount on demand. Updated overview and design
§37; added lifecycle/caching regression tests and a preserved-state More restart
path to the Pitru Maestro flow. Device execution remains pending in this environment.

## [2026-09-21] ingest | More CI launch-budget repair

Merged current main into the More responsiveness branch without conflicts. CI's
merged tree exceeded the unchanged 7.3 MB startup graph budget after new temple
content landed. More destination screens now use on-demand route loaders, with
regression coverage for deferred evaluation and unchanged route registration.
The launch budget passes without increasing its ceiling.

## [2026-09-21] ingest | Pitru Paksha परिचय content: `bharat-dwadashah` katha (Ayodhya 77, verified against the bundled Valmiki corpus 2.77.1–26 — the eleventh/twelfth-day shraddha, the gifts, the thirteenth-day asthi-sanchaya, Vasishtha lifting Bharata) and the पञ्चबलि lesson + glossary row authored as DRAFT (five recipients concordant across search summaries; every primary domain EGRESS_BLOCKED, so nothing flips). New `docs/roadmap/conventions/panchabali-source-dossier.md` holds the gathered material, the copy the stance guard forbids, the officiant-only mantra text, and a table of every other pending gap in the layer (14 tithi rows, pitru-rin, Karna, gotra/sapindikarana, "who may perform"). Registry now 61 rows / 39 verified; design.md §74, PRD-44 §4–§5 and [[pitru-shiksha]] mirrored.

## [2026-09-18] ingest | Prashna guidance: explicit question choices, plain-language chart themes, editorial checklist and collapsed technical evidence; timing relevance no longer increases favourable strength. Full-text handoff carries selected question with provenance. Added four-profile baseline/GPT/public AstroSage comparison and 36-profile-purpose matrix; source-review and native verification limits are recorded in the evaluation artifact. Synced design.md §72, RULEBOOK §14.3 and [[panchang]].

## [2026-09-21] ingest | Prashna follow-up verification: fresh typecheck, 465 engine tests, 47 Ask tests and 10 focused screen tests passed; iOS JS export and full clean-state iOS simulator smoke passed. Comparison artifact now includes native screenshots and execution log. The pre-existing static launch-byte-budget failure and source-review release gate remain documented.

## [2026-09-21] ingest | Prashna bilingual native UI audit and user correction: improved typography, selection, targets and evidence wrapping; 465 engine and 10 focused screen tests passed. User rejected generic checklists: the required next layer is natal graha plus running dasha plus current gochar synthesized into current-phase guidance. Current purpose-level insights and question-selected editorial actions do not meet that scope. See the new UI audit and [[panchang]].


## [2026-09-21] ingest | Career/business current-phase pilot

Updated [[panchang]] from `prashnaPhase.ts`, the screen/Ask/export integrations and dated refresh hook. Recorded the combined natal–dasha–gochar contract, node interpretation limit, retained legacy topics, exact-edge refresh, source gate and actual comparison evidence. Design §72, RULEBOOK §14.3 and PRD-43 follow-up now describe the pilot rather than calling the generic checklist the accepted endpoint.

## [2026-09-21] ingest | Customer copy describes the reading and action

Updated the Panchang copy boundary from Prashna/Ask and the shared implementation-copy guard. Removed customer-facing device/engine reassurance and development-status prose, including the older Pitru/Vastu exceptions; retained chart evidence, accurate source metadata, sharing-content notices and deletion consequences. Copy-only edits do not change the interpretation engine or complete its outstanding release review.

## [2026-09-22] ingest | Prashna PR reconciliation and customer-copy check

Preserved current-main regional/Pitru education and Daan typography changes while integrating the phase pilot and copy removals. Removed the newly introduced Pitru teaching source-review-progress footer too. Current-main launch-budget checks now pass; older evaluation logs retain their dated failures. The inherited cooperative-engine interruption test now controls elapsed time instead of assuming the machine needs more than one 4 ms slice; runtime scheduling is unchanged. Submission verification is recorded in `docs/evaluations/prashna-phase-2026-09-21/pr-submission-2026-09-22.md`.

## [2026-09-23] ingest | Pitru Paksha hub, परिचय reader, one-tap overview

The परिचय screen became a hub shaped by use (intro card → questions accordion → verse carousel → katha shelf → glossary door → doors); the lessons moved into `PitruParichayReaderScreen` on the Vrat Katha shell with a closing card that `popTo`s the fortnight. The overview's strip opens the family day, names are doors into `PitruSmaranDetail`, and openable rows carry chevrons. Updated [[pitru-shiksha]] and [[readers]]; new season-gated e2e flow `pitru-paksha-smoke.yaml`, authored without a simulator and not yet run.

## [2026-09-23] ingest | Section A — 27 pan-India jayantis and named days

A sweep against the standard pan-Hindu list (the Varaha Jayanti report) added 27 universal lunar-tithi rules (29 at first; Kurma and Chhinnamasta were pulled after the forward-year check): the Vishnu-avatar jayantis, saint jayantis, Devi jayantis, Narak Chaturdashi, Kaal Bhairav Jayanti, Mauni Amavasya, Ganesh Jayanti, Bhishma Ashtami, Magha Purnima and the two Gupt Navratris. Four avatar jayantis use `aparahna`. The catalog now has 174 rules, 162 of them default-visible; `CACHE_VERSION` is 8. The regenerated table only added rows (432, no date moved). Lalita Panchami, Sharad Durga Ashtami / Maha Navami, Vaikuntha Chaturdashi, Balarama / Gayatri / Ramanuja Jayanti and Sarva Pitru Amavasya were held back; the reasons are in `festivals.ts` and design.md §33. Added two gotchas to [[panchang]].

## [2026-09-23] ingest | क्षेत्र area tag + list filter

Added `panchang/observanceAreas.ts` (53 rules tagged with the regions their descriptions name; lensed rules use their lens) and `components/AreaFilterChips.tsx`, a सभी · सर्वत्र · per-area chip row on `ObservanceListScreen`. Tagged rows get an area line and the detail hero an area pill. The tag is display-only and never hides a rule. RULEBOOK §23a.14, design.md §33 and a gotcha in [[panchang]] document it; `observanceAreas.test.ts` pins it.

## [2026-09-23] verify | Section A forward-year validation (2027–2031)

`verify-observances.mts` gained an `aparahna` muhurta, a `VERIFY_YEARS=YYYY-YYYY` sweep and an adhik-month skip. It had been matching nija-month rules into the ADHIK month, which produced 14 false wrong-month results in 2029 (Chaitra) and 2031 (Bhadrapada), the same class as the earlier 2026 Jyeshtha anchors. The 2025–2031 sweep now reports 0 wrong-month results. Of the published 2027–28 dates checked, Kurma Jayanti 2027 (Drik 19 May, sayahna) and Chhinnamasta Jayanti 2027 (18 May) disagreed with the engine, so both rules were removed. The 16 dates with good sources are pinned in SECTION_A_FORWARD. The same check exposed a pre-existing shift in `narasimha-jayanti` 2027 (engine 19 May vs a published sayankal 18 May), now recorded in VERIFICATION.md.

## [2026-09-24] ingest | Ganesh Jayanti enriched (katha + bhog)

`ganesh-jayanti` now carries `kathaId: 'ganesh-jayanti-katha'` and `bhogId: 'ganesh-jayanti-bhog'`. The katha retells the king and Queen Ratnavali story (HinduPad, India TV), and its last section sets the day apart from Bhadrapada's Ganesh Chaturthi (sthapana and visarjan, most of India's janma day) and Magha Krishna's Sakat Chauth (moonrise arghya). The bhog is a separate til-gud profile (Lokmat, Webdunia, Drik), so the til offering doesn't spread through `ganesha-bhog`. The catalog `sourceUrl` must sit on the §11.1 allowlist (Drik); other sources go in the content entry's `sourceUrls`. No vidhi was added because a new vidhi ships as a user-invisible draft until it is reviewed. The other 26 section-A rules are not yet enriched.

## [2026-09-24] ingest | Section A enrichment batch 2 (five festivals)

New kathas: `narak-chaturdashi-katha` (Narakasura and Rantideva, plus the abhyanga, Yama deepa and Bhoot Chaturdashi customs), `mauni-amavasya-katha` (kind `mahatmya`: amrit kumbh, Manu, the silent snan, daan and tarpan), `varaha-jayanti-katha` and `vamana-jayanti-katha` (Bhagavata avatar stories plus the day's puja). New bhog profiles: `narak-chaturdashi-bhog`, `varaha-jayanti-bhog` and `vamana-jayanti-bhog` (47 total). Two rules reuse existing content: Kaal Bhairav Jayanti takes `masik-kalashtami-katha`, which already tells the Bhairava origin, and `kalashtami-bhog`; Mauni Amavasya takes `pitru-offering`. Gotcha: a default-visible katha needs at least 4 sections, at least 6 paragraphs in each language, and at least 900 Hindi / 1100 English characters (`observances.test.ts`). The mauni katha was split to meet the section minimum. 21 section-A rules remain unenriched.

## [2026-09-25] ingest | Kundali report: child-chart review fixes

`kundaliReport.ts` / `kundaliYoga.ts` / `dashaReading.ts` after the September 2026 review of a 1 y 9 m child's export: the snapshot's running-period `until` is now the Antardasha end (was the Mahadasha end, five years late); dasha basis keys are IST `indiaDateKey` everywhere (the pair reading sliced UTC, giving `2016-04-28` beside `29 Apr 2016`); same-sign groups are titled "in the same bhava" and always state their degree gap (10° close-conjunction orb; retrograde planets named, nodes never); Budhaditya / Chandra-Mangal are "association … (traditional same-sign rule)"; under 13 the Moon, combinations, transit card (`Current Saturn transit`, no phase headline, no practice pointer) and the whole Vimshottari section switch to a parent-observe register built around `DASHA_LORD_CHILD_HI/EN`, and the report names the child instead of "your chart". The snapshot's "Key combination" row is replaced by `Notable placements` (own/exalted or trikona/kendra, ≤3). Gotchas added to [[panchang]]; design.md §68 updated.

## [2026-09-24] ingest | Job-switch answer from the current phase

Prashna now leads explicit job-switch questions with a qualified decision and chart-linked reasons for and against. Ask recognizes explicit switch wording across English, Hindi and Hinglish and opens the same selected Prashna question. The export carries the decision alongside technical evidence. Updated [[panchang]] and [[ask]]; bilingual simulator captures and focused checks are recorded in the job-decision evaluation.

## [2026-09-25] ingest | Prashna current-phase answers across adult topics

The job-switch format now covers adult career, business, study, money, marriage and travel with question-specific recommendations, chart-linked reasons and bilingual next steps. Ask selects seven explicit subquestions; health, mind, fertility and minors keep protected guidance without timed verdicts. Updated [[panchang]] and [[ask]]. A 36-case synthetic date/person matrix and English/Hindi iOS captures are in `docs/evaluations/prashna-all-topics-2026-09-25/`; most sampled tones remain mixed, and source verification is still open.

## [2026-09-25] ingest | Defer the temple corpus from Home startup

The static launch graph exceeded its fixed budget on untouched main. `NewContentContext` now loads temple entries after its initial storage await; the Home stack lazy-loads Theerth map/detail routes; `kulParampara` looks up a temple only during record validation or export. The launch-budget test passes without raising its ceiling, and badge, temple-screen and family-record tests retain their behavior. Updated [[overview]].

## [2026-09-26] ingest | Gita Saar (गीता सार) — themed readings section

New `granth` section `gita-saar` (design.md §75, RULEBOOK §29): a registry of themes, each a reading order of `{chapter, verse}` refs into the bundled Gita plus a plain-language सार per verse; the loader attaches the corpus Sanskrit/IAST at open time so no scripture is re-typed. Reader = the Gita shell (themes index + paged reader + hand-off pill into `GitaReader`). First theme `true-prema`, 19 shlokas in six groups. Wired into texts/entryRoutes/searchIndex/backgrounds/routine/discoveryMeta; tests: content (ref resolution, manifest mirror, parity, well-formedness, source threshold), reader screen, read-aloud + type-scale rows, route + search assertions; e2e row in `granth-smoke.yaml`. Gotchas: hand-typed manifest count (16 vs 19 caught by the loader), corpus `भक्ित` defect shows through, launch-graph budget already over on the branch. New page [[gita-saar]].

## [2026-09-27] ingest | Gita Saar — all sixteen themes built

Fifteen new theme files under `data/gita-saar/themes/` (bhay-chinta, shok, krodh, karma, guna, man, sanshay, sharanagati, sthitaprajna, kamna-santosh, safalta, atma, akela, daivi, dhyan with आहार folded in), registry + manifest rows 2–16, total 170 pages. Every ref resolved against the corpus; saar lines paraphrase the bundled meanings. Themes index now leads from the catalog (entryRoutes.test moved to the "index leads" list); reader added to `readerAutoAdvance.test.tsx`. Gotcha repeated: hand-typed manifest verseCount (daivi 11 → 10) caught by the loader + search test. Roadmap doc marked built; design.md §75 and [[gita-saar]] updated.

## [2026-09-27] fix | Repaired 172 of 205 dotted-circle (◌) clusters

A reader saw `◌` again in BG 7.24 (`व्यक्ितमापन्नं`). It was one of the 107 entries in `devanagariWellFormed.baseline.json`. The August pass added the gate and quarantined these entries, but it never fixed them, so every one stayed visible on device. This pass repairs the three classes that have exactly one correct answer, in the generator inputs (`bhagavad-gita-complete-hi-en.md`, `BhagwadGita/chapters/*.md`) and in the shipped JSON: visual-order i-matra reordered past its conjunct (84, e.g. `निश्िचत`→`निश्चित`), legacy `ृ`+nukta→`ॄ` (39, e.g. `पितॄन्`), and a stray nukta on a matra dropped (49, e.g. `छो़ड़`→`छोड़`). `npm run verify:devanagari` went from 205 to 33. The baseline shrank from 107 to 33 entries in 6 files, all Valmiki plus one ashtakam. Those 33 are the `ऺ` artifacts, matra-after-matra (`अर्चिाल्य`), orphan marks and `मात्रृ़`. Each one needs a check against a printed edition, not a regex. Gotcha: `node scripts/parse-gita.mjs` rewrites 18 Gita JSON files with about 300 lines of drift unrelated to this pass. Don't regenerate as part of a content fix.

## [2026-09-27] feature | Panchang tab: चन्द्र वास + अग्नि वास

Added a Vaas tile row under Nitya Yoga · Karana. Engine gained `PanchangData.moonRashi` (cache v5); pure readings in `panchang/vaas.ts`. Updated [[panchang]].

## [2026-09-27] feature | Panchang tab: चन्द्रमा + दिशा शूल tiles

Vaas row became a 2×2 grid: चन्द्रमा (Moon rashi) · चन्द्र वास / अग्नि वास · दिशा शूल (shared Finder table). Updated [[panchang]].

## [2026-09-27] design | Vaas tiles → यात्रा + हवन cards

Prototype option B chosen: the four small vaas tiles became two cards (compass travel card, havan card). Updated [[panchang]].

## [2026-09-29] ingest | Day-rule audit: 7 new ObservanceDayRule conventions, 25 rules retagged (Dussehra/Diwali/Shivaratri/Holi + monthly vrats), verifier fails on any 1-day shift, KNOWN_DIVERGENCES holi:2026, observance CACHE_VERSION 9. Updated [[panchang]] gotchas.
## [2026-09-29] gap | Bhadra (vishti karana) is not modelled — Holika Dahan/Holi 2026 diverge; no Holika Dahan rule exists at all.
## [2026-09-29] ingest | Added `maha-navami` (madhyahna; Drik 2024–2029 pinned). Durga Ashtami stays the Ashvin `masik-durgashtami` day.

## [2026-10-03] ingest | PRD-45 universal share + multi-page series

New page `subsystems/share.md`. `share()` now takes `ShareableContent` (verse | prose); per-surface builders in `utils/shareContent.ts`; pure paginator `utils/shareCardPages.ts` with glyph advances fitted to the app TTFs in Chromium (never under-counts; ~11 % over); `ProseShareCard`, pages strip + in-sheet preview, all-pages rows via probed/lazy `react-native-share` (store build; disabled on older binaries). `expo-media-library` rejected (Android READ_MEDIA_IMAGES Play policy). Buttons on Vrat Katha, Theerth, Daan katha/principles/journey, Vidhi mantra, Observance, Ask answer; Pitru surfaces excluded per design.md §74. Gotchas recorded: `useShare()` needs a provider in screen tests (jest.setup now stubs view-shot / expo-sharing / linear-gradient), stable `useObservancesForDate` mock refs, and the missing iOS Photos-add plist key.
## [2026-10-02] ingest | Pitru Paksha shraddha days moved from sunrise tithis to the aparahna-span rule (largest cover of sunrise + 0.6–0.8 × daylength). Fixes the reported Jaipur 2026 merge (Saptami & Ashtami on 3 Oct → Saptami 2 Oct, Ashtami 3 Oct), Panchami 2026 (→ 30 Sep with Chaturthi), Purnima 2024 (→ 17 Sep) and Sarvapitri 2027 (→ 29 Sep). All sixteen days of 2024–2027 are pinned against published lists. New `aparahnaSplitForDate`, `pitruPakshaDayName`, `pitruPakshaObservanceForDateAsync`; परिचय copy no longer claims the sunrise convention. RULEBOOK §23.13, design.md §63. Updated [[panchang]].
## [2026-10-02] gap | Annual (barsi) Pitru Smaran dates still use the sunrise matcher, which can disagree with the aparahna reckoning for a shraddha; 2028–2031 fortnights are engine-only (no published lists retrieved; DrikPanchang is egress-blocked).
## [2026-10-03] ingest | Annual (barsi) Pitru Smaran dates moved to the aparahna reckoning (`shraddhaDayForSunriseDay`); about a third move a day earlier, and Ashwin-krishna barsis now equal their published Pitru Paksha days 2024–2027. Janma tithi keeps sunrise under a new `reckoning: 'janma'` with its own `janma:` cache keys (the two used to share one record). Closes the 2026-10-02 barsi gap. Updated [[panchang]].
## [2026-10-03] ingest | Published-rule audit: Ekadashi (Dharmasindhu Smarta + Vaishnava rows), Janmashtami (Smarta Nishita+Rohini + Vaishnava row), Raksha Bandhan and Holi (Bhadra rules), aparahna by span cover, and annual rules no longer stopping at their first civil-year match. 121 published New Delhi dates 2023–2031 pinned and matching (Ujjain too); verify-observances 2024–2031 PASS with zero known divergences (Holi 2026 closed). Observance CACHE_VERSION 10. RULEBOOK §23.14–23.18, design.md §33. Updated [[panchang]].
## [2026-10-03] gap | Janmashtami 2030 Smarta (20 vs 21 Aug) and Darsha Feb 2028 tie are rule-derived, not read from Drik; Avani Avittam 2029/2031 now splits from Rakhi and is unverified; 2029–2031 Ekadashi Vaishnava rows are computed only (web budget exhausted).
## [2026-10-03] ingest | Home widgets gained per-size background art: generated, parchment-washed plates (`assets/widget-backgrounds/`, `scripts/build-widget-backgrounds.mts`, 4.5:1 contrast gate), optional on iOS (`WidgetArt`, fullColor + pixel-budget guard) and Android (`widget_art` GONE by default, API 31+), and drawn behind gallery previews. Recorded the WidgetKit oversize-image blank-render trap and the RemoteViews reapply trap. home-widgets.md updated.
## [2026-10-03] ingest | Panchang widget art switched from the near-invisible celestial-almanac sketch to Navagraha; sources may now set a per-source `wash` so darker sketches still clear the 4.5:1 gate.
## [2026-10-04] ingest | Widget art made clearly visible: plates are now tone-mapped to the darkest background the widget text allows, and widget text uses deeper `WIDGET_TEXT_TOKENS` (inkMuted #4A3420, saffronDeep #6B2E05, gold #7E5A1E) on iOS, Android and the gallery facsimile. Worst plate contrast 5.17:1.
## [2026-10-02] ingest | Graha-by-graha cards (नवग्रह विवेचन): RULEBOOK §14.3.5 replaces the three-stotra upaya allow-list with the one `GRAHA_UPAY` table (ten paath ids); new §14.7 contract (counted supportive/mixed/care label from sign · house · lordship · combustion votes, plain-language register, adults only, dev-builds-only until jyotishi sign-off); engine `grahaReading.ts`, content `grahaReadingContent.ts` (108 graha×house readings hi/en), `kundaliBasis` sign relation / lordship / combustion orbs, report model v3, handoff blocks, `GrahaReadingList` UI, design.md §78, convention graha-reading-v1, generated review sheet. Updated [[panchang]].
## [2026-10-02] gap | Graha cards have no minor (parent-observe) register and no Japam-counter hand-off for the beej mantra (PRD-21's payoff); the existing report sections still use the "tradition links…" hedge the cards dropped.

## [2026-10-02] ingest | First review notes on the graha cards applied: strength lines name the sign, its lord and the relation (`SIGN_STRENGTH` templates over `SignContext`), cards list each planet's friends/neutral/enemies (`maitriRow`) and the house karaka (`BHAVA_PLAIN[].karakas`); review sheet + page gain friendship and karaka tables and a 2nd-house open question. Updated [[panchang]].

## [2026-10-03] ingest | Graha cards to bullets (review note "too much text in a paragraph"): readings become 2–4 gives / 1–3 care bullet arrays, sign/reason/tone lines shortened, intro = seven bullets, card = headed bullet lists (+/− reason glyphs), `maitri` object replaces `friendsHi/En`, `rulesHi/En`/`notesHi/En` arrays; handoff, review sheet (real per-reason samples), RULEBOOK §14.7, design.md §78, convention updated. Updated [[panchang]].

## [2026-10-04] ingest | Chart misread (review note "nothing in pratham bhav"): the North Indian chart's box numbers are rashis, so a reader hunting for "1" lands in the 10th house. `NorthIndianChart` now tints house 1 (`saffronTint` — the Kundali tab's note already claimed "House 1 is highlighted" while nothing was) and labels it `House 1 (Lagna)` for screen readers; the report screen adds a one-line key under the chart naming the chart's own Lagna number. design.md chart + §68 updated. Updated [[panchang]].

## [2026-10-04] ingest | Empty houses block (review: "can a bhava stay empty?"): `buildEmptyHouses` lists each unoccupied house after the nine graha cards — house + life areas, its lord, the lord's seat — as one bullet under two intro bullets (`EMPTY_HOUSES_COPY`, `EMPTY_HOUSE_LINE`); model `KundaliEmptyHouses` on the grahas section, handoff `### Empty houses`, review sheet section + open question (no drishti read), RULEBOOK §14.7.9, design.md §78 item 5, convention. Updated [[panchang]].
## [2026-10-05] ingest | Stories for Kids now opens Home → deity shelves → published story reader. Added [[kids-stories]] for the catalog, planned-story boundary, lazy routes and illustration workflow.
## [2026-10-05] lint | Verified [[kids-stories]] is indexed and all source paths in its frontmatter exist; aligned the entry with shared catalog cards and Home-stack routing.

## [2026-10-06] ingest | Krishna Janma illustration corrections

Added six distinct scene illustrations for wedding, threat, imprisonment, Balarama, prayer and return. Corrected Vasudeva's paired palms in the promise scene and Devi's detached hand/duplicate weapon. Native and browser mappings now cover sixteen distinct scenes plus the separate cover; asset tests guard scene uniqueness and byte-for-byte prototype parity. Updated [[kids-stories]].

## [2026-10-06] ingest | Native Storybook icons: 36 offline illustrations, total 21-deity mapping, shared Phosphor utility controls and preserved accessibility/layout contracts → concepts/deity-icons.md, daan-punya.md.

## [2026-10-06] ingest | Storybook source fidelity correction: exact Option1 crop inputs correct23 subjects, broad navigation silhouettes and the leaf nudge; restore66dp Home art in original72dp tiles, unified utility ink, and reference-hash provenance. Earlier family-level visual acceptance was insufficient → concepts/deity-icons.md.

## [2026-10-06] ingest | Focused native check caught Muhurat pointer touching NEW: Home badges now float above tile edge, preserving one centered66dp artwork size in original72dp tiles. Full source/native visual checks remain separate from passing interaction tests.

## [2026-10-06] ingest | User refinement: reduce Home category art by 5% to 62.7dp, retain one center for all subjects, and restore the original filled NEW pill entirely inside the tile. Transparent and floating badge treatments were rejected. → concepts/deity-icons.md.

## [2026-10-06] ingest | Icon sizing review distinguishes painted subject size, layout boxes and effective touch targets; current-main Home kids-story relocation is preserved. Fresh release build, 2,928 tests, observance verification and updated native routing pass. Broader usability findings and device evidence are recorded with the icon evaluation. → concepts/deity-icons.md.

## [2026-10-06] ingest | Implement native sizing recommendations: subscribed 3/5-column Home grid with an 800dp cap and true full-width Daan; large-text 2/3 tracks and badge clearance; real 48dp reader targets; 11pt higher-contrast tab text with full-width scalable captions; inline Search and reflowing Home chrome. Fresh native phone, enlarged Hindi/English and iPad rotation evidence plus 2,941 tests, zero-drift observances and a clean Release build are recorded. → concepts/deity-icons.md.

## [2026-10-06] ingest | More now uses a complete painted settings family: 16 new transparent utility assets plus 3 existing subjects. Fixed 38dp columns align the profile Om, every row icon and label starts; bounded copy and enlarged-text wrapping retain the chevron column. Generation provenance and passing final native Hindi/English before/after evidence are recorded. → concepts/deity-icons.md.

## [2026-10-06] ingest | All three approved celestial placements are integrated natively: one shared wheel for Home/Panchang, a separate guest-Jyotish seal, and isolated decorative clipping/accessibility. Source/native comparisons, enlarged English, passing native routing, 2,946 tests and controlled 0.275 MB incremental bundle evidence are recorded. → concepts/deity-icons.md.

## [2026-10-06] ingest | Home gutter and Discover icon consistency

Re-verified HomeScreen, homeLayout, TodayRecommendationsRow, FeatureIcon and MoreIcon. Home uses one 16dp gutter, including both full-bleed carousel insets. All nine Discover subjects use centered 32dp painted art from the shared registries; Pitru/Widgets/Daan reuse More’s exact sources. Added the utility question seal (56 painted icons total), documented the font-based HomeWordmark Om exception, and refreshed concepts/deity-icons.md plus the index. Native evidence and size measurement are in docs/evaluations/home-gutter-2026-10-06/.

## [2026-10-07] ingest | Four sourced kids stories

Added Putana and Kaliya Nag to Krishna, Ganesha Birth to Ganesha, and Hanuman and the Sun to Hanuman. All four reuse the existing reader with authored hi/en/gu/kn narration, dated publication provenance, distinct closing scenes and 26 bundled WebP illustrations. Final Release build, 2,957 tests, existing Krishna flow, all 26 new scenes and all 52 Gujarati/Kannada Large-size scenes passed. Visual review caught and corrected a Kannada caption hiding Krishna’s face without changing the reader layout. Native evidence, prompts, source/adaptation boundaries and the 7,677,712-byte art payload are recorded in docs/content-parity/kids-stories-expansion/. Regional editorial review remains a release check; feature changes are local. Updated [[kids-stories]] and index.

## [2026-10-07] ingest | Gentler openings for the four kids stories

Updated `subsystems/kids-stories.md` from canonical story records and native evidence: one distinct sourced introduction per story, hi/en/gu/kn narration, Putana motivation context, 30 total scenes, synchronized assets/prototypes, and scoped Standard/Large simulator validation. Follow-up remains local on `codex/kids-story-openings`; the original delivery PR #422 has merged. Evidence: `docs/content-parity/kids-story-openings/README.md`.

## [2026-10-07] ingest | Meta app-install measurement for Android and iOS

Added [[integrations/meta-app-events]] for the local Expo Core SDK bridge, verified app/platform/owner mapping, build flag and native-only client configuration, ATT lifecycle handling, and explicit privacy guards. iOS simulator build/startup and focused source checks pass; no event receipt or paid attribution has been established. Android toolchain is unavailable, simulator SDK transport has TLS -1200, and production privacy disclosures/new store binaries are still required. Runbook and unpublished disclosure draft are in docs; no campaign/store/OTA publication or Git push occurred.

## [2026-10-07] ingest | Graha cards signed off: `GRAHA_READING_REVIEW` approved 7 Oct 2026 (approval relayed by the product owner; review page holds partial marks, no on-page sign-off), so store builds show the section. New `reviewedSheetSha256` + `reviewedSheetContent` pin the reviewed content — a later content edit fails the engine test until reset to draft or re-signed. RULEBOOK §14.7.7, design.md §68/§78, convention updated. Updated [[panchang]].

## [2026-10-08] ingest | Complete story pacing and preserve illustrated content

Expanded Putana, Ganesha Birth and Hanuman to 10/11/10 scenes with nine sourced illustrations and four-language causal transitions. Added the discoverable AGENTS.md instruction and RULEBOOK §29’s mandatory full-arc review, reusable authoring checklist and page-by-page review. User’s crop correction changes every native scene to vertical overflow with art independent of caption length; only the reviewed empty bottom band of hs09 is trimmed. Full 2,971 tests, final Release build, all 39 current English Standard story pages and unchanged Krishna’s 16-page paging flow pass; scoped Large simulator results and remaining editorial/device checks are recorded in docs/content-parity/kids-story-pacing/. Updated [[kids-stories]].

## [2026-10-08] ingest | Reviewed image bounds and remove duplicate reader bottom inset

All 56 story illustrations now have reviewed 78–88% retained-height frames pinned to image SHA-256, removing blank parchment without scaling or caption-driven crops. The tab-hosted reader leaves the bottom safe-area inset to the visible tab bar and tightens scene/caption spacing; future artwork replacement requires a new framing review. Full 2,973 tests, changed-source lint and final iOS Release build pass. Full final Standard/Large native walkthrough and user visual review remain pending; this follow-up is local, not pushed to PR #429. Updated [[kids-stories]] and the authoring guidance.

## [2026-10-08] ingest | User approves final story spacing for PR update

The user manually inspected the final simulator build, confirmed the appearance and requested commit/PR delivery. Final automated all-page Standard/Large framing coverage remains incomplete and is distinguished from prior native runs in the validation report. Local gates remain 2,973 passing tests and a successful Release build.

## [2026-10-09] ingest | Story image creation and layout guidance for future sections

Added RULEBOOK §29.1, the design.md §76 contract and a copyable story-image-layout request. Removed the contradictory blank-lower-fifth instruction from the active generation template; marked older exact Krishna prompts as historical. All illustrated story sections must review their own geometry/bounds/hash, diagnose inset/padding/letterboxing separately and preserve complete art/readable text with legitimate overflow. Existing 4:5 assumptions and legacy frame percentages are explicit; no runtime or image assets change in this documentation follow-up. Updated [[kids-stories]].

## [2026-10-09] ingest | Maa Durga and nine Navaratri forms with R2 artwork

Added fourteen sourced Durga readings (ten stories and four introductions), nine ordered Navadurga day links, 87 distinct four-language storybook illustrations and reviewed covers. Home no longer lists Krishna/Ganesha/Hanuman; existing stories remain. The 19-book registry reuses the scrollable reader and hashed R2 cache, preserves all 57 legacy asset entries and pins 143 scene frames. Publication variants, all-page causal review, final prompts and asset hashes are in `docs/content-parity/kids-stories-durga/`. Full 3,010 tests, typecheck, changed-source lint and current-worktree iOS Debug build pass. Complete native rendering review covers all 696 page/language/size visits and 112 endings at Standard/Large; focused Maestro language/paging and library/shelf/reader/back flows pass. The simulator used a seeded local cache, so remote R2/CDN publication is unverified. The exact 87-object upload bundle is prepared because credentials are unavailable; independent Gujarati/Kannada editorial approval, physical iOS/Android checks and product/art sign-off remain release checks. Updated [[kids-stories]] and index; changes remain local, with no commit/PR/OTA/deploy.

## [2026-10-09] ingest | Durga painted-boundary layout and native multi-card sharing after main pull

Fast-forwarded main to 85a957316402f4b3f3c704e5382598d62d079ce0 and restored the authorized local Durga integration. Individually re-reviewed 87 painted boundaries and 14 reused covers; frame/hash records remove only empty lower space. Shared shelves now derive cover height from width/frame, use one bottom padding and leave the bottom safe area to tabs. Browser readers/catalogs use the same canonical frames.

Kids stories share through the existing ShareProvider: complete scene art, full four-language narration/dialogue, takeaway/source, aligned numbered parts of at most ten cards and a current-scene scope. Capture waits for cached R2 bytes and native image decode; failures abort without a placeholder/partial album. Scene cards size art against the measured title. Native inspection caught UIKit multiplying output by screen density; central capture now supplies points divided by PixelRatio on iOS and keeps Android pixel options.

Final npm test: 3,092 passing (2,246 Jest / 234 suites, 37 widgets, 590 engine, 170 data, 49 ask), typecheck and changed-production lint pass. Current isolated iOS evidence covers 696 reader visits / 112 endings / 1,504 screenshots, 112 covers, and 752 real 1080×1350 exports in 100 parts across all four languages. Every captured narrative/source reconstructs completely; no native share text/art overflow. Focused Maestro sharing, OS ten-image handoff, locale/paging and catalog-path checks passed. Browser 348 language/page visits and all 87 frame geometries / 56 covers passed. Exact proofs, image review, remaining scroll and post-change screenshots are in docs/content-parity/kids-stories-durga/.

Standard reader captions still scroll 5–196dp on this phone; Large and ending/source panels need more. No art/type was clipped or shrunk to force fit. R2 credentials remain unavailable: the exact 87-object upload ZIP is prepared, with no upload or fresh-cache CDN proof. Physical iOS/Android, Instagram import, independent Gujarati/Kannada editorial approval and the complete end-to-end gesture flow remain pending. Existing compatible Debug binary was reused with current Metro; no new release build, commit, PR or OTA. Earlier native-evidence.json is historical; layout-native-evidence.json and sharing-native-evidence.json pin the current results.

## [2026-10-09] lint | Scoped kids-stories and share wiki sources

All 57 source paths on the two updated subsystem pages exist; both pages retain current index entries. Source code is canonical. Release/editorial/CDN gaps remain explicit above and in the validation report.

## [2026-10-09] ingest | Align share controls on the right

Kids Stories now places share at the right of its language row. The two prose katha readers move share into the header right slot, preserving read-aloud placement. The existing nine-form shelf remains unchanged; no duplicate collection was added.

## [2026-10-09] ingest | Home settings entry and Vrat bottom tab

Updated overview and design contracts for Home’s settings gear, hidden compatible More routes, Vrat in the fourth slot, Bhajan in the fifth slot, and tour/VoiceOver/Maestro navigation. Bhajan retains the combined audio library and highlights its selected tab.

Validation: 232 Jest suites / 2,152 tests passed; TypeScript and navigation/launch-graph checks passed. Changed-source lint has zero errors and existing warnings. Final JavaScript bundle passed the focused iOS simulator navigation smoke in an existing native shell: Home gear → Settings → Home, Vrat catalog → My Vrat → Back, Bhajan with its fifth tab highlighted → Home. This is simulator verification, not a new native build or a physical-device check.

## [2026-10-09] ingest | Durga CDN publication and production bundle asset checks

After the user uploaded the prepared package, all 144 manifest URLs returned HTTP 200, matched expected hashes and fully decoded as WebP. All 144 images, including the Home story-library icon, now use the CDN/cache; iOS/Android production exports contain zero story artwork. Added import and renamed-image regression tests, a reusable full-manifest CDN/export verifier, RULEBOOK §29.2 and CI production-export/CDN checks with retained evidence. Latest main navigation changes are retained, including Home settings entry. Fresh simulator CDN download encountered a TLS trust error on the corporate-intercepted network; native first-download/offline and physical-device checks remain pending. Host CDN checks do not establish native download success.


## [2026-10-11] ingest | Ramayan comic character continuity references

Added a decision page for the approved richer-colour comic direction and the six-sheet principal-cast authoring package. Records event-based age/dress/disguise selection, flashbacks, publication evidence levels, edition numbering differences, exact prompt/hash provenance and pending cast/forms. Newly generated models await user acceptance; no app reader, production story text, CDN publication, commit or PR was added.

## [2026-10-11] ingest | Ramayan character model refinement

Updated the existing continuity decision for distinct Rama/Lakshmana facial geometry and Hanuman’s refined model with user-requested gold mukut and gada. Revised sheets were visually reviewed, browser comparison checked in colour/greyscale, exact edit prompts and hashes retained. Authoring references remain proposed; no production app integration.

## [2026-10-11] ingest | Ramayan comic screen previews

User accepted the revised character look; generated and visually reviewed three connected static shelf/reader screens. Recorded exact prompts/input/output hashes, source passages, repaired colour/lettering and scene-extract boundaries. Production remains separate text-free art plus native multilingual text; no app/runtime integration or publication.

## [2026-10-11] ingest | Complete local Hindi Bala Kanda comic authoring draft

Updated [[decisions/ramayan-comic-character-continuity]] from `docs/content-parity/ramayan-comic/balakanda-v1/`: 29 episodes, 137 panels, 55 reader pages and all 77 sarga arcs; original source-based Hindi, every causal transition, text-free generated artwork, final hashes/revisions and measured ink boundaries. Final browser sequence passed at 390 × 844 in standard/large text, including full scroll reach and loaded images. Independent editorial/language/native/CDN/rights gates remain open; mobile story/art registration was not changed.

## [2026-10-12] ingest | Ramayan pilot and continuity correction

Corrected the earlier blanket continuity claim: the 1.28 → 1.29 motivating question and Tataka's visible defeat are missing. The one-episode bk-05 lettering experiment remains unaccepted; enlarged backgrounds undermine scene focus and compact art has not passed bilingual text-fit review. No production story, art manifest or CDN changes. Source findings and review boundaries are in `docs/content-parity/ramayan-comic/lettering-pilot-v1/`.

## [2026-10-12] ingest | Ramayan compact panels tested with actual text

Reviewed all three bk-05 scenes in Hindi and English at 390px / 18px using native text over the compact art. Captions obscure faces and the court balloon obscures its speaker; rejected the layout despite loaded images and no horizontal overflow. Saved bilingual screenshots and a scene-by-scene report in the authoring pilot. No production activation or claim of corrected-episode completion.

## [2026-10-12] ingest | Fitted bilingual Ramayan episode preview

Added `lettering-pilot-v1/fitted.html`: in-frame flowing narration, unchanged full-bounds art, and a new Dasharatha close-up for the existing spoken question. Both languages pass 16 browser text-fit states across normal/Large and four phone widths. Narrow Large balloons reflow inside the panel above art. Complete visual captures and pacing/art provenance are recorded; user/editorial/native acceptance and other-episode continuity corrections remain pending. No production activation.

## [2026-10-12] ingest | Accepted lettering expanded to bilingual Bālakāṇḍa

User accepted the fitted episode and continuous balloon outline, then requested the whole build with both languages verified. Added `balakanda-bilingual-v2/`: 29 episodes / 140 panels, full Hindi/English copy, shared artwork, local reader and paired comparison. Corrected Tataka's visible outcome/night rest, the 1.28→1.29 hermitage-question bridge, river-roar answer and explicit English Subahu outcome; repaired Trishanku frame leakage from measured gutters. All 29 paired sequences visually reviewed and all 1,120 browser panel states pass text/art geometry checks. Panel-by-panel causal notes, text hashes, asset hashes and new-art prompts retained. Independent editorial, Gujarati/Kannada, native, rights and publication gates remain open; no mobile/CDN changes.
## [2026-10-10] ingest | Kids-story share: one card per scene (art + caption)

The illustrated share had been alternating an image-only scene card with text-only prose cards, so WhatsApp recipients received a story page as two pictures. `paginateProse` gained `firstPageReservedDp`; `kidsStoryShareable` reserves `illustrationMinHeight` (160 dp) + `illustrationGap` (12 dp) on each scene's first page and sets `illustration.heightDp` to the body the title and caption leave. `ProseShareCard` renders art → title → caption inside that fixed box instead of measuring the title at render. Every published caption fits its scene card in all four languages (art 210–294 dp); a longer caption would continue on a plain card. Share-related Jest suites and TypeScript pass; design.md §76 and the share/kids-stories wiki pages are updated. No native capture was re-verified in this session.

## [2026-10-10] ingest | Kids-story share: 9:16 picture card as in the reader, app link on the last card

Follow-up to the one-card-per-scene change: the user wanted the share to look like the reader page, and the 4:5 card could only hold the art at roughly half width. `ShareableProse.layout: 'picture'` lays every page on a 540×960 card (`pictureCardMetrics`, body 744 dp) captured at 1080×1920 for every target; the provider skips `ShareStoryFrame` for it and the sheet hides the 4:5 Instagram-post row. The paginator gained `layout`, `quote` (speaker + dialogue, drawn in the reader's tinted box) and `link` (label over URL, never split) blocks. Scenes: art full-width for 416 of 644 cards, never under 400 dp, caption box below; none spills. Closing card: cover art (≥260 dp), takeaway, source note, printed `vedansh.app/get`; the share message still carries the tappable link. `kidsStoryArtRetainedHeight` moved to the pure `utils/kidsStoryArtFrame.ts`. Not verified on a device: WhatsApp's handling of the album message on iOS, and Instagram story chrome over the unframed header/footer.

## [2026-10-10] ingest | Store listing preparation runbook

Filed `runbooks/store-submission.md` with current official device sections, intact-UI capture rules, caption localization limits, prior Sankalp/Widgets preference and release evidence boundaries. The 1.5.0 materials live under output; privacy declarations, fresh CDN delivery and exact signed-native checks remain open. No build, upload or submission was performed.

## [2026-10-11] ingest | Store draft assets, build evidence and website privacy reference
Updated [[runbooks/store-submission]] with real Hindi capture/source validation, iOS build 72 attachment, Android versionCode 12 production AAB evidence, draft-only console state and the user-selected 11 October website policy. Public privacy deployment, store declarations and signed-device behavior remain separate verification layers.

## [2026-10-11] ingest | Store review submissions and SDK declarations

Updated [[runbooks/store-submission]] with Apple Waiting for Review, Google Changes in review with quick checks pending, manual publishing, accepted Android vc12, user-approved website deployment and SDK disclosure mappings. Exact-device/network checks remain explicitly unverified.

## [2026-10-11] ingest | Submitted Android AAB sideload smoke test

Updated [[runbooks/store-submission]] with exact-AAB universal APK conversion, clean Android16 emulator smoke passes, count persistence, empty crash buffer, and fresh story-art delivery failure. Host CDN403 is supporting evidence, not physical-device diagnosis. Submission remains unchanged.

## [2026-10-11] ingest | Android release regression and R2 evidence correction

Updated [[runbooks/store-submission]] with release APK regression evidence, historical 144-image production CDN validation, 154-object local integrity, native seeded-cache/audio/failure recovery, ordinary story gesture checks and Android widget contract. Corrected earlier artwork-failure interpretation: emulator corporate TLS inspection blocks fresh delivery; no production-wide CDN defect established. Full UI assertions retain unresolved coverage. No app source, R2 or store changes.

## [2026-10-11] ingest | Bilingual latest-feature showcase and release PR

Recorded reproducible Hindi/English 39-second app-screen showcases for illustrated stories, Sankalp choices, Kundali and Naam Japa, with preset synthetic voices and full narration SRTs. Compact release copy and Android/R2 evidence live in `docs/releases/1.5.0`; raw output remains local. Screen provenance and unresolved native/network checks remain explicit.

## [2026-10-11] ingest | Separate feature carousels from listing assets

Added the user-requested reuse workflow: 20 separate Hindi/English carousels across 10 features, each with three 1080×1350 cards. Existing listing art remains intact; use-case and CTA text sit outside it. Source hashes, bounds checks and reviewed contact sheets are retained; local PNG/ZIP delivery remains unposted.

## [2026-10-11] ingest | Instagram marketing redesign of feature carousels

Replaced repeated listing-image layouts with feature-specific hooks, numbered walkthroughs and distinct dark CTA cards, plus Hindi/English Instagram captions and hashtags. Reused approved locale-matched phone captures without changing app pixels or store metadata. All 60 cards pass dimension/hash/bounds checks and contact sheets were reviewed; local ZIP/gallery updated.

## [2026-10-11] ingest | Approved app-icon master and native exports

Recorded the approved copper-relief icon, vermilion bindu, deterministic four-asset export workflow, Android adaptive padding, explicit splash sizing and native-build requirement in `overview.md` and design.md §2.1. The full test suite (3,109 tests), Expo prebuild, iOS asset-catalog compiler and splash-storyboard compiler passed. Generated asset previews are recorded in `docs/evaluations/app-icon-2026-10-11/`; installed native app and Maestro checks remain pending.

## [2026-10-12] ingest | ATT prompt fix after App Review 2.1 rejection of 1.5.0 (72)

Controller now re-asks ATT within the same foreground when iOS silently returns undetermined and never activates Meta before an answer. JS gate reads the native module's `enabled` constant instead of OTA-overridable `extra`; `push.sh` mirrors the channel profile's `META_TRACKING_ENABLED` for binaries that predate the constant. Tests updated, not run; physical-device recording still required for the App Review reply.

## [2026-10-12] ingest | Instagram carousel V3 journeys

Updated store-submission runbook for light choose/action/result cards, real screen detail crops and local V3 review outputs. Source: `marketing/reels/showcases/listing-carousels/`. No app behavior, store metadata or publication changes.

## [2026-10-09] ingest | Consistent prose cards and asynchronous R2 reading artwork

Reviewed the source structures of all 113 screens and corrected the plain Vrat/Pitru/Daan prose families with shared paper cards, full opening thematic illustrations and page markers outside the text viewport. Published and HTTP/hash-verified all 43 existing paintings on R2; both platform export graphs retain only the 145,802-byte neutral fallback. Downloads use async disk/native APIs, deduplication, concurrency two, cancellation, temporary promotion, timeout/decode fallbacks and stale callback guards. Updated [[overview]], [[readers]] and [[integrations/reading-artwork]]. Evidence: 235 Jest suites / 2,162 tests, final 12 lifecycle tests, TypeScript, both Hermes exports and the launch budget pass; lint has zero errors and five existing warnings. Scoped native screenshots show Katha/Daan fallback and seeded cached-art decoding.

## [2026-10-09] gap | Reading artwork native completion checks

Direct native CDN downloading remains unverified because the isolated simulator rejects the network proxy certificate with TLS -1200. Native full-prose scroll/paging gestures, Gujarati/Kannada visual checks, Android runtime and physical-device frame/memory checks remain pending; the new Maestro flow parses but has not run. These limits are recorded in docs/evaluations/reading-visuals-2026-10-09/review.md. App code remains local; R2 artwork is published.

## [2026-10-09] ingest | Persistent artwork contract and visual proposals awaiting approval

The user requested an active goal, before/after approval and artwork fetched once per content version. Reading downloads now deduplicate by content hash and extension across CDN URLs. Completed valid files remain in Documents without expiry, HEAD/network revalidation or automatic eviction; restarts reuse them, new hashes fetch separately and explicit storage removal permits a new download. Cache/image checks pass 18 tests including fresh-process module state, a year between visits, host changes and file deletion; TypeScript and focused lint pass. Three independent built-in Image Gen concepts and an inspected before/after board are saved in docs/evaluations/reading-visuals-2026-10-09/. The proposals are preview-only and await the user's choice; no new artwork/layout was adopted or published. Updated [[integrations/reading-artwork]].

## [2026-10-09] ingest | Reuse bundled neutral artwork and extend scoped native evidence

Neutral manuscript descriptors now skip remote resolution because their identical bytes are already bundled; no duplicate R2 download or disk lookup is scheduled. A regression failed before the fix; 22 focused cache/image/share tests, TypeScript and lint pass afterwards. Native follow-up captured Katha section 2 and Pitru introduction/story at English Large, including the story teaching/source scroll endpoint. Paged-prose drag/swipe coverage remains inconclusive. The Pitru introduction duplicates the tab bar's bottom inset; its spacing refinement awaits the selected visual direction. The registered iPhone is unavailable and Android tooling is absent, so physical-device measurements remain pending. Proposed layouts/artwork remain unapproved and unadopted. Updated [[integrations/reading-artwork]].

## [2026-10-09] ingest | User approves Option 2 continuous parchment readers

The user selected Option 2. Replaced the provisional prose cards with continuous ivory folios across Vrat Katha, Pitru introduction/story and Daan Katha, complete opening paintings (220pt maximum), compact later sections (80pt), gold dividers and the existing bundled manuscript icon on failure. Paged sections share one screen-level paper image, and the Pitru introduction's duplicate bottom safe inset is removed. Generated, inspected, optimized and R2-published separate 3,102-byte paper and 94,904-byte Vishnu/Narayana assets; all 45 manifest hashes verify and final iOS/Android Hermes graphs include only the 3 KB paper from that set. Current focused reader checks pass 185 tests; final cache/image/share checks pass 22, TypeScript/lint pass, and native English Standard/Hindi Standard-Large captures reach section 2 and long-prose/teaching/source endpoints in all four prose families. Updated [[overview]], [[readers]], [[integrations/reading-artwork]] and design.md; the actual native before/after board is in docs/evaluations/reading-visuals-2026-10-09/. App changes remain local. Native successful CDN downloading is still blocked by proxy TLS -1200; new painting decoding uses an explicitly recorded fixture. Physical gesture/device frame-memory, Android runtime and full native walkthrough checks remain pending.

## [2026-10-09] ingest | Native Indic prose follow-up and cache failure coverage

Scoped Gujarati/Kannada checks found iOS Fabric clipping at a prose final line and Daan teaching. Added the shared ProseParagraph guard: natural height plus one point, one bounded iOS re-layout, reset for source/font/window changes and stale-event rejection; source and line spacing are unchanged, and Android has no added callback. Native Standard Kannada endpoint and Daan teaching/source now render completely; Gujarati Large endpoint and Kannada Large opening/prose are also recorded. Final six suites pass 74 tests, including 21 cache tests and four paragraph regressions. TypeScript, focused lint, both Hermes exports and all 45 source hashes pass; export membership remains one 3,102-byte paper asset. Updated [[readers]] and [[integrations/reading-artwork]]. Full Kannada Large endpoint/remaining native language-family combinations, physical-device performance/touch, Android runtime and direct native R2 downloading outside the proxy remain open. App changes remain local.

## [2026-10-10] ingest | Expand approved reading visuals and correct opening image frames

Extracted shared ReadingArtwork for seven verse layouts covering 21 reader screens, Daily Verse,
Daan landing/journey, Pitru education and Vidhi preparation/first conduct step. Existing semantic
mappings remain; later conduct steps use the divider alone. The user's image-placement feedback
restores the approved responsive opening frame instead of the 80pt continuation frame, verified
in equal-scale Gita before/after plus native Daily/Puja/Daan/Pitru captures. Pitru roots now use
the theme parchment base. Full Jest passed 236 suites/2,181 tests before the final frame-only
correction; final six-suite/86-test rechecks, TypeScript, focused lint, both final Hermes exports
and source hashes pass. Fresh default-TLS public downloads verify all 45 R2 objects; final bundle
membership remains one 3,102-byte paper asset. Updated [[readers]] and
[[integrations/reading-artwork]] plus design documentation. Evidence and live comparison sources:
docs/evaluations/reading-visuals-2026-10-10/. Native successful CDN transport, physical-device
performance/touch, Android runtime and full size/language coverage remain open; fixtures prove
cached decoding and layout only. App changes remain local and unreleased.


## [2026-10-10] ingest | Cached paintings bypass slow network work

A new regression demonstrated that the shared two-slot queue delayed already persisted art
behind unrelated slow downloads. Moved deduplicated asynchronous cache lookup ahead of the
network queue; only misses queue, with a second disk check before fetching and cancellation
during lookup covered. Full Jest passes 236 suites/2,183 tests, including 23 cache regressions;
final TypeScript, focused lint and both Hermes exports pass, with unchanged 3,102-byte paper
membership. Native process termination/relaunch retains all 44 seeded fixtures and decodes
the painting. A fresh native R2 attempt still fails TLS -1200; fallback/navigation and restored
cached decoding are captured with fixture provenance. Registered iPhone remains unavailable
and adb is absent. Updated [[integrations/reading-artwork]]; detailed evidence is
docs/evaluations/reading-visuals-2026-10-10/cache-follow-up.md. Changes remain local/unreleased.

## [2026-10-10] ingest | Full-width reading artwork fitting

The user's wide Vishnu reference exposed the remaining fixed-height mismatch: 220pt still
shrunk portrait paintings and later Katha parts used 80pt. ReadingArtwork now reserves full
available width at each painting's manifest aspect ratio; compact shrinking is removed.
Theerth content plates preserve their complete square images rather than a 5:4 window.
The preparation wrapper generates/verifies all 45 dimensions at build time. Original content
hashes, R2 URLs and persistent cache keys remain unchanged. All 44 paintings load in the browser
asset-fit comparison, with no errors; full Jest (236 suites/2,183 tests), TypeScript, focused lint
and both Hermes exports pass. Only 3,102-byte paper from the reading set remains bundled. New
native screenshot/scroll verification is pending because the Mac is locked; the browser gallery
is explicitly asset-layout evidence. Updated [[integrations/reading-artwork]] and [[readers]].

## [2026-10-10] ingest | Apple host transport diagnostic

With native UI still blocked by the locked Mac, checked the public painting through macOS
URLSession using normal certificate validation. HTTP 200, 94,904 bytes and complete matching
SHA-256 distinguish this host success from the earlier simulator -1200 failure. No trust,
certificate or app-security setting changed. The simulator failure's precise cause remains
unconfirmed; a fresh in-app attempt and physical-device checks are still pending. Updated
[[integrations/reading-artwork]]; reproducible Swift probe and JSON result are saved in the
October 10 evaluation directory. Registered iPhone remains unavailable and adb absent.

## [2026-10-10] ingest | Compact reading banners replace rejected natural-height proposal

The user explicitly requested rectangular banners to avoid tall portrait scrolling. ReadingBanner now reserves a 2:1 frame up to 360 by 180pt across shared reading art and Theerth, with curated focal crops and three complete-composition exceptions on bundled paper. No image bytes, R2 hashes or lifetime cache keys changed. All 44 gallery assets load; 183 focused tests, TypeScript and lint pass. Fresh native banner verification remains pending. Updated design.md, readers and reading-artwork; prior natural-height evidence is historical.


## [2026-10-10] ingest | Focal crops rejected; new complete banner art staged

The user rejected the compact crops and requested newly composed short banner artwork. Three
new full-canvas 2:1 drafts are staged for review (Daan/Annapurna, Hanuman–Sita, Gita/Vishvarupa).
A Vishnu draft is held for a fifth-arm error; its edit and 39 further paintings are blocked by
built-in image generation returning HTTP 401 token_revoked. Prompts, dimensions, file sizes and
hashes are saved under docs/evaluations/reading-visuals-2026-10-10/new-banners/. The stopped
localhost preview server is restored; all-image-fit.html now shows the three new comparisons
using local files, and the rejected crop gallery is archived. Six comparison images load; all
after images show their full 960×480 canvases at 360×180px. No replacements are adopted or
uploaded, and app R2/cache behavior is unchanged. Updated reading-artwork/readers to distinguish
the intermediate crop implementation from visual approval. Native/device gates remain open.


## [2026-10-10] ingest | Separate Krishna-style reader illustration category

The user specified the Krishna kids-story rendering and distinguished decorative reading
banners from reading backgrounds. Added reader-illustrations source folder, typed descriptor,
manifest, 44-to-43 semantic aliases and publication script, with its own configured R2 prefix.
CachedArtwork shares the existing deferred loader and unchanged lifetime cache/queue with the
background-only wrapper. Dedicated illustrations use their complete canvas; unpublished entries
retain legacy art. The publisher checks exact reviewed WebP hashes and 2:1 dimensions; local
staging cannot activate assets. The new manifest remains empty, with no replacement uploads.
Four detailed painting drafts are superseded. Saved 43 new reference-based briefs using actual
unchanged kj-08/kj-11 art and updated the local preview to show category purposes/style. The
previous image-service 401 token_revoked blocker remains. TypeScript, focused lint and eight
suites/205 tests pass; native/device and new-art approval/publication remain open. Updated
reading-artwork, readers, overview and design contract. Kids-story content/frames are untouched.


## [2026-10-10] ingest | Three-scene, three-style reader illustration review

Built-in generation is restored. Three Krishna-storybook drafts for Daan, Hanuman–Sita and
Vishvarupa use unchanged kj-08/kj-11 style references and complete 2:1 canvases. The user
requested comparing these three scenes in all three styles before proceeding; the remaining
40 briefs are held. all-image-fit.html compares existing muted originals, detailed painting
drafts and the storybook drafts. A fresh browser capture shows all nine comparisons; all 11
images loaded at 847px with no horizontal overflow or console warning/error. Storybook WebPs
are 33.1% smaller than the detailed set at equal dimensions/settings, which is file-size
evidence only. Updated current design/review/wiki status to remove the resolved generation
blocker. New manifest/approved set remain empty; no replacements uploaded or adopted. Native
and physical-device gates remain open. Prior log entries retain their historical state.


## [2026-10-11] ingest | Preserve scene detail independently of reader artwork style

The user clarified that Style 3 should keep detailed scene information. Three new built-in
style-transfer edits use detailed Daan, Hanuman–Sita and Vishvarupa paintings as composition
targets and unchanged kj-08/kj-11 as style-only refs. Main characters/actions/props and layered
backgrounds remain, with generative fine-mark variation. Saved separate originals/WebPs, full
prompts and metadata under the October 11 style3-detail review. All nine comparison images
loaded whole at 1280px with no horizontal overflow or console warning/error; hashes/2:1 sizes
pass. Revised files total 297 KiB versus 319 KiB detailed sources, about 7% smaller. This is
file-size evidence only. Updated the style contract/design and reading-artwork/readers wiki
to separate detail density from rendering. Approved set/app manifest remain empty, no R2
upload/adoption, and wider generation stays held for visual choice. No app/cache code changed.


## [2026-10-11] ingest | Detailed Style 3 full set ready for visual approval

The user accepted the three detailed samples and requested matching art for other reading
slots, preserving current backgrounds. Generated 40 further paintings with unchanged Krishna
style references, inspected originals and selected repairs, and built a 43-banner/44-alias
before/after gallery with exact selected variants/hashes and an inactive R2 candidate.
All selected canvases are 960×480, totaling 4.49 MiB (75–132 KiB each). Browser checks cover
comparison controls, all images, compact contain framing and phone-width overflow. Saved
browser screenshots and review notes. Background source/manifest and shared cache hashes are
unchanged. No new illustration is uploaded or active; the 40 new paintings still need visual
approval. Native R2 delivery, offline/relaunch behavior and physical performance remain gates.
Updated reader/artwork pages and the style contract; prior log entries remain historical.


## [2026-10-11] ingest | Verify detailed Style 3 publisher readiness without activation

The publisher accepts the selected detail-v2 approval style. An isolated temporary fixture
passed all 43 exact selected WebPs through real dry staging, verified all manifest
hashes/dimensions and confirmed stale-hash rejection. Actual approval/app manifests remain
empty and byte-identical, with no upload/network call. Saved publisher readiness and staged
manifest evidence in the full-set review. Visual approval still gates publication/adoption.
The dedicated reader-QA simulator is shut down and this checkout has no generated iOS
project; the two booted store-listing simulators were not altered. Native checks remain open.

## [2026-10-11] ingest | Approved detailed Style 3 integration and R2 publication

The user accepted the rest of the full set, requested gadas for Hanuman crossing the ocean
and bowing to Rama, then explicitly authorized integration. Generated and visually checked
both corrections, preserved their previous drafts and recorded exact selected hashes and
authorization. Published all 43 approved 960×480 WebPs to R2 before activating the app manifest
for 44 semantic reading slots. Independent default-validation HTTPS GETs verify HTTP 200,
image/webp, full SHA-256 and byte length for all 43 objects. Backgrounds and the shared cache
remain byte-identical. Files total 4.46 MiB (65–132 KiB each). Eight focused suites/205 tests
and TypeScript pass. Production iOS/Android exports contain none of the new banners and
retain the 3,102-byte paper fallback. Fresh gallery review loads all 86 comparison images
without horizontal overflow; a screenshot shows both gada corrections. Expo Go loads this
checkout but reader taps/swipes do not navigate, so that check is inconclusive. An ignored
iOS project and Pods were prepared for standalone Release verification on the reader-QA
simulator; store-listing simulators were untouched. Native download/relaunch and physical
performance remain separate gates. No commit, OTA or store release was performed.


### Native follow-up for the approved integration

The Release build/run tool timed out at 300 seconds, but the signed app was built, installed
and running. Subsequent stop/launch tools succeed, and standalone reader gestures work.
The Durga R2 request fails native certificate validation (-1200/-9802); text, navigation
and immediate manuscript fallback remain usable. To verify native framing separately,
seeded exact approved/public-hash-matched files into the dedicated QA cache. Complete Durga
and Daan Katha canvases render; the Katha scrolls through its teaching/source/onward actions.
All 43 controlled files preserve SHA-256/size/mtime/inode across process restart, with no
partial files, and Durga decodes after relaunch. This is cached-fixture proof; successful
native CDN delivery, the full reader matrix and physical performance remain unverified.
Saved fresh native screenshots, transport log and structured evidence in the full-set review.


## [2026-10-11] ingest | Ocean-crossing Hanuman shoulder-carry refinement

The user requested the gada in Hanuman’s right hand resting on his shoulder. Edited and
visually checked the complete 2:1 scene, two arms, gripping fist and full gada/tail/feet.
Published and publicly hash-verified only this 62,452-byte replacement before activating its
new content hash; all 42 other illustration manifest entries are unchanged. Refreshed the
comparison gallery and retained the prior extended-arm version. Background/cache sources
remain unchanged. Earlier native captures predate this targeted asset revision; existing
native transport/device limits remain explicit. Prompt, exact hashes and publication/scope
verification are in the full-set `sea-shoulder-revision.md` and associated records.


## [2026-10-11] ingest | Approved complete integration and manual R2 upload package

The user accepted the final Hanuman right-hand shoulder carry and asked to integrate all
art and provide every asset path for manual R2 upload. Reverified all 43 approved banner
source/manifest hashes and all 45 background source/manifest hashes. Prepared separate
hash-named `reader-illustrations` and `reading-backgrounds` upload folders, current manifest
copies, an 88-row absolute-path/object-key/SHA-256/content-type index, and a ZIP preserving
both prefixes. Verified every copied and archived image against source SHA-256. Eight focused
suites/205 tests pass. The package is under
`docs/evaluations/reading-visuals-2026-10-11/r2-upload-ready/`, with sibling
`reading-art-r2-upload.zip`. All 43 banner manifests are already active and published;
no additional runtime/cache change or release was needed for this handoff.


## [2026-10-11] ingest | Native R2 certificate cause and pending physical-device verification

Identical normal-validation URLSession probes on Mac/iOS receive the corporate inspection
chain through ca.gokwik.goskope.com to *.fra2.goskope.com. Mac accepts it and returns exact
approved R2 bytes; iOS system trust explicitly rejects the root (-67843), then transport
fails -1200/-9802. Foreground sessions reproduce this outside Expo, ruling out a downloader
session switch as the fix. No trust/ATS/app/CDN change was applied. The actual app cache
module, exercised with real host R2 and async filesystem adapters in separate processes,
downloads once for three subscribers and makes zero attempts after restart with downloads
prohibited, preserving SHA-256/size/mtime/inode. Three focused suites/35 tests pass. The paired
iPhone 14 remains unavailable and reports Developer Mode disabled; physical download/offline
and performance checks remain pending connection. Evidence and required device checks are
in `docs/evaluations/reading-visuals-2026-10-11/r2-loading-followup/`.


## [2026-10-11] ingest | Simulator R2 repair and native download-once/outage verification

The user selected simulator testing. Created isolated Vedansh-R2-Native-QA (iOS 26.5) and
provisioned the exact corporate CA already trusted by the Mac after matching full native
chain fingerprints. Default TLS and real Expo native R2 downloads now succeed; no production
TLS/ATS/CDN/app change. Four downloaded files match full approved source hashes/bytes. A
QA-only boundary observer verifies one successful transfer per missing hash, no additional
calls on revisit, zero after restart, and zero after restart with the asset origin unavailable.
Uncached native attempts show the bundled fallback, time out at eight seconds, and cancel
when paging leaves the viewer. All files retain hash/size/mtime/inode across restart and QA
build restoration, with no partials. Restored the original Release bundle and removed the
observer/outage flag. Fresh 35 focused tests and both 43-banner/45-background verifiers pass.
Transfer timings are 260–330 ms with no observed >50 ms JS heartbeat lateness during the
transfer windows; unusable Instruments captures do not establish CPU/frame/main-thread or
physical performance. Evidence: docs/evaluations/reading-visuals-2026-10-11/r2-loading-followup/.


## [2026-10-11] ingest | Opening-only reader artwork restores reading space

The user reported that repeating banners on every card pushes text down and adds scrolling.
Seven verse layouts and all 21 paginated verse screens now show art on the first actual verse
only, accounting for the nine chaptered screens' navigation offsets. KathaSectionPage limits
Vrat Katha and Pitru introduction art to section zero. Later cards retain the paper/divider
without a banner frame, fallback or banner cache subscription; direct links to later text do
not add artwork. Continuous prose/detail/daily/guide screens keep their one opening image.
The actual Release simulator comparison shows Durga Chalisa card 2's entire verse/meaning
visible without vertical scrolling, with the opening banner retained. Navratri Katha section 2
starts immediately with prose and scrolls to its complete final paragraph. Fresh verification:
239 suites/2,201 tests, TypeScript, lint and Release simulator build pass. Cache and both asset
manifest hashes are unchanged. No upload/release or physical/frame-rate benchmark claimed.
Screenshots, before/after gallery and scoped evidence:
docs/evaluations/reading-visuals-2026-10-11/reader-art-placement/.


## [2026-10-12] ingest | Reader artwork PR verification and share-paint readiness

Reconciled the reader artwork/R2/opening-only work with current main, preserving append-only
wiki history and picture sharing. Offscreen exports wait for every native background layer or
its painted fallback, bounded at ten seconds; consecutive offline pages reuse terminal state
without a repeated wait. Regression tests reproduce both capture timing and repeated-offline
failures before their fixes. Added the current-main Jai Shri Ram background mapping and kept
asset metadata outside scripture provenance traversal. Full npm test passes: TypeScript and
3,174 tests (242 Jest suites / 2,325 tests); focused independent review passes 56 tests with no
blocking finding. Lint has zero errors and five existing test warnings. All 88 public R2 objects
match full source hashes; both 43/45 asset verifiers pass. Fresh production JS embedded in an
existing Release shell passes the updated native Maestro Katha route, Large text, paging,
scrolling and painted share preview. Restarted opening shows the full cached Vishnu banner;
four native cache files match approved R2 bytes. No native compile/cloud build/release/OTA;
physical-device, Android runtime and frame/CPU/memory measurements remain pending. Evidence:
docs/evaluations/reading-visuals-2026-10-12/pr-verification.md.

## [2026-10-09] ingest | नवग्रह voice rebuild — Saturn narrative pilot + "Know the nine grahas" reference

The graha card's machine-like bullet voice is being replaced graha-by-graha with a written lead reading that re-synthesises for the specific chart. New `grahaReadingNarrative.ts`: a hand-written core per house × dignity bucket (strong/friendly/neutral/weak) + a deterministic modifier layer for lordship/combustion/retrograde; `composeNarrative` → `{leadHi/En, tendHi/En}`, attached as `KundaliGrahaCard.narrative` for `NARRATIVE_GRAHAS` (Saturn only). `GrahaReadingList` shows the lead + one "एक बात का ध्यान · One thing to tend" line in place of the About/Friends/Why/gives/care/rules bullets; upay + आधार unchanged. OWN review gate — `GRAHA_NARRATIVE_REVIEW`/`narrativeReadingsApproved()`, separate from `GRAHA_READING_REVIEW`, ships `draft` — so `__DEV__ || narrativeReadingsApproved()`: dev previews, store builds keep the approved legacy card untouched (the OTA'd card is undisturbed) until the Saturn narrative is signed off. The generic facts (nature, मित्र-शत्रु, karaka) move to a new "Know the nine grahas" reference: `grahaReference.ts` + `GrahaReferenceScreen` (route `GrahaReference`), reached from a launcher card in the Jyotish hub (KundaliScreen) and a `Know <graha> →` link on each card (`focusGraha`); no birth data needed. Pilot only; B (minor register) and the other eight grahas + Prashna follow. design.md §78/§80, RULEBOOK §14.7.10. Tests: grahaReadingNarrative.test.ts, grahaReference.test.ts, GrahaReferenceScreen.test.tsx, GrahaReadingListNarrative.test.tsx. Updated [[panchang]].

## [2026-10-09] ingest | नवग्रह narrative voice extended to all nine grahas + per-graha modules

Followed the Saturn pilot by authoring the narrative-voice reading for every graha and refactoring into one module per graha under `panchang/narrative/` (`types.ts` + `sun.ts`…`saturn.ts`, `rahu.ts`, `ketu.ts`), so each graha can be reviewed/signed off on its own. The seven taras carry all 12 houses × 4 dignity buckets; the nodes (Rahu/Ketu) have no dignity, so they share one reading per house across buckets (`nodeCell`) and take no modifiers (they rule nothing, never combust, retrograde excluded). `grahaReadingNarrative.ts` is now just the assembler + `composeNarrative` (generalised the lordship clause to fire for 1 ruled house — Sun/Moon — or 2). `NARRATIVE_GRAHAS` is derived from the table keys = all nine. Still one shared draft gate (`GRAHA_NARRATIVE_REVIEW`), so store builds keep the approved legacy card until sign-off; dev previews all nine. The generic "Know the nine grahas" reference already covers all nine. design.md §78/§80, RULEBOOK §14.7.10. Tests extended to sweep all grahas (completeness, strong≠weak depth per tara, node bucket-invariance, bans across narrative/*.ts). Updated [[panchang]].

## [2026-10-12] ingest | नवग्रह narrative voice signed off — gate opened for all nine grahas

The jyotishi sign-off was confirmed by the product owner (12 Oct 2026). Flipped `GRAHA_NARRATIVE_REVIEW` to `approved` (`signOffRef: 'confirmed-by-product-owner-2026-10-12'`, no names), so `narrativeReadingsApproved()` is true and the narrative-voice reading now shows in **every build** (not just dev) and replaces the legacy bullet card for all nine grahas. Caveat: there is no sheet-hash pin for the narrative yet (the per-graha review-sheet renderer is a follow-up), so a later content edit will NOT auto-revert to draft the way the legacy §78 card does — re-review by hand. The generic "Know the nine grahas" reference (`grahaReference.ts`, design.md §80) ships ungated as generic educational copy. design.md §78/§80, RULEBOOK §14.7.10, test updated (`GRAHA_NARRATIVE_REVIEW.status === 'approved'`). Updated [[panchang]].

## [2026-10-12] ingest | Daily Bhakti reading-space correction

Removed the rotating daily verse card's illustration banner and its asset subscription;
bundled neutral parchment stays local. Compact Ornament removes nested margins (80pt to
12pt total) while retaining complete verse/meaning strings and the shared reading-size
scale. Existing themed share backgrounds, R2 manifests/cache and other readers are unchanged.
Updated design.md §§6/23, RULEBOOK §11.8 and the reader/artwork wiki contracts. Full npm test
passes on current main 324aea00: TypeScript and 3,184 tests (242 Jest suites / 2,335 tests).
Touched lint is clean. Native before/after is inspected in English/Hindi Standard/Large; the
updated daily-bhakti-smoke passes on freshly exported production JS in an existing Release
shell. Physical-device/Android runtime and frame/CPU/memory benchmarks remain unverified;
no release/OTA was published. Evidence: docs/evaluations/reading-visuals-2026-10-12/daily-bhakti-space/review.md.

## [2026-10-12] gap | Long verse share exports can clip content

Native stress QA of Ganesh Stotram 2.11 confirms full reading/meaning remains reachable by
scrolling at Large, but the unchanged fixed-size ShareCard export clips verse lines and
omits the meaning/footer. A short Gita export paints its themed background correctly.
The daily spacing correction does not fix long-share pagination. Evidence:
docs/evaluations/reading-visuals-2026-10-12/daily-bhakti-space/review.md.


## [2026-10-12] ingest | Complete verse shares use one taller image

Resolved the earlier long-verse sharing gap using native natural card/frame height, with
uncapped 24/40 verse and 18/27 meaning type. Capture ancestors remain unconstrained while
measuring; final PNG dimensions follow the measured height at 1080px width. Short post/story
sizes remain 1080×1350 / 1080×1920; the picker explains taller exports and Instagram framing.
No startup/reader measurement, R2 asset/cache changes, prose/illustrated-series redesign,
message, release or OTA. Full npm test passes: TypeScript and 3,184 tests (241 Jest suites /
2,335 tests); focused sharing checks and touched lint pass. Seven native exports pass and
are visually inspected: long Ganesh 2.11 in four languages, long story, short Gita 2.47 and
short story. Physical-device/Android runtime and frame/CPU/memory benchmarks remain open.
Evidence: docs/evaluations/reading-visuals-2026-10-12/tall-verse-share/review.md.


## [2026-10-12] ingest | Reader smoke-test cleanup resolves CI stall

PR #453 closeout reproduced the reader-test stall with Node 20, CI=true and TZ=UTC.
Aarti, Chalisa and Stuti test trees now unmount in afterEach, including failure paths;
assertions and test scope are unchanged. The complete matching-runtime reader run passes
241 suites / 2,335 tests in 97.337 seconds, with clean typecheck and touched-test lint.
No app/runtime or native-export changes. Evidence:
docs/evaluations/reading-visuals-2026-10-12/tall-verse-share/review.md.


## [2026-10-12] ingest | Approved Style 3 reusable image template

Saved the approved detailed Krishna storybook rendering, fill-in scene brief, complete
2:1 reader-banner prompt, Hanuman gada corrections and export/approval checks in
docs/content-parity/reader-illustration-style3-prompt.md. The personal ImageGen template
artifact-template-vedansh-style-3-reader-banner retains the approved Hanuman–Sita original
PNG unchanged, its preview and the same self-contained style guide. Reference hashes are
verified against the approved shipped WebP and original master. Future generations still
require their own visual acceptance before activation or publication; kids-story pages
retain their separate format/source contracts. No app, artwork, manifest or R2 change.


## [2026-10-12] ingest | Reader style documentation CI coverage

The CI workflow now includes docs/content-parity/reader-illustration*.md in its pull-request
and main-push path filters, so the saved prompt and style guide receive the existing mobile
test/export/CDN gate. The prompt links to the committed approved WebP and distinguishes the
local master/personal Codex template from repository files. No app code or asset changes.

## [2026-10-01] ingest | Garud Puran source acquisition only

Recorded the collector and source inventory in `subsystems/readers.md`. Research data remains in ignored `tmp/garud-puran/`; no mobile integration. Edition boundaries, missing/duplicate source references, noisy OCR, translation alignment and reuse-review gaps remain explicit.

## [2026-10-12] ingest | Garud Puran selected-source handoff

User narrowed reading scope to important sections and stories. Gathered 12 heading-bounded Hindi research extracts, including four stories, with source page hashes and explicit draft status. Added curated-selection.json and select-garud-puran.py; local selected-source ZIP is separate from the full collection. Contents page numbers disagree with actual body headings. English Saroddhara references are topic pointers only; concise bilingual readings and independent verification remain pending. No app integration.

## [2026-10-12] ingest | Garud Puran selected-reading integration

Added twelve source-compared Hindi/English editorial readings, 28 pages and nine interpretive illustrations under the user's subsequent integration authorisation. Registered the chapter index and reader across library, search, routine and entry routes; preserved common bookmark/share/progress/narration behaviour. Documented RULEBOOK §31 and design §81, source comparison hashes, artwork mapping and a regenerable preview. Full-corpus acquisition remains separate and unverified. See docs/content/garud-puran/INTEGRATION.md for test/device evidence and limitations.

## [2026-10-12] ingest | Align Garud Puran with current reader art

Compared PR #253 and current-main #429/#434/#449 after user rejected the older checkout’s portrait layout. Re-composed nine complete landscape scenes with approved style references; adopted quiet paper, compact leaf divider, contained 2:1 images and non-overlapping page markers. Content and source verification unchanged. Scoped current-main dependency/paragraph compatibility copied; no whole-branch merge or publication. See Garud design-review evidence.

## [2026-10-12] ingest | Approved Garud Puran Style 3 integration and main reconciliation

User approved all nine final banners and requested a verified PR. Merged main while retaining shared reader components, lazy navigation, cooperative search and both wiki histories. Activated the approved local assets, corrected page/resume vocabulary and adopted prose sharing. Asset hashes, source boundaries and final verification are in the Garud integration review.

## [2026-10-13] ingest | Bilingual comic speaker pointers

Recorded explicit painted-frame speaker anchors for all 31 dialogue panels, build-time coverage validation, and the distinction between geometric containment and correct speaker attribution. Local browser checks cover all 140 panels at four widths in Hindi/English and Standard/Large; native/editorial checks remain pending. See [[decisions/ramayan-comic-character-continuity]].

## [2026-10-13] ingest | Replace hosted comic WebView with the native reviewed reader

The comic now uses native episode cards, shared reader controls and global reading size. All 140 bilingual-v2 panels and 31 reviewed speaker anchors are preserved. The 35 unchanged PNGs are hosted at content-hash CDN URLs and use the shared persistent asset cache; iOS/Android exports contain no comic artwork. App source/review chrome is removed; provenance remains in authoring files. See [[decisions/ramayan-comic-character-continuity]] and the bilingual-v2 native integration review for verified checks and remaining native/editorial/release boundaries.

## [2026-10-13] ingest | Put comic dialogue on the illustrated scene

Replaced the separate native speech gutter with 31 scene-specific on-image balloons. Short tails retain the reviewed speaker direction; measured sky/side slots fall back to the lower edge when text would cover faces. Narration, app text-size controls and original art frames remain intact. See [[decisions/ramayan-comic-character-continuity]] and the bilingual-v2 speech overlay review for evidence boundaries.

- 2026-10-13 — Corrected the rejected fixed-top comic speech layout: 31 reviewed portrait scenes, measured bubbles beside the cast, uncapped speaker endpoints, inverted Trishanku special placement, full-width native reader and shared browser/native geometry. See [[decisions/ramayan-comic-character-continuity]] and `speech-overlay-review.md`; final native sequence review tracked separately from layout checks and release.

- 2026-10-15 — User accepted corrected comic speaker placement. Both all-140 Hindi native sequences completed at Standard/Large; all captured panel compositions reviewed. Browser 2,240 states and dialogue 248 states passed, along with 15 focused tests/typecheck. Changes remain local and uncommitted; physical-device, full English native sequence, editorial and release checks are separate.

## [2026-10-14] ingest | Themed reading backgrounds restored

The 10 Oct banner rollout had also replaced the semantic `BackgroundLayer` plate with neutral
paper on the seven canonical verse layouts (21 readers), Daan Punya and the Daily Bhakti card.
After banners were gated to first verses (11 Oct) and removed from Daily Bhakti (12 Oct), those
surfaces showed no thematic art. Restored the original plates; banner gating is unchanged.
Screens that never had a plate keep the paper. Added a per-layout regression test. Updated
design.md §6/§23, RULEBOOK §11.8 and the readers/reading-artwork pages. Focused Jest suites,
TypeScript and touched-file lint pass; native visual check not run.

## [2026-10-14] ingest | Nationwide place-name search in the location picker

"A lot of places not in the list": only 52 cities + 342 Rajasthan tehsils were findable by name;
everything else needed an exact pincode. Rebuilt `scripts/build-pincodes.mjs` on the data.gov.in
post-office directory (npm `india-pincode`): 19,654 pincodes (was 18,466; J&K 1 → 186, Ladakh 0 → 13)
and a new lazily-loaded `pincodeOffices.json` of 165,192 town/village names. Office coordinates are
noisy, so the generator gates snaps, broken columns, DMS typos and misfiled states, and votes by
consensus with the old geocoder — median error 3.3 km vs 5.4 km before. Picker gains a
"Towns & villages" group, a no-match line, and served-offices captions; a picked place stores its
pincode with the name in `labelEn`. State labels now say "Jammu and Kashmir", matching `STATE_LENS`.
Updated design.md Location Picker, [[panchang]] location sections/gotchas, the Maestro location flow
(device run owed). Jest, engine, Ask and typecheck pass; `contentCorrectness` fails identically on main.

## [2026-10-15] ingest | Spelling-variant and district search for places

Report: Chhapra (Saran), Bhagalpur, Muzaffarpur, Darbhanga "not found". India Post spells Chhapra
"Chapra", and Saran is a district, not an office. Added `foldPlaceName` (chh/ch → c, aspirate h
dropped, w → v, doubled letters collapsed…), precomputed for all 165k names by the generator, plus
district-name search over each district's head offices; literal spelling wins fold ties. Office
table grows 1.9 → 3.4 MB (still lazy). Tests pin the four Bihar towns under common spellings and
re-fold every shipped name against the runtime copy. See [[panchang]].

- 2026-10-15 — Committed the accepted comic artwork/placement revision and reconciled origin/main through c05acdbd, preserving both comic and themed-background wiki history. No app release is implied by this branch push.

## [2026-10-15] ingest | Daily Bhakti reminder + widget setup strip

Added a one-ask-at-a-time strip under the Daily Bhakti title: the daily-verse reminder while it is
not set up (on + granted), a Settings link on a hard denial, then the verse widget once the
reminder is set up or its ask is resting. "Not now" rests the reminder ask for 15 days and ends
the widget ask (`@vedansh/daily-bhakti-nudge`). Android pins the verse widget directly; iOS gets a how-to sheet.
The widget ask is gated on the new `hasWidgetHost()` so an OTA never offers it to a binary without
the extension, and it ends on a completed add flow because neither bridge can report placement.
Updated design.md §23/§38/§59 and the [[notifications]] / [[home-widgets]] pages.

## [2026-10-15] ingest | Share public listing and chapter-index cards

Added a reusable listing-to-prose mapping for category, deity, purpose, katha, observance and vidhi catalogs and chapter/theme/episode indexes. Three complete rows per card preserve titles and details in all four reading languages; long indexes use labelled scopes under the ten-card share limit. The existing post, Story/Reel and carousel picker handles export; Story/Reel files are static images. Typecheck and focused share tests passed; native visual and destination checks remain pending. See [[share]].

## [2026-10-13] ingest | Aarti and japa content integration and competitor title audit

The aarti registry is append-only because legacy `aarti-N` ids migrate by index; a library row and source background are separate discovery requirements. Japa JSON entries enter the library automatically; a new per-mantra source must roll into the top-level source URLs, and silent counting works without an audio asset. The offline Ishvar Vaani title audit lives in `docs/research/competitors/2026-10-13-aarti-japa-title-audit.md`; it distinguishes composition matches from title-only gaps and records the selected Ganga Aarti variant and Saraswati Moola Mantra sources.

## [2026-10-15] ingest | Complete nine remaining aarti integrations

Added the sourced Ambe Tu Hai Jagdambe Kali, Shani, Kubera, Santoshi, Ahoi, Vaishno, Ekadashi, Tulsi and Shakambhari compositions (72 pages) through the existing reader, library, purpose discovery and deity/background mappings. All 18 Ishvar aarti compositions are now covered in this branch, including the previously added Ganga aarti; Saraswati silent japa remains included. Preserved main’s separate lightweight aarti ID registry and Jay Adhya Shakti index 10, then appended Ganga at 11 and the nine additions at 12–20. Edition variants and original Hindi/English meaning review live in `docs/evaluations/aarti-expansion-2026-10-15/review.md`. No recorded audio, store build or OTA was added.

## [2026-10-15] gap | Native aarti verification deferred

The user requested the PR now and separate native checks. Full automated tests passed, but all-nine iOS/Android Standard/Large journeys and Saraswati japa remain incomplete; see `docs/evaluations/aarti-expansion-2026-10-15/review.md` for partial results and rerun commands.
## [2026-10-15] ingest | Shared listing card for comic, Garud Puran and kids-story lists
The three section listings now render one `ListingCard` (design.md §82, RULEBOOK §3 "Listing cards"):
reading-language title only, one-line description (≤32 chars), `N पृष्ठ` meta, a 92-wide thumb that
fills the card height with cover-cropped art, `LanguageToggle` + scope line on every listing. Each
comic prasang shows a curated key scene (`episodeCovers.ts`); Garud paintings crop around a focal
point. All 28 kids-story descriptions were shortened. Updated [[kids-stories]] and [[languages]].


## [2026-10-15] ingest | Shani Dev Aarti joins the reader collection

Added the five-stanza Shani Aarti after line-by-line comparison of HinduNidhi and the aarti
printed with SanskritDocuments' Shani Chalisa; Navbharat Times confirms the selected crown
reading. Appended id/index 11, tagged `shani`, and updated source migration, tests, Maestro and
reader counts. Drik Panchang returned HTTP 403; the Shani Chalisa remains unshipped because
its closing doha differs across the reachable sources.

## [2026-10-15] ingest | Marathi Datta Aarti added as a distinct reading

Collated Sant Eknath's four stanzas and refrain (18 lines) across Hindu Janajagruti and
BhajanUSA, with Sanatan Sanstha as a third check; recorded the one refrain spelling variant.
Appended `dattatreya-aarti` at persisted index 12, kept the Marathi language explicit, and
updated the reader/count tests and Maestro flow. The SanskritDocuments Marathi PDF was opened
but yielded no extractable text, so it was not counted as a line-collated source.

## [2026-10-15] gap | Remaining Chalisa and Aarti source gates

Drik Panchang returned HTTP 403 for direct candidate URLs. Shani Chalisa's
closing differs or is corrupted across reachable sources; Ganga Chalisa has
substantive wording variants; Surya Chalisa still needs complete editorial
collation and meanings. Other candidate gaps and HOLD identities are listed in
`docs/content-parity/chalisa-aarti-existing-deities.md` under the 2026-10-15 audit.

## [2026-10-15] ingest | Navagraha Chalisa candidate pair identified

HinduNidhi and BhaktiBharat both serve the Sundardas-attributed opening and
closing, while the Drik Panchang candidate returns HTTP 403. Added the pair
to the acquisition manifest as 2C; full line collation, source-lineage review
and editorial meanings are still required before reader integration.

## [2026-10-15] ingest | Surya Chalisa enters the multi-instance reader

Collated all 42 units of the Kanak-badan Surya Chalisa across HinduNidhi and
Pavitra Granth. Only the chaupai-30 जोजन/योजन reading differs after punctuation
and spelling normalization; the chosen HinduNidhi reading is noted in the source
metadata. Added original per-verse Hindi/English meanings, pronunciation-based
ASCII, registry/search/routine/library integration and Konark temple discovery.

## [2026-10-16] ingest | Reconcile PR 478 with merged Shani edition

Preserved main’s sourced Shani payload at index 11 and Dattatreya at 12, removed duplicate Shani catalog/background records, and appended Ganga plus the other eight requested aartis at 13–21. The registry has 22 payloads and the category 23 entries including the Ram Stuti alias. Added regression checks for main’s persisted positions and adjusted native flow selectors/order. All nine requested titles remain covered; native verification stays deferred.

## [2026-10-13] ingest | Share sheet: Send as text + card-language chips

Added a no-image `Send as text` row (verse lines + meaning, or the selected prose pages rejoined across page breaks, plus the caption link lines) and hi/en/gu/kn card-language chips that re-language the card, caption, hashtags and text without changing the sheet chrome. OTA-only; no native module. Updated [[share]], design.md §39.1/§39.6/§39.7 and the share-target Maestro flow (not run — no simulator).

## [2026-10-13] ingest | More → Share the App invite copy refreshed

Rewrote `APP_SHARE_INVITE` (hi/en/gu/kn) from five launch-era bullets to seven covering shipped surfaces: Ramayan, kids' stories, vrat katha/puja vidhi/tirth, Ask Vedansh. Store-gated Vastu and widgets deliberately omitted. design.md §37 synced; `shareLinks.test.ts` pins seven bullets per language and the link line.

## [2026-10-16] ingest | Bundled reading artwork moved to R2

The Garud Puran paintings (9, ~1.4 MB) and the five 14 Oct artwork corrections (~1.1 MB) were the
only reading art still bundled with `require()`. Uploaded all 14 to R2 with immutable caching and
verified byte-identical public responses, then activated their hashes: Garud Puran became
`garud-puran--*` background entries, the corrections replaced their slot sources, and the
`artworkCorrections.ts` override was removed. Updated [[integrations/reading-artwork]] and
[[subsystems/readers]]. Remaining bundled images are UI/offline by design (Storybook and More
icons, widget gallery plates, celestial chakra, the paper fallback).

## [2026-10-17] ingest | Language toggle on the Daily Bhakti card

Daily Bhakti now carries the full-size §16 `LanguageToggle`, centred directly above the verse card (below the setup strip), so the reading language flips in place without a trip to More. Placed above the card rather than in its header row: header actions plus a compact toggle would leave the source pill ~100pt on a 375pt phone. Same global `lang`, so it also drives the share card. Updated design.md §16/§23, `DailyBhaktiScreen.test.tsx` (toggle re-languages the card) and `daily-bhakti-smoke.yaml` Step 4b (not run — no simulator).

## [2026-10-16] ingest | Complete Bālakāṇḍa layout audit and pre-build storyboard

Recorded140-panel/29-episode coverage,28 fresh hi/en browser-model sheets, the 62-page1–3-row planning draft, source-ID mapping and pending four-language/source/native gates in [[decisions/ramayan-comic-character-continuity]]. Planning artifacts only; no full-book art or reader implementation.


## [2026-10-16] ingest | Complete illustrated four-language Bālakāṇḍa preview

Recorded62 actual illustrated page sheets/199 distinct frames,196 live text blocks in hi/en/gu/kn,70 dialogue frames, full140-panel source ordering and per-asset prompt/hash/frame provenance in [[decisions/ramayan-comic-character-continuity]]. Browser evidence covers496 reader states and48 overview states with focused accepted-sample comparison. Repeated reference art, forced paired-panel padding and cold artwork readiness were corrected. Human editorial, independent source collation and native Standard/Large remain pending; production assets/CDN/OTA unchanged.

## [2026-10-18] ingest | Integrate Bālakāṇḍa comic into the native reader

Integrated the approved 62-page, 199-shot hi/en/gu/kn edition into the existing reader with grouped rows, dialog layouts, natural vertical scrolling, remote hash-cached artwork, and asset verification. iOS sampled Standard/Large flows, production asset-map exclusions, CDN object hashes, typecheck, and focused Jest suites are recorded in `docs/content-parity/ramayan-comic/balakanda-illustrated-v3/native-integration-validation.md`. Full native page-by-page review and human narrative/source approval remain open; do not merge or publish before those gates.

## [2026-10-19] ingest | Bālakāṇḍa integrated-edition continuity audit

Re-read all 62 pages/199 panel placements after the integrated edition left Rama's Siddhashrama question unanswered before the Vamana–Bali recollection. Added Vishwamitra's answer and explicit recollection/return framing in all four language drafts, with a four-language regression test. The full audit found no other high-confidence broken question/answer or cause/response transition; see `docs/content-parity/ramayan-comic/balakanda-illustrated-v3/continuity-audit-2026-10-19.md`. Human Gujarati/Kannada review, independent source collation, editorial approval, and native Standard/Large review remain open.

## [2026-10-19] ingest | Daily Bhakti complete single-image share

Corrected the reported Hanuman Ashtak 1.5 split meaning and blank/grey header strip. The builder retains the complete verse and meaning in one native-measured image, with a continuous artwork header, full-height picker preview and growing Story frame. Corpus/capture tests and browser review distinguish source/measurement evidence from pending installed-device checks.

## [2026-10-17] ingest | languages: English verse display respelling (readableRomanization) + Tiro Devanagari Sanskrit reading tokens


## [2026-10-21] ingest | Daily Bhakti PR 508 painted subject coverage

Mapped all 330 formerly neutral additions to eighteen distinct subject paintings. Reused eleven approved local reader paintings and generated seven missing scenes; the new offline headers share the cleared parchment body/footer, preserving all nine original deity masters. Recorded manifests, prompt provenance, separate 3MiB header and 22MiB combined budgets, exhaustive 2,381-verse/four-script tests and native verification evidence in `docs/evaluations/daily-bhakti-art-508/`. Corrected stale wiki claims that Daily Bhakti still used reader backgrounds and the RULEBOOK’s incorrect combined <2MiB claim.
## [2026-10-20] ingest | Stotra paath as japa: any stotram-category text (22 stotras across 12 sources) can be started on the JapaMala, one bead per complete recitation. New `data/japam/paath.ts` registry resolved through `findJapamMantra` (lazy `require()` corpora — data/japam is on the launch graph), `StartJapaButton` left-pinned on 9 stotram readers' toggle rows, counter paath mode (name head, `पाठ पढ़ें` row → full-text sheet with `पाठ पूर्ण` bead button), Profile/alarm-picker id fixes. New page subsystems/japam.md; readers.md toggle-row note. design.md §35.1, RULEBOOK §3.

## [2026-10-20] gap | Stotra paath Maestro step in stotram-smoke.yaml is authored and YAML-parsed but not yet run on a simulator; no on-device visual check of the paath sheet or the left `japaSlot` on a 320 pt (SE) width.

## [2026-10-21] ingest | Stotram japa switched from paath to sloka: after an interactive A/B prototype the user chose "repeat the shloka on screen". `data/japam/paath.ts` → `sloka.ts` (ids `sloka.<source>.<chapter>.<number>`, keyed on verse number; title card → first shloka), `StartJapaButton` now takes the reader's `verseIndex`, and the counter's paath mode (name head, `पाठ पढ़ें` row, full-text sheet) is gone — a shloka renders like a mantra with its name as the caption. design.md §35.1, RULEBOOK §3, subsystems/japam.md updated.

## [2026-10-20] ingest | Puja Vidhi option 3 illustrated timeline: explicit artwork assignments for all 106 published steps, offline complete-canvas paintings, contextual neighbour navigation, step overview thumbnails and progress bar. Source privacy, hand-offs, manual completion and personal remembrance boundaries retained; native evidence and checks recorded in the puja visual review.

## [2026-10-21] ingest | Puja visual review closeout: native Diwali Standard/Large, full mantra/IAST scrolling, flame-free remembrance, Gita hand-off/return, resume and completion observed. Fixed intrinsic Image sizing and direct-entry resume; isolated offscreen accessibility and hid conduct tab bars. See design-qa.md and docs/content-parity/puja-visual-guide for evidence and remaining delivery gaps.

## [2026-10-21] ingest | Full Puja Vidhi image/text audit and R2 integration

Reviewed all 106 published bilingual step/image assignments; updated 52 with action-specific scenes, material-dependent alternatives and deity-appropriate flower/leaf choices. Saved 35 new paintings and reviewed all 63 selected R2 source images. Added exact text/art hash review gates and full audit/gallery under `docs/content-parity/puja-visual-guide/`. Per user instruction, all step paintings now use the shared R2 artwork cache with neutral-paper fallback; source files are publishing inputs, never bundled requires. Local staging/manifest checks pass; the app is wired for the user's later object push. No upload, public-CDN verification, release or full new native walkthrough is claimed. See [[subsystems/puja-vidhi]].

## [2026-10-21] ingest | PR #507 CI artwork metadata classification

Reproduced the data-test failure that treated the new root Vidhi artwork manifest/source ledger as scripture. Excluded only those two metadata paths from the `source.referenceUrls` scan, matching the existing R2 manifest boundary; `vidhiVisuals.test.ts` retains source-byte, mapping and exact text/art review checks. Ritual content provenance requirements remain in force. R2 upload and current native walkthrough are still pending.

## [2026-10-21] ingest | Mahamrityunjaya Mantra joins the japam list (`mahamrityunjaya-mantra`, Rigveda 7.59.12, Shiva; same collation as Shiva Stotram ch. 3). `LIST_MANTRA` in `sloka.ts` routes that chapter's जप pill to the list entry so one chant keeps one count. Silent manual counter (Audio-library take is CDN-only). design.md §35/§35.1, RULEBOOK §3, subsystems/japam.md updated.

## [2026-10-21] ingest | Japam list grows to 22: Ganesh (ॐ गं गणपतये नमः), Om Namo Narayanaya, Hanuman moola, Shri Ram Jai Ram, Durga beej, and the nine Navagraha beej mantras (text = jyotishi-approved `GRAHA_UPAY`, pinned by `grahaBeejJapa.test.ts`). Kundali upay panel gets a `Chant on the mala` pill; Dasha tab opens the Mahadasha lord's beej counter. Mahalakshmi short form held (one source only).

## [2026-10-21] gap | The 14 new mantras were checked through web-search results only — the environment's network policy blocks opening drikpanchang/bhaktibharat/sanskritdocuments pages — so each `source.baseText` says to re-read the pages before release. Maestro steps (japam-smoke Shani beej, kundali-smoke `dasha-beej-japa`) are authored but not run on a simulator.

## [2026-10-21] ingest | Painted art only: `DeityIcon` drops its text fallback (unknown key → painted `deity` seal), all 16 `fallbackText` call sites removed, Now Playing's 96 pt ॐ text fallback replaced. RULEBOOK §3 rule + row 5, design.md §42/§35, `paintedIconsOnly.test.ts` guard (no `<x>.thumb` render, no `fallbackText` in UI). The 14 new japam entries draw their first deity's art; Chandra…Ketu share the Navagraha seal.

## [2026-10-21] ingest | PR #507 startup budget after current-main reconciliation

The complete local test run passed 272 reader/component suites and the engine checks, then detected a combined launch graph of 4,095,731 bytes against the unchanged 4,090,000-byte ceiling. Deferred the Vidhi request module at the shared loader's descriptor branch, keeping the artwork manifest off the static startup graph. Added a forbidden-path regression plus shared-loader request coverage; no artwork, ritual copy or budget changed.


## [2026-10-21] ingest | Daily Bhakti final artwork verification

Reconciled current main, including six additional eligible verses (2,387 pool total), and made the Bhakti screen a literal on-demand tab route to preserve the unchanged 4,090,000-byte launch budget. All 3,546 local tests passed. The installed iOS artwork smoke passed all eighteen decoded subjects and every capture was visually reviewed; iOS/Android exports contain all 28 matching artwork hashes. Native share export, four-script preview and Standard/Large smoke reruns remain pending after the final simulator launch stalled under severe host load; no WhatsApp, Android-device or physical-device delivery is claimed. See `docs/evaluations/daily-bhakti-art-508/README.md`.


## [2026-10-21] ingest | Daily Bhakti artwork follow-up PR 509

PR #508 merged during the artwork work. Preserved its new `versePoolFlat.ts` lazy registry and reconciled current main, including the Gita Saar design refresh. The artwork follow-up remains on `claude/daily-bhakti-more-sources` as draft PR #509. Final local `npm test` passed all 3,552 tests (2,655 Jest tests); native subject/asset export evidence and pending share/device QA are recorded in the evaluation README.

## [2026-10-21] ingest | Vidhi step art uploaded; Daily Bhakti share masters moved to R2

PR #507's `vidhiArtworkManifest.json` (63 reviewed step paintings, prefix `vidhi-steps`) had been merged without its R2 upload; uploaded all 63 with immutable caching and verified with `prepare-vidhi-artwork.mjs --verify --cdn`. The Daily Bhakti share masters added by #494/#499 were bundled (~18MiB, a deliberate offline tradeoff in #499); at the user's direction they now ship from R2 under `devotional-share` through the download-once cache, with `prepare-devotional-share.mjs` publishing/verifying and the bundling guard covering the folder. Updated [[subsystems/share]].

## [2026-10-21] ingest | Daily Bhakti continuous paintings and verified R2 delivery

Replaced the user-rejected eighteen rectangular headers with complete portrait masters, fitted section coordinates and one subject master for every slice. Restored the omitted paper band above the footer on short share cards and made preview QA await complete paint. Reconciled main through 23b99e0c, including R2 delivery and verse wrapping, then published all eighteen new objects under devotional-share. All 28 public hashes match and both production bundles contain zero painting files. All 3,564 local tests, eighteen native R2 subjects, four-script sharing/actual PNG exports, normal-restart cache reuse and Standard/Large reading checks passed. Android-device, physical-device and WhatsApp delivery remain unverified. See docs/evaluations/daily-bhakti-full-masters/README.md; the old rectangular-header evaluation is superseded.

## [2026-10-22] ingest | Daily Bhakti smaller R2 delivery

Updated reading-artwork, readers and share for nine full-resolution q94 WebP delivery encodings, retained lossless authoring references and the 9MiB delivery budget. All 28 masters total 8,953,360 bytes; the eighteen newer subjects and neutral prayer are unchanged. Source, CDN, native and export evidence is tracked in `docs/evaluations/daily-bhakti-compression/`.

## [2026-10-22] ingest | Daily Bhakti explanation keeps the frame
Updated share: the explanation box now mirror-tiles each master's trimmed verse band, so the side rules run to the footer; label-only first paragraphs (`महत्त्व:`) stay inside the अर्थ box.

## [2026-10-22] ingest | Daily Bhakti explanation in its own महत्त्व box
Updated share: the explanation now sits in a twin of the अर्थ box (same caps, mirror-tiled clean middle) behind a second lotus divider, replacing the side-rule strip.

## [2026-10-21] ingest | share → rating ask: non-devotional prose share cards (katha/Theerth/story/listing/Ask) now report the new `prose-shared` §54 moment; subsystems/share.md gained a rating-ask bullet.

## [2026-10-22] ingest | List rows unified on one `ListCard` shell

Ten hand-rolled list-row cards (four paddings, five thumb sizes, three shadow tiers) now render `components/ListCard.tsx` (design.md §8): `size` regular (18 padding, 52 thumb, title · second-language name · meta) or compact (14, 44, title · meta), active gradient on `elevation.lifted` or `disabled`; `CardThumb`/`CardTitles`/`CardMeta`/`CardRoutineTail` encode the text and trailing rules. Moved onto it: `LibraryCard` (unused `compact` variant removed), sadhana, vidhi, `TrackCard`, `GitaChapterCard` (eyebrow folded into meta), Theerth `BrowseCard`, `DeityCard` (circle avatar retired; localized count via `meta`, English `itemCount` kept for a11y). The `flat` variant was removed (its fill was lighter than the page). Vidhi rows gain ＋ only when `isRecurringVidhi` (`data/vidhi/recurrence.ts`, shared with the detail header). Gotcha: `ListCard` carries `marginBottom: 12`; wrappers inside `gap: 12` lists pass `marginBottom: 0`. A11y labels unchanged, so Maestro selectors are unaffected; no simulator run in this session.

## [2026-10-22] ingest | Suvichar personalized card composer, shared cache/capture readiness, editable names and publication gate; added subsystems/suvichar.

## [2026-10-22] ingest | Suvichar capture verification
Native view-shot requires both dimensions for Android resizing and UIKit point scaling. Composer now exports proportional 1080-pixel images from measured height and rechecks readiness/identity before capture; 32 focused tests passed. R2 credentials and native device tooling remain unavailable.

## [2026-10-23] ingest | Salasar Suvichar shrine identity correction

Replaced all three rejected naturalistic human faces using a Salasar darshan photo reference. The shrine form and geometric facial features are part of deity identity; beard/moustache keywords alone were insufficient. Updated source provenance and the review prototype; all 42 masters decode and 10 source tests pass. R2/native checks remain pending.
## [2026-10-22] ingest | rating card asks with in-app stars (design.md §54, RULEBOOK §6.2): 4–5★ hand off to the store, 1–3★ get a thank-you step with "Write to us" (FEEDBACK_EMAIL, null until a support inbox is set) plus a smaller store link (no review gating) and a 90-day pause via lowRatedAt.

## [2026-10-23] ingest | Ready-made Suvichar cards and main reconciliation

Added the default ready-made collection (14 deity compositions and seven wishes) alongside the custom creator, with virtualized cached thumbnails, optional names and the existing native capture gate. All three frames remain available; mode/preset selection preserves the sender. Reconciled main through 3ac76f5, retaining the in-app-star rating changes and both wiki histories. R2 publication and native sharing inspection remain pending.

## [2026-10-22] ingest | Auto-slide (स्वतः) on every paged surface

Updated readers for the new hands-free page turning: `useReaderPlayback` replaces direct `useReaderReadAloud` calls in 25 readers incl. Vidhi conduct; Kids Stories and the comic use `useAutoSlide`. Text-length pacing, persisted pace, chapter hand-off, keep-awake. design.md §85 and RULEBOOK §3 added. Typecheck/lint only — no unit, e2e or device verification yet.

## [2026-10-22] ingest | Auto-slide scrolls long pages before turning

Readers page updated: `AutoSlideScrollView` + pager `CellRendererComponent` let the slideshow scroll a tall page to its bottom in steps before turning; touch pauses. Wired into 10 page components, Kids Stories and Vidhi steps. Typecheck/lint only.

## [2026-10-23] ingest | Suvichar masters published to R2

PR #520 merged the 42 Suvichar source masters with an intentionally empty `suvicharManifest.json` (its publish attempt had no R2 credentials), so no Suvichar card could resolve artwork. Uploaded all 42 under `suvichar` with immutable caching, wrote the manifest from the same sources, and verified public bytes with `prepare-suvichar.mjs --verify`.

## [2026-10-23] ingest | Suvichar footer band + Daily Bhakti entry card

The card's whole lower panel used to stretch with the text, so the painted footer rule ran through the VEDANSH line and the top-overlaid वेदांश crossed the भक्ति पत्र frame rule. The card is now three slices (painting, stretched paper, unstretched footer strip from `suvicharFooterBand`), with one centred footer line. Daily Bhakti's bordered text box became `SuvicharEntryCard`. Follow-up: one app-icon + वेदांश pill centred in every frame's measured top space, download-app line added, attribution line replaced by a gold breaker (wishes label kept for user-authored messages).

## [2026-10-23] ingest | Suvichar composer tiers (option B)

One `button()` helper had drawn every control alike, with Share below the fold. The composer now has a mode segment, underline filter tabs, painted deity and frame tiles, an always-editable message, a sender row remembered after first entry and a sticky heart + Share bar.

## [2026-10-24] ingest | Six new Suvichar masters published

PR #530 added Jagannath and Sanwariya Seth (6 masters) to the sources without publishing them, leaving the runtime manifest at 42 of 48, so those deities had no artwork. Uploaded the six with immutable caching, regenerated the manifest from the sources (48; existing entries unchanged) and verified with `prepare-suvichar.mjs --verify`.

## [2026-10-24] ingest | Weekday Suvichar cards (शुभ सोमवार – शुभ शनिवार)

The composer opens every day on a weekday card (Sunday: Vishnu as Surya-Narayan until Surya masters exist): a 26-point saffron day title replaces the card label, and the message is the deity's day-free thought for the day (the #536 rotation). The आज tab lists the day's deities in every frame; every catalog deity is linked to a day (Krishna forms and Saraswati on Wednesday, Ram and Vishnu forms on Thursday), and Friday is Lakshmi (unlike Routine). Only manifest-published deities appear (Thursday's Jagannath arrived with #532). A reader-written message is never replaced; favorites store a `vaar` flag so they never name a past day. The Daily Bhakti entry names the day and deity and shows cache-only art. Focused Jest suites passed; Maestro `suvichar-vaar.yaml` parses but has not been run on a device.

## [2026-10-25] ingest | Suvichar sender photo

Senders can add one round photo above their name on the card (deity painting unchanged). Picked from the library with a square crop (`expo-image-picker`, camera/microphone permissions blocked), stored on-device under documents/suvichar, persisted by file name only, excluded from favorites, gated into capture readiness. Native module, so visible only on the next store build. Typecheck and lint passed; no Jest or Maestro run.

## [2026-10-25] update | Suvichar sender photo is opt-in

The photo row and card photo now appear only after the sender turns on “कार्ड पर अपनी फ़ोटो भी लगाएँ” (`photoOn`, off by default, persisted). Turning it off hides the photo without deleting the saved file. Typecheck and lint passed; no Jest or Maestro run.

## [2026-10-25] update | Suvichar sender photo face auto-fit

The manual square crop is gone: a local Expo module (`modules/suvichar-face`: Apple Vision / Android FaceDetector, on-device) returns face boxes, `suvicharPhotoFit` frames all faces (centred-square fallback), and the fit is persisted as `photoFit` and applied at draw time. Typecheck and lint passed; native code not compiled here, no Jest or Maestro run.

## [2026-10-22] ingest | Complete Ayodhyakanda illustrated preview

Recorded the81-page/269-scene four-language preview, full119-sarga pacing/source map, selected image hashes and frames, identity/action repairs and browser layout evidence in [[decisions/ramayan-comic-character-continuity]]. Whole-book user review precedes integration. Human editorial/source collation and complete native Standard/Large checks remain open; no mobile registry, CDN or release activation was performed.

## [2026-10-25] ingest | Ayodhyakanda continuity and costume follow-up

Recorded the user-reported missing introduction and respectful family dialogue, full four-language audit, 95 revised fields and ten measured art replacements in [[decisions/ramayan-comic-character-continuity]]. Clarified departure, everyday forest and recollection costumes. Structural validation passes; current live browser observation was security-policy blocked, and older layout evidence is explicitly limited to the earlier revision. Native integration and editorial/source approval remain pending.

## [2026-10-26] update | Suvichar share carries the app link

The Suvichar share now passes a one-line caption (`buildSuvicharShareMessage`, data/shareLinks.ts) ending in https://vedansh.app/get, so the recipient gets a tappable download link with the image. design.md §82 and [[subsystems/suvichar]] updated. Typecheck and lint only; no Jest, Maestro or device run.

## [2026-10-26] ingest | Gita Saar continuous native learning

Implemented the approved question-led hub and essence-first continuous reader across all 16 existing themes / 170 stable pages. Added bilingual editorial frames, optional private reflections with serialized durable storage, My learning, direct previous/next, and the approved CDN-only karma garden illustration. Original scripture, Saar, IDs and ordering remain unchanged. Native testing found an Android SVG re-parenting crash during cold routing; `lazyScreen` now resolves cold modules through a cancellable effect while preserving synchronous warm rendering and mounted screen state. Updated design.md §75/§77, RULEBOOK §30 and [[gita-saar]]. Full mobile suite passes 3,748 tests after main reconciliation; iOS and Android core native journeys pass. Restart persistence and Gujarati/Kannada Large reading checks pass on both platforms. Local capture evidence and exact remaining limits are in docs/evaluations/gita-saar-revamp-2026-10-26. No app update or version change published.

## [2026-10-27] ingest | Gita Saar complete illustrated stories

Updated [[gita-saar]] for sixteen source-grounded story lessons, distinct published 2:1 paintings, continuous three-beat explanations, source separation and current-day examples. Source: `stories.ts`, `GitaSaarStory.tsx`, theme/index/reader screens and evaluation record.


## [2026-10-26] ingest | Vrat catalog subject portraits

The calendar cards use actual deity/sage paintings: 25 published source paintings reused with source-specific portrait centres and 35 new 256px icons (952,574 bytes), with exact prompts and hashes retained. Exact identity/composite coverage, existing cache behavior, card/filter tests, TypeScript and launch-budget checks pass. Standard/Large iOS walks passed and were visually inspected; all 25 reused CDN source hashes match. Android and prototype/editorial acceptance remain pending in the evaluation record. No reader/story source or crop changed; no publication or push. [[subsystems/panchang]] and [[concepts/deity-icons]] updated.


## [2026-10-26] ingest | Reconcile PR 542 with the latest Panchang header

Merged main at df1b511a while preserving its sky-aware mode/context helpers,
Choghadiya strip and festival ribbon, plus the illustrated Vrat catalog,
subject portraits and neutral catalog background. Both wiki histories were
retained. The merged tree passes TypeScript and all 3,751 local tests. Previous
iOS artwork captures precede this merge; Android and full post-merge device
acceptance remain pending.

## [2026-10-26] update | पूर्ण पंचांग share card

A share circle on the Panchang sky (hero-zone top-right, `PanchangSky` `action` slot) and the Muhurat Detail top bar now both share one 4:5 card with the whole day: angas with successors, all 16 choghadiya start times, kaal tiles, vaas tiles, today's पर्व, app icon and vedansh.app/get. Updated [[subsystems/share]] and [[subsystems/panchang]]; design.md §33a, RULEBOOK share rule.

## [2026-10-26] update | Every image share runs through the Daily Bhakti provider

iOS WhatsApp refused the Panchang card ("This item cannot be shared"): its private capture passed pixel sizes that UIKit read as points, giving ~2040×6000 on 3x phones. Panchang, the Muhurat Finder day card, all six Jyotish surfaces and Suvichar now pass a `ShareableCard` to `ShareProvider` (design.md §39.10): the Bhakti picker, whole-card WhatsApp image with the download caption, Instagram post/story fit, Send as text, and a brand + vedansh.app/get strip (`ShareCardMount`). Android delivery uses react-native-share so the caption reaches WhatsApp. `ShareBrandFooter` prints the link; text shares append `withShareLinks`. RULEBOOK §3 share rule, [[subsystems/share]] and [[subsystems/suvichar]] updated. Merging main's #545 (पूर्ण पंचांग card): its `usePanchangShare` hook now hands that card to the provider as a self-branded `ShareableCard` instead of capturing it itself, so the Panchang sky and Muhurat Detail keep the new card and gain the picker, Instagram story and Send as text. Typecheck and lint only; Jest suites, Maestro and device/WhatsApp checks not run.


## [2026-10-26] ingest | Refresh PR 542 after sharing updates

Reconciled main at cce27f82 (Panchang sharing, unified image-share provider and
device registration). The only textual conflict was this append-only history;
both histories were retained. TypeScript and all 3,762 local tests pass on the
combined tree. The Vrat portrait/catalog changes remain intact.


## [2026-10-26] ingest | Match Vrat reference cards using the Kids Stories listing shell

Supplied landing/list references exposed tall square-avatar Upcoming cards and inconsistent subject cropping. Vrat now renders `ListingCard` variants, with `ListingCardFrame` for Today/category doors. Added explicit Karwa Chauth and child-Krishna event scenes (120,082 shipped bytes), preserved generic deity fallback identities and existing reader/story masters, and fixed Ahoi frame scaling plus English/enlarged category wrapping. Integrated the already-open #550 header/search changes after discovering #542 was merged. TypeScript and 3,778 tests pass; fresh iOS Standard/Large, English, XXXL and Kids Stories shelf evidence is in `docs/evaluations/vrat-reference-rebuild-2026-10-26/`. Android/device/accessibility and exhaustive catalog visual review remain separate.

## [2026-10-27] ingest | Unified Vrat/Parv/Upvas, My Vrat, Katha, search and followed-muhurat listings; audited all 200 rule artwork assignments and documented immediate bundled paintings, eight scene replacements, intrinsic card sizing and native QA limits.
## [2026-10-26] ingest | Aranyakanda planning only

Recorded the complete75-sarga/91-provisional-page/256-scene outline, relationship-specific four-language address guide, event/prop contracts and explicit source/translation/art/native gaps in [[decisions/ramayan-comic-character-continuity]]. This planning-only package is submitted separately from the merged Ayodhyakanda PR540; no artwork or integration was started.


## [2026-10-27] ingest | Vrat prototype proportions and muted artwork

Measured the original Upcoming/ledger reference, adopted 155pt tiles with 110×72 art, catalog frame tone, shallow shadows and intrinsic text height. Reviewed all 68 paintings for 200 rules and integrated six versioned matte palette edits. Recorded current native Hindi/English/XXXL/save/reminder/Katha evidence and automated validation in `docs/evaluations/vrat-palette-layout-2026-10-27/`; Android remains pending.


## [2026-10-27] ingest | Upcoming full-width banners

The user clarified that a 110pt image within a155pt card left an unwanted70-percent strip. Upcoming now fills the141pt inner width and overlays the independent save star. Shared constants keep shell/art sizing identical. Other calendar/reading geometry is unchanged; current native evidence is in `docs/evaluations/vrat-full-banner-2026-10-27/`.

## [2026-10-28] ingest | PR #556 painted Panchang day tiles, plain lunar icons and selected-day ribbon plus following-day card; regional/Pitru entry points retained.

## [2026-10-28] ingest | Shared painted celestial marks: representative full/waxing/waning/dark Tithi phases, painted day-header sun, and running-Tithi night moon.

## [2026-10-27] ingest | Vrat card stops and middle-strip alignment

Added card-aligned Upcoming scrolling with responsive end padding. The three-column ledger now shares the catalog frame and aligns icons/status around wrapping labels. Native Hindi/English/XXXL and the three destinations were checked; artwork and calendar rules are unchanged. See `docs/evaluations/vrat-strip-content-2026-10-27/`.


## [2026-10-28] ingest | Vrat reminder bells also save favourites

Recorded the shared first-use/reuse flow, explicit Vrat preference tracking and retained custom choice, upsert-on-reminder, bell-off/removal/settings semantics and separate Daily Bhakti preference ownership. Shared sheet is a native scrollable modal. Native Hindi/English XXXL and controlled preference proof are in `docs/evaluations/vrat-reminder-action-2026-10-27/`; Android/physical delivery remains pending.

## [2026-10-28] ingest | Gita Saar references stay in Vedansh

Every illustrated lesson now opens Gita connection references and Gita source citations in the bundled GitaReader. The browser prototype opens the same corpus verse in its local sheet. Non-Gita story sources are visibly marked as optional external verification. Shok's Chitraketu story is from the Bhagavatam; its Gita 2.13 and 2.20 connections stay inside the app. Updated [[gita-saar]], design.md §77 and RULEBOOK §30.


## [2026-10-28] ingest | Referenced deity-specific Suvichar integration

Replaced the shared 21-thought runtime rotation with 621 approved short meanings/story lessons, stable IDs and 364 source locations. Recorded deity-family pools, searchable browsing, reference-bearing capture/text share, edit attribution removal, favorite migration and explicit text-only Annapurna. Preserved review evidence caveats and the separate greeting/research drafts. Native iOS/Android export acceptance remains pending.

## [2026-10-28] ingest | Gita Saar original text follows the reader's tap

The optional original shloka panel now scrolls into view after layout. A long illustrated lesson previously left the newly opened text above the current viewport. A focused native iPhone check and component regression test pin this behavior; the complete Gita Saar lesson and saved-learning steps were also exercised on the installed app.

## [2026-10-28] ingest | Reconcile PR #556 with latest main; retain both append-only histories. Celestial phase implementation remains unchanged.

## [2026-10-28] ingest | Panchang night-header native evidence

Captured the painted waning Krishna Tritiya moon and sepia night header on the dedicated iOS simulator with a temporary 10 PM app-runtime clock. Restored the clock after capture; no source clock override. Evidence and limits are in `docs/evaluations/panchang-day-icons-2026-10-27/README.md`. Latest main's Vrat strip/reminder changes are reconciled with both log histories retained.

## [2026-10-28] ingest | Panchang following-day cards share the Vrat listing; strengthen Nakshatra miniature

The day panel reuses `ObservancePreviewCard` / `ListingCard` with event artwork and separate save/reminder controls. Named Sankashti display titles retain the original rule identity for artwork/reminders. Nakshatra's existing six-star painting has stronger sepia contours/connectors in the same 36dp slot; reference, new master, prompt, hashes and exports are retained. Typecheck, focused ESLint, 33 focused tests and Standard/Large iOS visual flow pass; evidence is in `docs/evaluations/panchang-day-icons-2026-10-27/`. Android/VoiceOver remain pending.

## [2026-10-28] ingest | Rise/set-aware Panchang night sky and top moonrise label

The fixed phase illustration appears only while the moon is above the horizon (no bright Amavasya disc). Night stars and sunset/sunrise labels remain; the misleading lunar sunset-to-sunrise path is removed. A moonrise/state footer handles after-midnight and previous-civil-day dates. Exact night/location events are deferred, bounded and cached, with no persisted day-schema changes. Typecheck, focused ESLint, 23 Jest checks and five real-engine tests pass. Three native state captures pass and were visually reviewed; temporary preview clock restored. Evidence is in `docs/evaluations/panchang-day-icons-2026-10-27/night-horizon/`.
## [2026-10-28] ingest | App-wide 24-hour time format

Every rendered clock is now zero-padded 24-hour `HH:MM`: `formatClock` dropped AM/PM, `formatRangeCompact` was removed (callers use `formatRange`), and the hand-rolled 12-hour formatters (Kundali/Jyotish birth time, Namkaran windows, widget IST clock, Routine offered time, Japam alarm label + `prefers12HourClock`) were converted. `ClockTimePicker` lost its AM/PM toggle (HR column `00`–`23`). Fixed reminder copy (ArcStrip, Janma Tithi, festive greeting, Prashna transit note) now reads 24-hour. design.md §3.2 added; [[panchang]] display helpers updated.

## [2026-10-28] ingest | Gita Saar story citations stay inside Vedansh

Valmiki Ramayan citations for Bala Kanda 43–44 and Yuddha Kanda 18 now open the first verse of the cited sarga in the bundled reader. Gita citations retain their exact in-app handoff. Bhagavatam and other sources without a bundled reader remain visible as plain attribution, with no browser action; source URLs remain in research metadata.

## [2026-10-28] ingest | Mahakaal masters published to R2

PR #555 added four Mahakaal masters (three Suvichar frames + the Daily Bhakti card) with `scripts/prepare-mahakaal.mjs` but never ran its publish step, so Suvichar sources were 51 vs a 48-entry manifest and `prepare-suvichar.mjs --verify` failed on main. Uploaded the four with immutable caching, then `prepare-mahakaal.mjs --activate` re-verified public bytes and activated both manifests (Suvichar 51, devotional-share 29).

## [2026-10-29] ingest | Native horizon previews refreshed on current 24-hour main

PR #556 is merged; the night-horizon follow-up is on `codex/panchang-night-moonrise`. Main's 24-hour formatter and subsequent share-card work are reconciled. Typecheck and 23 focused Jest checks pass on the combined tree; the five real-engine horizon checks also pass. Current native before-rise, after-rise and after-set captures all pass and are visually reviewed at Large size. Preview Date/Date.now overrides are restored, confirmed at 29 October 13:31 IST. No release action. See `docs/evaluations/panchang-day-icons-2026-10-27/night-horizon/README.md`.

## [2026-10-29] ingest | Annapurna painted in Suvichar

Annapurna had reviewed Suvichar copy but no master, so her Bhakti Sandesh cards were a mostly blank text-only parchment. Codex generated three masters in the existing frame pipeline (1122×1402, hero 0.60/0.64/0.60, provenance in docs/evaluations/annapurna/sources.json); the user approved them; they were uploaded to R2 (immutable), added to sources and the manifest (54), and every text-only branch was removed from SuvicharCard, both pickers and the weekday filter.

## [2026-10-30] ingest | Daily Bhakti strip offers the verse + Panchang widget pair

The setup strip's widget ask now adds both widgets from one Add. Android pins verse, then Panchang when the first launcher dialog closes (AppState return to `active`); iOS's how-to sheet previews both (Panchang facsimile reads the published widget snapshot). A new `panchangAddedAt` stamp drives a Panchang-only follow-up for verse-only users. Neither OS can place a widget without the user's confirmation — recorded as a [[home-widgets]] gotcha. design.md §23/§59 updated.

## [2026-10-31] ingest | Quiet companion first-launch and widget asks

Implemented the selected compact sheet direction, setup-before-tour phase persistence, explicit notification consent, staged city/GPS, later-day launch arbitration, and shared process-owned widget flow. Updated notification/widget wiki and design.md. Native device and pixel review remains pending.

## [2026-10-31] ingest | Gita Saar keeps story copy concise

Removed visible painting descriptions and the paragraph explaining source-link behavior. Image descriptions remain as accessibility labels. Source rows retain work/passage citations and chevrons for in-app readers; repeated “Read here” labels are omitted. The concise story labels still identify abridged retellings separately from scripture.

## [2026-11-01] ingest | Draft particle launch boundary and shared branding

Added the bounded intro/navigation invariant and explicit missing-lettering/native-verification gap to overview. See docs/reviews/2026-11-01-particle-logo.md.

## [2026-11-01] ingest | Approved particle renderer replaces reconstruction

Recorded the accepted-source hash, one-renderer app/export contract, splash readiness boundary and shared wordmark paint-barrier integration in overview. Native evidence remains pending.

## [2026-11-02] ingest | Restore the compact Home crest

Recorded the Home-only size/colour treatment, restored Om circles/rules and retained Hindi brand dot. Launch animation and share/export treatment remain unchanged. Native comparison is pending.

## [2026-11-02] ingest | Launch placeholder, explicit native-to-particle start handoff and immediate inactive-return replay; native acceptance pending.

## [2026-11-02] ingest | Native launch skips the first 1,000ms of the unchanged approved renderer; 2,350ms visible playback and exact final frame. Native timing checks pending.

## [2026-11-02] ingest | Owner correction: particle introduction is cold-process only after kill/reopen; all warm background/inactive returns resume without branding. No persistent seen flag.

## [2026-11-02] ingest | PR #602 CI version mismatch repaired; exact-branch unsigned iOS Release simulator launch workflow and cold/warm Maestro recording added. Execution evidence tracked in launch review.

## [2026-11-02] ingest | Exact-branch native Release compile/install passed; Maestro XCTest startup timed out before assertions. Driver preflight/timeout, single-architecture compile and app checkpoint added; lifecycle rerun pending.

- 2026-11-02: PR #602 native verification retry: Release compile/install, driver and setup passed; cold recording reaches Home, while Maestro retained a stale launch accessibility root. Explicitly load the existing iOS snapshot config without weakening assertions; guarded exact-source binary reuse preserves compiled checkpoint. Native lifecycle result pending retry.
## [2026-11-02] ingest | Add 76 approved original Suvichar reflections, explicit shrine scope and original daily rotation; preserve 621 referenced entries and stable favorites. Native/export review pending.

## [2026-11-02] ingest | Add eight Khatu Shyam-only Hare Ka Sahara original reflections after merged #603; preserve earlier 76 IDs and expand late-ID/theme-search coverage. Native/export review pending.

## [2026-11-03] ingest | Explore replay visit-history reset
Added the confirmed replay-only history reset, persistence/no-reseeding contract, next-eligible-launch timing and shared-budget preservation to [[subsystems/explore-sheet]]. Native visual/Maestro evidence remains pending.

## [2026-11-04] ingest | Panchang share co-branding
Added the opt-in pandit profile (name chip, title · contact footer line, Vedansh pill unchanged), the generic `ShareableCard.controls` sheet slot and the hydrate-before-open gotcha to [[subsystems/share]]. Native visual/WhatsApp evidence pending.

## [2026-11-04] ingest | Panchang co-branding moves to the footer line
The sharer's name no longer prints as a header chip; [[subsystems/share]] now records `<name> · <title> · <contact>` replacing the footer feature line (min scale 0.75), header untouched. Native visual/WhatsApp evidence pending.

## [2026-11-04] ingest | Meta feature-tour video kit
Added the 43.5 s Hindi/English all-features ad builder (9:16 + 4:5, deterministic Chromium frames, synthesised tanpura, store-copy claims only) to [[runbooks/store-submission]]. Voice-over added the same day with Kokoro hf_alpha, Whisper-checked; native listening review pending. Nothing uploaded to Meta.

## [2026-11-05] ingest | Bhajan-cut Meta reel
Added a 28 s beat-cut reel (app's recorded Govind Bolo, full-bleed real screens, no TTS) after the voiced tour was judged slow and AI-like. Logged in [[runbooks/store-submission]]. Ad-use licence of the recording is unverified.

## [2026-11-05] decision | Story-reel styles
The user chose app painted art for illustrated stories and Tholu Bommalata puppets for unillustrated stories (vrat kathas). Pattachitra was dropped; narration-only audio is now the default. Recorded in [[runbooks/store-submission]].


## [2026-11-05] ingest | screen-clipping fixes

Updated readers, audio and Panchang notes for complete header titles, contained city-search width and scrollable Now Playing controls. No native execution claim; see docs/reviews/2026-11-05-screen-clipping.md.

## [2026-11-06] ingest | Covered animation-to-Home handoff

PR #621 retains the completed approved canvas while Home mounts, waits for native content layout and two animation frames, then fades the cover for 180ms on the native driver. Shared brand visibility suppresses automatic asks through the fade. Targets, accessibility, interruptions and errors fail open; a separate 1,200ms deadline bounds the handoff. See design.md §§2.1/64 and docs/reviews/2026-11-06-launch-home-handoff.md. Native smoothness/full acceptance remain pending.


## [2026-11-06] ingest | PR 621 main conflict resolution

Merged main 77a0e0e692eaa31a1c96d29289771551b1680af8 into the launch handoff branch, preserving both appended clipping and launch records. RULEBOOK/design changes merged without conflict; launch implementation and tests remain unchanged. Focused launch tests and final CI are recorded in the PR. Native acceptance remains pending.


## [2026-11-05] ingest | Sanatan Parichay native integration

Added [[subsystems/sanatan-parichay]] for the approved thirteen-collection learning
journey, exact search targets, plain source credits and durable save/resume store.
RULEBOOK §32/design §87 document the native subset of research PR #605. Draft
PR #622 preserves implementation and artwork; device and native export gates
remain pending. Integrated main 3eb009b9c3748d21de9a0b1a737c50b10f23f75a.

## [2026-11-05] ingest | Selected devotional dohas

Added the Kabir/Rahim doha integration to `wiki/subsystems/readers.md`: lazy payloads, shared flat-reader dispatch, Granth/no-deity metadata, per-verse edition provenance and append-only pool integration. Source/content/pool checks pass; native reader and exported-share acceptance remain pending and are tracked in `docs/reviews/bhakti-dohe.md`. No merge or release performed.


## [2026-11-06] ingest | Bhakti or Suvichar only in the doha collection

Recorded explicit per-verse theme/rationale metadata, the curation validator and registry-wide test gate, and updated the two listing subtitles to name both themes. No original verse or count changed. The broader 60 opening lines remain research candidates pending full-text/source verification. Native visual/size/export evidence remains pending.


## [2026-11-06] ingest | PR 618 conflict resolution

Integrated main aba14c15a329bfb565ac62f6331a81a82987f5af into the Doha branch. Preserved both documentation additions, the clipping/launch records and Sanatan Parichay scope. Main retains RULEBOOK §32/design §87; Doha guidance moves to RULEBOOK §33/design §88 with matching references. Daily Bhakti and Suvichar implementation remains unchanged. Focused scope checks pass; native acceptance remains pending.
## [2026-11-05] ingest | Japa Infinity variation: optional persisted presentation beside Mala, one shared counter/audio/history, native marker driven only by counted chants, rollover/reset/reduced-motion/background handling, four-language provider tests and extended Japam Maestro flow. design.md §35 and RULEBOOK §3 updated. Native verification remains pending in the cloud environment.

## [2026-11-06] ingest | Japa Infinity motion corrected to the approved intent: one complete figure-eight swing per tap/chant, independent of 108-bead progress. Rapid taps queue full swings; reset/background/unmount cancel them without modifying counts. Native verification remains pending.

## [2026-11-06] ingest | Japa Infinity now follows the clarified tap-toggle contract: first tap starts continuous full loops, next tap pauses, later tap resumes. Motion is independent of count changes and never logs chants. Added cancellable single-animation driver tests, updated native/provider coverage, Maestro flow and §35/contract documentation. Native and full React verification pending after workspace maintenance removed dependencies.

## [2026-11-06] ingest | Infinity counting connected: each completed silent loop records one japa; audio exclusively owns counts while playing, and pause suppresses both sources. Added duplicate-completion guards and provider/rollover coverage. Refined the Infinity parchment background, ambient halo and layered jyoti/trail; native verification remains pending.


## [2026-11-06] ingest | Prepared publication-gated Bhagwan Parshuram deity, seven-verse reader/Daily Bhakti, eight Suvichar reflections and standing artwork; publication and native evidence pending.

## [2026-11-06] ingest | Vrat title clipping recurrence

Recorded the local 17/24 override, shared full-line catalog/listing containment, rendered-style regression matrix and separate native acceptance boundary in subsystems/panchang.md.


## [2026-11-06] ingest | Vrat font metrics verification

Exact bundled-font checks found nine Kannada titles above the original 28pt line. Raised catalog/listing containment to 1.65em (Kannada hhea 1.62em), added actual TTF-metric regressions, and removed tight category/day-note/ledger overrides. All 1,576 catalog title/deity font-bounds checks pass; native pixel verification remains pending.

## [2026-11-06] ingest | Festival timing solver, bundled subject miniatures and compact Panchang export strip; verification pending.

## [2026-11-06] ingest | Full mobile suites and final focused checks pass; native share/visual matrix pending. GitHub publication blocked by automatic approval review; patch handover retained.

## [2026-11-06] ingest | Correct approved festival design fidelity: painted subjects and marigold/mango corners, double gold frame, divider and maroon type; export decode barriers and pinned transparent-source provenance.

## [2026-11-06] ingest | Occasion date corrections

Updated [[subsystems/panchang]] for exclusive Adhik Jyeshtha, Rishi Panchami, Purnima fasting and Krishna midnight/Rohini rules; regenerated dates/cache and separate verification controls.

## [2026-11-06] ingest | Automatic R2 publication after relevant main merges

Added the ten-collection manifest allowlist, source preflight, shared bounded S3 uploader,
full public CDN byte verification, missing-secret skip and manual catch-up. Updated
integrations/reading-artwork.md and the setup runbook; activation and OTA remain separate.
Credentialed publication is pending the user's later Actions-secret setup.

## [2026-11-06] ingest | JapMala Hindi label and Infinity contrast

Hindi category `nameHi` is now जपमाला (tile, catalog, tour; matches the counter title). Infinity ∞ moved onto a night panel with a saffron path and bright jyoti (the old pale marker vanished on parchment); default loop 880ms (~10% slower). Updated [[subsystems/japam]]; native visual check pending.

## [2026-11-06] ingest | Infinity mantra rings

Added rotating side rings of the mantra's words to the Infinity night panel (whole-word Text runs, not textPath, so Indic shaping holds; ॥/• separators present in bundled fonts). Panel widens, ∞ narrows to clear them. Updated [[subsystems/japam]]; native visual/perf check pending.

## [2026-11-07] ingest | Seamless Japam, animation reuse and count footer
Updated [[subsystems/japam]] and design.md §35: approved borderless parchment, reused native graph/ring elements, non-interaction continuous animations, and removed the duplicate daily tally from both styles. Focused tests include long-running cycle structure; physical low-end profiling remains pending.

## [2026-11-07] ingest | Full-mantra Infinity cadence
Replaced the universal 880ms screen cadence with canonical phonetic-length estimates, shared silent/audio tempo, recording averages and stale-identity guards. Updated design.md §35 and the Japam integration rule; exact voice-cue alignment and device checks remain pending.

## [2026-11-07] ingest | User-approved faster Infinity cadence
Calibrated the default to Gayatri 4s, short chants of up to three words 880–1000ms, and proportional longer-mantra pacing. Recording-owned cadence and configurable tempo remain. This supersedes the earlier slower examples.

## [2026-11-07] ingest | Shared karaoke reading foundation
Added [[concepts/karaoke]] and wired shared host-clock word colouring into Infinity. Documented configurable speed, source-script shaping, memoized native colours and the deferred whole-page स्वतः adapter. Other readers are not integrated yet.

## [2026-11-07] ingest | Suvichar sender switch and wishes heading
Updated [[subsystems/suvichar]]: persisted `nameOn` switch hides the sender line without clearing the name; favorites/Explore apply senders via `senderFrom`; “आपकी शुभकामना” label removed in favour of a “शुभकामनाएँ” heading for wishes and reader-written text.

## [2026-11-07] ingest | Japa ornamental mandala and long-text fitting
Approved full circular animation replaces clipped side rings. Documented complete-syllable native shaping, annular clearance, host-phase windows, smaller infinity/counter layout, pause/background cleanup and pending native visual/ANR evidence.

## [2026-11-07] ingest | Compact Panchang occasion summary; full dated illustrated cards in Vrat. Shared yielded/cancelled timing work and independent share/detail dates preserved; native visual/export/low-end performance acceptance pending. See docs/reviews/2026-11-07-compact-muhurat-vrat.md.

## [2026-11-07] ingest | Correct compact muhurat card fit: grouped headings, numeric-only clock endpoints with separate dates, measured container width and stable layout callbacks. Correct the ineffective RN namespace dimensions spy; add exact-font clock bounds and a PR-triggered native compact-fit matrix. Native/device acceptance tracked in docs/reviews/2026-11-07-compact-muhurat-fit.md.
## [2026-11-07] ingest | Android ANR review (Play 28-day 0.67%, 1.60% on 5 Nov): expo-splash-screen's hold vetoes the activity's first draw, so a held window has no input focus and Back past 5 s ANRs; the hold had grown to fonts + hydration + particle WebView/Chromium (7 s watchdog). Android now releases the native splash at the first JS frame onto the colour-identical `LaunchCover`; font-load errors fail open. overview.md launch paragraphs, design.md §2.1/§64 and RULEBOOK brand rule synced. Open items (WebView Chromium init per cold start, pre-JS native cap, eager expo-audio player with runBlocking, Meta activate on main, widget/notification broadcast work) recorded in docs/engineering/android-anr-review-2026-11.md.
## [2026-11-07] gap | No Play ANR stack clusters were available; F3–F7 in the ANR review are code-derived and need cluster confirmation before native changes.
## [2026-11-07] ingest | Particle launch reveal disabled on all platforms (`BRAND_LAUNCH_REVEAL_ENABLED = false`, gate bypass path, no launch WebView) as the ANR mitigation the owner chose. Meta SDK deliberately untouched: no Play data before 19 Oct, so its 1.5.0 release (11 Oct) cannot be aligned with the onset. design.md §2.1/§64, RULEBOOK brand rule, overview.md, review doc and brand Maestro flows updated.
## [2026-11-07] prune | Owner-directed reset: reverted the Android first-frame splash release (`LaunchCover`), the font-error fail-open and the earlier ANR review doc; only the particle-reveal kill switch remains. Earlier 2026-11-07 entries about LaunchCover/font fail-open no longer describe the code. A fresh evidence-based ANR audit follows.
## [2026-11-07] ingest | Fresh Android ANR audit (docs/engineering/android-anr-audit-2026-11.md): first Play production build was 1.5.0 on 11 Oct, so 19 Oct is the first reportable day, not a regression onset. Ranked candidates: (1) root ReadAloudProvider probes TTS voices on every cold start → expo-speech `getVoices()` binder call in the main-thread onInit; (2) undrawn launch window during the splash hold (16 fonts/5.3 MB); (3) first-WebView Chromium init (particles disabled; YouTube on demand). No unbounded main↔JS deadlock found. Play ANR clusters needed to confirm.
## [2026-11-07] ingest | Read-aloud voice probe moved from provider mount to first need (`ensureVoices()` via `useReaderReadAloud` after interactions + voice sheet open) — removes the launch-time Android main-thread `getVoices()` binder call (ANR audit candidate #1). audio.md gotcha, design.md §56.4, RULEBOOK §3 and the audit doc updated; "probe timing" tests in ReadAloudContext.test + readerReadAloud.test pin it.
## [2026-11-07] ingest | expo-speech patch (patches/expo-speech+14.0.8.patch): onInit drain of queued getVoices()/speakOut() moved from Android's main thread to the serial AsyncFunction queue; activity-destroy no longer constructs an engine. Verified by stub compile + JVM thread/order harness (patched off-main and ordered; original on main); Gradle/device build pending; ships only in a new store build. Guarded by src/readAloud/__tests__/expoSpeechPatch.test.ts.
## [2026-11-07] ingest | PR #644 CI fix: the reader voice-probe deferral used `InteractionManager.runAfterInteractions`; its immediate, scheduled under Jest fake timers in PitruPakshaShikshaScreen.test, outlived `useRealTimers()` and left Jest shard 1 spinning (epoll busy loop, idle JS) until the 30-min job timeout. Replaced with a cleared `setTimeout(ensureVoices, VOICE_PROBE_DELAY_MS=500)`; reproduced locally (main shard passes, branch hangs, timer variant passes). design.md §56.4, RULEBOOK, audio.md updated.

## [2026-11-07] ingest | Cooperative Pitru/Janma solves and the precomputed-table end
Updated [[subsystems/panchang]]: Pitru Smaran and Janma Tithi list/detail hooks now solve through `runInBackground` (longest cold block 5,975 → 22 ms in Jest); the precomputed observance table is extended to 2035 with a coverage test that fails two years ahead (out-of-table years cost ~1.5 s synchronously). Hermes device timing remains pending.

## [2026-11-07] ingest | Japa shloka in the former count space

Preserved the approved circular frame and Mala/footer designs; moved decorative counts inside infinity, paired Gayatri padas into two complete compact reading rows and introduced an Infinity-only gauge chip over the existing tempo stepper. Canonical cadence, count ownership and accessible/scalable complete text remain unchanged. Native visual/ANR evidence remains pending.

## [2026-11-07] ingest | Foreground lane for screen-visible cooperative solves
Native iOS Simulator run of `pitru-smaran.yaml` after #645: the detail's second stage (अगले वर्ष / पितृ पक्ष) arrived but missed 15 s while launch-time background jobs shared the 4 ms round-robin. `backgroundWork.ts` gained an opt-in `foreground` lane (12 ms slices, served first); Pitru/Janma list rows and detail stages use it, prewarms stay background. Also fixed the stale flow tap on the Vrat ledger (below the fold since #647). Updated [[subsystems/panchang]].

## [2026-11-08] ingest | Ram Lalla Ayodhya photo sharing cards

Added the photographic-subject contract, actual-photo provenance/cache/paint gate and Ram content eligibility to [[subsystems/suvichar]]. Native export/device acceptance remains explicit.

## [2026-11-08] ingest | Single flute wordmark on Daily Bhakti cards
Updated share/design/integration contracts for shared top/cartouche and English domain-footer overlays, logo paint failure refusal and per-language readiness invalidation. Native capture/performance remains pending.

## [2026-11-08] ingest | Play ANR clusters (8 Nov) are almost all "Input dispatching timed out (No focused window)", with varied main-thread frames including an idle `nativePollOnce`. That confirms audit candidate #2: expo-splash-screen's draw veto leaves the window unfocused. Android now releases the splash on the first ivory `LaunchCover` layout (JS, OTA-able); new builds clear the keep flag in `MainActivity` and paint an ivory window background (`plugins/withAndroidLaunchWindow.js`). Font errors fail open. PairIP cluster = Play automatic protection (console setting). The live 1.5.5 `com.facebook.react.bridge…` cluster still needs its full stack. The `JSTypeConverter` clusters map to expo-audio emitting status from main, so the root player is now created on first use (audio.md gotcha). Audit §6, design.md §2.1/§64, RULEBOOK brand rule, overview.md updated.

## [2026-11-09] ingest | Kundali birth place now searches towns, villages and pincodes. Report: North Lakhimpur (Assam, 787001) resolved in the Panchang location picker but not in Kundali, because the birth-city sheet filtered only the 394 bundled `CITIES` and `validateBirthProfile`/`birthProfileToInput` accepted only a bundled `cityId`. The two pickers had been in lockstep only through `cityMatchesQuery`; the Aug pincode tier and Oct town/village names were wired into `LocationPickerModal` alone. Fix: new `panchang/locationSearch.ts` (`buildLocationSearchRows`, row keys, `placesSummary`, `labelIsPlace`) used by both sheets; `BirthProfile.place?` — a self-describing `{ labelHi, labelEn, latitude, longitude, elevation }` beside a `pin-` id (`birthPlaceFromPincode` reuses `toPincodeLocation` labels), never re-resolved from the table so a directory rebuild cannot move a saved lagna; `birthCity(profile)` is the only accessor (chart input, Kundali header + share card, report, Jyotish landing, Janma Tithi line, Kul Parampara export — all previously `getCityById(profile.cityId)`, which is undefined for a town and would have hidden the report/landing). `parsePincodePlaceRecord` moved from `panchangPrefs` into `pincodes.ts` and is shared. Share card birth line pinned to one line and drops the pincode (`compactPlaceLabelEn`) so the 4:5 chrome budget holds. Docs: design.md §33/§51, RULEBOOK §14.5. Guards: `panchang/__tests__/birthPlace.test.ts`, town case in `birthProfiles.jest.test.ts`, `KundaliExperience.test.tsx` (fails on the old sheet), `jyotishShareCardFit.test.tsx`. Not changed: the first-launch `OnboardingSetupSheet` city search is still `CITIES`-only.

## [2026-11-09] gap | `OnboardingSetupSheet` (first-launch Panchang city) still searches only the bundled `CITIES`; it should adopt `buildLocationSearchRows` + `selectPincode` like `LocationPickerModal`. Native Maestro/visual verification of the Kundali town search is pending (no simulator in the cloud container).
## [2026-11-10] ingest | Japa Sankalp (one-time vow of N malas / N japa per mantra) on the JapaMala counter: pure model data/japam/sankalp.ts, provider-owned progress at @vedansh/japam-sankalp credited only in increment, strip + sheet + Target opener, japam-sankalp-smoke.yaml. subsystems/japam.md, design.md §35/§35.2 and RULEBOOK japa rules synced.

## [2026-11-10] ingest | Daily Bhakti no longer docks the नित्य साधना banner. The floating `RoutineBanner` above the tab bar covered the lower verse card / meaning frame and duplicated Home's door; it was removed from `DailyBhaktiScreen`. With Home as the last consumer, the `variant` prop and the docked layout were deleted (`RoutineBanner` is inline-only). Docs: design.md §18 item 5, §23 item 6, §30, §34; routine.md UI surfaces + FAB gotcha. Guard: `DailyBhaktiScreen.test.tsx` asserts no `साधना` text/label on the page. Native visual check at Standard/Large pending (no simulator in the cloud container).
## [2026-11-10] ingest | Reverted the immersive JapaMala counter from #667 after a device recording showed a blank tab-bar band during push/pop and a ~50 pt mid-animation jump; added japamCounterTabBar.test.ts guard. design.md §17/§35 and subsystems/japam.md synced.
## [2026-11-10] ingest | JapaMala controls moved to an icon-only column above reset (speedometer, play); full-width audio row removed; mala width cap + Infinity inset for the column. design.md §35/§35.2, subsystems/japam.md synced.
## [2026-11-10] ingest | JapaMala control column v2 (speedometer, play, reset above the Sankalp target), vow progress inside the count bar, geometry-fitted ring/frame (japamControlRail.ts), Infinity progress line removed. design.md §35/§35.2 + subsystems/japam.md synced.
## [2026-11-10] ingest | JapaMala controls fold (default folded, remembered) and full-screen overlay (view only; corner/long-press/Back exit; keep-awake). design.md §35 + subsystems/japam.md synced; Maestro flows tap Show controls first.
## [2026-11-10] ingest | Dropped the fold toggle (column always shown, ring 300 on 390 pt); full screen kept. design.md §35 + subsystems/japam.md synced.
## [2026-11-10] ingest | Control column minimise restored as an option (default open, remembered; toggle in the count bar). design.md §35 + subsystems/japam.md synced.
## [2026-11-10] ingest | Full-screen icon moved from the top bar to the view's top-right (end of the Mala/Anant row, faint, column axis); exit icon opens in the same on-screen spot. design.md §35 + subsystems/japam.md synced.
## [2026-11-10] ingest | Full-screen icon moved again to the user's marked spot: floating at the tap surface's top-right (top 8, right 16) below the Mala/Anant row; first Mala line keeps 27 dp a side. design.md §35 + subsystems/japam.md synced.

## [2026-11-10] ingest | Daily Bhakti header badge = painted plaque size. 28 of 30 Daily Bhakti masters have the legacy "वेदाश / Vedansh.app" plaque painted top-left (outer gold edge ≈37–209 × 54–167; Parshuram blank to ≈227; Mahakaal/prayer none). `DevotionalHeaderBrand` hides it with a 180×120 master-space badge at (34,48) (Parshuram 198), the minimum that covers it, and scales the approved wordmark to fit (hi 150 / en 152). Shorter boxes expose the plaque edge; mirrored-scenery patches to cover the strips showed visible reflection seams and were rejected. A truly logo-tight box needs plaque-free masters (R2 republish). Rejected iterations: 244×132 original, 224×120 with the 196px logo. Guard: `DevotionalBranding.test.tsx` footprint cases. Browser renders of all 30 masters + reader cells checked; native capture remains pending. Follow-up the same day: to fill the remaining band, the badge now stacks the name (hi 140 / en 148) over a fixed live Cormorant Bold `Vedansh.app` line, like the legacy plaque; this reverses the 8 Nov "no top domain line" rule by user decision, so Vedansh.app now appears in both header and footer.

## [2026-11-10] ingest | Play Vitals 3–10 Nov (1.5.5): backported expo/expo#43203 as patches/expo-notifications+0.32.17.patch (Android 12 notification-tap crash in NotificationForwarderActivity); skipped expo-splash-screen's exit listener on API 31–32 (framework splash-transfer NPE). The box-shadow ANR (1 event) was left unchanged pending a design decision. subsystems/notifications.md gotcha; design.md §64 and docs/engineering/android-anr-audit-2026-11.md §7 synced.
## [2026-11-10] ingest | Android null-access audit of the 11 app-owned Kotlin files. Only VedanshWidgetModule was exposed: AppWidgetManager.getInstance() is null without FEATURE_APP_WIDGETS. Guarded, and pinned by androidWidgetNullSafety.jest.test.ts. The notification-forwarder backport now catches RuntimeException, which covers BadParcelableException. subsystems/home-widgets.md gotcha; audit doc §7.1/§7.4.
## [2026-11-11] ingest | Low-end Android / slow-network pass (store-build half). The Valmiki Ramayan corpus left the JS bundle: 73 bundled asset parts generated from the kāṇḍa masters (`mobile/scripts/build-valmiki-assets.mjs`), an asynchronous `loadValmikiRamayanChapter`, and a loader/reader split in `ValmikiRamayanReaderScreen` with loading and retry states. Android bundle 51.7 MB → 26.6 MB (gzipped 16.3 → 9.3 MB), from real exports. Android store builds embed the fifteen fonts (`expo-font` → `android.fonts`) and enable R8 + resource shrinking (`plugins/withAndroidReleaseShrink.js`). Method, figures and release-order rule: `docs/engineering/android-low-end-performance-native-2026-11.md`. design.md §53/§64, RULEBOOK §2/§11.6, [[readers]], [[subsystems/gita-saar]] and [[overview]] synced.
## [2026-11-11] gap | The store-build half has not been compiled or run: no Gradle build, no device. Reading a kāṇḍa from embedded assets on Android and iOS, the embedded fonts, and the R8-shrunk binary all need a release build and a device pass before merge. Pincode tables (4.2 MB) and the Gītā (6.3 MB) remain in the bundle: their accessors are synchronous and widely used.

## [2026-11-10] ingest | Expo SDK 54 prebuilt AARs ignore patch-package native edits. expo-notifications, expo-splash-screen and expo-speech are now in mobile/package.json expo.autolinking.android.buildFromSource, guarded by patchedExpoModulesBuildFromSource.test.ts. overview.md gotcha; audit doc §7.5.
## [2026-11-10] ingest | JapamAlarmsScreen editor text (repeat summary, Delete/Cancel) now uses the Devanagari face for hi instead of Latin-only Cormorant, matching design.md's 'fonts follow the script'. This turns typographySafety green; the regression came from #673 on main and the fix is carried in #674.

## [2026-11-11] ingest | Low-end Android / slow-network pass (OTA half). Remote artwork is limited by stall, not total time, and resumes on Android (`utils/resumableDownload.ts`, shared by both asset caches); painted icons decode near their drawn size (`PAINTED_ICON_DECODE`); the background warm-up narrows on a constrained launch (`utils/devicePace.ts`, 800 ms bundle evaluation) and leaves the search index to the Search screen; notification families arm through `notifications/familyArm.ts` (identical plan not re-armed within a process, only stale slots cancelled, one shared pending read). Numbers and method: `docs/engineering/android-low-end-performance-2026-11.md`, reproducible with `mobile/scripts/perf-report.mts` and `rearmCost.jest.test.ts`. design.md §6/§38/§75 and the icon section, [[integrations/reading-artwork]], [[subsystems/notifications]], [[concepts/deity-icons]] and [[overview]] synced.
## [2026-11-11] gap | No device run for the low-end pass: release-mode profiling on a lower-configuration Android phone, `Range` support on the CDN, and calibration of the 800 ms constrained threshold are pending. On-demand Gujarati/Kannada font loading was dropped (Android keeps a fallback typeface for text rendered before its family registers); embedding fonts is in the store-build PR.

## [2026-11-11] ingest | Post-merge review of the low-end Android pass (both halves on `main` at `d4a5a8b`). Seven regressions fixed, each with a test that fails on `d4a5a8b`: resource shrinking would have emptied the Japam alarm sounds (found only by `getIdentifier(<mantra id>, "raw")`) — the shrink plugin now writes `res/raw/vedansh_release_keep.xml`, RULEBOOK §2; auto-slide stopped at a kāṇḍa boundary when the load outlasted the 3 s hand-off — renewed across the load; a cancel during scratch clearing started a download nobody could stop; a 5xx on a resumed request disabled resuming for the session; finished downloads leaked their progress listener; a warm-up pass that had just run dry swallowed a `prioritise()`; and `assetCache` cut iOS downloads off after 15 s without a byte where the system waited 60 s (now 60 s on iOS, 15 s on Android). Pages: [[readers]], [[integrations/reading-artwork]], [[overview]].
## [2026-11-11] gap | Android store builds carry the fifteen fonts twice (embedded and as Metro assets), 5.6 MB before compression; size effect unmeasured, removal is a release-order decision. The alarm-sound keep, like every other store-build check, is unverified on a real build.
## [2026-11-11] ingest | OTAs from the latest branch stay compatible with older store builds. The Valmiki corpus delivery is now chosen at bundle time from the app version (`mobile/corpusDelivery.js`, `metro.config.js`): 1.5.6 and older keep the masters in the JS bundle through `corpusSource.inbundle.ts`; 1.5.7 and newer read the asset parts. Real exports: runtime 1.5.6 → 51.7 MB, 318 assets, no parts; runtime 1.5.7 → 26.6 MB, 391 assets. Replaces the unenforceable "release order" rule (RULEBOOK §2). Pages: [[overview]], [[readers]].


## [2026-11-11] ingest | Ram Lalla generated artwork integration

Located the final approved front-facing image omitted from merged #663. Added immutable portrait delivery manifest/catalog registration and shared source clipping across the composer/selectors. Removed Ayodhya and the obsolete photographic credit while preserving stable IDs and archived rights. Public R2 bytes and native/export/device acceptance remain pending; see docs/evaluations/ram-lalla/generated-art-review.md.

## [2026-11-13] ingest | Daan record-specific deletion confirmation
Privacy-safe confirmation and no-write cancellation documented in [[daan-punya]]. Existing optimistic persistence limitation retained.

## [2026-11-13] ingest | Individual occasion text-share dates

Proposal 08 adds the image-reference civil date/year to dated individual text shares, preserves undated guidance/full Panchang headings, and disambiguates year-crossing text windows. See [[panchang]]. Provider integration covers all four export languages, cancellation and retained download links; native handoff verification remains pending.

- 2026-11-13: Proposal 06 adds Gita counter → chapter/verse picker. Updated readers subsystem from implementation; native verification remains pending.

## [2026-11-13] ingest | Direct WhatsApp / Instagram share hand-off

The share sheet's WhatsApp and Instagram choices now open the app itself (design.md §39.11, RULEBOOK §3): Android WhatsApp row + series WhatsApp album, Instagram post/story on both platforms, with fallback to the unchanged OS sheet. Native config in `plugins/withShareTargetApps.js` (store build required). iOS keeps the OS sheet for WhatsApp — no public image API. Updated [[subsystems/share]]. Targeted Jest suites only; full suite, Maestro and device hand-offs pending.

- 2026-11-13: Android widgets gain the iOS Heritage/Midnight composition (eyebrow capsule, header mark, gold rule, divided small-Panchang sunrise, large-Panchang rows). Updated [[home-widgets]]; needs a new Android binary; launcher verification pending.

## [2026-11-14] update | Instagram reel row; no direct iOS Instagram post

iPhone device test of #686: story landed directly in the story editor; WhatsApp kept the iOS sheet (as designed); the direct iOS post opened Instagram on a different photo and saved a copy to Photos, and the combined story/reel row lost Reel. Fix: iOS post back to the OS sheet (JS-only, OTA), `instagram` dropped from the iOS query schemes, the row split into "Instagram story" (direct) and "Instagram reel" (always the sheet, `'sheet'` hand-off). design.md §39.1/§39.11, RULEBOOK §3, [[subsystems/share]] updated.

## [2026-11-14] revert | Direct WhatsApp / Instagram hand-off reverted (#686, #688)

Product decision after device testing: the share sheet did not meet expectations, so both #686 and #688 are reverted and the original share behaviour is back — one Share row (OS sheet, "WhatsApp, Messages, anywhere"), Instagram post and Instagram story / reel rows through the OS sheet (expo-sharing), no WhatsApp rows, no `directShare.ts`, no `withShareTargetApps` plugin. design.md §39, RULEBOOK §3 and [[subsystems/share]] are back to their pre-#686 text. The two entries above stay as history. Device findings worth keeping if this is retried: iPhone Instagram story via `instagram-stories://` landed in the story editor; the iOS `instagram://library?LocalIdentifier=` post route opened the wrong photo and saved a copy to Photos; WhatsApp has no iOS image API.

## [2026-11-14] ingest | Floating Darshan journey, official live-page discovery, channel fallback and playback/favourites invariants → integrations/live-darshan. Native acceptance pending.

## [2026-11-15] update | Selected Darshan floating icon

Restored the feature onto current main without undoing the share-hand-off revert. Matched Option C’s painted temple, saffron gradient, gold border/bead and warm shadow, retaining audio clearance and four-language accessible labels. Native acceptance remains pending; see [[integrations/live-darshan]].

- 2026-11-16: Diagnosed lost Darshan autoplay in the installed YouTube bridge patch; wait for player readiness and preserve latest pause intent. Six real-library/WebView-boundary regressions reproduce the old failure. Updated design §91, RULEBOOK Darshan contract and integration wiki; native evidence remains pending.

- 2026-11-16: Expanded Darshan to visible stable channel embeds for all nine audited channels; kept dedicated-camera discovery, moved recovery/content into the app, enlarged the pinned player and preserved native fullscreen. Updated design §§91–92/RULEBOOK integration; real device fullscreen/playback and performance remain pending.


## 2026-11-16 — A2 Vaishno Devi Chalisa
- Added the complete maintainer-selected Sri Mandir edition (42 pages), original Hindi/English meanings and pronunciation romanization to the existing Chalisa reader.
- Wired Durga/category listings, search, progress/bookmarks, discovery, existing artwork and generated count; stable IDs and older rows retained.
- The missing 4a checklist was explicitly replaced by current repository rules and the Chalisa pattern with maintainer approval. Source variants stay in internal metadata; no bibliography UI.
- See `docs/evaluations/a2-vaishno-devi-chalisa/review.md` for validation and pending native evidence. No merge/release or next work package.

## [2026-11-16] ingest | A1 Shani Chalisa chosen-edition integration

- Added `shani-chalisa` to the existing Chalisa reader, search, navigation, discovery and Shani artwork mapping; 43 stable units and original Hindi/English meanings, derived Gujarati/Kannada scripts.
- Corrected the parity manifest’s Drik `/other/` candidate: it is a separate composition. Retained the complete main edition with Vimal closing; source differences and all-unit collation are recorded in `docs/evaluations/a1-shani-chalisa/`.
- Current repository checklist + merged A2 pattern replace the absent historical checklist under maintainer authorization. No reader or release contract changed. Native and performance checks remain pending; draft PR required.

## 2026-11-16 — A3 Santoshi Mata Chalisa

Added the 42-unit Ganapati/Sharada-opening composition to the existing Chalisa reader, catalog, search, discovery and saved routes. Chosen Drik edition compared with Ved Puran; seven/sixteen-Friday variant recorded internally. Owner authorized the A2-style edition/checklist resolution for A3. Reuses Durga art; no release or new audio. Native verification pending; see `docs/evaluations/a3-santoshi-mata-chalisa/review.md`.

## [2026-11-16] ingest | Preserve shloka rows and one visible reference

Updated home-widgets and readers for the shared presentation-only matching-citation
formatter, preserved native/app/share row boundaries and widget cache invalidation.
Canonical scripture and stable identities are unchanged. Native visual acceptance
and the open ornate-widget integration are explicitly separate gates.

## [2026-11-16] ingest | A4 Kali Chalisa complete edition

Added `kali-chalisa` through the existing registry/reader with Kali art, search, stable saved routes and generated counts. Full Drik text collated against Aaj Tak: 54 body couplets plus three dohas, not a forced forty; edition variants and acceptance limitations in `docs/evaluations/a4-kali-chalisa/review.md`. Current repository policy and established Chalisa pattern replace the unavailable historical checklist under the authorized approach. Native verification remains pending; no merge/build/release authorized.

## [2026-11-17] ingest | A4 PR integration and actual-component captures

PR #698 integrates main a8f6046d cleanly, adds explicit UTF-8 to the browser preview, and preserves actual-reader capture evidence. Native checks remain pending; compact web header crowding is documented in docs/evaluations/a4-kali-chalisa/review.md. No merge or release.

## [2026-11-17] ingest | Chalisa control clearance

ReaderControlRow measures centred and trailing controls, stacking playback when touch clearance would be lost. All Chalisa entries share the fix; other reader families are recorded for separate adoption. Capture coverage now checks both 320/390 widths at Standard/Large in all four scripts.

## [2026-11-17] ingest | A5 Radha Chalisa

Added the complete selected Drik 43-unit Radha Chalisa through the existing registry reader. Original Hindi/English meanings; gu/kn script fallback, existing Radha–Krishna art, source variants internal. A5 stacks on unmerged A4 #698; native evidence remains pending. See `docs/evaluations/a5-radha-chalisa/review.md`.

## [2026-11-18] ingest | PR #702 completes all thirteen Saptashati chapter sources (700 traditional numbered units), preserving existing IDs and append-only Daily Bhakti offsets; readers wiki records collection/lazy-loader integration and pending native acceptance.

## [2026-11-18] ingest | Mobile audit fixes (OTA set)

Fixes from the 17 Nov 2026 mobile audit that need no native build: Panchang dates and clock times are India's on any device zone (`civilTime.ts`, cache versions bumped), "today" rolls over at midnight and on foreground, a root and per-tab error boundary, reminder copy in the reading language, an iOS pending-notification budget, per-family Android channels, in-place Japam alarm re-arm, audio load-failure notice, verified downloads, coalesced activity writes, a 250 km GPS snap limit, and a single `runWhenIdle` wrapper in front of `InteractionManager`. Subsystem gotchas updated in panchang, notifications, japam-alarms, audio and routine. Native and device checks are pending; see the PR.

## [2026-11-18] ingest | Mobile audit fixes (store-build set)

Changes from the 17 Nov 2026 audit that need a new native binary: Expo packages aligned to the SDK 54 expected versions (expo-doctor 18/18), the four patched packages pinned exactly, unused `expo-secure-store` removed (it added a Face ID usage string), storage permissions blocked on Android, `expo-clipboard` added behind a probe so OTAs to older binaries keep the React Native API, the Japam alarm receiver guarded so a failed post cannot end the repeating alarm, config plugins importing `expo/config-plugins`, and a prebuild introspection test. Runbook gotchas added for the Android release gate and the Meta SDK bump. Not built or run on a device.
## [2026-11-24] ingest | Telugu + Marathi reading languages: concepts/languages.md + index refreshed (Lang union of six, toTelugu engine + sanscript cross-check, Marathi = Devanagari identity, isDevanagariLang/isRescriptLang/authoredByLang helpers, story/comic/widget fallbacks, Telugu metrics borrowed from Kannada). New spec docs/superpowers/specs/2026-11-24-telugu-marathi-language-support-design.md; RULEBOOK §1/§3/§15 and design.md §3/§3.1/§10/§16/§37/§43 synced. Native visual QA pending.

## [2026-11-12] ingest | Dasha tab — what to do in a Mahadasha

Added `panchang/dashaPractice.ts` (`buildDashaPractice`: the period lord's `GRAHA_UPAY` row, adults only, `dasha` basis) and extracted `components/GrahaUpayPanel.tsx` from the report's graha cards so the Dasha tab and the report share one upay treatment. The Dasha tab gains a `dasha-practice` card under the unchanged beej pill and a collapsed upay toggle per non-running timeline row. No new prescriptive content was authored. Updated [[panchang]], design.md §51/§78, RULEBOOK §14.3.5/§14.4. Maestro steps authored, native run and visual QA pending.

## [2026-11-19] ingest | Mahadasha guide (step-by-step, from the Dasha tab)

Replaced the Dasha tab's inline upay card and expanding timeline rows with a guide per running/upcoming Mahadasha: `panchang/dashaGuide.ts` (`buildDashaGuide`, pure, adults only, ended periods null), `panchang/dashaGuideContent.ts` (draft explanatory copy), `screens/DashaGuideScreen.tsx` (index + five steps, painted art, night panels, Back-to-index on a step). Daan opens the Daan-Punya home; Prashna opens only for a primary-bhava purpose at its min age. Updated [[panchang]], design.md §51/§51e, RULEBOOK §14.3.5/§14.4. Native Maestro run, four-language/Large visual QA and editorial review of the new copy are pending.

## [2026-11-19] ingest | Shared reader counter jump, Sanatan Parichay rebuild, Home notes

`subsystems/readers` gains the page counter + picker contract (`ReaderPageCounter`, `PageJumpSheet`, `useReaderJump`, the screen-scanning guard). `subsystems/sanatan-parichay` records the rebuild on `ListingCard` / `PagerNavBar` / `ImageZoomViewer`, the removed overview route, the text legend, and the 33-devata lesson leading with koti = kinds. Home changes of the same branch (Japmala banner artwork margin and outlined controls, single-language banner cards, the restored shuffled "और जानें" carousel) are in design.md §18/§32 only.

## [2026-11-19] gap | No wiki page for the Home screen

Home's structure lives only in design.md §18, and that section still describes the pre-November layout (Today recommendations row, DISCOVER label, 16-tile grid) apart from the paragraphs updated on 19 Nov. A `subsystems/home` page, written after §18 is brought up to date, would stop the next change from starting at a stale description.

## [2026-11-15] ingest | Bhajan text shelf plumbing
Added [[subsystems/bhajan-text]]: `bhajan` category placed in the Bhajan tab, door → deity-grouped list → aarti-shell reader, routes on Home + Audio stacks, search Path A, RULEBOOK §34 (renumbered from §32 when main added Sanatan Parichay), design.md §34.1. Catalog ships empty; backlog in docs/content-parity/bhajan-library.md.

## [2026-11-15] gap | No verified bhajan text yet
Lyrics hosts were blocked by the session network policy, so no bhajan cleared RULEBOOK §11.1. Next: allow the hosts, collate the TODO rows two-source, then add JSON + catalog + library entries.

## [2026-11-21] ingest | Proposal 14 finder and Abujh India-day scans

Documented reactive IST scan starts, keyed result visibility, late callback rejection and explicit warm-up date policy. Native verification remains pending.

## [2026-11-21] ingest | Carry-over verdict metadata follows the surviving best window; future ranking and horizon remain unchanged.

## [2026-11-22] ingest | Proposal 15 Darshan error story shortcut
Updated live-darshan integration for in-place story scroll/focus and deterministic development E2E; native evidence remains pending.

## [2026-11-24] ingest | Anant jap keep-awake
A running Anant (Infinity) loop now holds the screen awake outside full screen too (`japam-auto-chant`); pause/blur/style or mantra switch/sankalp completion release it. design.md §35 + subsystems/japam.md synced. Jest and native device checks not run in this session.

## [2026-11-25] ingest | Medium widget height fit

iOS medium Shloka clipped its source/rule: the flourish row was outside `ViewThatFits`. Candidates are now whole columns (full → compact → tight → bounded tap-through) framed to the cell; medium/large Panchang gets a compact column. Updated [[home-widgets]] gotcha and design.md §59. Swift not compiled here; placed-widget device checks pending.

## [2026-11-25] ingest | Widget frame: one rim
Placed widgets showed three edge lines (OS edge + two inset gold frames). `HeritageFiligree` now draws one gold rim on `ContainerRelativeShape`. The medium overflow regressed in #681 (flourish row outside `ViewThatFits`, larger type). design.md §59 + [[home-widgets]] updated; device check pending.

## [2026-11-26] ingest | Daan-Punya home rebuilt today-first (Option B from the revamp prototype, docs/evaluations/daan-punya-revamp-2026-11-20). Order: festival-daan card (when covered) → today hero (painting, vaar items as tags from `splitVaarItems`, painted `DaanCauseIcon` chip per served live cause → `DaanDirectory {causes:[id]}`) → every-vaar chips (44pt) → 3-up painted seva grid of live causes → verse carousel → two-up katha grid → खाता card (`daan-register-record` → `DaanEntry`). Today is the device date; all copy from the registries; Indic line height ≥1.7×; the filled `दान करें` moved to `saffronDeep` (AA). Standing doors, ledger door and testIDs kept; `DaanScreens.test.tsx` pins the order, the runtime weekday and the cause routing. design.md §73 updated.

## [2026-11-27] ingest | Daan home matched to the Option B canvas
The #736 build drifted from `OptionB.dc.html`. Rebuilt: 440pt painted today card (night gradient, festival folded in, glass item tiles, painted cause chips), doors directly under it (sticky bar removed), vaar chips in night colours + day card, the missing "Learn daan in three short reads" night cards, night-panel verses, night-band katha cards; faded background plate dropped. design.md §73 + [[daan-punya]] synced. Native visual check pending.

## [2026-11-27] ingest | Daan "three short reads" open the Learn reader
#738 routed the read cards to the journey / a scroll / the ledger; the design links them to guide steps 1, 2, 5. New `DaanLearnScreen` (`DaanLearn {read}`, Home/More/Panchang stacks): what daan is · how to give · remember it quietly, verses from the principle registry, glosses in `data/daan/learn.ts`, दान-द्वार on every page. Step-1 photo pending (R2). design.md §73 + [[daan-punya]] synced.

## [2026-11-27] ingest | Daan design audit vs the Option B canvas
Home: eyebrow section labels, Register pill, page wash, 470pt card with icon-led item tiles + one "Serves" line, single night gradient, verse as one night panel (label/dots inside), cream tiles. Learn: six-ways glyphs, star points, sample dates, door glyph. Daan-dwaar cause page rebuilt to CausePage: cause chips, night header, mahatva card, vaar strip, place cards with hand-off line, record door. Not built: per-cause photo heroes, "How this seva reaches people" (no registry content), step-1 photo (R2). design.md §73 + [[daan-punya]] synced.

## [2026-11-28] ingest | Daan Learn guide is five steps, per the design
The read cards open `Main.dc.html`'s 5-step guide ("Step N of 5"); #739 had built only 3 pages. Added step 3 (today's vaar on the Annapurna painting, pick any vaar, served causes → step 4, "how much should I give?" → Sudama) and step 4 (every live cause, mahatva, places, door into the दान-द्वार on that cause). Route param is now `DaanLearn {step}`; `splitVaarItems` moved to `data/daan/vaar.ts`. design.md §73 + [[daan-punya]] synced.

## [2026-11-28] ingest | Daan Learn guide: no footer — tappable segments + swipe
The footer (दान-द्वार + Previous/Next) covered too much screen. The progress segments are now the step tabs (44pt targets), the five steps are swipeable pages, and the दान-द्वार door is a compact header pill on every step. design.md §73 updated.

## [2026-12-01] ingest | Sundarkand labels follow the verse's own ॥N॥ (Gita Press 1–60)
From the sortha at 12 the data merged chaupāī group 13 into "12·7–12·12", so every later label lagged the text by one (`दोहा · २०` over `॥21॥`), the क/ख pairs at 49 and 56 were split into two numbers, and the kāṇḍa ended at "दोहा · ६२". Labels, `stanza` and `numInSection` were re-derived from each verse's closing number; ids are unchanged so favourites/progress/share links survive. Reader-background bounds in `backgrounds.ts` are now dohā numbers (lankadahan plate through dohā 19), keeping every verse's plate identical. Seven `॥N॥` punctuation typos fixed; `Sundarkand/sundarkand-hi-en.md` headings regenerated from the data. New RULEBOOK §11.19 + `contentCorrectness.test.ts` §13a scan every content JSON for label-vs-॥N॥ disagreement (only Sundarkand failed).

## [2026-12-01] ingest | Granth-wide verse-number parity and Sundarkand meaning cleanup
Audited all ten Granth for the Sundarkand defect (number in the pill and again at the verse's end). Gita/Bhagavatam/Gita Saar already strip it; Vālmīki, Rāmcharitmānas, Durga Saptashati and the Kabir/Rahim dohe carry no closing number; Garud Puran is prose — so after the Sundarkand page fix nothing else repeats it. New gates: `granthVerseParity.test.ts` (data, every active Granth must be mapped) and `granthVerseNumberOnce.test.tsx` (pages, four languages). The audit also found Sundarkand content residue, now removed: 269 Hindi meanings starting with the `भावार्थ:-` hyphen and six क/ख dohā meanings ending `॥39 (क)॥`. Vālmīki's 265 leading `—`/`–` meanings are Gita Press continuation marks and stay.

## [2026-12-08] ingest | Katha Vachan reader

The reader wiki records the fixed Hindi speech target, global Katha labels, chapter boundary controls and incremental story search.

## [2026-12-09] ingest | Routine save failures

The routine wiki records that a failed list or marks write now raises a Retry warning on every routine surface instead of being swallowed.

## [2026-12-09] ingest | Events ingest partial acceptance

integrations/device-registry.md records per-event validation on POST /api/mobile/events: valid events are kept, invalid ones are skipped and listed (200 { accepted, rejected }), 400 only for a structurally invalid request; follow-ups listed.

## [2026-12-09] ingest | Festival and Vrat reminders survive a cold start
Festive reminders no longer arm before `<VratReminderScheduler>` publishes the calculation scope (a null city planned zero dates and cancelled the family on every launch). The Vrat scheduler waits for the selected city's current and next observance years before arming, and publishes the scope even when its arm throws. design.md §38 festive bullet + [[notifications]] gotcha synced. Follow-ups not addressed: visarjan reminder inputs still use Ujjain dates; empty calendar years; a city whose year scan fails keeps the previous city's notices (no retry until the next launch).

## [2026-12-09] ingest | Pustakalay Granth shelf and bundled artwork registry

Updated [[subsystems/readers]] with direct book navigation, shared resume behavior, and the chapter/day thumbnail registry.

## [2026-12-09] ingest | Japam and Daan storage guard
Japam counts/vows and the Daan register no longer hydrate a failed or undecodable read as empty (the next bead or `addEntry` overwrote the saved data). Both contexts expose `storageStatus`/`storageUnreadable`/`retryLoad`, block writes until a read succeeds and keep undecodable bytes; the counter and the Daan ledger/entry screens show the new shared `StorageReadNotice`. Same policy as the routine list. Updated subsystems/japam.md, daan-punya.md, design.md §35.2/§35.3/§73/§73.1, RULEBOOK §6. The read-rejection half of this (per-key, counts/vows/recitations + Pitru, Sadhana, Vrat follow, Muhurat follow, UserActivity) shipped separately on main as #802; this branch adds the undecodable-payload handling + retry UI those miss, and keeps #802's recitation guard. Follow-ups: fold Japam/Daan onto #802's per-key flags so a single failed read no longer blocks the sibling record.

## [2026-12-09] ingest | Scripture reference routing and coverage

Katha Vachan, Bhagavat Katha Saptah and Gita Saar open verified Vedansh passages.
Unmapped references stay plain. The reader policy checks outbound handoff calls
and public editorial fields. The Saptah content parity record lists coverage gaps.

## [2026-12-09] ingest | Katha Vachan links from verse citations

The citation below a Katha Vachan quotation opens the verified reader directly.
The Sundarkand citation for story eight opens its quoted chaupai 33·5.

## [2026-12-09] ingest | Pustakalay listing and artwork review

Updated [[subsystems/readers]] and design §82/§96 with 92 pt full-height reading rows, separate navigation shortcuts, short listing titles and square or portrait thumbnail crops.

## [2026-12-09] ingest | Pustakalay shelf matches Home's featured readings

Updated [[subsystems/readers]] and design §18/§96: wide Granth tiles with `granth-tile-*` covers at the Home featured proportion, and the Home search bar frame on the Pustakalay search field.

## [2026-12-10] ingest | Launcher tiles: Pustakalay Granth covers and Home featured readings now use the shared 72pt launcher height (`components/launcherTile.ts`, replaces `wideTile.ts`), level with the icon grids; Home follows its taller icon height at enlarged text. readers.md updated.

## [2026-12-10] ingest | Kannada ೋ after a conjunct (iOS TextKit)

Updated [[languages]] Gotchas, design §3 and RULEBOOK §11.20. Root cause of the box and displaced marks in Kannada titles is an iOS TextKit 1 glyph-placement defect on precomposed `U+0CCB` after a conjunct, not the font or the data. `toKannada` now emits the canonically equivalent `U+0CCA U+0CD5`; 88 hand-written occurrences were respelled and a Jest sweep gates new ones. A separate Gujarati `ર્જો` box (one derived line) and a clipped Kannada candrabindu on first lines remain open.

## [2026-12-10] ingest | Home header and Rashifal entry

Home puts Settings and Search on either side of the crest and opens Daily Rashifal in the Home stack from a bundled painted banner. The Panchang entry keeps its own Back path.

## [2026-12-11] ingest | Home first screen: card-shell Rashifal, unpinned FOR TODAY with an All link, untitled featured readings

Owner review of the 10 December Home. The Rashifal banner now wears the active-card shell (gradient, `cardActiveBorder`, `elevation.raised`, sun in a `saffronTint` tile) instead of a flat parchment fill. The hero starts 2dp under the safe area and the प्रमुख पाठ heading is gone, which together bring the whole Japmala banner onto a 390×844 first screen. गीता सार is no longer pinned to the FOR TODAY row (it has a permanent featured tile below); the row is exactly `getTodayRecommendationDetails`. The label's line gains `सभी › · All` (`home-today-all`) → `ReadingLibrary`: a 44dp header row that adds no height because the card band slides up under it (`zIndex` + `box-none`, inset derived from the label leading × font scale). Updated [[overview]] and design §18/§38. Native visual check and the extended `home-navigation-smoke` flow are pending a device run.

## [2026-12-10] ingest | W1 reading position kept on every door

Updated [[subsystems/readers]] and design §18/§36/§40/§50. Home featured tiles, the आज के लिए row, Search section hits and Pustakalay rows open through the shared resume path (`EntryResumeSheet`, `useLibraryEntryNavigation`, launch-graph-safe `useEntryDoor`). A finished text leads with Read again and clears nothing. Other `navigateToEntryStart` doors are listed on the readers page as not yet covered. Native checks pending.

## [2026-12-10] ingest | W2 read-aloud keeps the screen awake

Updated [[subsystems/audio]] and design §56. `useReaderReadAloud` holds an `expo-keep-awake` tag only while its reader is speaking and releases it on pause, stop, end, failure, background and unmount. Device check with a 30-second display timeout is pending.

## [2026-12-10] ingest | W3 Android Back closes Now Playing

Updated [[subsystems/audio]] and design §34. `NowPlayingScreen` subscribes to hardware Back only while it is showing, closes itself and consumes the press. Android device check pending.

## [2026-12-10] ingest | W4 stale NEW badges retired

Design §18/§37/§44/§51/§59/§66/§69 and RULEBOOK §11 updated. Home's Kundali, Muhurat and Daan tiles and More's Vastu Disha, Daan Punya and Home-Screen Widgets rows no longer hardcode NEW; their accessibility labels dropped ", new". Real new-content badges and the family rows' empty-state NEW are unchanged. `vastu-disha-smoke` asserts the new label.

## [2026-12-10] ingest | W5 birth and family forms

Updated [[subsystems/panchang]] and design §12/§51/§52a/§58/§61/§63/§70. Localized birth-form errors via typed codes; month chips stop on whole aksharas; the year list opens on the selected year with decade chips; Guna Milan explains a refused Calculate; Kundali, Kul Parampara and Pitru Smaran edit forms ask before discarding changes (shared `ConfirmDialog` + `_useDiscardGuard`). Native and visual checks pending.

## [2026-12-10] ingest | W6 confirm destructive practice actions; honest sankalp reminder

Updated [[subsystems/routine]] and design §45/§46. Routine delete, item remove and sankalp set-aside ask first through `ConfirmDialog`; a set-aside sankalp resumes at its next day (`SadhanaContext.resume`, stored shape unchanged); the sankalp reminder shows its real time and reads ON only with permission. Native permission-state checks pending.

## [2026-12-11] ingest | Saved Verses access from Home and readers

Home’s Categories shortcut and the reader’s post-save action use the existing bookmark collection. A successful empty read offers Browse library. A failed read keeps Retry and never renders the empty state.

## [2026-12-14] ingest | Home Instagram feed moved to Cloudflare

The Home Instagram feed is served by a Cloudflare Worker (`scripts/instagram/feed-worker.mjs`, route `vedansh.app/mobile/social/instagram-latest.json`) reading the KV namespace `vedansh-instagram-feed`. The project has no AWS account; the website, CDN and this feed all sit in one Cloudflare account. The GitHub publisher writes KV through the Cloudflare REST API. Switch, snapshot, calendar and cooldown key names are unchanged. See [the rollout contract](../docs/proposals/home-instagram-card.md).

## [2026-12-14] ingest | Instagram feed token renews itself

The feed publisher renews the 60-day Instagram token weekly and keeps the newest one AES-256-GCM encrypted in the feed KV namespace (`instagram-token-v1`, key from the `INSTAGRAM_TOKEN_KEY` environment secret). The GitHub secret `INSTAGRAM_ACCESS_TOKEN` only seeds the first run. See [Token renewal](../docs/proposals/home-instagram-card.md#token-renewal).

## [2026-12-16] ingest | Install identity and analytics retention

Updated [[integrations/device-registry]] for concurrent startup, optional native modules, Android analytics aliases and atomic first-seen archival. Database migration, VM rollout and native checks remain pending.

## [2026-12-16] ingest | Kundali precision audit and isolated chart views

Updated [[subsystems/panchang]] with PRD-47, the wider Swiss comparison and the distinction between experimental results and current app behaviour.

## [2026-12-16] ingest | PRD-47 shared Lahiri correction

Updated [[subsystems/panchang]] with the production calculation, independent regression results and derived cache changes. Native and CI evidence belongs to the review.

## [2026-12-16] ingest | PRD-47 holdout and native checks

Recorded the independent Saturn disagreement in [[subsystems/panchang]]. Downstream verification and installed simulator results are in the linked audit. The strict D1 gate remains open.

## [2026-12-16] ingest | PRD-47 sign ownership

Recorded the revised Lahiri and orbital model, three passing seeded samples and the separate direct Saturn crossing discrepancy in [[subsystems/panchang]]. Phase 1 owns user-facing explanations.

## [2026-12-16] ingest | Observance day selection
Updated [[panchang]] with local Makar twilight, dedicated lunar windows, v16 city cache and the 2024–2035 independent Pradosh series.

## [2026-12-16] ingest | Monthly Pradosh interpretation
Recorded the local overlap convention, its ritual timing limitation and the January 2030 city split in [[panchang]].

## [2026-12-16] ingest | Combined observance calculation
Rebuilt both calendar tables using the shared instant-based Lahiri calculation and the reviewed day rules. City scans use v18 to invalidate both v16 and v17 results. See [[subsystems/panchang]].

## [2026-12-17] ingest | Kundali profile selection and small-screen navigation
Recorded the name-first switcher, saved chart sheet and single-line tab behaviour in [[panchang]].

## [2026-12-17] ingest | Instagram feed sync moved to the Worker's cron

GitHub's scheduler ran the half-hourly feed sync only every 6 to 20 hours, beyond the app's two-hour freshness limit, so the banner would have been hidden most of the day. The feed Worker now runs the publisher itself on `*/30 * * * *` against its KV binding; the GitHub workflow keeps manual sync and clear. See [Where the sync runs](../docs/proposals/home-instagram-card.md#where-the-sync-runs).

## [2026-12-17] ingest | Home social card names both platforms

The Home card's heading is now आज की कथा / Today's story (आज की पोस्ट for a photo) with a topic title under it, and it offers one watch link per platform. The feed snapshot gained an optional `item.title`: the publisher reads the caption and keeps its hook (`captionTitle` in `scripts/instagram/publish.mjs`). Facebook has no per-item link, so its watch link opens the page's Reels tab (`facebookReelsUrl` in `mobile/src/data/engagementPrompts.ts`). New analytics actions `facebook_media_tap|opened|failed` need the backend allowlist deployed first. See [the card contract](../docs/proposals/home-instagram-card.md) and [[subsystems/engagement-prompts]].

## [2026-12-17] ingest | Hide the Home social card on feed failures

Updated [[overview]] and the [feed contract](../docs/proposals/home-instagram-card.md). Home ignores saved snapshots and silently clears the row on request errors. The publisher clears the public item when Meta reads fail or hit a rate limit. The Worker exposes only validated public fields.

## [2026-12-18] ingest | Home social gallery
Updated [[overview]] and the [gallery proposal](../docs/proposals/home-instagram-card.md). Home shares Suvichar’s entry layout. A 404 on the gallery route can display only the latest verified item until the Worker route and a gallery sync are live. The fallback offers retry and older media through the profile. Home and the listing restore the same validated first page before refresh. Transient failures keep the page for up to 48 hours from verification. A confirmed disable or removal clears the saved data.

## [2026-12-17] ingest | Analytics retention and activation safety

Updated [[integrations/device-registry]] for read-only diagnostics, separately authorized archive rehearsal and a closed deployment gate. Host verification and production changes remain pending.

## [2026-12-18] ingest | Android rating feedback

Updated [engagement prompts](subsystems/engagement-prompts.md) for exact stars and optional fixed reasons on the low-rating sheet.

## [2026-12-18] ingest | Android rating submission

Updated [engagement prompts](subsystems/engagement-prompts.md) for the editable five-star default, explicit submission and required low-score reason.

## [2026-12-18] ingest | Panchang-first Home and Jyotish shortcuts

Updated the overview and Panchang navigation notes for the shared Home cover sizes, direct Kundali and Rashifal routes, and the Jyotish gallery shortcut.

## [2026-12-18] ingest | Android rating follow-ups after opening Play

Updated the engagement prompt rules for two action-triggered reminders, seven-day spacing, the low-feedback pause and social prompt priority.

## [2026-12-18] ingest | Catch-up for seven merged changes that skipped the wiki

Covered PRs #818, #819, #822, #842, #857, #858 and #875. Updated [[panchang]] for the Kundali chart glance, festival stages on followed vrats and the 13 December regional date and window corrections, and corrected the day-rule text: `bahula-chaturthi` (Bol Choth) now uses `dayRule: 'bol-choth'`, not `chandrodaya`. Updated [[notifications]] for the Reminder centre states and the retryable Muhurat and city-scan recovery, [[audio]] for per-page meaning fallback in read-aloud, [[readers]] for Lalita Sahasranama and Search destinations, and [[overview]] for the Metro editorial transform.

## [2026-12-18] ingest | Wiki steps made mandatory for every assistant

AGENTS.md, CLAUDE.md, the Copilot instructions, the wiki-first rule and the PR template now require a wiki query before work and an ingest committed with every change, or an explicit `Wiki: no change` with the reason.

## [2026-12-18] gap | No automated check fails a PR that changes `mobile/src` or `backend` without a `wiki/` change; the rule is instruction-only.

## [2026-12-18] ingest | Existing Oracle backend application releases

Documented manual dispatch on protected main, GitHub secret storage, public build checks, rollback and the separate infrastructure cutover in [[integrations/device-registry]].

## [2026-12-18] ingest | Sripati Bhav Chalit verification
Updated [[panchang]] with the isolated house comparison and reproducible 150-chart checks. Native presentation and approval remain open in PRD-47.

## [2026-12-18] ingest | D9 and D10 mapping, separate time sensitivity and fourth-sample Jupiter disagreement → subsystems/panchang.md

## [2026-12-18] ingest | Kundali chart controls and Phase 2 calculations

Reconciled [[panchang]] with the List house cards and Sudarshan shortcut. The chart still uses Lagna, Chandra and Surya. Bhav Chalit, D9 and D10 remain separate calculations pending review.

## [2026-12-19] ingest | Instagram Home gallery rollout

Documented the gallery route, recovery on cold launch, archive filtering and production OTA verification in [[subsystems/engagement-prompts]].

## [2026-12-19] ingest | Regional narration, lesson text and Jyotish readings

Updated [[languages]], [[readers]], [[share]] and [[panchang]] with the Katha
and Saptah voice paths, complete Sanatan pages and captions, chart wording,
library and search labels, resume actions, Home cards, lunar birthdays,
family records, the enlarged language picker and Namkaran’s per-share
choice. Updated [[sanatan-parichay]] with the iOS illustration download and
the native screenshot checks. The review record distinguishes automated
coverage from independent editorial and device checks.

## [2026-12-19] ingest | Katha citation on iOS

Recorded the scroll boundary in [[readers]]. The flow checks the complete
quotation before centring the verse link, then verifies Gita 2.7 and the
saved bookmark after returning.
