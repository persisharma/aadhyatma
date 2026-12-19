---
title: Readers
type: subsystem
sources: [mobile/src/data/katha-vachan/index.ts, mobile/src/data/sanatan-parichay/index.ts, mobile/src/readAloud/verseAdapter.ts, mobile/src/screens/KathaVachanReaderScreen.tsx, mobile/scripts/regionalEdition.test.cjs, mobile/src/data/searchTools.ts, mobile/src/data/stuti/lalita-sahasranama.json, mobile/scripts/build-search.ts, mobile/src/data/searchPostings.ts, mobile/src/data/searchIndex.ts, mobile/src/components/AutoSlideScrollView.tsx, mobile/src/screens/_useAutoSlide.ts, mobile/src/utils/autoSlideStore.ts, mobile/src/components/AutoSlideButton.tsx, mobile/src/screens/GarudPuranReaderScreen.tsx, mobile/src/screens/GarudPuranChaptersScreen.tsx, mobile/src/data/garud-puran/index.ts, mobile/src/screens/DailyBhaktiScreen.tsx, mobile/src/components/ReadingArtwork.tsx, mobile/src/components/ProseReadingCard.tsx, mobile/src/components/ProseParagraph.tsx, mobile/src/components/ReaderHeader.tsx, mobile/src/screens/_useReaderReadAloud.ts, mobile/src/components/readAloud/ReadAloudButton.tsx, mobile/src/data/valmiki-ramayan/index.ts, mobile/src/screens/GitaReaderScreen.tsx, mobile/src/screens/ValmikiRamayanReaderScreen.tsx, mobile/src/screens/ShivaStrotamReaderScreen.tsx, mobile/src/screens/SundarkandReaderScreen.tsx, mobile/src/screens/DurgaStotramReaderScreen.tsx, mobile/src/screens/AshtakamReaderScreen.tsx, mobile/src/data/ashtakam/index.ts, mobile/src/data/aarti/ids.ts, mobile/src/data/aarti/index.ts, mobile/src/data/aarti/shani-aarti.json, mobile/src/data/aarti/dattatreya-aarti.json, mobile/src/data/surya-chalisa/surya-chalisa.json, mobile/src/data/chalisaRegistry.ts, mobile/src/data/texts.ts, mobile/src/screens/_useSafeChapter.ts, mobile/src/components/NextChapterCard.tsx, mobile/src/components/PrevChapterCard.tsx, mobile/src/components/AddToRoutineButton.tsx, mobile/src/screens/__tests__/readerAutoAdvance.test.tsx, mobile/src/screens/__tests__/gitaAutoAdvance.test.tsx, mobile/src/screens/__tests__/AshtakamReaderScreen.test.tsx, scripts/build-valmiki-ramayan.py, mobile/src/data/japam/index.ts, mobile/src/data/backgrounds.ts, RULEBOOK.md]
last_verified_date: 2026-12-19
confidence: high
status: current
---

## Summary

**Android pack delivery, 14 December 2026.** An explicitly enrolled release uses `mobile/protection/generate.js` and the local `content-packs` Expo module. Metro replaces eligible lazy JSON imports, the 73 Vālmīki parts, and the search directory and text chunks. The normal editorial transform runs before packing. The old runtime and iOS keep their reader formats. See [offline Android packs](../../docs/engineering/android-offline-packs.md) for activation and device gates.

**Offline search, 14 December 2026.** Production exports compile a compressed directory and chunked verse index from the reader projection. Schema 2 references Ramcharitmanas, Sundarkand and Durga Saptashati fields from their lazy chapters. The compiler checks the character tables against each canonical field and stores literal exceptions. Matching temple bodies share text while keeping independent category rows. Other sources stay in the snapshot to avoid warming unrelated reader payloads. The app can search titles immediately and show partial verse matches. Hashed postings narrow candidates, then the original normalized fields determine exact, prefix and substring matches. Search preserves the original row order within each rank. A new bundle replaces the content-addressed snapshot. Development and recovery use the live reader builders. See RULEBOOK §7 and design §36.

`searchSectionText` supplies the displayed name and description for each
section and the terms used to find it in all six languages. The directory
also indexes the displayed deity names. The verse compiler groups nearby
rows into blocks of up to 96 KiB before compression. The snapshot test
compares the directory, all verse fields and the ranked results with the
live builders.

**14 December 2026.** OnboardingSetupSheet previews the chosen script and size immediately. The optional `passage` in ReadingSizePickerSheet previews Sanatan prose using the meaning token. Settings retains the verse sample. Both use the same font scale preference.

Ramcharitmanas uses 109 lazy chapter payloads under seven kand groups. The shelf,
search, routine and reading progress all use `ramcharitmanas` plus the global part ID.
The selector and the printed doha numbers are display coordinates. Episode titles
and distinct offline paintings live in `assets/library-thumbnails/manas`. See
`docs/content-parity/ramcharitmanas.md` for collation, the legacy final page mapping,
meaning fallback and release checks. Sundarkand retains separate saved positions.

Each devotional text is read through its own `<Pascal>ReaderScreen.tsx` — a horizontally-paged
`FlatList` (`pagingEnabled`, one verse page per screen width) with a language-aware top bar,
bookmark/share buttons, and pager dots. The **top bar is shared** — `ReaderHeader.tsx`, since
July 2026 — but the rest of the shell is not: every reader is still a near-identical copy of the
same paging pattern, so that behavior is kept consistent by convention + tests, not by a base
component. Content is bundled JSON loaded per chapter via `get<Section>Chapter()`. Valmiki
Ramayan is the large-corpus case and the one exception (11 Nov 2026): its 23,289 verse records are
**not in the JS bundle**. They ship as 73 bundled asset parts generated from the kāṇḍa masters,
and `loadValmikiRamayanChapter()` reads and caches a kāṇḍa asynchronously; the reader screen is
a loader wrapping the unchanged reader, with a loading and a retry state (design.md §53). The Home,
Daily Bhakti, and search paths use the 28-row `daily-selection.json` projection so they do not
parse the complete epic during startup; the platform bundle still carries every kāṇḍa offline.

## Details

**Per-screen anatomy** (canonical: `GitaReaderScreen.tsx`, `ShivaStrotamReaderScreen.tsx`):
- `useSafeChapter(route.params.chapter, getXChapter, navigation, 'XChapters')` resolves the
  chapter; on an out-of-range chapter it returns `null` and redirects to the chapter list
  (`_useSafeChapter.ts`) instead of crashing in the data accessor.
