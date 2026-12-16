# Panchang festival day-rule audit — December 2026

**Context.** While building marketing carousels we checked every festival date in the Vedansh app against
Drik Panchang (New Delhi). January 2027 showed three one-day gaps. All three were real app bugs, each a
*different* missing day-selection rule. This note records the fixes, answers "why can't we just correct the
model at once", and lays out what prevents the next such miss.

---

## 1. The three bugs (all fixed)

| Festival | App (before) | Drik / correct | Root cause | Fix |
|---|---|---|---|---|
| Makar Sankranti 2027 | 14 Jan | **15 Jan** | Sun enters Makara *after sunset* on the 14th → Punya Kaal rolls to next day. Engine returned the civil day containing the ingress regardless of sunset. | `punyaKaalAfterSunset` flag on `makar-sankranti`; `findSolarFestivalDate` compares ingress instant vs sunset and adds a day. |
| Krishna Pradosh Jan 2027 | 4 Jan | **5 Jan** ("Bhauma Pradosh") | Trayodashi pervades the pradosh (dusk) window on two evenings; *प्रदोषव्याप्तौ परा* takes the **later**. Engine matched the first/instant pradosh. | Dispatch switched to `matchesLastVyapiniRuleOnDate`. |
| Thai Pusam 2027 | 23 Jan | **22 Jan** | Thai Pusam is Pushya nakshatra *at/nearest the Makara (Thai) full moon*, not the first Pushya of the solar month. | `pournamiNakshatra` flag routes `thai-pusam` through `thaiPusamDay` (anchored on the Makara Pournami). |

Blast radius was verified clean: the regenerated `precomputedObservances.ts` changed only 18 rows
(these three families across 2024–2035; Thai Pusam 2025 was 27 days off — a *latent* bug the audit also
caught). **No flagship festival moved** — Diwali, Dhanteras, Maha Shivaratri, Dussehra, Janmashtami, Holi
are all unchanged.

---

## 2. Why we cannot "fix the model at once"

There is no single formula that dates all festivals, so there is no single correction. The engine is a
**library of per-rule nirnaya conventions**, because the panchang tradition *itself* dates different
observances by different events:

- **udaya** (tithi at sunrise) — the default, correct for the large majority.
- **chandrodaya** (moonrise) — Sankashti Chaturthi, Karwa Chauth (vrat ends at moon-arghya).
- **madhyahna** (midday) — Ganesh Chaturthi, Ram Navami, Maha Navami.
- **aparahna** (afternoon) — Darsha Amavasya, shraddha (पितृ तर्पण is an afternoon rite).
- **pradosh** (dusk) — Diwali, Dhanteras, Pradosh Vrat; and *when two days qualify, the later one*.
- **nishita + nakshatra** — Janmashtami.
- **solar ingress** — the twelve sankrantis; *and when the ingress is after sunset, the next day* (Makar).
- **pournami-anchored nakshatra** — Thai Pusam.

Each festival picks one of these by its own rite. The three January bugs were three *independent* missing
clauses (after-sunset ingress, later-of-two-pradosh, pournami-anchored Pushya) — fixing one would not have
touched the other two. **Ground truth is external**: correctness is defined by published almanacs (Drik),
not derivable from first principles alone, so each convention is discovered against a reference and pinned
with a dated test. A "fix everything at once" rewrite would have no oracle to check against and would risk
moving the dozens of festivals that are already right.

The safe shape is therefore the one we have: **opt-in per-rule flags** (a festival gets a convention only
when its published dates prove it needs one) plus a **0-tolerance exact-date golden gate** that pins each
corrected date so it can never silently regress.

---

## 3. Preventing the next miss

1. **Regenerated precomputed table + bumped `CACHE_VERSION` (→15).** Shipped devices re-scan; stale cached
   dates cannot survive a correction.
2. **Expanded golden gates** in `observanceDates.test.ts` (0 tolerance): Makar Punya Kaal (2025/26/27/31/35),
   Krishna Pradosh later-day (2027), Thai Pusam at the Thai Pournami (2025–2029). Any future regression fails CI.
3. **`VERIFY_YEARS` cross-check** (`verify-observances.mts`) re-derives every row independently; it passed
   with 0 wrong-month / 0 divergence through the regenerated years.
4. **Structural conventions documented** in RULEBOOK §23.12 (item 20) and design.md §1500, so the next
   author sees `punyaKaalAfterSunset` / `pournamiNakshatra` / the later-of-two pradosh rule as named,
   tested model features rather than one-off date edits.

