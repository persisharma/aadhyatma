---
title: Daan Punya
type: subsystem
sources: [mobile/src/data/daan/, mobile/src/contexts/DaanLedgerContext.tsx, mobile/src/components/StorageReadNotice.tsx, mobile/src/components/CategoryIcon.tsx, mobile/src/screens/HomeScreen.tsx, mobile/src/screens/DaanPunyaScreen.tsx, mobile/src/screens/DaanJourneyScreen.tsx, mobile/src/screens/DaanLedgerScreen.tsx, mobile/src/screens/DaanEntryScreen.tsx, mobile/src/screens/DaanDirectoryScreen.tsx, mobile/src/screens/DaanDirectoryDetailScreen.tsx, mobile/src/screens/DaanKathaScreen.tsx, mobile/src/screens/ObservanceDetailScreen.tsx, mobile/src/navigation/types.ts, docs/roadmap/prds/26-daan-punya.md, RULEBOOK.md, design.md]
last_verified_date: 2026-12-09
confidence: high
status: current
---

## Summary

दान-पुण्य (PRD-26) is the giving layer: an **educate-first** surface (verse spine
RV 10.117.6 / TU 1.11.3 / Gita 17.20 / Anuśāsana-parva + five teaching-kathas),
a **private on-device ledger** (tithi-stamped, gupt-daan first-class, no totals
ever), and a **verified giving directory** whose external hand-off is the
organization's own site. Education remains the default entry, but is not a
hard gate: the giving home has standing journey and direct-directory doors,
and the app itself never transacts. Design spec:
design.md §73; content contract: RULEBOOK §27; product doc:
`docs/roadmap/prds/26-daan-punya.md` (+ `docs/daan-punya-prototype.html` for the design/content review, and
`docs/daan-punya-shipping.html` — an operable walkthrough of the shipped scope whose
content is generated from the registries, so it cannot drift from the code).

## Shape

- **Data** — `mobile/src/data/daan/`: `causes.ts` (the nine-प्रयोजन cause axis,
  each carrying its **mahatva** + optional paired citation/source, plus the
  honest text-intent purpose bridge), `principles.ts` (verse/teaching rows),
  `occasions.ts` (~17 day rows keyed to real solver rule ids), `vaar.ts`
  (7-row weekly table, shared with PRD-21; each row carries `causes`, the
  प्रयोजन its items serve — Wed gau-gras → `gau`, Thu books → `vidya`), `kathas.ts` (Karna, Rantideva,
  Shibi, Bali–Vamana, Sudama — full bilingual retellings), `directory.ts`
  (10 verified orgs: Akshaya Patra, Annamrita, Change With One Foundation,
  TTD Annaprasadam, Goonj, Belur Math, e-RaktKosh, HelpAge India, CRY,
  Blue Cross of India), `ledger.ts` (pure core: validation, gupt
  sanitizer, tithi stamp, CSV), `index.ts` (verified-only accessors +
  `getDaanOccasionForRule`).
- **State** — `DaanLedgerContext` (AsyncStorage `@vedansh/daan-ledger:v1`,
  versioned payload). Hydration uses `readLedgerPayload` (null = undecodable);
  see "Unreadable register" below.
- **Screens** — DaanPunya (educate home, Home + More + Panchang stacks,
  **built to the Option B canvas since Nov 2026**: a 440pt painted today card —
  Annapurna painting under a night gradient, today's daan (festival folded in)
  as title + glass tiles, painted chip per served cause → `DaanDirectory {causes:[id]}` —
  then BOTH standing doors in a row under it, every vaar's chips + day card,
  three night "short reads" cards (`daan-read-1..3` → `DaanLearn {step}` at steps 1, 2, 5), a 3-up painted grid of
  live causes (`daan-seva-*`), night-panel verse carousel, two-up katha cards
  with night bands, a खाता card with `दर्ज करें`, and the header खाता door), DaanLearn (the five-step guide — what daan is · how to give · what to give today · whom it reaches · remember it quietly — with the दान-द्वार door on every step; glosses in `data/daan/learn.ts`, card lines in the tiny `learnReads.ts` to keep the home's cold start light), DaanJourney (one skippable scroll with always-present terminal
  actions), DaanLedger + DaanEntry, DaanDirectory + DaanDirectoryDetail
  (the filtered द्वार is the design's cause page — cause chips, night header,
  mahatva card, vaar strip of giving days, place cards, record door; no counts;
  interstitial → `Linking.openURL`; the cause grid tiles are each led by a
  painted प्रयोजन miniature — the `daan-seva` Storybook set, `components/DaanCauseIcon.tsx`
  → `assets/icons/daan-seva/seva-<cause>.png`, one per cause, pinned by
  `storybookAssets.test.ts`), DaanKatha (story → शिक्षा → canonical work/passage →
  ॥ ॐ ॥ → `अगली कथा` row with position dots + `दान करें` / `खाते में दर्ज करें`
  doors, so the story never dead-ends). All but DaanPunya registered
  on Home, More AND Panchang stacks (`DaanStackParamList` in navigation/types.ts).