- A horizontal `FlatList` renders one `<Section>VersePage` per verse. Several stotram readers
  reuse `ShivaStrotamVersePage` (Durga/Ganesh/Saraswati/Vishnu) — allowed only because their
  verse shapes match (see RULEBOOK §3 *Type safety on verse pages*; PR #31 Balkand crash origin).
- Current page tracked via `onViewableItemsChanged` (60% threshold) + `handleScroll`.
- The toggle row hosts `LanguageToggle` **and** (since #87) an `AddToRoutineButton` — every
  reader has one; chaptered readers pass the current `chapter` (see [[routine]]).
  The nine stotram readers also pin a `StartJapaButton` (`जप` pill) to the row's **left** edge
  (`japaSlot`, absolute left 16), passing `currentIndex` so the counter opens on the shloka on
  screen (see [[japam]]).
- The top bar is `ReaderHeader` (`variant="reader"`; chapters/index screens pass
  `variant="index"` for the larger 22/20 title). Screens pass `title` / `onBack` / `right` and
  never geometry — RULEBOOK §3 makes a hand-rolled `topBar` block a hard reject.
- **Read aloud** (every reader since 2026-09-04; July 2026 v1 was Gita + Chalisa only): the
  screen calls `useReaderReadAloud({sourceId, data, offset, verseCount, currentIndex, listRef})` —
  every argument already exists in every reader — **before** any null-chapter early return, and
  renders `ReadAloudButton` inside `styles.readAloudSlot` on the toggle row (absolute, right 16),
  not in the header. The hook builds the controller session (`chunksFor` returns `null` for a
  transition sentinel, so speech stops at a chapter boundary rather than crossing it), owns the
  swipe-vs-auto-advance latch, and stops on unmount. Japam is the only text surface without it.
  See [[audio]].

**Auto-slide / स्वतः (Oct 2026, design.md §85).** Every paged surface can turn its own pages.
Readers call `useReaderPlayback(args)` (`_useAutoSlide.ts`) in place of `useReaderReadAloud(args)` —
same args, returns `{ readAloud, autoSlide }`, and keeps the two hands-free modes mutually exclusive.
Kids Stories and the comic call `useAutoSlide` directly with their own `pageChars`/`goToPage`.
Pages hold for their text length (`autoSlideDurationMs`), not a fixed interval, at four paces
(slow 1.6 · normal 1 · fast 0.6 · very fast 0.3 — Nov 2026; very fast is half of fast and the meter
has four bars). Pace persists in
the `autoSlideStore` module store (no provider — launch graph untouched), which also carries the
3 s hand-off that keeps a slideshow playing across a chapter `navigation.replace`. Long pages scroll
to the bottom in 70%-of-a-screen steps (each holding for its share of the page time by height)
before turning; this needs `CellRendererComponent={autoSlide.Cell}` on the pager and
`AutoSlideScrollView` in the page component (a context tells it its list index). Touch pauses,
release resumes after 2 s. Keep-awake while
playing; stops on background and is hidden under a screen reader. `expo-keep-awake` is globally
stubbed in `jest.setup.js` because every reader now reaches it.

**Chapter auto-advance (the cross-subsection navigation contract).** A reader whose text has
> 1 subsection must let the user swipe across chapter/kāṇḍa boundaries. The mechanism:
1. Build the `FlatList` `data` as `[prevCard?] + chapter.verses + [nextCard?]` — a
   `PrevChapterCard` (`__type: 'prev-transition'`) prepended unless first chapter, a
   `NextChapterCard` (`__type: 'transition'`) appended unless last chapter. Titles come from
   `<section>ChaptersManifest`.
2. `onViewableItemsChanged` detects a transition item and, guarded by `hasNavigatedRef`, fires
   `navigation.replace(<thisRoute>, { chapter })` after a 400ms haptic-tapped delay. The prev
   case lands on the previous chapter's last verse via `initialIndex: prevVerseCount - 1`.
3. The prepended prev card shifts indices by one → an `offset = isFirstChapter ? 0 : 1` is
   carried through `initialScrollIndex`, `handleScroll`, and the viewable-index math.

**Who has it:** Gita (18), Sundarkand (16), Shiva Strotam (4), Durga (3), Ganesh (3),
Saraswati (3), Vishnu Sahasranama (4) — the last four added 2026-06-09 — and, as of 2026-07-31,
Valmiki Ramayan (7 kāṇḍas). Ramcharitmanas now supports all 109 parts across 7 kāṇḍas.
Single-chapter texts (Hanuman Ashtak and Ram Stuti) render verses only; they need no transition because
there is no next subsection yet.

**Prose readers on the katha shell.** `VratKathaReaderScreen` + `KathaSectionPage` is the house
shape for long prose; `PitruParichayReaderScreen` (Sept 2026) reuses it component for component
for the पितृ पक्ष परिचय lessons — `KathaSectionPage` gained `pillHi`/`pillEn` so its pill can read
`परिचय · n/m` instead of `प्रसंग`. Its closing `NextChapterCard` leaves for another screen
(`popTo('PitruPakshaOverview')`), so it is in the read-aloud table but not the auto-advance one.
See [[pitru-shiksha]].

**Prose artwork and delivery (Oct 2026).** The user approved Option 2 on 9 October:
`KathaSectionPage` uses `ProseReadingCard` as a continuous parchment folio with headings above
themed art, a gold divider and unrestricted prose. All sections now use a compact 2:1 banner
up to 360pt wide and 180pt tall. Daan/Pitru teaching-kathas share the folio while retaining
teaching, sources and reader hand-offs. Katha/Pitru introduction dots sit below the prose viewport;
the tab-hosted introduction no longer duplicates its bottom safe-area inset.
`kathaBackgrounds.ts` selects thematic deity art. The shared loader immediately paints 3 KB
bundled paper; prose plates use an existing neutral manuscript icon until remote art decodes.
R2 artwork persists by content hash without expiry or revalidation. See [[integrations/reading-artwork]].
The Oct 10 rollout extracts `ReadingArtwork` for the same painting/divider across seven canonical
verse layouts (21 reader screens), Daily Verse, Daan landing/journey, Pitru education and Vidhi
preparation/first conduct step. Verse paintings move above the text onto neutral paper while their
curated source/verse/kāṇḍa mappings stay intact. `ReadingBanner` replaced the rejected tall
natural-height proposal with a short rectangle. The user also rejected its focal-crop proposal
because paintings are clipped. Newly composed complete 2:1 paintings now replace those crops.
The user specified the Krishna kids-story rendering and separate Reader
illustrations category; the four detailed painting drafts are superseded. New descriptors,
aliases, manifest and R2 prefix distinguish standalone 2:1 banners from reading backgrounds.
`CachedArtwork` shares the existing deferred loader/lifetime cache with the background wrapper.
Only approved published manifest entries activate banner replacements; background selections
are independent. The user accepted all 43 detailed Style 3 illustrations for 44 slots, requested
gadas in the ocean-crossing and Rama–Hanuman scenes, and authorized integration. Both
corrections are selected. The complete gallery, approval and public hash verification are in
`docs/evaluations/reading-visuals-2026-10-11/style3-full-set/`. All files are 960×480 and total
4.45 MiB (61–132 KiB each). All 43 are published to R2 and active in the illustration manifest.
Background sources, manifest and the shared cache are unchanged. Eight focused suites/205
tests and TypeScript pass; production iOS/Android exports include none of the new banners.
These checks do not establish native transport or physical-device performance.
Dedicated illustrations use `contain` throughout the mapped slots. Manifest dimensions reserve
geometry without a size probe or layout callback. The frame never waits for downloads or
changes height on decode. Theerth shares it. Standalone Durga/Daan Katha framing, Katha
endpoints and controlled-cache relaunch are verified. The October 11 isolated-simulator
follow-up also verifies native CDN delivery, download-once/restart/offline reuse after repairing
missing corporate CA trust; see [[integrations/reading-artwork]]. The full reader matrix and
physical performance remain open. Later Vidhi
steps show the divider without repeating art. Semantic guide art follows declared deities and
personal-tithi guides remain neutral. Individual reader paging/scroll logic is still separate.
Daily Bhakti now uses the separate offline Design 2 `DevotionalFrame` for both its screen
and single-image export (`design.md` §39.9). It uses the separate `devotional-share` R2 category
and persistent artwork cache; the Home icon registry and reader-illustration manifest remain separate. `versePool.ts` exposes 2,387 candidates; 59 lazy flat sources add
1,014 verses without moving the existing pool indices. `devotionalShareArt.ts` selects nine
original deity plates, eighteen complete 1080×1456 portrait masters, or the neutral prayer fallback.
The new paintings cover all 330 previously neutral additions, with distinct Gayatri,
Khatu Shyam and Devi forms. After the user rejected rectangular banner reuse, the subjects
were repainted as complete cards with a continuous parchment fade, brand plaque, border
and footer. All slices now use each subject’s own master. The complete 28-source set is
8.54MiB under the 9MiB delivery contract after full-resolution perceptual compression of the nine older portraits. Lossless authoring masters remain pinned in Git; the eighteen newer subjects and neutral prayer are unchanged. All paintings are served from R2 and
excluded from the bundled asset graph. Paper/text stay usable during first fetch or failure;
a cached master works offline and sharing waits for successful native decode.
All scripture and meanings remain native, unrestricted text. The Bhakti tab uses a literal `getComponent` loader, keeping its expanded screen off Home’s
static launch graph. Share waits for every image section and the final measured layout; long readings grow instead of splitting.
See [[integrations/reading-artwork]] for the separate reader CDN pipeline.
`ProseParagraph` preserves complete source strings while giving iOS Fabric one extra point of
drawing height after natural layout, avoiding observed Kannada final-line clipping. Measurement
resets on source/font/window changes; Android uses natural layout without the extra callback.
It also protects verse meanings, Gita commentary and Sanskar instruction prose.

**Multi-instance readers** (`ChalisaReaderScreen`, `AartiReaderScreen`, `AshtakamReaderScreen`,
`SanskarReaderScreen`) dispatch on a `route.params` discriminator through a registry — they do
not import one section's data at the top of the file (RULEBOOK §3). For Ashtakam, the total
registry in `data/ashtakam/index.ts` is the source of truth; the matching `data/texts.ts` row
makes an active entry discoverable through category, deity, search, routine, progress, and
purpose surfaces. Rudrashtakam is the current reference addition: 8 hymn verses plus its
phalashruti, represented as 9 reader pages without creating a new deity or category.

The Aarti collection has twenty-two payloads; its category also lists the `ram-aarti` alias to
Ram Stuti. `aarti/ids.ts` is append-only because a legacy `aarti-N` progress/bookmark id
persists its position. `shani-aarti` is index 11, a five-stanza reading tagged `shani`; its
source JSON records the line-by-line HinduNidhi/SanskritDocuments collation and spelling
variants. `dattatreya-aarti` is index 12, Sant Eknath's Marathi text with four stanzas and
one refrain; its `language` and title mark the source language. The Drik Panchang candidate
returned HTTP 403 during that authoring pass.

**Aarti and japa content additions:** an aarti requires a complete JSON record in
`data/aarti/`, an appended payload in `data/aarti/index.ts` and stable id in `data/aarti/ids.ts`
(legacy `aarti-N` ids are position-based), a separate discoverable `data/texts.ts` row, and a semantic
`data/backgrounds.ts` mapping. Japa records in `data/japam/japam.json` become library entries
automatically, but a newly sourced mantra needs per-record source metadata rolled up into
the file's top-level source URL list; the data correctness suite enforces that. The japa
counter works without a recording and shows the audio-unavailable state, so a source-verified
silent mantra does not need a newly licensed audio file. If audio is later attached, its loop
needs a verified repetition count to keep the 108-bead counter accurate. The 2026-10-13
[title audit](../../docs/research/competitors/2026-10-13-aarti-japa-title-audit.md) records
composition-level deduplication and edition variants. The October 15 batch completes
all nine requested aartis: eight additions plus Shani reused from main. Ganga and
the eight other additions contribute 72 pages. Jay Adhya Shakti stays at index 10,
Shani at 11 and Dattatreya at 12; this PR appends nine IDs at positions 13–21.
Native/test evidence is kept in the integration review linked by the audit.

**Page counter and jump (19 Nov 2026, design.md §94, RULEBOOK §3 "Reader page counter").**
The `n / total` in every reader's `ReaderHeader` is the shared `ReaderPageCounter`,
a button that opens `PageJumpSheet` (the Gita verse sheet without the chapter
field). FlatList readers spread `useReaderJump({ listRef, offset, setCurrentIndex,
readAloud, autoSlide })` (`screens/_useReaderJump.ts`) onto it: opening stops both
hands-free modes, and the jump sets the index and calls `scrollToIndex` without
animation, adding the reader's `offset` where a previous-chapter card is prepended.
Sanatan, Kids Stories and the comic call their own page function from `onJump`;
the Gita passes `onPress` and keeps its chapter + verse sheet. The jump stays
inside the open chapter everywhere except the Gita. The accessibility label is the
literal counter ("3 / 12") and the action is the hint, because about 630 Maestro
assertions read the counter text. `components/__tests__/ReaderPageCounter.test.tsx`
carries a guard that scans every screen: any file styling its own
`typography.pageCounter`, or a `*ReaderScreen.tsx` without `<ReaderPageCounter`, fails.

**Tests:** `readerAutoAdvance.test.tsx` enforces the auto-advance contract for every
multi-chapter reader (transition injected at chapter 1's tail, prev-transition at chapter 2's
head, no trailing transition on the final chapter, and `navigation.replace` fires on the
transition page). `gitaAutoAdvance.test.tsx` covers the Gita swipe path Maestro can't drive
(velocity-scrolled, ~47 swipes). Each reader also has a chapter-1 smoke test (RULEBOOK §3
*Reader smoke test*).

**Doors keep the saved place (W1, 10 Dec 2026; design.md §40).** A reader's mount effect saves the page it opens on, so any door that pushes a reader at page 1 overwrites a saved place. Every whole-text door now goes through one path: `useLibraryEntryNavigation` (listings, Search section hits, Pustakalay rows) or `useEntryDoor` (Home featured tiles and the आज के लिए row — same contract, but it `require()`s `EntryResumeSheet` only when a sheet is due, keeping the sheet and coverage store off Home's launch graph). Both show the resume sheet when `getProgress(id).verseIndex > 0`. At the last page of the last subsection (`isFinishedPosition`) the sheet leads with Read again, which opens page 1 of the first subsection and clears nothing. Still opening at page 1 without the sheet: `DeityDayLinks`, `DarshanPlayerScreen` readings, `TheerthDetailScreen`, `SaptashatiCoreScreen`, `BhajanListScreen`, the Japmala banner fallback and the Jyotish/Panchang reading hand-offs built on `buildEntryStartTarget`. Regression: `components/__tests__/entryDoorProgress.test.tsx`.

**Saved reading position recovery (design.md §40).** If the initial read and both automatic retries fail, the shared chapter lists and the Gita/Bhāgavatam reader offer Retry. Each tap rechecks the whole map once. A successful check keeps the current page and the original stored bytes. The next page change can save, and the book card can offer its usual resume sheet. A map containing an invalid entry keeps saving paused. See the [rendered examples and reproduction](../../docs/engineering/evidence/reading-position-retry/README.md).

**Read coverage (Oct 2026, design.md §84).** Separate from the saved *position*
(`ReadingProgressContext`, one cursor per subsection that Start Over rewinds), coverage records
WHICH verse-pages were read: `@vedansh/read-coverage` = `{ v:1, read: { '<sourceId>::<chapter>':
[[from,to],…] }, paath, paathAt }` (flat texts use chapter 1). Rules are pure in
`data/readCoverage.ts`; the store is a module store in `utils/readCoverageStore.ts`
(`useSyncExternalStore`, `useReadCoverage()`), **not** an App provider — it hydrates on first
use, so it adds nothing to the launch graph. Every reader calls
`useReadDwell(sourceId, chapter, currentIndex)` beside its `setProgress` effect: a page counts as
read after 3 s on screen, recorded when the page is left (page change, unmount, background) —
no timers: an earlier setTimeout version fired after Jest tore reader tests down and crashed the
`--runInBand` shard. When every page of a text
is read its `paath` (full readings) goes up and its marks clear. First launch seeds from the
saved positions (everything up to each saved verse; a text seeded complete becomes one पाठ).
Surfaces: `LibraryCardProgress` under library cards (bar `NN% · C.V` for multi-subsection texts,
`✓ N पाठ` chip for single texts), `GitaChapterCard` inside `<GranthProgressScope sourceId>` on the
regular chapter screens, `GranthChapterListing` on the four illustrated indexes (coverage bars, completion check and reset), and
`useResumeSheetCoverage` → ResumeReadingSheet (coverage line, Next unread, All chapters, "read
marks stay" under Start Over). Reset (long-press a library/chapter card, or the summary link) →
`ProgressResetDialog` → clears marks only (never पाठ, never the position) → inline 6 s undo.
`readerReadDwell.test.ts` fails if any `setProgress` screen lacks the hook.

The four regional resume sheets translate the prompt, saved place, next
unread position and actions, including a finished reading. The English line
under the prompt remains. The Hindi and English sheets keep bilingual
actions. The sheet scrolls at large text sizes. Library and chapter cards
announce progress, reset and undo in the regional language while keeping
their existing navigation labels.

## Garud Puran source research (not integrated)

As of 2026-10-01, `docs/content/garud-puran/README.md` inventories the separate
research collection under Git-ignored `tmp/garud-puran/`.
`scripts/gather-garud-puran.py` fetches and extracts it without touching the app.
SanskritDocuments/GRETIL share a source lineage, and both omit Achara 62; a
Wikisource candidate is kept separately. Hindi scans, a distinctly labelled
Hindi abridgement, and English OCR/scans are collected but not aligned to verses.
All research records remain ineligible for release. Read the inventory's edition,
OCR, numbering and rights gaps before implementing a reader; these files do not
mean Garud Puran is registered in the library or its bilingual content is verified.

Selection update verified 2026-10-12: the user requested a smaller collection of
important sections and stories. `docs/content/garud-puran/curated-selection.json`
now describes 12 Hindi research extracts (four stories) built by
`scripts/select-garud-puran.py` from the cached abridgement. Heading boundaries,
not contents-list page numbers, select the passages; those numbering systems
disagree. `tmp/garud-puran/garud-puran-selected-sources.zip` is the separate local
handoff. The proposed 3–5-minute bilingual readings are not authored yet. English
Saroddhara links are related-topic pointers, not aligned translations; there is no
measured popularity ranking, and every item remains ineligible for release.

## Dependencies

- [[overview]] — app stack and module map.
- `RULEBOOK.md` §3 — the reader design contract (shell, type safety, smoke test, **auto-advance**).
- `design.md` — reader shell visuals (paged FlatList, ornament divider, pager dots).
- Shared components: `ReaderHeader.tsx`, `NextChapterCard.tsx`, `PrevChapterCard.tsx`,
  `JumpToStartButton.tsx`, `LanguageToggle.tsx`, `BookmarkButton.tsx`, `ShareButton.tsx`.

## Gotchas

- **Two answers to `./corpusSource`, chosen at bundle time.** `corpusSource.ts` reads the asset parts; `corpusSource.inbundle.ts` requires the masters. Metro picks by app version (`mobile/corpusDelivery.js`, threshold 1.5.7) so an OTA to an older store build keeps the corpus in the bundle. TypeScript and Jest always see `corpusSource.ts`; `valmikiBundleDelivery.jest.test.ts` loads every kāṇḍa through the in-bundle source and compares it byte for byte with the asset one. Keep the two files' exports identical, never import the in-bundle one by name, and put shared behaviour (validation, meaning fallback, caching) in `index.ts`, not in a source.
- **The Valmiki masters must never be imported by app code (other than `corpusSource.inbundle.ts`), and the parts must be regenerated after any master edit.** `mobile/scripts/build-valmiki-assets.mjs` writes `assets/valmiki-ramayan/*.txt`, `parts.ts` and `sargaStarts.ts`; `valmikiAssets.test.ts` fails on an import of a master or on drift. One `import ch from './chapter-06.json'` puts 6.4 MB back into every OTA.
- **The Valmiki reader mounts only with its kāṇḍa in memory.** `ValmikiRamayanReaderScreen` is a loader; `LoadedReader` is the reader. Do not merge them back: `currentIndex` is initialised from the opening verse, and a reader mounted before its verses exist would report verse 1 as the resume position.
- **Auto-slide's hand-off is renewed across the Valmiki load.** The 3 s hand-off (`autoSlideStore.HANDOFF_MS`) is claimed by `useReaderPlayback`, which lives in `LoadedReader` and so mounts only after the kāṇḍa is in memory. `useAutoSlideCarriedAcrossLoad` (in `ValmikiRamayanReaderScreen.tsx`) notes a hand-off that is live when the screen opens on an unloaded kāṇḍa and calls `renewAutoSlideHandoff` in a layout effect when the text is ready — before the playback hook's passive effect claims it. Without it the slideshow stops silently at a kāṇḍa boundary whenever the load outlasts 3 s (found in the post-merge review, 11 Nov 2026). A lapsed hand-off is never revived; a failed load drops it. Any other reader that becomes asynchronous needs the same treatment.
- **Tests read the real parts.** `jest/textAssetTransformer.js` turns a part's asset handle into its path and `jest.setup.js` replaces `partReader` with a file read, so `loadValmikiRamayanChapter` works in Jest. Load the kāṇḍa in `beforeAll` when a test needs the reader on its synchronous path.

- **Auto-slide's `goToPage` must set the index itself where the pager tracks position via
  `onMomentumScrollEnd`** (Kids Stories, comic): a programmatic `scrollToIndex` never fires it on
  iOS, so the slideshow would stall on page 1. Readers tracking `onScroll`/viewability are fine.
- **Coverage page counts follow the reader, not the library row.** Flat texts are sized from the
  verse pool's page count (the reader's own payload), chaptered texts from their manifests. The
  two can disagree — `om-jai-shiv-omkara`'s row says 9 but its reader swipes 12 pages — and
  completion must follow the pages. A new chaptered text needs its manifest added to
  `chapteredManifests()` in `data/readCoverage.ts` (`readCoverage.test.ts` pins every library
  text with a `verseCount` has a shape).
- **Card a11y labels are deliberately unchanged by coverage** (Maestro matches on them);
  coverage rides on `accessibilityValue`, and reset/undo on `accessibilityActions`. The chapters
  summary is its own a11y element (`granth-progress-summary`) so its reset link stays reachable.
- **The launch graph had ~235 bytes of headroom on 2026-10-21** — an App-level coverage provider
  failed `launchGraph.test.ts`, hence the lazy module store. Also note the walker's
  `STATIC_IMPORT` regex is single-line: a multi-line `import { … } from` is not counted.

- **The reader *body* still has no shared shell** — each reader's paging logic is copy-pasted, so
  a new feature (like auto-advance) must be hand-applied to every multi-chapter reader. This is
  exactly how the 4 stotram readers drifted: they were scaffolded without the transition logic and
  silently dead-ended at the last page of each chapter. `readerAutoAdvance.test.tsx` is the guard;
  add new chaptered readers to its table. The **top bar** is no longer in this category — it was
  extracted to `ReaderHeader.tsx` in July 2026 after the ~32 copies had drifted into two gutters,
  three bottom paddings, two back-button sizes and an off-token title size.
- **`ReaderHeader`'s back label is deliberately English and un-localized** (`"Back"`). The Maestro
  flows tap that string literally (`deity-browse-smoke`, `vrat-catalog-smoke`) and the default
  reading language is `hi`, so localizing it breaks e2e. Override it only to name a destination
  ("Back to chapters").
- **`onViewableItemsChanged` is `useRef(fn).current`** — it captures `offset`/`navigation` from
  the first render. Safe here because `chapter` (hence `offset`) is fixed per screen instance.
- **`ValmikiRamayanVersePage.tsx` is a one-line re-export of `SundarkandVersePage`** — its verse
  type is a superset of the `lines`/`linesEn` archetype. RULEBOOK §2 row 4 requires the explicit
  re-export file rather than the reader importing another section's page, so the coupling is
  visible and a future shape change breaks at the re-export instead of on first paint (the PR #31
  Balkand crash). The reader also carries `stanza = kāṇḍa`, which is what `getReaderBackground`
  keys the per-kāṇḍa sketch off.
- **Ramcharitmanas** — transitions follow global part order, including between kands.
  A blur, unmount or return to the verse cancels a pending transition.
- **`navigation.replace`, not `push`** — chapters swap in place; the back button returns to the
  chapter list, not the previous chapter.
- **A reader missing read-aloud is invisible at runtime.** `useReadAloud()` is a lenient hook whose
  default renders no control, which is what keeps every reader's own smoke suite green without a
  provider. So "the pill isn't showing" is indistinguishable from "the provider isn't wired" or
  "this reader was scaffolded without the hook" (exactly how 19 readers sat without TTS for two
  months after v1). `src/screens/__tests__/readerReadAloud.test.tsx` tables all 21 readers and
  presses the pill on each; a new reader must be added to it (same rule as
  `readerAutoAdvance.test.tsx`). See [[audio]] for the platform traps.

### Garud Puran selected readings (2026-10-12)

The user subsequently authorised bilingual preparation, source verification, integration and artwork preview. `mobile/src/data/garud-puran/` now holds twelve editorial selections / 28 prose pages, using a manifest plus per-reading lazy loaders. It is a selected explanation format (RULEBOOK §31, design §81), not the complete acquired corpus or an invented Sanskrit translation. SanskritDocuments/GRETIL form one source family; the Gita Press Hindi abridgement forms the second. Detailed references, hashes and edition notes are in `docs/content/garud-puran/selected-readings-review.json`.

`GarudPuranChapters` groups teachings/stories/traditions using the existing chapter cards with optional art thumbnails. `GarudPuranReader` reuses the Gita navigation/progress/bookmark/share/routine/narration shell with `GarudPuranPage` for prose and source disclosure. Compatibility fields `verses`/`verseIndex` identify prose pages; labels are readings/pages. Search and routine manifests route through the ordinary chaptered-source maps. Nine static bundled 2:1 WebP paintings add about 1.30 MB plus 3 KB of paper texture; no R2 dependency. `scripts/preview-garud-puran.py` regenerates the bilingual HTML content/art gallery. The earlier research collection's release-ineligible status is unchanged.

User review corrected the initial portrait layout against current-main PR #449 (after the older checkout base). Garud uses its landscape paintings at max 360×180pt, approved screen-level paper, a Phosphor leaf divider and separate page dots; continuation pages have no image slot. `ProseParagraph` and Phosphor typings were copied from current main. Current preview evidence is `docs/content/garud-puran/design-review/`; earlier portrait screenshots are historical.

### Garud Puran final Style 3 integration (2026-10-12)

After user approval, nine exact Style 3 WebPs (1,433,814 bytes total) were bundled locally; the approval and hashes are pinned in `docs/content/garud-puran/artwork/manifest.json`. Current-main `ReadingArtwork` and `BackgroundLayer(readingParchment)` provide the common banner/divider/paper treatment. `HomeStackNavigator` registers both routes lazily, the generated route graph warms the reader from the index, and search yields per reading. Prose sharing carries source context without truncating the explanation; saved progress is labelled Reading / Page. See `docs/content/garud-puran/INTEGRATION.md` for final verification. **Since 16 Oct the nine paintings ship from R2**, not the bundle: they are `reading-backgrounds` entries `garud-puran--<artId>` (folder added to `prepare-reading-backgrounds.mjs`), `garudPuranImages` holds `RemoteBackground` descriptors, and `ListingThumbImage` crops R2 art from manifest dimensions. See [[integrations/reading-artwork]].


### Screen-clipping corrections (5 November 2026)

ReaderHeader now measures trailing actions, balances the back column from their actual width (minimum 48dp), and preserves complete wrapping titles. Explicit side minima, custom Back labels and mastheads remain supported. Browser regression evidence and pending native checks are recorded in `docs/reviews/2026-11-05-screen-clipping.md`.

## Selected Kabir and Rahim dohas (5 November 2026)

`data/doha/index.ts` adds two lazily loaded four-couplet selections to the existing flat reader registry. Their public category is Granth; the internal `StutiReader` route is reused for its typed verse shell, not to label the poets as deities or the poems as stotrams. Per-couplet provenance keeps chosen editions and variants distinct. New library rows use generated counts and neutral manuscript artwork; no new artwork object, route or provider is required.

The registry-derived category, full-text search, bookmark and resume routes retain each collection's identity and exact verse index. `versePoolFlat` appends both collections, preserving older Daily Bhakti offsets and serving saved/daily/routine lookups. Hindi/English are editorial; Gujarati/Kannada follow existing re-scripting. No source URL reaches the UI. Focused script/content/pool checks are separate from pending native language/size/lifecycle/export checks. See design.md §88, RULEBOOK §33 and `docs/reviews/bhakti-dohe.md` for scope and acceptance.


**Doha curation scope — 6 November 2026.** Only bhakti or constructive Suvichar qualifies, regardless of poet. Each authored verse now has a unique, nonempty `themes` array (`bhakti`/`suvichar`) and `themeReasonHi`; `doha/curation.ts` and registry-wide data tests check this contract. The list subtitles name both themes. Eligibility metadata never substitutes for source collation, and no runtime filtering may shift saved positions. The 60-item chat shortlist is research material, not an active corpus expansion. Existing eight payload verses/counts and all routes remain stable.


### Daily Bhakti and Suvichar eligibility — 6 November 2026

The eight verified canonical dohas participate in Daily Bhakti and Suvichar. Daily Bhakti retains the appended flat-source segments, complete verses/meanings and neutral prayer sharing artwork. Suvichar projects the same reader payloads through `data/doha/suvichar.ts`: six subject-neutral dohas suit all eighteen deity choices; the Hari doha is limited to the nine explicit Vishnu/Ram/Krishna choices, and the Ram-sharan doha to Rama/Ram Darbar. New poems require explicit artwork eligibility before exposure. No text, source or stable reader index is rewritten.

Daily/weekday Suvichar cards rotate eligible originals followed by eligible dohas. Browse and Another thought order specific originals, general originals, eligible dohas, then existing referenced meanings. The unchanged 84 originals and 621 referenced messages remain available; the full catalogue now has 713 messages. Stable `DH-<canonical-verse-id>` IDs persist in preferences and favorites. Full Hindi and pronunciation-based English romanization are projected, with Gujarati/Kannada using the existing Hindi re-scripting policy. Poet and original-doha/romanization credit appears through the existing source label and share caption; edits remove attribution. Do not label these poems as Vedansh originals or as words spoken by the depicted deity. The 60-item research shortlist remains unintegrated.

Validation: five focused Node integration tests execute the production pool, content, localization, templates and preference parsers; all pass using Node 24 TypeScript stripping with temporary module-resolution hooks. The committed test joins `npm run test:data`. Existing Suvichar Jest rotation assertions now include eligible dohas; native Maestro browsing/edit coverage is authored. Full npm/typecheck/Jest and native iOS/Android four-script, Standard/Large, compact/system-text, capture and sharing acceptance remain pending for this revision. Earlier CI evidence identifies three inherited QuietCompanion onboarding failures also present on main (run 42057469290); no claim that this revision's CI is green. No merge, build or release performed.


## Gita verse picker — Proposal 06

`GitaVerseJumpSheet` is mounted only while choosing. It reads chapter counts/titles from the manifest and accepts four numeral scripts. `GitaReaderScreen` stops playback, suppresses pager callbacks and suspends dwell until dismissal. Only Open loads the selected chapter and resolves the real verse number. Route replacement preserves the calling stack and mounts a new reader directly at the target, so no skipped page receives progress/coverage. Cancel does not write position; the original verse may still receive legitimate dwell credit accrued before opening. Existing transition timers are cancelled on unmount. No other reader or routine completion contract changes.

Evidence and native acceptance limitations: `docs/reviews/2026-11-13-gita-verse-navigation.md`.

## Verse presentation parity — 16 November 2026

`utils/versePresentation.ts` removes a closing numeric citation only if the visible
label already supplies exactly that reference. `verseLinesByLang` takes an optional
label for Gita/Gita Saar, numbered verse pages and share cards, before re-scripting.
Daily Bhakti and devotional sharing use the same presentation. Canonical text,
bookmarks, read-aloud source data and verse IDs remain unchanged. `DevotionalVerseBody`
keeps charan rows at compact/large text sizes, allowing each row to wrap and the
paper to grow; no layout event or timeout merges rows into a flowing paragraph.

**All Granth, December 2026.** Sundarkand's page did not pass its label, so
`चौपाई २१·५` sat over a verse ending `॥5॥`; it now does, and the Mānas/Vālmīki
re-exports inherit it. `granthVerseParity.test.ts` (in `test:data`) walks every
verse of every active Granth through the label its page passes and fails on a
repeated number, a number in the romanization or at the end of a meaning, or a
`भावार्थ:-` hyphen; a new Granth without a `READERS` row fails it.
`granthVerseNumberOnce.test.tsx` renders the Gita and Mānas pages in four
languages. Vālmīki's leading `—`/`–` is the Gita Press continuation mark (a
sentence carried over from the previous verse) and is deliberately kept.

