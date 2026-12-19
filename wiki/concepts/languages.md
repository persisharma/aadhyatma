---
title: Reading Languages (hi/en/gu/kn/mr/te)
type: concept
sources: [mobile/src/utils/regionalLabels.ts, mobile/src/utils/regionalProse.ts, mobile/src/utils/dynamicLabel.ts, mobile/src/components/LanguagePickerSheet.tsx, mobile/scripts/regionalReview.cjs, docs/content-parity/regional-meanings.md, docs/superpowers/specs/2026-11-24-telugu-marathi-language-support-design.md, mobile/src/widgets/contract.ts, mobile/src/data/comicBooks/index.ts, mobile/src/data/kidsStories/index.ts, mobile/src/data/gita/language.tsx, mobile/src/components/OnboardingSetupSheet.tsx, mobile/src/contexts/TourContext.tsx, mobile/src/utils/transliterate.ts, mobile/src/utils/localize.ts, mobile/src/utils/langType.ts, mobile/src/utils/titleByLanguage.ts, mobile/src/components/LanguageToggle.tsx, mobile/src/theme/typography.ts, mobile/src/data/__tests__/contentCorrectness.test.ts, mobile/.translations/, docs/superpowers/specs/2026-06-13-gujarati-kannada-language-support-design.md, docs/superpowers/specs/2026-06-25-native-gukn-scaleout-progress.md, mobile/src/utils/kannadaTextKitSafe.ts]
last_verified_date: 2026-12-19
confidence: high
status: current
---

## Summary

The six app languages share one preference in `@vedansh/language` (Hindi by default).
The reader can override script, meaning and fallback in `@vedansh/reading-options-v1`.
Marathi shares Devanagari with Hindi. Gujarati, Kannada and Telugu have their own
verse scripts. The [offline edition](../../docs/content-parity/regional-meanings.md)
supplies regional prose and labels independently of the recitation script.
Native widgets still use their four-language contract. In-app reading preferences
do not extend the platform decoders.

## Details

**State** (`data/gita/language.tsx`): `Lang` union + `GitaLang` alias; `LANGUAGES` metadata
array (value, nativeLabel, shortLabel, a11yLabel, script) drives the toggle/radios;
`scriptOf(lang)`. Storage validation accepts all six values, unknown → default `'hi'`.

**Transliteration** (`utils/transliterate.ts`): pure `toGujarati`/`toKannada`/
`transliterateDevanagari(text, 'gu'|'kn')` — a dependency-free Devanagari→Brahmi codepoint map
following the faithful ISO-15919 / Unicode correspondence. Non-Devanagari passes through (safe
on mixed strings, idempotent). Notable: ॐ→ૐ / ಓಂ (no single Kannada om codepoint); candrabindu
ँ→ઁ/ಁ and nukta ़→઼/಼ preserved in **both** scripts; precomposed क़…य़ decompose to base+nukta;
Devanagari digits map to the script's digits. Golden-pair tests in `__tests__/transliterate.test.ts`.

**Verified against an independent authority (2026-06-13):** ran the engine over all 5,548
distinct Devanagari corpus strings and diffed vs `indic_transliteration` (sanscript) —
**99.8% identical** for both gu and kn; the handful of diffs are cases where sanscript leaks
Devanagari (precomposed क़…य़) and our engine is correct. This cross-check corrected an early
Kannada simplification (candrabindu→anusvara / nukta-dropped) to the faithful mapping, after
confirming Noto Serif Kannada renders U+0C81/U+0CBC.

**Selection helpers** (`utils/localize.ts`) — the API every UI site uses (never a bare
`lang === 'hi' ? … : …`):
- `pick(lang, {hi,en,gu,kn,mr,te})` selects authored UI prose for all six languages.
- `contentByLang(lang, hi, en)` looks up the exact pair in `regionalLabels` and `regionalText` before
  using the existing script fallback for unlisted titles and terms.
- `verseMeaningByLang(lang, row)` passes regional meanings to `meaningByLang`.
  Hindi and English keep their original glosses. Check the offline edition before falling back. Without a reader override, missing Gujarati, Kannada and Telugu
  fields use Hindi in the selected script. Missing Marathi fields use Hindi.
- `commentaryByLang` checks authored bodies and bilingual paragraph pairs before falling back.
  An edit to either source or a paragraph boundary stops a match. The reading controls
  choose the verse script and meaning language independently.
- [Offline language review](../../docs/content-parity/regional-meanings.md) covers
  the verified input hashes and correction records. Production builds compile the pinned edition. External previews are development-only.
- `verseLinesByLang` preserves the recitation wording and existing script choices.