### Candidate rules still worth auditing (not yet bugs, but the same class)

These are festivals whose nirnaya is *not* the default udaya and which we have **not** yet pinned against a
reference. Each is a plausible next miss and should be checked against Drik the same way:

- **Vaikuntha Chaturdashi** — nishita-vyapini; explicitly noted as *not modelled* (design.md §1492).
- **Kurma / Chhinnamasta Jayanti** — Drik keeps both at the evening/sayahna hour; currently shipped with the
  pradosh/sayahna rule as a stopgap (design.md §1492, PRD-42 E-1).
- **Any ingress festival riding a sankranti** (e.g. Vishwakarma Puja on Kanya Sankranti) — inherits whatever
  the sankranti does; re-check if an ingress lands after sunset in some year.
- **Chaturthi moonrise festivals across cities** — chandrodaya is location-sensitive; the precomputed table
  bakes Ujjain, so other cities should be spot-checked.

**Working rule going forward:** any festival whose rite is tied to a specific time of day (dusk, midnight,
moonrise, afternoon, an ingress instant) must have its day rule pinned against a published almanac in
`observanceDates.test.ts` before it is treated as correct. A rule without a backing exact-date test is
assumed un-audited.

---

## Full nirnaya audit — all 201 observance rules (Dec 2026)

Goal: make the festival engine "jyotish solid" — for every defined rule, know which occasion follows which
day-selection convention (vyapini / nirnaya) and how "today vs next day" is decided, and verify it against an
external oracle. Oracle chosen: **Drik Panchang at Ujjain** (the engine's own default location, so the
comparison is like-for-like). Tooling: `mobile/scripts/audit-observances.mts` dumps every rule's convention
and its resolved dates 2025–2030 at Ujjain (`TZ=Asia/Kolkata npx tsx scripts/audit-observances.mts`).

### Catalog (all 201)

| Convention | Count | Notes |
|---|---|---|
| udaya (sunrise, default) | 104 | the large majority — snan days, most jayantis, navratri openings |
| ekadashi + ekadashi-vaishnava | 51 | multi-clause Dharmasindhu table, §23 |
| madhyahna | 10 | Ganesh Chaturthi, Ram/Sita Navami, Maha Navami, Ganga/Bhishma, Satyanarayan, Vat Savitri |
| pradosh | 8 | Diwali, Dhanteras, the Pradosh vrats, Ahoi, Dattatreya, Parashurama, Bachh Baras |
| aparahna | 6 | Darsha Amavasya, Dussehra, Matsya/Varaha/Kalki/Hayagriva jayantis |
| nishita | 5 | Maha/Masik Shivaratri, Sharad Purnima, Kojagara, Vaikuntha Chaturdashi |
| chandrodaya | 5 | the moon-sighting Chaturthi vrats (Karwa, Sankashti, Sakat, Bahula, Bhadwa) |
| ratri / sunset / sunset-last / purvahna / shravani / holika-dahan-next / janmashtami / rishi-panchami / purnima-vrat | rest | specialized multi-clause rules |

The 45 non-udaya/non-ekadashi rules were checked against nirnaya and are sound; most are already pinned to
published dates in `observanceDates.test.ts` (§23).

### Seven udaya-default "suspects" — researched and RESOLVED as correct-on-udaya