- **Doors** — More hub साधना row (`more-daan-punya`); Home's full-width closing
  category card (a bundled Storybook daan-patra with three seed-shaped offerings; no duplicate
  Sadhana category card), DISCOVER spotlight and covered-day FOR TODAY card;
  Purpose's विद्या/आरोग्य bridge; Observance Detail's **last** section
  (`observance-daan-door`, renders only when `getDaanOccasionForRule(ruleId)`
  matches).

## Working Rules

- **§2.7 IA contract is load-bearing**: education is the default, not a gate.
  `DaanPunyaScreen` always shows `daan-home-donate` → journey and
  `daan-home-dwaar` → directory, both inside the `daan-home-actions`
  row directly under the painted today card (Option B; never a text link —
  the Sept 2026 review found one had a ~26pt tap height); the journey is one
  skippable scroll whose record and directory actions are always present at
  the end; `DaanKathaScreen` ends on `daan-katha-next` / `-donate` / `-record`.
  The app still never handles money. `DaanScreens.test.tsx` pins these doors
  and boundaries.
- **Exact rule ids beat suffix families** in occasion matching
  (`shattila-ekadashi` > `-ekadashi`; `makar-sankranti` > `-sankranti`).
  Uncovered days render nothing — never a placeholder.
- **Gupt guarantee is two-sided**: write-side `sanitizeLedgerEntry` strips
  note/amount/occasion; read-side `isDaanLedgerEntry` rejects unsanitized
  gupt rows. The CSV export keeps gupt rows bare.
- **No totalling helper may be added** to `ledger.ts` (RULEBOOK §27.3).
- **A UI line must carry a fact, not the stance** (Sept 2026, design.md §73
  "Copy rule"): the muted stance captions that used to close each screen
  ("रुक जाना भी पूर्ण है", "मात्रा नहीं, भाव मापदण्ड है…", "यह सूची जान-बूझकर छोटी
  रखी गई है", a screen narrating its own section order) are removed and must
  not come back. Keep only lines the user acts on — what else may be recorded,
  the website hand-off, the no-transaction and no-representation facts (once
  per screen). **Never** a line about where data is stored:
  `userFacingImplementationCopy.test.ts` bans `on this device` / `इस उपकरण पर`
  and friends from every screen and component, and it is what turned CI red
  when a privacy caption was added to the daan home (Sept 2026). The stance
  lives in the data and the copy-guard tests; the teaching lives in the
  content (verse meanings, cause mahatva, katha शिक्षा), which stays untouched.
- **Two axes**: ledger `DaanCategory` = the dravya given; `DaanCause` = whom it
  serves, and the द्वार's only grouping. Cause chips derive from the rows
  present (never an empty shelf); occasions carry `causes` and the journey's
  terminal door pre-filters the द्वार to them.
- **Recommendation vs listing are two doors** (Sept 2026): the journey's
  terminal block renders a **recommended-daan chip row** (`daan-journey-causes`
  → `daan-journey-recommended-<cause>`) from the day's causes (occasion's, else
  the vaar row's) ∩ live causes; each chip opens `DaanDirectory {causes:[one]}`
  so the द्वार lands on that shelf directly. The outlined `दान-द्वार` door stays
  the full listing (`{}` in daily mode; occasion causes ring the grid in
  occasion mode). `daanContent.test.ts` pins every vaar cause to a live org;
  `DaanScreens.test.tsx` pins Wednesday → `gau` alone.
- **Purpose bridge is विद्या→knowledge and आरोग्य→health ONLY** — never
  wealth/prosperity (fruit-promise). The `PurposeList` door opens the educate
  home, never the directory; a source-shape test pins it.
- **Explain the daan, don't profile the org (§27.14)**: the mahatva lives on
  the CAUSE and renders above the places in both grouping states. A cause whose
  mahatva makes a textual claim carries `citeHi`/`citeEn` + `source`; one
  written as plain tradition prose carries neither — all three fields travel
  together or none do (pinned by test).
- Directory rows are THIN: name, ONE `about` line, ONE `officialUrl` (the org's
  own channel, https, no UPI). Normally the org's own domain; a `directPay: true`
  row instead hands off to the org's **own hosted donation page** (e.g. a Razorpay
  campaign) and the detail screen swaps its copy to `दान-पृष्ठ`/"donation page"
  so a payment page is never called a website (§27.8; change-with-one is the first
  such row). A row MAY also carry an OPTIONAL `descriptionHi/En` — a 3–4 line
  "about this work" read shown ONLY on the detail (`daan-org-description`), never
  in the list, still factual + no PII/scale figures (§27.14). **No**
  registration/80G text, account numbers, or scale figures — `types.ts` is
  grepped by test for the banned field names.
  `verifiedOn`/`source` are editorial only: never rendered, and `verifiedOn`
  > 18 months drops the row to draft via `isOrgRowStale`.