B1 Satyanarayan Aarti (17 Nov 2026) appends index 22 with nine pages from the complete dated 1930 edition. Puja instructions and ref now select this aarti; previous positions are preserved. Existing Vishnu artwork is reused. Source variants and native-pending acceptance: `docs/evaluations/b1-satyanarayan-aarti/review.md`.


## Complete Saptashati reading collection (PR #702)

`SaptashatiCoreScreen` uses the existing collection route and LibraryCard/ReaderHeader surfaces. It opens three preliminary readings (full Devi Kavacham, Argala, Kilak) followed by all thirteen chapter-specific Stuti sources. `data/saptashatiCore.ts` declares counts totaling 700 traditional numbered units; these include speaker announcements and short salutation units, not only full metrical verses. Ritual procedure is not bundled. Each chapter is a separate stable source, so returning to the collection selects the next chapter; this does not introduce automatic cross-source chapter advance.

`getStuti` requires each chapter payload lazily. Catalog/search, static generated counts, artwork/backgrounds, discovery and verse-to-japa are integrated. New Daily Bhakti entries append to `versePoolFlat.ts`, preserving prior pool offsets. Chapter 1's IDs remain unchanged, as do saved references to the hidden old mixed Durga Kavach selection. Full source collation, original Hindi/English meaning decisions and exact exclusions are recorded in `docs/evaluations/remaining-content/saptashati-completion-sources.md`. Gujarati/Kannada retain the existing script/fallback policy. Browser component evidence and automated tests are distinct from still-pending native lifecycle, sharing, accessibility and performance acceptance. This section describes the PR implementation, not a merged release.

