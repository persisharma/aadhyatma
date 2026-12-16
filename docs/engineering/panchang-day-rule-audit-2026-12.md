# Panchang day-rule audit — December 2026

A nirnaya audit of observance day-selection, run after the "jyotish solid" request.
Goal: every observance date must be **convention-derived** — grounded in a stated
nirnaya rule plus astronomy — and only cross-checked against almanacs, never
date-matched to one. The engine must be right in years no almanac was consulted.

Governing principle (owner, 11 Dec 2026): **do not trust Drik (or any single source)
blindly.** A retag ships only when a stated convention requires it; an almanac is a
check on the derivation, not its source. A scratch export of one city is not a source.

## Outcome — six observances moved (cache v15 → v16)

All six are grounded in a convention and independently re-derived by
`scripts/verify-observances.mts` (failures = 0). Dates below are the shipped
(precomputed) days; the change is vs the Dec 2026 `main` baseline.

| Observance | New rule | Convention | Example |
|---|---|---|---|
| Vasant Panchami | `purvahna-first` | पूर्वाह्नव्यापिनी — first of two days whose forenoon (first 0.2 of daylight) the Panchami covers | 2028: 31 Jan, not udaya 1 Feb |
| Dhanteras | `pradosh-window` | Trayodashi prevails *anywhere* in the pradosh kaal (sunset → +0.2 night), not only at its 0.1 midpoint | 2028: 15 Oct, not 16 Oct |
| Makar Sankranti | `punyaKaalAfterSunset` | Dharma Sindhu: an ingress after sunset carries the Punya Kaal — and the festival — to the next sunrise; **Makar only** | 2027/2031/2035: 15 Jan, not 14 Jan |
| Pradosh vrat (shukla) | `pradosh` later-of-two | प्रदोषव्याप्तौ परा — later of two pradosh-covering days | 2031: 26 Dec, not 25 Dec |
| Pradosh vrat (krishna) | `pradosh` later-of-two | same | 2034: 8 Dec, not 7 Dec |
| Ahoi Ashtami | `pradosh` later-of-two | same (Ashtami pervades the full kaal only on the later day) | 2032: 26 Oct, not 25 Oct |

The last three are one code change: `pradosh` now takes the **later** of two
covering days (`matchesLastVyapiniRuleOnDate`, udaya fallback) instead of the first.
Every observance tagged `pradosh` inherits it; it changes a date only where there is
a genuine two-day pradosh overlap.

## Why each is correct (not an artifact)

- **Makar Sankranti** — ingress is astronomically after Ujjain sunset in 2027
  (8:59 PM), 2031 (9:38 PM) and 2035 (10:22 PM), hours past the 72-minute twilight
  exception, so the next-sunrise rule applies. Cross-checked: Drik, Prokerala,
  AstroSage and Hindu Blog all publish 15 Jan 2027. A daylight ingress (2026,
  2:57 PM) correctly stays on the ingress day — the rule does not move everything.
- **Pradosh later-of-two** — for each of the three shifted dates, on day 1 the tithi
  only *enters* mid-pradosh (absent at sunset); on day 2 it pervades the full kaal
  from sunset. By प्रदोषव्याप्तौ परा the later day (full pervasion) is correct. Verified
  per-date by sampling the tithi at sunset / 0.1-night / 0.2-night.
- **Vasant Panchami / Dhanteras** — forenoon-first and pradosh-window respectively;
  each matched by its stated convention and pinned in `observanceDates.test.ts`.

## Already fixed independently (not re-touched)

`main` PR #842 ("Correct Durva Ashtami, Bol Choth and Thai Pusam dates") had already
corrected **Durva Ashtami**, **Bahula/Bol Choth** and **Thai Pusam** via dedicated
custom rules. Those were left exactly as `main` has them; this change does not move
them.

## Not changed deliberately

Dhanteras 2029 is a genuine publisher split (Trayodashi sits in neither evening's
pradosh kaal → the stated udaya fallback → 4 Nov; some almanacs print 3 Nov).
The engine keeps its rule-consistent 4 Nov rather than match one almanac — exactly
the blind-trust the governing principle forbids.

## Files

- `mobile/src/panchang/engine.ts` — `tithiAtPradoshEnd` (sunset + 0.2 night).
- `mobile/src/panchang/festivalEngine.ts` — `purvahna-first`, `pradosh-window`
  (+ `tithiInPradoshWindow`), `pradosh` later-of-two, Makar Punya-Kaal
  (`solarIngressInstant`, solar matcher delegation).
- `mobile/src/panchang/types.ts` — `pradosh-window` / `purvahna-first` day rules,
  `punyaKaalAfterSunset` field.
- `mobile/src/panchang/festivals.ts` — vasant/dhanteras/makar tags.
- `mobile/src/panchang/precomputedObservances.ts` — regenerated (2024–2035).
- `mobile/src/panchang/observanceCache.ts` — `CACHE_VERSION` 16.
- Tests: `observanceDates.test.ts`, `arcs.test.ts`, `jest/dayMatcherBounds`,
  `jest/observanceCacheVersion`, oracle `scripts/verify-observances.mts`.
- Docs: RULEBOOK §23.12 + §23.21, design.md (Sankranti + Evening-rule paragraphs).