## Gotchas

- **Launch-graph budget**: `data/daan/index.ts` loads principles/occasions/
  kathas/directory through `require()` thunks (valmiki/pincodes pattern) —
  DaanPunyaScreen is imported eagerly by the More stack, so a static
  re-export puts the whole corpus on cold start (`launchGraph.test.ts`
  caught this at the 2026-09-03 merge). Keep new registries behind thunks.

- `vidhiBackNavigation.test.ts` pins the source shape of
  `navigation/types.ts` — intersecting a new param list into
  `MoreStackParamList` needs that regex loosened (done for
  `DaanStackParamList`, 2026-09-01).
- Screen tests mock `@/panchang/usePanchang` (the observance resolver runs
  through InteractionManager + the observance store — slow/undeterministic
  under Jest otherwise).
- Occasion `kathaId`s are katha REGISTRY ids (`festivals.ts` `katha({id})`)
  and must resolve through `getKathaContent` — pinned by the referential-
  integrity test.
- The release that first carries the directory must be a STORE release
  (PRD-26 §6.1 review-visibility gate) even though the code is OTA-safe JS.


Research publisher and verification records remain internal under RULEBOOK
§11.16. Canonical work/passage identity may remain as teaching context; do not
wrap it in a source feature or append a bibliography to the app or share output.

## Record deletion confirmation (Proposal 09)

`DaanLedgerScreen` keeps a pending stable ID in screen memory and opens the Saved Verses-style modal. Ordinary records show category, original ISO date and complete optional note, never amount. Gupt records show only label/date. Cancellation paths and route blur clear memory without storage calls; confirmation consumes the ID synchronously before calling the existing provider. Restart while pending preserves the record. The provider still updates optimistically and swallows storage errors; a failed write can reappear after restart. No storage-format change or undo is introduced.

Native iOS/Android layout, screen-reader focus and lifecycle acceptance remain required; component/provider tests are not device evidence.

## Proposal 11 — amount input
`data/daan/amount.ts` validates new amounts only. INR prefix, Indian/international grouping and four digit scripts are supported. Invalid nonblank input cannot save and remains editable; the form previews the interpreted value. Existing ledger hydration/CSV and historical values are unchanged. Proposal 10 (backdating) must preserve this guard when editing the same form. Open audit PR #703 changes the keyboard wrapper and save-failure behavior: retain those independently when integrating. No open Proposal 10 PR was found on 18 November 2026.

### Audit integration follow-up (18 November 2026)
#705 was merged at `13e51c10`. #703 at `ac0aec45` includes it with no textual Daan conflict, but had never applied its keyboard wrapper or retry helper to Daan. The follow-up uses both shared utilities, awaits durable adds, preserves failed drafts, and serializes add/removal writes. A failed removal stays visible; its confirmation and stable-ID safeguards remain. Native keyboard/device evidence is still pending.

## Unreadable register (December 2026)
`parseLedgerPayload` used to return `[]` for bad JSON or an unknown/newer `version`, the context marked itself loaded, and the next `addEntry` wrote a one-entry register over the real one. Hydration now uses `readLedgerPayload` (`null` when undecodable; malformed rows inside a readable payload are still dropped). The context exposes `storageStatus` (`loading | ready | error`), `storageUnreadable` and `retryLoad` (queued behind writes). In `error`, add/remove re-read and return `false` without writing. `DaanLedgerScreen` and `DaanEntryScreen` show the shared `StorageReadNotice` (Retry; unreadable copy points to Settings → Report an Error); the ledger hides the empty state/export. `parseLedgerPayload` survives only as the lenient test/display helper — never hydrate with it. design.md §73.1, RULEBOOK §6.