Reader bookmark actions require a successful read of the complete local collection. Home’s Categories shortcut, Settings → Wishlist and the save toast share that collection. The toast follows a successful new write and only appears on its originating route. An unreadable list offers Retry. A verified empty list offers Browse library.

## Gopal Stotram

`gopala-stotram` is the 17-verse Nārada Pañcarātra hymn beginning नवीननीरदश्यामं, including both phalashruti verses. The lazy payload in `data/stuti/gopala-stotram.json` records the collation and supplies original meanings in Hindi, English, Gujarati and Kannada. The shared Stuti reader opens from Stotram, the Krishna deity list, search and saved readings. Verse japa and Daily Bhakti use the same stable source ID. Krishna artwork comes from the existing reader, share and widget registries.

### Katha Vachan

The regional Maestro flow captures the complete quotation and its link before
centring the link to open Gita 2.7. On iOS the reader ends above the fixed
tabs. A link reported above the tabs can still have its centre outside the
scroll view. Check the actual destination, then the bookmark on re-entry.

Pustakalay → Katha Vachan opens with a Bhagavat Katha Saptah shortcut for the
36 stories in seven sittings, followed by the 93 kathas in 19 chapters.
Saptah retains its own saved positions and Continue action.
The catalog loads the chapter manifest. Entering a chapter loads its two to six
stories from bundled JSON. Each story is one horizontally paged, vertically
scrollable unit. The counter opens its chapter's story titles. Progress,
bookmarks and search resolve the same one-based chapter and zero-based story
index. Keep existing positions stable when extending the manuscript.