Scanning the 104 udaya rules for rites tied to a specific time of day surfaced seven whose *authoritative*
nirnaya is not sunrise (confirmed against Drik's prose + Dharmasindhu / Nirnaya Sindhu):

| Festival | Tithi | Authoritative convention |
|---|---|---|
| Vamana Jayanti | Bhadra Śukla 12 | madhyahna (+ Shravana-nakshatra / Ekadashi clauses) |
| Radha Ashtami | Bhadra Śukla 8 | madhyahna, **later** of two covering days |
| Bhai Dooj / Yama Dwitiya | Kartik Śukla 2 | aparahna (greater aparahna share) |
| Chitragupta Puja | Kartik Śukla 2 | aparahna (same day as Bhai Dooj) |
| Chhath (Sandhya Arghya) | Kartik Śukla 6 | sunset / sandhya (Shashthi joined with the following Saptami) |
| Narak Chaturdashi | Kartik Kṛṣṇa 14 | pre-dawn / Brahma-muhurta moonrise (can be the earlier day) |
| Tulsi Vivah | Kartik Śukla 12 | pradosh (evening vivah); **first** of two pradosh days |

**Verification result: the udaya default already matches Drik-Ujjain for all seven in every verifiable year
(≤ 2031).** They are NOT bugs. Two findings explain why they must stay on udaya rather than be retagged:

1. **The instant/span matchers' tie-break diverges from Drik's window rule at the boundary.** Drik's
   madhyahna is *window*-vyapini with a "later of two" (परा) tie-break; the engine's `madhyahna` samples the
   single midday instant and takes the **first** of two covering days. Radha Ashtami 2027 is the worked case:
   Ashtami runs 11:28 AM Sep 7 → 12:44 PM Sep 8, so it covers the midday window on **both** days; Drik keeps
   the later (**Sep 8**, = the udaya day), while a naive `madhyahna` retag took **Sep 7** — a regression.
   Chhath retagged to `sunset-last` likewise moved 2030/2031 a day early, against Drik's Nov 1 / Nov 20.
2. **Drik's served data stops at 2031** — every page for ≥ 2032 returns 404 — so the only date moves the
   convention retags would have produced (all in 2032–2035) are externally unverifiable. Shipping unverified
   date changes contradicts a Drik-matching mandate.

**Disposition:** the four retags attempted (bhai-dooj, chitragupta, radha-ashtami, chhath) were **reverted**.
All seven are instead pinned on their udaya day in `observanceDates.test.ts` ("stayed udaya" group) as
regression guards — Chhath 2030/2031 are Drik-Ujjain verified (geoname **1253914**; note the common wrong id
1253573 is *Vadodara*), the rest match the published date. A correct future retag would need a **madhyahna-later**
matcher (and a pradosh-first for Tulsi, a pre-dawn-moonrise rule for Narak, a Shravana clause for Vamana) plus
an oracle that reaches past 2031 — logged as open work, not shipped speculatively.

### The discipline this audit establishes

**Only change a rule's convention when udaya *demonstrably* disagrees with Drik** (as it did for Ganesh
Chaturthi: udaya Sep 15 vs Drik Sep 14 → madhyahna fixed it). When udaya already matches Drik, retagging to a
"more correct" convention risks introducing a boundary divergence through the matcher's tie-break, which is a
net regression. Convention-correctness is necessary but not sufficient — the matcher's tie-break must also
reproduce the reference at the margin, and that must be proven with a pinned exact-date test.

### Resolution — four retags shipped, one investigated and rejected (CACHE_VERSION → 16)

Five rules whose udaya date diverged from the published day were run down. Each shipped retag was
verified against **live** Drik Panchang (plus Prokerala/BAPS/purohit.io/modernastro cross-checks), not a
scratch oracle — after a `/tmp/drik.json` entry proved wrong for Govardhan (below), nothing was trusted
without a live source.

