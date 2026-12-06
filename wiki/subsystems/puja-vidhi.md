---
title: Puja Vidhi
type: subsystem
sources: [mobile/src/data/vidhiArtworkAsset.ts, mobile/src/data/vidhiArtworkManifest.json, mobile/src/data/vidhiArtworkSources.json, scripts/prepare-vidhi-artwork.mjs, mobile/src/data/vidhi/stepVisuals.ts, mobile/src/components/VidhiStepArtwork.tsx, mobile/src/navigation/TabNavigator.tsx, mobile/src/data/vidhi/types.ts, mobile/src/data/vidhi/index.ts, mobile/src/data/vidhi/ganesh-visarjan-uttar-puja.ts, mobile/src/data/vidhi/durga-visarjan.ts, mobile/src/data/vidhi/satyanarayan-puja.ts, mobile/src/data/vidhi/diwali-lakshmi-ganesh-puja.ts, mobile/src/data/vidhi/ganesh-chaturthi-sthapana.ts, mobile/src/data/vidhi/navratri-ghatasthapana.ts, mobile/src/data/vidhi/karwa-chauth-puja.ts, mobile/src/data/vidhi/maha-shivaratri-puja.ts, mobile/src/data/vidhi/shraddha-tarpan-vidhi.ts, mobile/src/data/vidhi/checklistStore.ts, mobile/src/screens/VidhiCatalogScreen.tsx, mobile/src/screens/VidhiDetailScreen.tsx, mobile/src/screens/VidhiConductScreen.tsx, mobile/src/screens/ObservanceDetailScreen.tsx, mobile/src/screens/PitruSmaranDetailScreen.tsx, mobile/src/screens/PitruPakshaOverviewScreen.tsx, mobile/src/components/PitruPakshaDayChip.tsx, mobile/src/screens/HomeScreen.tsx, mobile/src/screens/SearchScreen.tsx, mobile/src/data/searchIndex.ts, mobile/src/data/routine/types.ts, mobile/src/data/routine/units.ts, mobile/src/components/AddToRoutineSheet.tsx, mobile/src/navigation/entryRoutes.ts, mobile/src/navigation/types.ts, mobile/src/navigation/HomeStackNavigator.tsx, mobile/src/navigation/PanchangStackNavigator.tsx, mobile/src/navigation/MoreStackNavigator.tsx, mobile/src/navigation/__tests__/vidhiBackNavigation.test.ts, mobile/src/screens/__tests__/VidhiScreens.test.tsx, mobile/src/screens/__tests__/PitruSmaranScreens.test.tsx, mobile/src/components/__tests__/PitruPakshaDayChip.test.tsx, mobile/src/data/__tests__/vidhiContent.test.ts, mobile/.maestro/pitru-smaran.yaml, docs/roadmap/prds/19-puja-vidhi.md, docs/roadmap/prds/19-shraddha-vidhi-phase3.md, docs/roadmap/conventions/shraddha-tarpan-source-dossier.md, design.md]
last_verified_date: 2026-10-21
confidence: high
status: current
---

## Summary

Puja Vidhi provides offline, source-backed household guidance for festival and personal remembrance
dates. The registry ships six festival procedures plus the deliberately narrow Pitru Tila-Tarpana
Remembrance guide — 106 steps and 12 transcribed mantras total. The seventh guide is instruction-only:
it does not present itself as a complete Shraddha or invent fixed gotra/name/mantra formulas. The feature deliberately
reuses the app's established interaction language: Today's Practice for preparation and the Daily
Bhakti/readers card + horizontal pager for conduct. Phase 2B shipped every deferred surface:
search rows, the Observance Detail "How to observe" card, the Home DISCOVER spotlight,
keep-awake in conduct mode, and Add-to-Routine for recurring vidhis.

## Details