**Native meaning override gate** (2026-06-26): Completed sections carry optional `meaningGu` and
`meaningKn` in content JSON, with provenance in `mobile/.translations/<section>.fusion.json`.
`contentCorrectness.test.ts` pins the completed native set so every row has both native fields and
the fusion artifact cites at least two Gujarati and two Kannada verification sources. Incomplete
sections omit native fields and consult the offline edition before the script fallback.

**First-run selection** (2026-07-30): the language is no longer left at its `'hi'` default until the
user finds Settings. The first-launch feature tour ends on the More hub's **Language** and **Reading
Size** rows (`languageRow`/`readingSizeRow` spotlight targets), and the moment it closes
`OnboardingSetupSheet` asks for both — four `LANGUAGES` radios (each in its own script) + the §43
M/L pills, applied live through the same `setLang`/`setScale` state as every other surface, with a
`verseToken`-rendered sample line as the preview. Gated by `TourContext.shouldShowOnboardingSetup`
(fresh install or tour replay only; key `@vedansh/onboarding-setup-v`), so a returning user — who
already has a language — never sees it. The sheet's chrome is bilingual hi+en like the tour, because
it runs *before* a language exists.

**Typography** (`utils/langType.ts` + `theme/typography.ts`): `verseToken`/`meaningToken`/
`titleFontByLang`/`cardFontByLang`/`isLatinLang` select tokens per language. gu/kn use bundled
**Noto Serif Gujarati / Kannada** (`fontFamilies.gujarati(Bold)`/`kannada(Bold)`,
`verse/meaningGujarati/Kannada` tokens) at the Devanagari size class; loaded in `App.tsx`.
`titleByLanguage.orderTitlesByLanguage` returns gu/kn primary = re-scripted `nameHi` in the
script serif, secondary = English (Home/CategoryList/DeityList cards stay bilingual; RULEBOOK §3). Section listings — comic episodes, Garud Puran readings, kids-story shelves — use `ListingCard` and show the reading language only, with the toggle above the list (RULEBOOK §3 "Listing cards"). Daily Bhakti carries the same toggle directly above its verse card (design.md §23).

**Why fallback transliteration still exists:** Gujarati/Kannada are sister Brahmi scripts with
~1:1 Devanagari correspondence; devotional verse text is printed that way regionally, so script
conversion is orthography-preserving for recitation lines. Meaning prose now upgrades
section-by-section only when native-source verification passes; otherwise the app keeps the honest
fallback rather than treating generated prose as verified native translation.

## Gotchas

- **Kannada ೋ after a conjunct is spelled ೊ + ೕ (`U+0CCA U+0CD5`), never `U+0CCB`.** iOS draws RN text
  through TextKit 1, which misplaces the glyphs of the precomposed sign after a conjunct: a box-like
  gap, vowel parts pushed aside, a mark stranded at the left edge of the line (`ಕ್ಯೋಂ`, `ಚಿತ್ರೋಂ`,
  `ಶ್ಲೋಕ`, `ಸ್ತೋತ್ರ`). It depends on the surrounding text (about two in three occurrences break), so
  the same word is right in one label and wrong in the next — do not conclude "data" or "font" from
  that. Every Kannada face fails the same way; CoreText and HarfBuzz shape it correctly, so Android is
  fine and **swapping the font does nothing**. `toKannada` emits the decomposed spelling for derived
  text; a Jest sweep (`utils/__tests__/kannadaTextKitSafe.test.ts`) holds hand-written Kannada in
  `mobile/src`, `App.tsx` and the native widget sources to it. Canonical rule:
  `utils/kannadaTextKitSafe.ts`, RULEBOOK §11.20. Consequences: compare Kannada through NFC, never raw
  code points (typed input and outside text are precomposed; `searchNormalize` recomposes; share
  hashtags are emitted NFC); write expected values in tests with `\u` escapes because the two
  spellings look identical; lookups keyed by display text (the Japam mandala width fixture) must be
  keyed by the emitted spelling. Telugu and Devanagari have no such case. Gujarati has one unrelated
  one with no equivalent spelling — reph + જ + ૉ/ો/ૌ (`ર્જો`) draws a box, one derived line — still open.
- **A malformed Devanagari cluster breaks three languages, not one.** gu/kn are transliterated from
  the Devanagari at runtime and the mapping is faithful, so a combining mark on an illegal base
  (matra after virama, nukta after matra, …) renders as `◌` U+25CC in hi, gu **and** kn. There is no
  U+25CC in the data to grep for — the defect is the *sequence*, and every character-range check in
  the repo is blind to it by construction. Canonical validator: `data/devanagariWellFormed.ts`;
  gates and the debt ledger in RULEBOOK §11.14. 205 instances sat in the corpus undetected from the
  first Gita import until 2026-08-10 because §11.12 only ever gated the romanization direction.