Narration, the 22 original recitations, and the 93 passage references are readable
offline. A linked verse opens from the citation directly under the quotation. Katha Vachan, Bhagavat Saptah and Gita Saar story citations use the same CitationVisit scope as Daily Bhakti. The visited scripture keeps its chapter checkpoints, Resume timestamp and read coverage through reader replacements and Back.
Other related readings are named by passage. Back returns to the story.
Editorial references stay private. Gujarati, Kannada, Marathi and Telugu
use the corresponding story text, reference note and voice. The Hindi and
English interfaces use the original Hindi story and Hindi voice. Each
quotation retains its manuscript position and script. A silent start marks
only the requested voice language unavailable for this session. The visible
reader can retry on return from voice settings. Continue Reading uses the global Katha number. Both ends
of a chapter have the shared swipe card and a button when a neighbour exists.
Global search indexes each story's title, narration and reference in its own
resumable step after the containing chapter loads.

### Bhagavat Katha Saptah

Story citations resolve against the selected readings first and the full Sanskrit
edition next. The story still holds its full quotation and reference. Coverage and
the Katha Vachan inventory live in [the content parity record](../../docs/content-parity/bhagavat-saptah.md).

The regional edition resolves 14 day headings and short titles, 36 story
titles and 57 blocks of narration. Keep the 21 recitations interleaved in
their original positions. Both the reader and `readAloud/verseAdapter.ts`
resolve narration with `commentaryByLang` and shlokas with `verseLinesByLang`.
The [language review](../../docs/content-parity/regional-meanings.md) explains
how to rebuild the edition and check the resulting spoken script.