**Data and state.** `data/vidhi/` registers `VidhiEntry` records containing bilingual titles,
an optional `festival` or `personal-tithi` anchor, festival/deity links, duration, samagri, phased
steps, optional transcribed mantras and shipped-text references. References include shipped katha,
section and Gita-chapter hand-offs. Source, citation URL and convention fields are retained for content
review but never render. `checklistStore.ts` persists checked samagri by vidhi + occurrence date and conduct progress
by vidhi + civil day under `@vedansh/vidhi-checklist`. All mutations share one write queue. Focus reads wait for earlier mutations, and checklist taps update individual items so preparation and conduct can persist across immediate navigation.

**Verification boundary (PRD-28 Phase B, RULEBOOK §26).** `VidhiEntry.status?: 'draft' | 'verified'` —
absent means verified (the seven PRD-19 entries). `ALL_VIDHI_ENTRIES` holds everything authored;
**`VIDHI_ENTRIES` / `VIDHI_BY_ID` / `getVidhiById` / `getVidhiForFestival` expose verified entries
only**, so a draft is indistinguishable from no entry on every surface (catalog count stays 7, no
search row, no day-panel pill, no Observance Detail card, no arc door). The **visarjan family** —
`ganesh-visarjan-uttar-puja` (hook `anant-chaturdashi`) and `durga-visarjan` (hook `dussehra`) —
is authored **draft**: instruction-only, mantra-free, the festival-murti vs permanent-murti boundary
stated in both languages. The authoring session (2026-09-03) had no outbound network (proxy 403), so
no source was opened; each `canonicalEditionStatus` begins `DRAFT — NOT VERIFIED` and lists what is
outstanding (Gita Press code 592 concluding sections + two reference URLs, concordance, named
reviewer). Flipping the status lights up every surface with zero code change. The arc strip
([[panchang]]) opens the Ganesh guide on the family's *own* visarjan day via
`ArcDefinition.visarjanVidhiId`, not through the festival hook.

**Stacks.** The three vidhi routes are registered on the **Home, Panchang and More stacks**,
declared once in the shared `VidhiStackParamList` that each stack's param list intersects
(`navigation/types.ts`), with the screens typed against that shared list. Every door pushes in place:
Home's DISCOVER card, search rows and routine items on the Home stack; the day-panel pill, the
Vrat & Parv tile and Observance Detail on the Panchang stack; the personal Pitru doors on the More
stack. Before Aug 2026 the Home-side doors
did a cross-tab `navigate('PanchangTab', panchangTabTarget(…))`, so back from the catalog popped to
the Panchang calendar — a tab the user never chose, whose default mode has no vidhi door.