- **English verse lines are respelled at render, not in data.** `verseLinesByLang('en')` passes the
  romanization through `readableRomanization()` (design.md §3.1 "Display respelling"): macrons stay,
  dotted letters go plain (`śhiṣhyaste` → `shishyaste`), strict-IAST verses (bare `c`, no `śh/ṣh/ṛi/chh`)
  get `c/ch → ch/chh`. Content keeps IAST and search indexes it; any surface that renders a
  `linesEn`/`transliteration` field directly, skipping `verseLinesByLang`, shows the raw scholarly form.
  English reading tokens (`verseLatin` 20/29, `meaningEnglish` 17/28) use Tiro Devanagari Sanskrit,
  x-height matched to the Cormorant 24/20 they replaced.
- **No two-way ternaries for user-facing strings.** `lang === 'hi' ? hi : en` silently shows
  English for gu/kn — a correctness bug tsc cannot catch. Always route through the helpers.
- **Verse lines use `verseToken(lang)`; meaning uses `meaningToken(meaningSourceLang(lang))`** —
  both Kannada meanings and recitation use the Kannada reading tokens.
- **Fonts must follow the script**, or gu/kn render as tofu/ OS-fallback. Small incidental
  Latin-font labels rely on OS fallback (same as Devanagari does today); reading content uses the
  bundled Noto serifs explicitly.
- **a11y / Maestro labels stay English** — `LibraryCard`/`CategoryCard` use `nameEn` for
  `accessibilityLabel`, so e2e tile taps are language-independent; only asserted *visible* script
  changes. The `language-smoke.yaml` flow pins the gu/kn renderings.
- **Daily-verse notification IS localized** (2026-06-13) — `formatNotificationContent(verse, lang)`
  renders verse line + source + label + title in the reading language; `scheduler.ts` and the
  NotificationPreferences provider thread the persisted `@vedansh/language` and reschedule the
  rolling window when the language changes (notifications are built ahead of time). gu/kn-script
  search-query *input* remains a noted follow-up (display works; typing queries in gu/kn doesn't).
- **The first-run setup sheet must not branch on `lang`.** It runs before the user has picked one, so
  every chrome string is Hindi over English (the language options need no translation — each is
  written in its own script). Same rule as the tour; a `pick()`-localized sheet would show Hindi to
  an English-first installer.
- **Adding a language touches more than `LANGUAGES`.** The Nov 2026 mr/te addition needed: the `Lang` union, a
  transliteration spec (or identity), fonts loaded in `App.tsx` + `fontFamilies` + reading tokens + `READING_STYLE_KEYS`,
  every `Record<Lang, number>` metric table, every gu/kn font ternary, every `lang === 'hi'` branch, speech locales,
  the widget locale mapping, and ~800 `pick` objects. tsc catches `pick`/`Record<Lang>` gaps; ternaries/switches with a
  default branch it cannot — grep `=== 'kn'` and `=== 'hi'` when adding the next one (Tamil needs a Sanskrit-in-Tamil
  convention first).
- **Native meanings remain partial.** Preserve `meaningGu`, `meaningKn`, `meaningMr` and
  `meaningTe` across adapters. A matching script alone does not establish native wording.

### Dynamic copy and Katha Vachan

Use `dynamicLabel` for strings whose arguments can include a person's name,
date or count. Translate the argument at its source when it is an authored
term. Preserve user input verbatim. Tests check placeholder parity and order.

The Katha Vachan chapter loader pairs each manuscript ID with a regional
edition from the same chapter. The four editions provide narration and
reference notes. The loader inserts each original recitation at its original
position. Read-aloud, search and sharing consume those same paragraphs.
Hindi and English interfaces retain the Hindi story and voice.

### Regional prose and the language picker

An exact Hindi and English pair identifies a label, a complete Sanatan page
or a passage in the offline edition. The review compiler applies the original
number decisions first. A subsequent proofreading edit checks the digest of
that result and retains prefix and suffix counts in UTF-16 code units.
Keep the compressed originals intact. Run `node --import tsx --test scripts/regional*.test.cjs`
from `mobile/` to verify the preview, compiled lookup and spoken sequence.
See [[readers]] for the different treatment of Katha and Saptah quotations.

Library titles and subtitles use the same paired labels in cards, search
and listing shares. Resolve the full Saptashati title before shortening it
for the collection card. Its reader uses a dash in place of the middle dot.
For saved positions, match both units and both coordinates before rendering
the translated caption. Keep the recitation on its own path.

Home’s nine Explore more cards use the selected language for titles,
descriptions and actions. The four regional editions allow titles and
descriptions to wrap. In family records and their export preview, use
catalogue names for registered deities and preserve the spelling and script
of names entered by the family. Janma Tithi shares Pitru Smaran’s lunar
date labels. My Vrat shares its short month names.

The picker allows language options to grow wider with the system font.
In enlarged native journeys, bring the selected radio above the fixed Save
bar before tapping. An accessibility node can exist below the visible sheet.