| Rule | New `dayRule` | Drik rule | Discriminating year | Verified dates (Drik) |
|------|---------------|-----------|---------------------|-----------------------|
| Vasant Panchami | `purvahna-first` | "Panchami prevailing during Purvahna Kala" (Drik's own words) | 2028 → 31 Jan (udaya said 1 Feb) | 2025-02-02, 2026-01-23, 2027-02-11, 2028-01-31 |
| Durva Ashtami | `aparahna-first` | *Purva Viddha* — afternoon Ashtami, earlier day | 2026 → 18 Sep, 2027 → 7 Sep (udaya +1) | 2025-08-31, 2026-09-18, 2027-09-07, 2028-08-27 |
| Dhanteras | `pradosh-window` | Trayodashi anywhere in the pradosh kaal (sunset → +0.2 night), else udaya | 2028 → 15 Oct (midpoint instant said 16 Oct) | 2025-10-18, 2026-11-06, 2027-10-27, 2028-10-15 |
| Bahula Chaturthi | `pradosh` | godhuli evening cow-puja, not moonrise | 2027 → 21 Aug, 2028 → 9 Aug (chandrodaya −1) | 2025-08-12, 2026-08-31, 2027-08-21, 2028-08-09 |

New matcher variants (`festivalEngine.ts` dispatch + `types.ts`): `purvahna-first`/`aparahna-first` reuse
`matchesInstantVyapiniRuleOnDate` (first-of-two) with `tithiAtPurvahna`/`tithiAtAparahna`; `pradosh-window`
uses `matchesLastVyapiniRuleOnDate` over a 3-sample window predicate (`tithiInPradoshWindow`: sunset,
0.1-night, 0.2-night via the new `tithiAtPradoshEnd` export), scoped to Dhanteras so Diwali/Bachh Baras/the
monthly Pradosh vrat keep their validated midpoint instant.

**§23.4 exceptions surfaced:** Durva Ashtami ≠ Radha Ashtami and Bahula ≠ Bhadwa Chauth/Sankashti, despite
sharing a tithi, because each pair legitimately uses a different muhurta. Relationship tests replace the old
equality assertions. Bahula also loses its (wrong) moonrise muhurat card to catalog guidance; Bhadwa keeps it.

**Govardhan Puja — investigated and KEPT udaya.** A `/tmp` scratch oracle said Drik-Ujjain 2026 = 9 Nov, which
would have needed `aparahna-first`. Live Drik Panchang (New Delhi, Kolkata, Lucknow) and every standard
panchang place it on **10 Nov** — the udaya-pratahkala Pratipada day — and Ujjain has Pratipada at the 10 Nov
sunrise, so it is 10 Nov there too. Only Mumbai/abroad (sayankala) take 9 Nov. The scratch 9 Nov was **bad
data**; the retag was reverted. This is the audit's cautionary tale: a scratch oracle is not a source.

### Correctness is convention-derived, not Drik-matched (the governing principle)

The app does **zero** date lookups: `engine.ts` computes tithi/nakshatra from sun–moon ephemerides (Lahiri),
and each festival's day falls out of that astronomy plus its `dayRule` nirnaya. Drik (and any published list)
is only a **cross-check of the convention** — never the source of truth. The engine is right because its rule
is right, and it must land correctly in years no almanac was consulted for.

A self-consistency sweep (2024–2035, past Drik's 2031 ceiling) confirms each retag's chosen day genuinely
satisfies its convention or a *stated* fallback:
- **Fallback years are a stated rule, not a silent default.** Where the convention instant is uncovered on
  every candidate day (a short/kshaya tithi), the matcher falls back to the udaya day — which is itself the
  published rule (purohit.io, verbatim: Dhanteras is "Trayodashi in the pradosh kaal; if no evening has it,
  the day Trayodashi is present at sunrise"). Durva 2030 and Dhanteras 2029 are such fallback years.
- **`pradosh` beats a naive `sunset` for Bahula.** Bahula's godhuli worship tempts a `sunset` tag, but
  sunset-first regresses 2027 to 20 Aug against the Drik/BAPS-confirmed 21 Aug; the `pradosh` later-of-two
  rule reproduces the godhuli-vyapini selection correctly. Kept `pradosh`.
- **The engine can beat a careless source.** Bahula 2031: the engine computes 6 Aug (Chaturthi at the 6 Aug
  godhuli; it only opens 10 PM on the 5th), while allaboutgujarat's table prints 5 Aug — the source is wrong,
  the astronomy is right.
- **Close-call boundaries: follow the rule, don't chase one almanac.** Dhanteras 2029 splits the publishers —
  Drik/shubhdin/tirth say 3 Nov, purohit.io/shivpanchang/omkiran say 4 Nov. Trayodashi (8:57 PM 3 Nov →
  5:29 PM 4 Nov) sits in *neither* evening's pradosh kaal, so the stated udaya fallback gives **4 Nov**, which
  the engine returns and three independent engines confirm. Not a bug — the correct output of a consistent
  rule on a genuine boundary.

### Still open (not verified against Drik)

- The ~97 remaining udaya rules not individually cross-checked (most are plainly sunrise snan/jayanti days
  with no time-of-day rite; low risk, but un-audited).
- 2032–2035 date moves for any convention — blocked by Drik's 2031 data ceiling; need another oracle.
- The madhyahna-later / pradosh-first / pre-dawn-moonrise matcher work, should a verifiable divergence appear.
- The earlier candidate list above (Vaikuntha Chaturdashi is now `nishita`; Kurma/Chhinnamasta still stopgap).

---

*Files touched by the Dec 2026 fix: `types.ts`, `festivals.ts`, `festivalEngine.ts`, `specialDayRules.ts`,
`engine.ts` (`tithiAtPradoshEnd` export), `precomputedObservances.ts` (regenerated), `observanceCache.ts`
(CACHE_VERSION → 16), `observanceDates.test.ts`, `arcs.test.ts`, `occasionTimings.ts` + its published
fixture, `scripts/verify-observances.mts`, `RULEBOOK.md`, `design.md`. Audit tooling:
`mobile/scripts/audit-observances.mts`.*