### Sanatan Parichay

Each of the 13 lessons has three pages. Resolve each complete source pair
before splitting paragraphs. Page two retains the illustration, caption and
scalable legend. The narration and share builder include its full explanation.
Keep variant rosters separate, and preserve original page indices for translated
search results. The reading estimate uses the active language at 150 words
per minute. The [sharing notes](share.md) cover series captions.

### Shared illustrated Granth index

Gita and Sundarkand supply flat chapter arrays. Bhāgavatam and Valmiki Ramayan
supply group descriptors. Only the selected group builds its rows. Valmiki
uses the 648 short editorial labels in `data/valmiki-ramayan/listing.ts`, paired
in order with `sargaStarts.ts`. Each tap resolves a kāṇḍa plus an absolute
zero-based offset. No new progress or bookmark keys are created. A previously
saved offset must belong to that sarga before it can resume there. The existing
asynchronous loader owns the actual text and retry state. The read store clips
ranges on sarga reset and preserves adjacent marks and the existing undo flow.

The shared art registry pairs bundled miniatures with optional published scenes
through the app’s existing cache. Some chapters still use general manuscript or
recurring character paintings. These remain a §3 artwork gap. Review individual
scenes and the Hindi and English topic labels against the bundled edition before
release. Use `granth-smoke.yaml` for both group pickers and the Gita and wishlist
flows for flat indexes.