**Entry surfaces.** `VidhiCatalogScreen` is the always-available catalog. Festival observances with
a `vidhiId` expose the `॥ पूजा विधि` action and route to `VidhiDetailScreen`. The catalog and detail
screens publish titles, step count, duration and content capabilities, but no source-verification
or tradition attribution. The six hooks are Satyanarayan/Purnima, Diwali, Ganesh Chaturthi,
Navratri Begins, Karwa Chauth, and Maha Shivaratri. Phase 2B doors: each vidhi contributes one
**search section row** (`searchIndex.buildSectionEntries` appends them; sourceId = vidhi id; no
verse rows; `SearchScreen.openSection` opens `VidhiDetail` on the Home stack); the
**Observance Detail** screen renders a "पूजा विधि · How to observe" card for rules whose
`vidhiId` resolves (carrying the next occurrence's `dateMs`); and Home's DISCOVER carousel
carries a पूजा विधि spotlight opening the catalog.

The seventh entry contributes a `स्मरण विधि` search row rather than claiming to be a festival puja.
It is linked from the applicable person's next annual or Pitru-Paksha occurrence, the Pitru-Paksha
overview (first matched family day, otherwise the fortnight start), and the public Sarvapitri day
chip. Routes carry only `{vidhiId, dateMs}`: no family name, relation or ledger id enters vidhi state.
With an empty ledger, its detail page links back to add a Pitru Smaran date.

**Routine integration (Phase 2B).** `RoutineItemKind` gains `'vidhi'` — see [[routine]] for the
manual-mark-only completion semantics. The detail header offers `AddToRoutineButton` only when a
`festivalIds` rule has `recurrence: 'monthly'`.

**Preparation.** The `तैयारी` segment uses a Today's Practice-style summary accordion: completed
count, remaining count, progress track and rotating caret above the samagri ledger. Ledger rows use
the routine 28 px check circle, bilingual item/meta copy, quantity and optional chips. Checked state
is occurrence-scoped; the list can be shared as plain text.

PRD-23 composes [[bhog-naivedya]] into this mode without changing the samagri domain: a verified
Vidhi-linked profile renders its read-only food/offerings panel above the accordion, and additive
kitchen purchases render in a separately headed checklist/share section. Grocery keys share the
occurrence-scoped record but are namespaced and excluded from the samagri progress calculation.

**Conduct.** `VidhiConductScreen` retains a horizontal, `pagingEnabled` FlatList with one step
per page, but each page now presents the user-selected illustrated timeline (option 3, 20 October
2026). A fine gold rail connects a compact previous row, the expanded active step and a compact
upcoming row. Neighbouring rows open their exact steps; swiping also turns pages. Numbered
markers indicate position without claiming previous steps were completed. The current step
shows its complete painting, full instruction and any verified mantra or shipped-reader hand-off.
A thin `ReadingProgressBar` replaces pager dots. The last step has a quiet conclude action;
completion remains the static ॐ seal and clears saved progress.

`data/vidhi/stepVisuals.ts` explicitly maps every published step to relevant action/material art;
`VidhiStepArtwork` resolves `vidhiArtworkManifest.json` descriptors through `CachedArtwork` and the
existing persistent R2 cache, with complete-canvas `contain` frames derived from manifest dimensions.
No step painting is bundled; unavailable art leaves neutral paper and usable text. The 21 October
audit reviewed all 106 instructions, updated imagery/sequences for 52 steps, and prepared 63 selected
R2 paintings for the user's later upload. `prepare-vidhi-artwork.mjs` stages/rechecks source hashes;
upload and public-CDN verification remain pending. There is no title-based inference or unrelated-deity fallback.
The two root artwork JSON files are delivery/review metadata, so `contentCorrectness.test.ts`
excludes them from the scripture provenance scan. `vidhiVisuals.test.ts` independently checks
the selected source bytes, mappings and exact text/art review hashes; ritual text keeps its source gates.
The shared `artworkAsset` loader requires the Vidhi request module only for a Vidhi descriptor,
keeping its manifest off the static startup graph. The launch budget stays fixed and a dedicated
forbidden-path regression protects this boundary; shared-loader request tests cover the deferred route.
Preparation's step overview shows the same per-step thumbnails. Tila-tarpana has a separate
flame-free assignment set with no ancestor portraits, fixed ritual directions/counts or thread
positions. Artwork, instructions and translations remain separate. Local art provenance,
prompts and hashes live in `docs/content-parity/puja-visual-guide/`. Its `step-review.json` pins exact
instruction and image hashes plus observed subjects and depiction limits. Flowers/leaves are reviewed
per deity, including incidental flowers in shared lamp/water images. Ordered scenes and exact authored
clauses cover selected combined actions and material-dependent alternatives. Tests require re-review
after bytes, text or assignments change; they do not establish liturgical correctness.

The screen holds `useKeepAwake()` throughout the session and announces it once on entry.
The single screen-level `ReadAloudButton`, opposite the current phase below the progress bar,
uses the existing reader adapter. Mantra source URLs are stripped before conduct pages are
constructed. Long text scrolls vertically without cropping art, and resizing preserves the
active step. Native evidence and remaining delivery checks are recorded with the visual review.

## Dependencies

- [[readers]] — horizontal paging, progress bar, reading typography, shared header and read-aloud.
- [[routine]] — summary accordion, progress treatment and checklist-row language.
- [[panchang]] — festival observance entry and `vidhiId` lookup.

## Gotchas

- **Never read `ALL_VIDHI_ENTRIES` or `VIDHI_DRAFTS` from a screen, the search index, the ask
  lexicon or the routine catalog.** They exist for review and tests. Every product surface goes
  through `VIDHI_ENTRIES`/`getVidhiById`/`getVidhiForFestival`, which filter on
  `isVidhiPublished`. `vidhiContent.test.ts` pins that both drafts are hidden by every accessor.
- **A draft is held to the full §19 contract.** The content test loops over `ALL_VIDHI_ENTRIES`,
  so a draft with a missing field or a malformed Devanagari string fails the build exactly like a
  published entry — flipping `status` must be a review, never a rewrite.
- Provenance is mandatory in data and tests but private in UI. Do not pass `source`, `sourceUrl`,
  `conventionLineHi` or `conventionLineEn` into renderable conduct-page objects.
- The FlatList data includes a completion sentinel after the final step. Clamp initial indices
  against `pages.length`, not `steps.length`, or a direct completion route opens the last step and
  incorrectly shows the last step instead of completion.
- Completion clears saved conduct progress. Leaving on a step persists that step for the current
  civil day; samagri completion is separately keyed by occurrence date.
- Shipped kathas and sections are linked by reference and never copied into vidhi data. The
  Phase 2B liturgy hand-offs follow this: Ganesha vandana → `ganesh-stotram`, Devi stuti →
  `durga-stotram`, deepa shloka → `sandhya-deepam`. Hand-off captions are category-aware
  (कथा / आरती / पाठ) — a stotram/sanskar ref must not say "आरती".
- The one Phase 2B inline mantra addition is the Shivaratri Panchakshara (`ॐ नमः शिवाय`) —
  transcribable because the identical rendering already ships verified three times in-repo
  (japam.json, shiv-chalisa.json, shiva-strotam ch. 1). Longer per-deity upachara formulae for
  the five non-Satyanarayan vidhis stay omitted: composing them by analogy violates §11.3.
- Canonical-edition access was restored on 2026-08-19. The opened Gita Press code 592
  *Nitya Karma Puja Prakash* scan clears the canonical chapter check for Ganesh Sthapana
  (printed p. 190 onward), Navratri kalash worship (p. 202 onward), Shiva Puja (p. 147 onward),
  and Mahalakshmi plus Ganapati-Gauri worship (pp. 259/190 onward). Variable formulas remain
  deliberately omitted. Karwa Chauth is only partial: the opened condensed Dharma Sindhu confirms
  the tithi and Sankata-Chaturthi relationship but not regional karwa-dana liturgy. Satyanarayan
  code 1367 remains pending because the commonly circulated “Gita Press” PDF was opened and
  rejected as a different publisher/edition; do not certify it from a download-page label.
- The Phase 3 scope choice is now closed in favour of a narrow household tila-tarpana remembrance.
  Gita Press code 592 (Tarpana, printed pp. 103–116), Dharma Sindhu ch. 26, and Drik timing/procedure
  pages are pinned in `docs/roadmap/conventions/shraddha-tarpan-source-dossier.md`; the entry links to
  shipped Gita chapters 15 and 2. It carries no mantras and deliberately omits priest-guided
  parvana-shraddha sequencing, gotra/name formulae, sacred-thread position, pinda, bhojana and homa.
- Vidhi search rows change `searchIndex` section count to `library.length + VIDHI_ENTRIES.length`
  — `searchIndex.test.ts` pins this; a new vidhi automatically gains a row, no index code change.
- The three-stack registration makes "which stack am I on?" a runtime question for the conduct
  screen's shipped-text hand-off. Route every ref through
  `navigateToHomeStackTarget` (`navigation/entryRoutes.ts`), which checks
  `getState().routeNames` and pushes in place or falls back to `HomeTab`. `GitaReader` is also
  registered on More specifically so the personal guide's Gita hand-offs push locally and Back
  returns to conduct. A hardcoded
  `navigate('HomeTab', …)` rebuilds the stack and loses the puja the user was mid-way through.
- A new vidhi route must be added to `VidhiStackParamList` and every navigator that hosts a vidhi
  door (currently Home, Panchang and More). The shared type
  makes `tsc` catch a missing param declaration but not a missing `Stack.Screen` — that is what
  `navigation/__tests__/vidhiBackNavigation.test.ts` pins.
