---
title: Sanatan Parichay
type: subsystem
sources: [mobile/src/data/sanatan-parichay/index.ts, mobile/src/data/sanatan-parichay/store.ts, mobile/src/data/sanatan-parichay/knowledge.ts, mobile/src/data/sanatan-parichay/content.json, mobile/src/screens/SanatanParichayScreen.tsx, mobile/src/screens/SanatanReaderScreen.tsx, mobile/src/components/sanatan/LessonPanels.tsx, mobile/src/components/PagerNavBar.tsx, mobile/src/components/ImageZoomViewer.tsx, mobile/src/components/ReaderPageCounter.tsx]
last_verified_date: 2026-12-16
confidence: high
status: current
---

## Summary

**14 December 2026.** SanatanParichayScreen shows real page completion, time estimates and saved state. Search aliases and suggestions use published topics. SanatanReaderScreen shares ReadingSizePickerSheet, toggles ReaderFocus while mounted and keeps per-page notes under `@vedansh/sanatan-note-v1/`. PageNote is separate from authored prose, audio and share payloads. SwastikaGuide presents one drawing step at a time. Forward turns update progress and resume atomically.

> **Gotcha / update (18 Nov 2026):** the figure page's visual is a **painted teaching
> plate** (R2, prefix `sanatan-learning`), not an SVG schematic. 13 concepts × {hi,en}
> = 26 webp; `lessonArtLang` maps hi+gu→hi plate, en+kn→en plate. `ExploreDiagram`
> now renders `LessonArt` (CachedArtwork) + one caption line; `TenDirectionsDiagram`
> and `ConceptFigures` were removed. Manifest `lessonArtManifest.json` is the R2
> upload allowlist (`.github/workflows/r2-upload.yml`, dry-run on PRs).

Thirteen approved editorial introductions form a question-led learning journey.
Each has three Hindi/English paragraphs, a topic-specific visual explanation,
one approved painted scene and internal review provenance. This is a native
subset of research PR #605, not the full 201-topic catalogue.

## Details

Home lazily mounts `SanatanHomeCard`; `SanatanParichay` is the hub only (the
collection overview and its `topicId` param were removed on 19 Nov 2026 — see the
last section). A card opens `SanatanReader` directly; Back returns to the hub with
its query and filter intact. `SanatanReader` validates IDs and page bounds. Global Search lazily adds
up to three deterministic matching lessons. All routes live in the Home stack.

The reader uses the shared header, progress, prose, read-aloud, auto-slide and
share components. Diagrams keep selected-source variants separate. Share uses
complete authored pages plus the lesson definitions, takeaway and visual rosters,
without bibliography or saved state.
The language helper derives Gujarati/Kannada script from Hindi prose.

`@vedansh/sanatan-learning-v1` is independent of existing bookmarks/progress.
The store validates IDs/pages, deduplicates records, hydrates before mutation,
serializes writes and preserves the last durable snapshot on failure. Opening
records resume only; forward turns record the previous page; Finish records the
final page and clears resume. Existing stores are not migrated or cleared.

`artwork.ts` maps thirteen 960×640 WebP exports. The same 3:2 scene serves every
collection thumbnail and banner. Home references only one image. Research references stay internal; there is no source action, modal or share appendix.

## Dependencies

[[subsystems/readers]], [[concepts/languages]], [[integrations/reading-artwork]]. See RULEBOOK §§11.16/32,
design.md §87 and `docs/content-parity/sanatan-parichay/native-verification.md`.

## Gotchas

Do not expose unfinished research seeds, turn bibliography into external links,
merge Dashavatara source variants, count opening as completion, or replace a
missing topic with another deity. Bundled painted gallery assets do not establish
device rendering or native share success. The PR remains draft until those gates
are executed. Detailed image-generation prompt files are excluded from GitHub;
the approved Site retains the masters.

Native acceptance flows (15 December 2026): `.maestro/_sanatan-reveal-row.yaml`
brings a hub or Home row into view for every Sanatan flow. Maestro only centres
a row once more than a tenth of it is on screen; a smaller sliver counts as
found, and iOS lists rows under the tab bar with their full frame. A tall row
(Kannada at the accessibility text size is taller than the list area) could
therefore be accepted while still under the tab bar, and the tap that followed
landed below the screen. The first pass now requires the row's top above
`tab-home`. Use the sub-flow only on screens that show the tab bar.

Language step (16 December 2026): `.maestro/_sanatan-language-size.yaml` opens
the Settings language sheet only when the row does not already name the wanted
language. In `LanguagePickerSheet`, English is both an option label and the
value shown on three rows; on iOS those values are separate elements, so a tap
on `English` with English already active folded a row, left the sheet open
over the Reading size row, and the size option was never found (`ios (enlarged)`,
English Large pass). Other flows that pick the active language again from that
sheet can stop the same way.

The same step scrolls the wanted option above `save-language` before tapping it.
At the accessibility text size the sheet shows three options per row and the
second row (Kannada, Marathi, Telugu) starts below the screen; Maestro tapped
that off-screen point, the sheet stayed open, and the Reading size tap that
followed landed on the English option (`ios (enlarged)`, Kannada Standard pass).
After choosing, the flow asserts that the Settings row reads
`Language, <name>`; the row's accessibility label uses the English language
name in every app language, so a lost or misplaced tap stops there instead of
capturing screenshots in the wrong language.


## Native image sizing regression — 6 November 2026

Bare Image aspectRatio retained the bundled 640pt intrinsic height. Home and all
Sanatan painting callers now use `FramedPainting`, following the existing Jyotish
frame pattern. Its View owns 3:2/81×54 layout; the absolute Image overrides both
dimensions to 100%. The production AST guard also found CatalogBackground's
absoluteFill-only Image; both percentages are now explicit there too.