### Śrīmad Bhāgavatam

Pustakalay → Śrīmad Bhāgavatam opens directly on the first skandha’s
virtualized chapter list. The skandha picker switches among all 12 lists.
A separate control opens the six readings with meanings and returns to the
chosen skandha. These readings keep their existing chapter IDs and destinations.
The screen joins the editorial labels in `data/bhagavatam/listing.ts` by canonical
skandha and chapter. Navigation and progress still use the stored chapter ID.
The 335 Sanskrit chapters load individually from the bundle and use the same
reader, bookmark, resume, routine and read-coverage paths. Back returns to the
active listing, and swiping continues to the next canonical chapter, including
across skandhas. The counter's chapter choices are scoped to the current skandha.
Exact verse searches resolve from the manifest on demand. Daily Bhakti and
ordinary text search continue to use the curated readings.
See [source and review notes](../../docs/content-parity/bhagavatam-edition.md).

## Pustakalay Granth shelf (9 December 2026)

`ReadingLibraryScreen` renders visible Granths from `texts.ts` directly on the landing page
and in its search results. The shelf reuses the `CategoryCard` launcher grid and the
wide `granth-tile-*` covers at the shared 72pt launcher height (`components/launcherTile.ts`),
level with the icon launchers below; the 1.9:1 covers fill the tile with `cover`, trimming their
sides. At two-column enlarged text `libraryTileHeight` grows every Pustakalay tile to the cover
proportion so no head or crown is cut. Home's featured readings use the same 72pt at
default text and Home's taller icon height at enlarged text. The search field is `SearchBarField`, an in-place filter in
a parchment row (`components/searchBar.ts`). Search results use the regular `LibraryCard` frame with one visible
title and a compact progress bar. `useLibraryEntryNavigation` shares the existing entry dispatch
and saved-position sheet with `CategoryListScreen`. The stable source IDs keep routine,
coverage and resume records attached to the same texts.

