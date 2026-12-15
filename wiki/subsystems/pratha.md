---
title: प्रथा और मान्यता — Sanatan Parichay customs
type: subsystem
sources: [mobile/src/data/pratha/index.ts, mobile/src/data/pratha/registry.ts, mobile/src/data/pratha/presentation.ts, mobile/src/data/pratha/verification.ts, mobile/src/screens/PrathaScreen.tsx, mobile/src/screens/PrathaReaderScreen.tsx, mobile/src/components/PrathaCards.tsx, mobile/src/screens/SanatanParichayScreen.tsx, mobile/src/components/sanatan/LessonPanels.tsx, mobile/src/navigation/sanatanRelated.ts]
last_verified_date: 2026-12-15
confidence: high
status: current
---

## Summary

"ऐसा क्यों?" — the why behind a custom: practice, the story or stories told about it,
and its meaning. It is a collection inside Sanatan Parichay, not a destination of its
own. `data/pratha/` holds 208 bilingual records / 305 stories with provenance: 19 are
verified and visible, 189 are hidden drafts. Rebuilt on main on 7 December 2026 from
the stale PR #564; RULEBOOK §35 and design.md §87 "Customs & traditions" own the contract.

## Details

**Registry.** Eight axis files (`masa`, `vaar`, `nitya`, `pujaNiyam`, `prakriti`,
`sanskar`, `tirth`, `bodh`) joined in `registry.ts`. `index.ts` is the only door:
verified-only accessors behind a `require()` thunk, so eager hosts never pull the
corpus. `hasPratha()` is the pilot gate (ten verified Kartik rows);
`hasPrathaForMasa()` needs three verified rows for a month. `verification.ts` lists
why a verified row would fail (two opened sources per story, exact locator, folk
canon names no text). All 19 visible rows are on the `masa` axis today.

**Doors.**
- Sanatan hub: one `LinkRow` (`sanatan-pratha`) under its own section header, above
  the lesson groups, under All and Symbols & worship, never in saved-only → `Pratha`.
- Sanatan hub search: matching verified questions (`matchesPratha`: Devanagari, Gujarati, Kannada, Telugu, English)
  as `LinkRow`s after the lesson results → `PrathaReader`.
- Tulasi lesson: `experiences.plants.related` has a `{kind:'pratha',id:'K6'}` link;
  `LessonRelated` hides it while K6 or the pilot is unavailable; `openSanatanRelated`
  pushes `PrathaReader`.
- Observance Detail: `PrathaObservanceCard` (rows anchored by `ruleIds`) between the
  story and How to observe.
- Panchang calendar tab: `PrathaMonthCard` beneath the sky; its last row opens the
  hub on that month (`Pratha {masa,isAdhik}`).

**Screens.** `PrathaScreen` is the Sanatan hub's frame (`ListingScope`,
`ListingSearchField`, `FilterChip`, `LinkRow`); all questions is the default, the
"this month" chip and month chips appear only for qualifying months, category chips
only once more than one axis is populated. `PrathaReaderScreen` is the vrat katha
shell (`ReaderPageCounter` + `useReaderJump`, `ReaderControlRow`, `KathaSectionPage`
with its optional `footer` for hand-offs). `prathaPages` is the one projection for
screen, read-aloud and `prathaShareable`: practice → stories → भाव → optional बोध →
links page. Routes mount lazily on both the Home and Panchang stacks
(`PrathaStackParamList`) so Back stays local.

## Dependencies

[[subsystems/sanatan-parichay]], [[readers]], [[panchang]], [[share]], [[pitru-shiksha]].

## Gotchas

- The pilot gate is independent of today's month: a sparse month can have readable
  entries while its month card and chip stay absent.
- Tier, canon and reference URLs are editorial only (RULEBOOK §11.16); the tests fail
  if they reach pages or share payloads. A lok story keeps its "लोक-परम्परा · region" line.
- The reference URLs must not reach the bundle either: CI's `check-reader-bundle.cjs`
  fails any production export that contains a Bhāgavatam research link, and several
  customs cite those pages. `src/data/pratha` is in the folder list of the editorial
  pass in `mobile/readerContentTransformer.js` (15 December 2026, main's parser-based
  pass replaced the quoted-URL regex): at bundle time every `referenceUrls` list ships
  empty and every `verificationNote` ships as `''`; the axis files themselves stay
  untouched. Jest reads the files directly, so `prathaVerificationIssues` still sees the
  links. That check is repository-only: the same pass blanks any string that starts with
  `https://`, including the literal inside `verification.ts`, so never call it at runtime.
- `PrathaCards.tsx` must not import `components/sanatan/Primitives`: that module
  imports the Sanatan artwork registry, and the cards load with the Panchang stack.
- `launchGraph.test.ts` forbids any `data/pratha/*` module except `index.ts`/`types.ts`
  from being statically reachable from the app entry. `presentation.ts` is imported
  only by lazy screens and `shareContent.ts`.
- "PRD-46" is shared with two unrelated PRDs; the registry's dated notes cite it, so
  the number is kept and the PRD is cited by name. The axis files are preserved
  byte-for-byte from PR #564 — do not regenerate them.
- Customs have no artwork, so the hub rows are `LinkRow`s, not `ListingCard`s.
- 11 of the 19 visible rows link to an existing vrat katha (`anchors.kathaIds`);
  whether each adds enough beyond that katha is an open editorial check.
- Jest and YAML parsing are not native evidence; see the PR's acceptance report.
- The contextual card's rows use the listing type scale, not the reading-size scale:
  with `meaningToken` a three-question month card overflowed the Panchang fold at
  Kannada Large.
- `prathaShareable` sets its own `sheetTitle` and no `tagName`, so hashtags name the
  feature (`#WhyDoWeDoThis`, `#ऐसाक्यों`). A whole question as the tag came out as
  `#WhyDoesYamaSLamp…` because `latinTag` splits on the apostrophe.
- Maestro: the reader's Back control is labelled in the selected language
  (`Back|वापस|પાછા|ಹಿಂದೆ|मागे|వెనుకకు`), and a `lang-toggle-*` tap sent while the Sanatan hub is
  still sliding in is dropped — wait for `sanatan-search`, then tap with
  `retryTapIfNoChange`.
- Kannada: the derived cluster `ಕ್ಯೋಂ` (from `क्यों`) breaks in some title-face strings
  on iOS — a tofu box and displaced marks — while the same code points render in
  others. It is app-wide (the Sanatan hub scope line shows it with `ಚಿತ್ರೋಂ`) and
  unresolved; it is most visible here because most questions end in `क्यों`.
