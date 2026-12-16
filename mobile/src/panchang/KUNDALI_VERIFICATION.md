# Kundali engine — external verification

PRD-C keeps Kundali computation pure, offline, and on the existing
`astronomy-engine` + shared Panchang Lahiri path. Swiss Ephemeris is used only
as an independent test oracle; it is not an app dependency or a second runtime
astrology stack.

## Reference

- Swiss Ephemeris 2.10.03 through `pyswisseph==2.10.3.2`
- Official Astrodienst source/data commit
  [`59ac051b5a5812c684973ca0fcedb1c8c3e9c5dc`](https://github.com/aloistr/swisseph/tree/59ac051b5a5812c684973ca0fcedb1c8c3e9c5dc)
- Official `sepl_18.se1` and `semo_18.se1` files for the 1800–2399 range;
  their SHA-256 hashes are pinned in the fixture
- `SIDM_LAHIRI`
- UT calculations through `calc_ut` with `FLG_SWIEPH | FLG_SIDEREAL |
  FLG_SPEED`
- Sidereal Ascendant through `houses_ex`
- Mean lunar node for Rahu; Ketu exactly 180° opposite

The reference choices follow the
[Swiss Ephemeris programming interface](https://www.astro.com/swisseph-download/doc/swephprg.2.10.htm)
and Astrodienst's
[Lahiri sidereal ephemeris](https://www.astro.com/swisseph/sweph_sla_n.htm).

## Corpus

`__tests__/fixtures/kundali-swiss-ephemeris-150.json` is a compact matrix of:

- 15 bundled Indian cities spanning north, south, east, west, central India,
  low/high elevation, and the app's longitude range;
- 10 IST birth instants from 1950 through 2026;
- midnight, morning, noon, evening, near-midnight, leap-day, and year-boundary
  cases.

The Cartesian product is 150 complete charts and 1,350 graha placements. The
fixture stores independent ayanamsa, all graha longitudes and speeds, Lagna for
every city, and Vimshottari birth-balance references.

## Measured result

Production calculation on 16 December 2026, with the original reference values and limits:

| Check | Result |
|---|---:|
| Charts | 150 |
| Graha placements | 1,350 |
| Maximum ayanamsa difference | 0.000367° |
| Maximum Lagna difference | 0.000366° |
| Maximum graha-longitude difference | 0.005395° |
| Lagna-rashi mismatches | 0 |
| Graha-rashi mismatches | 0 |
| Nakshatra mismatches | 0 |
| Pada mismatches | 0 |
| Whole-sign-house mismatches | 0 |
| Retrograde-state mismatches | 0 |
| First Mahadasha-lord mismatches | 0 |
| Birth Antardasha-lord mismatches | 0 |
| Maximum first-Mahadasha boundary delta | 0.237 days |

The Dasha date delta is the downstream effect of the maximum sub-0.01°
Moon-longitude difference being projected across a multi-year first
Mahadasha. For every case, the test verifies to within one minute that the date
delta is exactly the delta implied by the independently measured Moon
longitude—not a Vimshottari order, duration, or balance-formula error. The app
must therefore be described as following its documented Lahiri approximation,
not as Swiss-identical to the day.

## Regression bounds

`kundali.swiss-corpus.test.ts` pins tighter limits than the original PRD:

- ayanamsa: 0.005°;
- graha longitude: 0.012°;
- Lagna: 0.012°;
- first Mahadasha boundary against the external Moon reference: 5 days;
- exact equality for rashi, nakshatra, pada, whole-sign house, retrograde
  state, first Mahadasha lord, and birth Antardasha lord.

Do not widen these bounds or replace fixture values with app output. Any
ephemeris, ayanamsa, node, Lagna, or Dasha-policy change requires regenerating
the corpus with the independent script and reviewing the measured differences.

## Reproduce

The fixture generator is `scripts/generate-kundali-swiss-corpus.py`. Its module
docstring contains the isolated Python environment, pinned data-download, and
generation commands. Then run:

```sh
npx tsx --test src/panchang/__tests__/kundali.swiss-corpus.test.ts
npm run test:engine
```

The app never executes Python, Swiss Ephemeris, or network calls.

## PRD-47 wider audit (16 December 2026)

The fixed suite above protects a small matrix with only ten independent sky positions per body. The separate development audit samples 3,000 UTC minutes from 1950-01-01 inclusive to 2026-12-01 exclusive, cycling the same 15 cities. It uses the original seeded 32-bit generator (seed 20261216), the same Swiss configuration, pinned file hashes and version checks. Every chart contributes nine grahas and Lagna. No personal profiles are read.

From `mobile/`, install locked dependencies with `npm ci`. Follow the existing generator's setup for Python 3.11+, pyswisseph and the two ephemeris files. With the Python environment active, set `EPHE` to the directory with those files. The pinned source URLs and SHA-256 values are in the 150-chart fixture. If raw GitHub is unavailable, the same bytes are available via `https://cdn.jsdelivr.net/gh/aloistr/swisseph@59ac051b5a5812c684973ca0fcedb1c8c3e9c5dc/ephe/` plus the filename.

```sh
python scripts/audit-kundali-precision.py --ephemeris-path "$EPHE"
python scripts/audit-kundali-precision.py --ephemeris-path "$EPHE" --baseline
python scripts/audit-kundali-precision.py --ephemeris-path "$EPHE" --seed 20261217
# Independently regenerate the six brackets and thirteen pre-correction exceptions.
python scripts/audit-kundali-precision.py --ephemeris-path "$EPHE" --write-edges "$EPHE/edges.json"
cmp "$EPHE/edges.json" src/panchang/__tests__/fixtures/kundali-swiss-ingress.json
```

**Historical FAIL at `4667c188a`.** The command prints JSON and exits 1 for D1 sign differences or angular errors beyond the existing limits. Do not suppress its exit status or substitute the passing 150-chart result. Normal engine tests also check sign and longitude 12 hours either side of the three disputed instants. The updated fixture also covers the three central instants, all remaining sign disagreements and four Venus outliers.

| Equal segments per sign | Charts with any mismatch / 3,000 | Positions differing / 30,000 | Lagna segment changed after +1 minute |
| --- | ---: | ---: | ---: |
| 1 | 3 | 3 | 20 |
| 9 | 27 | 30 | 219 |
| 10 | 32 | 34 | 263 |
| 60 | 201 | 241 | 1,494 |

Finer segments are a sensitivity diagnostic. They have no varga sign mapping or interpretive meaning here. The last column changes the time in the app model only.

### Signed residuals and decision

All angles in degrees. Error is the shortest signed app minus Swiss difference. Residual adds back the app's linear ayanamsa and subtracts Swiss mean Lahiri at the same instant, holding the remaining position calculation fixed. This counterfactual measures one contribution, without attributing the rest to any one cause.

| IST | Body | Error | Residual |
| --- | --- | ---: | ---: |
| Hyderabad 1987-03-15 00:50 | Sun | +0.002904 | −0.001069 |
| Kolkata 1992-04-13 16:04 | Sun | +0.008437 | +0.004422 |
| Ujjain 2011-05-08 13:38 | Jupiter | +0.009162 | +0.004977 |
| Puri 1974-02-20 10:23 | Venus | +0.012800 | +0.008918 |
| Ahmedabad 1974-02-05 23:54 | Venus | +0.012906 | +0.009024 |
| Varanasi 1974-02-12 05:10 | Venus | +0.013071 | +0.009189 |

The experiment removes the three angular outliers but leaves one D1 discrepancy (Kolkata).

### Epoch and nutation experiment — offline only

At `4667c188a`, an offline experiment post-processed existing charts with a corrected epoch and nutation. It left the original horizon calculation in place. The original seed went from 3 to 0 D1 chart mismatches and the second from 5 to 0. The production audit now reads actual outputs directly. The old transformation would apply the correction twice.

## Production correction

[lahiri.ts](lahiri.ts) uses the mean SIDM_LAHIRI value `swe.get_ayanamsa_ut(2451545.0)` (23.857092353708822°) and the existing rate of 0.01396° per Julian year. Both Panchang and Kundali evaluate the same UTC instant. Civil time still determines sunrise, date labels and IST day boundaries.

- Chart metadata and the mean node polynomial use mean Lahiri. Ketu remains opposite Rahu.
- Astronomy Engine 2.1.19 returns true-of-date coordinates for SunPosition, EclipticGeoMoon and Ecliptic. For these positions and the rising ecliptic, add nutation in longitude (`e_tilt().dpsi / 3600`) to the offset. The bisection and Muhurat sweep both pair apparent sidereal time with true obliquity (`tobl`). See [Astronomy Engine source](https://github.com/cosinekitty/astronomy/blob/master/source/js/astronomy.js) and [Swiss §11.2](https://www.astro.com/swisseph/swephprg.htm). The oracle still uses direct sidereal `calc_ut` and `houses_ex`.
- [Equal sector starts](zodiacSegments.ts) own the edge. Dasha measures elapsed angle from that same start. This prevents a new lord being paired with an almost exhausted balance. The Dasha order and 365.2425-day year are unchanged.

| Sample | D1 charts differing, original → corrected | 9 segments | 10 segments | 60 segments |
| --- | ---: | ---: | ---: | ---: |
| Original 150 | 0 → 0 | 0 → 0 | 0 → 0 | 1 → 0 |
| Seed 20261216 | 3 → 0 | 27 → 0 | 32 → 3 | 201 → 29 |
| Seed 20261217 | 5 → 0 | 37 → 6 | 41 → 3 | 246 → 24 |

Across the two wider runs, maximum errors were 0.000368° or less for mean Lahiri, 0.000380° for Lagna and 0.005368° for grahas. Differing positions out of 60,000 were 0, 7, 6 and 56 respectively. The 150-chart results above include the full classification and Dasha gates. The wider audit tests angles and D1 signs, with finer grids as diagnostics only. No guarantee of agreement at untested instants or for divisional interpretations follows.

The independent 150-chart generator was rerun with the pinned inputs. The regenerated file matched the previous local regeneration byte for byte. Compared with the committed reference, maximum differences were 3.32e-11° for grahas, 9.53e-10° for Lagna and 3.32e-8°/day for speed. Non-numeric fields matched. Kept the original reference to avoid platform noise. The expanded 19-case Swiss file reproduces byte for byte.

### Downstream verification

[Integration tests](__tests__/lahiri.integration.test.ts) cover a saved Mumbai profile on 21 October 2025 at 09:36 IST. Swiss Moon 179.997252° places it in Kanya, Chitra pada 2. This corrects the previous Tula assignment. A minute later the Moon is in Tula. The checks compare fresh and stored profiles, Janma Tithi, Guna Milan, Namkaran, Muhurat, Gochar and Rashifal transit houses. No derived chart is written to the roster.

- For 10 December 2024 at 19:20 UTC, Swiss Moon 353.4216425189124° puts Mercury's start at 2016-05-01 02:52:57.868 UTC. Add 17 years for the end. Rahu starts after 67/120 and ends after 85/120 of that span. [Report tests](__tests__/kundaliReport.engine.test.ts) check all four instants against this independent calculation, accounting for the measured Moon delta within one minute. The app runs about 11h19m earlier, which changes the IST start dates for Mercury and Rahu relative to Swiss. The app's Mahadasha end is only 14 seconds past IST midnight. Retain the IST date even when the UTC date differs.
- For 14 August 1992 at 00:12 UTC, Swiss Moon 303.94358752086856° puts the Saturn transition at 18 January 2028 09:50 UTC after the balance of Mars, Rahu and Jupiter. The Prashna regression checks both 17 and 19 January. For Bengaluru on 26 October 2026, Swiss `mooncross_ut(360/27)` in sidereal mode gives 17:41:28 IST, matching the share card minute.
- Rebuild with `TZ=Asia/Kolkata npx tsx scripts/gen-precomputed-observances.mts`. Both Ujjain calendars changed the same three dates in 2024–2035. The solar rule uses the IST transit day. See [15 May 2025](https://www.drikpanchang.com/sankranti/sankranti.html?year=2025) and [17 July 2030 at 00:16](https://www.drikpanchang.com/planet/transit/surya-transit-date-time.html?year=2030). The [2030 festival calendar](https://www.drikpanchang.com/calendars/hindu/hinducalendar.html?year=2030) lists observance on 16 July. This distinction matters for ritual timing. For Karthigai, Swiss `rise_trans` at 23.1765° N, 75.7885° E, 494 m gives sunrise Moon longitudes 26.648158° and 39.302324° on 4 and 5 October 2031 respectively. Only the latter is within Krittika [26⅔°, 40°).
- Day cache v9 also invalidates Pitru solves. Observance cache v17 skips the concurrent festival branch's v16. Saved IDs, follows, profile schema and report format are unchanged. Rebuild both calendars and recheck cache versions when integrating parallel rule changes. See [unreleased notes](../../../docs/releases/kundali-precision.md).