RULEBOOK §11.17 requires geometry regression tests and actual device screenshots.
The native Yoga harness reproduces the old sizing error and verifies corrected
constraints across fractional widths/densities. This is layout-engine evidence,
not installed-screen visual QA. Do not mark device acceptance passed from it.


## Public research boundary — 6 November 2026

RULEBOOK §11.16 supersedes prior public-source-display descriptions above.
Research bibliographies, publisher/verification notes and source actions stay
internal; meaningful scripture identities, poet attribution and real related
in-app reading links remain. See `docs/reviews/2026-11-06-content-source-ui.md`
for the audited callers, preserved provenance and separate native acceptance.


## Swastika lesson expansion — 8 November 2026

`symbols` retains three pages and existing save/resume IDs. The authored lesson
now explains auspicious use, each purushartha, other interpretations and a
clockwise drawing exercise. `SwastikaGuide` supplies the second-page meaning
schematic and third-page cross → four bends → optional dots sequence. Captions
use shared script/reading tokens; narration and prose shares retain equivalent
full drawing instructions. No universal stroke/finger/dot requirement is claimed.
See `docs/content-parity/sanatan-parichay/swastika-guide.md` for source scope and
pending native/editorial acceptance. This expansion is not a catalogue expansion.


## Visual teaching — 8 November 2026

All 13 introductions now have answers, terms, takeaways and real onward reading
links. Search indexes taught terms/page headings and selects the matching page.
The ten-direction schematic includes the vertical axis, with all ten readable
native controls. Other diagrams distinguish temple spaces, literary forms,
dialogue turns, elements and an illustrative Panchang row. New Ganesha/Tulasi
teaching art is prepared but disabled until user upload and hash verification;
`lessonArtManifest.json` is intentionally empty. Existing collection art remains.
The publication script, source/export ledger and acceptance are in
`docs/content-parity/sanatan-parichay/visual-learning/`. No catalogue expansion or
full native Gujarati/Kannada translation is implied by this UI revision.


## Shared-component rebuild — 19 November 2026

The section no longer has a look of its own (RULEBOOK §32 "Shared-component
contract", design.md §87/§93/§94).

- **Hub.** `ListingCard` rows on the shared listing frame: eyebrow `परिचय N`
  (sequence only), title = lesson title, description = collection name (the
  32-character line cannot hold most questions), meta = page count, progress from
  `learning.read`, a 4:5 `ListingThumbImage` with a per-collection `focusX`
  (`sanatanThumbFocus`). Search uses `searchSanatanMatches`, so a hit opens the
  matched page. The header bookmark is the saved-only filter.
- **Reader.** `PagerNavBar` is fixed under the pages (previous / dots / next; the
  last page's next is the Finish tick). The shared `BookmarkButton` and
  `ShareButton` sit at the top of every page. The counter is the shared
  `ReaderPageCounter` with the lesson's page names, so the picker lists
  "1 · <page title>" rows ([[subsystems/readers]]).
- **Pictures.** `ZoomableArtwork` wraps the opening painting and the teaching
  plate; both open `ImageZoomViewer` (RN `Modal` + `PanResponder` + `Animated`, no
  gesture-handler; pinch, drag, double-tap, +/− buttons; geometry is pure in
  `utils/imageZoom.ts`). The plate runs edge to edge. `getSanatanLegend(id)`
  repeats a plate's painted names as native text for the five lessons with an
  authored roster (dikpal, thirty, graha, forms, elements); the other eight have
  zoom only.
- **33-devata lesson.** Page 1 now opens with koti = kind/class, not crore, then
  the Upanishad's count; the owner asked that this not wait for page 3. `refs`
  gained `KOTI-APTE` (Apte senses 6 and 9), which the provenance file already held.
  Page 3 still says the passage itself does not use the word.

Gotchas: the question lives in the page-1 "सरल उत्तर" card, not on the hub card.
`sanatan-page-N` and `sanatan-start` test IDs are gone; flows use the card, the
fixed `sanatan-next`, and `sanatan-page-counter`. The viewer's zoom readout is
labelled "Zoom 1×" for accessibility, so flows assert that string, not "1×".


## Customs door and shared hub primitives — 7 December 2026

The hub hosts the customs collection ([[subsystems/pratha]], RULEBOOK §35). One
`LinkRow` (`sanatan-pratha`) sits under its own section header between the resume row
and the lesson groups, under All and Symbols & worship only; a query replaces it with
matching verified customs after the lesson results. Saved-only never shows customs.
The Tulasi lesson's related list gained a `pratha` target (K6), hidden while customs
are closed.

**14 December 2026 (merge with the hub's search aids).** `lessonRelatedLinks(id)` in
`components/sanatan/LessonPanels.tsx` is the one rule for a lesson's onward links; the
lesson and the hub's single-hit "Related topics" both use it, and the hub also drops a
custom that is already listed as a result. The hub's `found` (lessons + matching
customs) drives the result count, the reset action and the empty message. The Saved (N)
toggle renders after the customs door, directly above the lesson groups.

The hub's filter chip and search field moved into `components/sanatan/Primitives` as
`FilterChip` and `ListingSearchField` so the customs hub reuses them; the hub's own
test IDs (`sanatan-filter-*`, `sanatan-search`) are unchanged. `RelatedLesson` now has
seven target kinds; a new kind needs a case in `navigation/sanatanRelated.ts` and in
the resolvable-links test (`data/__tests__/sanatanVisualLearning.jest.test.ts`).
