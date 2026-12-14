# iOS Shloka column placement and wash

Base: `37fcae62a6077e82bf0660fa42d1310b1ae823ff` (main, 13 December 2026). Branch: `fix/widget-verse-column-placement`.
Written against `ca14a5ff3534c3deba688294aad9843449f0ed2b` on 9 December and re-applied to the base above;
only `wiki/log.md` conflicted (both sides appended).

Report (9 December 2026, placed iPhone medium Shloka, night, Hindi, रात्रि श्लोक · शान्ति मन्त्र):
the verse sat in the middle of the widget on a dark box that cut into the painting,
with the left third of the cell empty.

Intended behaviour: the Shloka always starts in the left ink-safe zone, and the
contrast wash appears only where text runs onto the painting. design.md §59,
"Shloka column placement and wash — 9 December 2026".

![Before and after, layout model](before-after-model.png)

## Cause

Two faults met in the tight chrome that #730 added.

1. The flourish and the closing rule are the only rows that stretch a column to
   the cell's width. The tight chrome draws neither, so its column was as wide as
   its longest pada. The cell frame's `.center` alignment (#677, meant for
   vertical centring) then centred that narrow column horizontally.
2. The wash was attached to the text stack, so it was a box the size of the
   text, and every text-first (0%) or bounded column drew it. A verse reaches
   those columns for being tall as well as for being wide.

The reported verse has three padas. At 16 pt the tight column needs 126.9 pt and
the cell is shorter, so the ladder fell to the 14 pt text-first column. Its
longest pada is 198.8 pt, about two thirds of the cell.

## Executed evidence

All on the final tree, on the base above:

- PASS: `npm run typecheck`; `npm run test:widgets`, 62 tests, 0 failures
  (59 existing, 3 new).
- PASS: the three new tests in `adaptiveVerseLayout.test.ts` fail against the
  shipped `VedanshWidgets.swift` and pass against the fix.
- PASS: Jest shards 2 and 3 (167 suites / 2,107 tests; 167 suites / 1,770
  tests); engine 889; data 305; ask 49.
- FAIL, existing and unrelated: Jest shard 1 passes 167 suites / 2,003 tests
  and fails `src/navigation/__tests__/bolChothHomeSearch.test.tsx` (3 tests).
  Main's own CI fails on the same suite at `5538176`; #830 and #832 carry its
  fix. Nothing in this change touches Home or Search.
- PASS: `npx eslint` on the changed test; `node scripts/verify-agent-instructions.mjs`;
  `git diff --check`.
- PASS (syntax only): `VedanshWidgets.swift` parses with tree-sitter-swift with
  no error nodes. This is not a compile.
- Geometry of the report, measured from the screenshot at 3 px/pt: widget
  341.8 × 161.7 pt, text box x 71.8–270.8 pt, 118.0 pt tall, 14 pt type.
  A layout model of the ladder, measured with the bundled fonts, picks the
  14 pt text-first tight column at 117.5 pt and puts its box at x 71.5–270.3 pt.
  The model therefore reproduces the report to within 0.5 pt. It holds for any
  content margin the screenshot allows (17.4–22.1 pt).
- The same model over the 2,005-verse Daily Bhakti pool, default text size,
  medium cell of the reported size with 18 pt margins:

  | Language | Columns off the leading edge before | Washed columns before → after |
  |---|---|---|
  | Hindi | 455 | 853 → 539 |
  | English | 1,360 | 777 → 777 |
  | Gujarati | 451 | 689 → 515 |
  | Kannada | 1,162 | 1,924 → 1,822 |

  The candidate order and every measured height are unchanged, so no verse
  changes tier and no line wraps differently. The model is an estimate of
  layout, not native evidence.

## Required pending evidence

- PENDING: Swift compilation of the widget extension (`native-ios.yml` on a PR).
  No macOS toolchain was available in the authoring session.
- PENDING: placed Medium and Large Home Screen captures in Hindi, English,
  Gujarati and Kannada, Standard and enlarged system text, day and night, on
  compact and Max phones. Verses to include: three short padas (the report),
  a single line (full chrome), a chalisa quatrain (bounded, short lines), and a
  long two-pada verse (washed panel).
- PENDING: confirmation on a device that the 6 pt panel bleed stays inside the
  system content margin and clear of the gold rim.

## Acceptance checklist

| Checks | Status | Evidence / remaining gate |
|---|---|---|
| U1–U2 | PASS | AGENTS.md, the build checklist, RULEBOOK §0.3 and §15–16, design.md §59 and the home-widgets wiki page read. Regression traced to #677 and #730. Acceptance: leading text in every tier; wash only where text reaches the painted strip; no tier, type size or deep link change. The 16 PRs open on 13 December were checked: none touches the widget extension or `src/widgets`. |
| U3 | PENDING | The layout model matches the reported geometry and shows the intended result. Native comparison not executed. |
| U4 | PENDING | Model run in the four payload languages at the default text size only; Marathi and Telugu readers receive the Hindi payload (`widgetLocale`). The wash test scales with Dynamic Type (`@ScaledMetric`), not exercised natively. |
| U5–U6 | N/A | No route, persistence or lifecycle change. `widgetURL`, the accessibility label and the recovery card are untouched; their source pins pass. |
| U7 | N/A | No content, plate or manifest change. |
| U8 | PASS | Checked: small verse, small/medium/large Panchang and Japam already pin leading. Android pads verse text clear of the 29% strip and draws no wash. The gallery facsimile draws no wash. The iOS recovery card is still a centred block and was left as it is. |
| U9 | PASS / PENDING | Suites above pass, apart from the named failure that main already has. Maestro and native visual evidence pending. |
| U10 | PASS / PENDING | Three string measurements per render, no image or payload work. Device memory and timeline behaviour unchanged by construction, not profiled. |
| U11 | PASS | design.md §59, RULEBOOK §15.2.1 and the wiki updated in the same change. |
| U12 | PASS on push | The branch carries the code, tests, docs and this record. The remote head is recorded in the pull request. |
| C6, C9 | PASS / PENDING | No reminder, permission or launch-sheet change. Shared verse column helpers changed; every caller is in `verse()`. Placed-widget and VoiceOver checks pending. |
| C1–C5, C7, C8 | N/A | No scripture text, story, artwork, sharing, Panchang, navigation or playback change. |
| C10 | N/A | No build, version bump or release. The fix needs a new iOS binary. iOS 1.6.0 (build 78) was already built when this was pushed (#832), so it ships in a later build. |

## Not changed, worth a separate look

On iOS 16 the widget has no content margins at all: `vedanshWidgetBackground`
adds none below iOS 17, where the system does not supply them. Not verified on
a device.