The grid aligns captions within each row and reflows to two columns at enlarged system text.
Katha Vachan and Saptah use short listing titles, counts and 92 pt full-height artwork.
The full titles stay in the readers. Full-height progress draws inside the existing
inset. Vrat, Saptah entry and Saptah resume use the regular 52 pt `ListCard` thumbnail.

The bundled `mobile/assets/library-thumbnails` registry owns crops for Granth source IDs,
Katha Vachan chapter numbers, and Bhagavat Saptah days. Its provenance file records the
source painting, exact crop and both hashes. These thumbnails paint independently of
[[integrations/reading-artwork|the reader's remote artwork]]. See design §96 for placement.

**14 December 2026, PR 854 review.** A dismissed Katha prompt preserves the former page. Restore combines passage visits by story ID. Custom reading languages are edited independently from the reader. Saved & notes → Collections creates a collection from an existing bookmark while keeping its private note. See the regression tests under mobile/src/backup and the reading-options-and-backup Maestro journey.

## Lalita Sahasranama (PR #818, 11 December 2026)

`lalita-sahasranama` is a `stotram` entry in `texts.ts` under the `parvati` deity, opened in the shared Stuti reader from the Pustakalay Hymns shelf and the Parvati listing. The data is `mobile/src/data/stuti/lalita-sahasranama.json`: 182 full verses and the final half-verse occupy **183 stable positions** (`lalitaSahasranamaTotal` in `verseCounts.ts`), each with original Hindi and English meanings. It reuses the hymn-scroll background, and `searchAliases` accept the Lalitha Sahasranamam spellings. Both Sahasranama cards show only the name count in the selected script. The preliminary rites and the separate phalaśruti are outside this reading. The 1,000-name index and manuscript variants are recorded in [the content-parity folder](../../docs/content-parity/lalita-sahasranama/README.md).

**Gotcha:** the 183 positions are bookmark and resume ids. Re-splitting half-lines or adding the phalaśruti inside this reading would move saved positions.

## Search destinations (PR #858, 15 December 2026)

`mobile/src/data/searchTools.ts` adds a small directory of app destinations (today's practice, routines, Sankalp, Saved verses, My Vrat, Reminder centre, Japam alarms, Backup, Widgets, Pitru Smaran, Pitru Paksha) to Search. `SearchScreen` wraps results in `withTools(...)` and resolves a tapped `tool:<Route>` id with `searchDestination`. Each row carries labels in all six reading languages plus romanised aliases, and matching starts at two characters.

**Gotcha:** only existing, non-destructive destinations belong here. Never index personal entries, reminders, note text or saved searches, and leave the manuscript search snapshot unchanged.
