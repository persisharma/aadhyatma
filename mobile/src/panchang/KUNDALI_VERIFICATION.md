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

Production calculation at `50291aee6` on 16 December 2026, with the original reference values and limits:

| Check | Result |
|---|---:|
| Charts | 150 |
| Graha placements | 1,350 |
| Maximum ayanamsa difference | <0.000001° |
| Maximum Lagna difference | 0.000013° |
| Maximum graha-longitude difference | 0.004441° |
| Lagna-rashi mismatches | 0 |
| Graha-rashi mismatches | 0 |
| Nakshatra mismatches | 0 |
| Pada mismatches | 0 |
| Whole-sign-house mismatches | 0 |
| Retrograde-state mismatches | 0 |
| First Mahadasha-lord mismatches | 0 |
| Birth Antardasha-lord mismatches | 0 |
| Maximum first-Mahadasha boundary delta | 0.187 days |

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
# Third independent sample, including retrograde Saturn.
python scripts/audit-kundali-precision.py --ephemeris-path "$EPHE" --seed 20261218
# Independently regenerate the 24 reference longitudes.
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

The first revision at `3deddde88` is recorded below. For the current model see [Sign ownership and precision](#sign-ownership-and-precision).

The first revision of [lahiri.ts](lahiri.ts) used the mean SIDM_LAHIRI value `swe.get_ayanamsa_ut(2451545.0)` (23.857092353708822°) and the existing rate of 0.01396° per Julian year. Both Panchang and Kundali evaluate the same UTC instant. Civil time still determines sunrise, date labels and IST day boundaries.

- Chart metadata and the mean node polynomial use mean Lahiri. Ketu remains opposite Rahu.
- Astronomy Engine 2.1.19 returns true-of-date coordinates for SunPosition, EclipticGeoMoon and Ecliptic. For these positions and the rising ecliptic, add nutation in longitude (`e_tilt().dpsi / 3600`) to the offset. The bisection and Muhurat sweep both pair apparent sidereal time with true obliquity (`tobl`). See [Astronomy Engine source](https://github.com/cosinekitty/astronomy/blob/master/source/js/astronomy.js) and [Swiss §11.2](https://www.astro.com/swisseph/swephprg.htm). The oracle still uses direct sidereal `calc_ut` and `houses_ex`.
- [Equal sector starts](zodiacSegments.ts) own the edge. Dasha measures elapsed angle from that same start. This prevents a new lord being paired with an almost exhausted balance. The Dasha order and 365.2425-day year are unchanged.

| Sample | D1 charts differing, original → corrected | 9 segments | 10 segments | 60 segments |
| --- | ---: | ---: | ---: | ---: |
| Original 150 | 0 → 0 | 0 → 0 | 0 → 0 | 1 → 0 |
| Seed 20261216 | 3 → 0 | 27 → 0 | 32 → 3 | 201 → 29 |
| Seed 20261217 | 5 → 0 | 37 → 6 | 41 → 3 | 246 → 24 |
| Holdout 20261218 | 6 → 1 | 44 → 3 | 38 → 3 | 238 → 18 |

Across all three wider runs, maximum errors were 0.000368° or less for mean Lahiri, 0.000380° for Lagna and 0.005368° for grahas. Differing positions out of 90,000 were 1, 10, 9 and 76 respectively. The 150-chart results above include the full classification and Dasha gates. The wider audit tests angles and D1 signs, with finer grids as diagnostics only. No guarantee of agreement at untested instants or for divisional interpretations follows.

The independent 150-chart generator was rerun with the pinned inputs. The regenerated file matched the previous local regeneration byte for byte. Compared with the committed reference, maximum differences were 3.32e-11° for grahas, 9.53e-10° for Lagna and 3.32e-8°/day for speed. Non-numeric fields matched. Kept the original reference to avoid platform noise. The expanded 19-case Swiss file reproduces byte for byte.

### Historical sign disagreement

**FAIL at `ba3c38f70` on holdout seed 20261218.** After the production correction, we sampled a third set and reran it against `4667c188a`. The six old sign differences and one Venus angular outlier resolved. One new difference appeared. On 3 November 1966 at 11:45 IST in Chennai, retrograde Saturn is at 329.999702° (Kumbha) in Vedansh and 330.000289° (Meena) in Swiss. The signed error is −0.000588°. Substitution of Swiss mean Lahiri alone leaves −0.000327° and still disagrees on the sign.

Bisection of the 330° crossing over ±1 hour around that instant gives 11:34:13 IST in Vedansh and 11:55:28 in Swiss. Both engines give Meena before and Kumbha after this interval. No sign override, profile-specific adjustment or wider threshold has been applied. The script exits 1 for any D1 mismatch, including this one.

The audit separately counts placements within 0.012° of a sign boundary using the existing angular tolerance. Across the three samples these were 54 placements on 50 charts (16, 16 and 22 placements). This is a diagnostic for review, not a statistical confidence interval or a guarantee away from the boundary.
## Sign ownership and precision

**Decision at `50291aee6`.** Use geocentric sidereal Lahiri at the supplied instant. Classify the unrounded longitude in [0°, 360°). Each 30° interval owns its lower boundary. Exactly 330° belongs to Meena, and any value just below it belongs to Kumbha. Retrograde motion changes the direction of travel only. Use the same classification in natal charts, transit houses and Gochar. Never snap, average signs, change the birth time or use person-specific corrections. Gochar now bisects a detected daily sign change down to adjacent milliseconds. This is numerical resolution only.

**Separate the two risks.** [rashiBoundaryReview](kundaliViews.ts) returns the adjacent sign and angular distance for any graha or Lagna within the existing 0.012° review band. It leaves the computed sign and house intact. [birthTimeSensitivity](kundaliViews.ts) independently tests the chosen earlier and later instants. For minute-level input check ±1 minute, or a larger stated uncertainty. These are on-demand diagnostics. Phase 1 should explain which result could change and why, and let the person check their time. A close angle alone says nothing about the accuracy of the recorded birth time.

### Changes to the calculation

- Preserve the mean J2000 UT Lahiri anchor. Replace the linear drift with the difference in [IAU 2006 general precession in longitude](https://github.com/liberfa/erfa/blob/master/src/p06e.c#L235-L241), evaluated in TT at both instants. Continue adding nutation only for apparent positions. The independent check uses [Swiss SIDM_LAHIRI](https://www.astro.com/swisseph/swephprg.htm).
- Extend the existing Astronomy Engine 2.1.19 VSOP87B tables for Earth and Saturn, preserving its light-time, aberration and frame conversions. Retain the original terms and all additional terms whose amplitude times 0.1 to the power of their order reaches 10⁻⁷ rad for angles or 10⁻⁷ of the approximate orbital radius for distances (Earth 1 AU, Saturn 10 AU). The scale covers one Julian century either side of J2000. This limits each omitted term individually. It does not bound the sum. Coefficient selection is independent of all Swiss outputs.
- Source data from P. Bretagnon and G. Francou, [Planetary Solutions VSOP87, VI/81](https://github.com/ctdk/vsop87), heliocentric spherical coordinates in the J2000 frame. The [generator](../../scripts/generate-vsop-patch.py) pins the two table hashes. Both CommonJS and ES module builds use the same coefficients via the existing postinstall step. A fresh install reproduced the patch and both module files byte for byte. A normal build uses `npm ci` with scripts enabled. Do not regenerate at install time.

Reproduce the patch in a disposable copy of `mobile/` with Python 3.11+, keeping the downloaded inputs in a temporary directory.

```sh
npm ci --ignore-scripts
for suffix in ear sat; do
  curl -fsSL "https://raw.githubusercontent.com/ctdk/vsop87/master/VSOP87B.$suffix" -o "$EPHE/VSOP87B.$suffix"
done
python scripts/generate-vsop-patch.py "$EPHE"
git diff --exit-code -- patches/astronomy-engine+2.1.19.patch
npm run postinstall
```

### Rerun against the independent reference

| Seed | D1 charts differing, original → first revision → current | 9 segments | 10 segments | 60 segments |
| --- | ---: | ---: | ---: | ---: |
| Original 150 | 0 → 0 → 0 | 0 | 0 | 0 |
| 20261216 | 3 → 0 → 0 | 0 | 1 | 13 |
| 20261217 | 5 → 0 → 0 | 1 | 2 | 13 |
| 20261218 | 6 → 1 → 0 | 1 | 1 | 10 |

**PASS** for all original gates and all three seeded runs. Across 90,000 sampled placements, maximum absolute errors were below 0.000001° for mean Lahiri, 0.000023° for Lagna, 0.000261° for Saturn and 0.004943° for any graha. The 54 review-band placements on 50 charts all match on D1. The three finer grids still differ on 2, 4 and 36 charts. The original 150-chart oracle was regenerated unchanged from the last independent regeneration. All 24 [ingress fixtures](__tests__/fixtures/kundali-swiss-ingress.json) pass the original angular and exact sign checks. Any sampled sign disagreement continues to fail the audit.

**Reported holdout resolved.** Chennai, 3 November 1966 at 11:45 IST, retrograde Saturn is at 330.000287567° in Vedansh and 330.000289285° in Swiss. Both are Meena. The 330° crossings are 11:55:24.421 and 11:55:28.150 IST respectively. Both place Saturn in Meena at 11:55 and in Kumbha at 11:56. The one-minute check at birth is stable. At +11 minutes the sign changes.

**Known exact-sign disagreement outside the samples.** For the direct crossing on 29 March 2025 Vedansh changes at 21:44:20.519 IST and Swiss at 21:45:09.163. At 21:45:00 IST Vedansh gives 330.000055191° (Meena) and Swiss 329.999987191° (Kumbha). Both give Kumbha at 21:44 and Meena at 21:46. The [integration test](__tests__/lahiri.integration.test.ts) checks this additional case for boundary proximity and minute sensitivity. It is separate from exact sign parity. To reproduce either reference time, bisect the sign of Swiss Saturn longitude minus 330° over the enclosing UTC hour with the pinned files and flags above. Clock readings are rounded to milliseconds. No universal sign guarantee follows from a passing sample.

### Downstream verification

[Integration tests](__tests__/lahiri.integration.test.ts) cover a saved Mumbai profile on 21 October 2025 at 09:36 IST. Swiss Moon 179.997252° places it in Kanya, Chitra pada 2. This corrects the previous Tula assignment. A minute later the Moon is in Tula. The checks compare fresh and stored profiles, Janma Tithi, Guna Milan, Namkaran, Muhurat, Gochar and Rashifal transit houses. No derived chart is written to the roster.

- For 10 December 2024 at 19:20 UTC, Swiss Moon 353.4216425189124° puts Mercury's start at 2016-05-01 02:52:57.868 UTC. Add 17 years for the end. Rahu starts after 67/120 and ends after 85/120 of that span. [Report tests](__tests__/kundaliReport.engine.test.ts) check all four instants against this independent calculation, accounting for the measured Moon delta within one minute. The app runs about 8h38m earlier, which changes the IST start dates for Mercury and Rahu relative to Swiss. The app's Mahadasha end is 02:41 IST on 1 May 2033. Retain the IST date even when the UTC date differs.
- For 14 August 1992 at 00:12 UTC, Swiss Moon 303.94358752086856° puts the Saturn transition at 18 January 2028 09:50 UTC after the balance of Mars, Rahu and Jupiter. The Prashna regression checks both 17 and 19 January. For Bengaluru on 26 October 2026, Swiss `mooncross_ut(360/27)` in sidereal mode gives 17:41:28 IST, matching the share card minute.
- Rebuild with `TZ=Asia/Kolkata npx tsx scripts/gen-precomputed-observances.mts`. Both Ujjain calendars changed the same three dates in 2024–2035. The solar rule uses the IST transit day. See [15 May 2025](https://www.drikpanchang.com/sankranti/sankranti.html?year=2025) and [17 July 2030 at 00:16](https://www.drikpanchang.com/planet/transit/surya-transit-date-time.html?year=2030). The [2030 festival calendar](https://www.drikpanchang.com/calendars/hindu/hinducalendar.html?year=2030) lists observance on 16 July. This distinction matters for ritual timing. For Karthigai, Swiss `rise_trans` at 23.1765° N, 75.7885° E, 494 m gives sunrise Moon longitudes 26.648158° and 39.302324° on 4 and 5 October 2031 respectively. Only the latter is within Krittika [26⅔°, 40°).
- Day cache v9 also invalidates Pitru solves. Observance cache v18 invalidates v16 (festival rules only) and v17 (instant-based Lahiri only). Saved IDs, follows, profile schema and report format are unchanged. Rebuild both calendars and recheck cache versions when integrating parallel rule changes. See [unreleased notes](../../../docs/releases/kundali-precision.md).


### Revised-head verification at `50291aee6`

- **PASS** TypeScript, focused ESLint, 935 engine tests, 467 targeted Jest tests, 319 data, 49 Ask and 59 widget tests. The 24 bundled year-system entries regenerated without further changes. All 624 observance checks passed with zero known divergences or anchor drift. No further cache version change since the first revision, which has not shipped.
- **PASS** rebuilt local release variants with the existing generated native projects. Same synthetic birth and devices as below. Both platforms followed Panchang → Jyotish → create → all four Kundali tabs → full reading → Back → restart → saved Kundali → Daily Rashifal. Both showed Vrischika rising, Simha Moon, Magha, Sun in house 1, Moon in house 10 and Ketu–Mercury with the Mahadasha ending 24 October 2027. Both reopened the same profile and selected Simha for Rashifal. Android relaunched offline and Gochar showed Saturn in Meena in houses 8 from Moon and 5 from Lagna.
- **Automation limits** iOS passed via Maestro. Android Maestro stopped on launcher widget prompts and then stalled waiting for idle. Dismissed the prompts and verified the installed app directly through ADB including hardware Back. The native smoke covers the saved Ujjain journey. The Saturn crossing cases are engine tests. No screen or string edits. Remote workflow status is recorded separately in the review.
- In a local Node sample of 101 successive days from 10 December 2024, median and 95th percentile wall time were 0.25/0.49 ms per chart and 3.93/5.58 ms per upcoming ingress scan. A single Earth-relative Saturn longitude took about 0.037 ms versus 0.008 ms before adding the series over 5,000 Node calls. These measurements do not establish native frame times. Boundary review and time perturbations remain on demand.

### Native regression evidence at `3deddde88`

- **PASS** English, Standard, synthetic Ujjain birth on 1 December 2026 at 06:00 IST. Tested the local iPhone 16 simulator (iOS 26.5, Release, simulator-only deployment target override 16.0 for Pods) with Maestro and Android API 36 (local release variant, debug signing, 4.5 GiB emulator) through ADB. Panchang → Jyotish → create → Overview, Chart, Grahas, Dasha → full reading → Back → restart → saved chart → Daily Rashifal. Android restart ran with Wi-Fi and mobile data disabled.
- Swiss gives Lagna 212.551420° and Moon 131.627300°. Both builds showed Vrischika rising, Simha Moon, Sun in house 1 and Moon in house 10, Ketu–Mercury and 24 October 2027 as the Mahadasha end. Both reopened the same birth and used Simha for Rashifal. Reports showed Magha. Android Overview also showed pada 4.
- **PASS** Android Gochar followed Simha and Vrischika. Guna Milan for 1 and 6 December 2026 at 06:00 IST showed 12.5/36, matching the pure calculation. The personal Griha Pravesh detail for 30 December used Magha and Simha and showed Meena Lagna for 12:07–12:36 IST. Swiss Lagna was 340.797° and 350.443° at the two ends. The Namkaran release gate remained closed. Its lunar input and naming flow were tested in the engine and component suites.
- **Limits.** The stock Android debug smoke failed during setup, including a low-memory exit on a 2 GiB emulator. The focused installed journeys above used separate local release builds. No signed distribution, complete low-memory certification, all-language visual matrix or native export handoff was tested. No presentation or export implementation changed.

## Sripati Bhav Chalit · 18 December 2026

[Decision and gates](../../../docs/roadmap/prds/47-kundali-precision-and-charts.md#21-decision--18-december-2026). The [projection](bhavChalit.ts) uses the D1 Lagna and grahas. It projects local apparent sidereal time onto the true ecliptic at the upper meridian, then subtracts apparent Lahiri. House centres trisect the four ecliptic quadrants. The sandhis between centres are shared, with the next house owning an exact crossing. This is a derived comparison only. It has no startup, screen, report or saved-data caller.

From `mobile/`, use Python 3.11 with `pyswisseph==2.10.3.2` for generation. The script reads the existing synthetic UTC instants and city coordinates. It uses [Swiss Ephemeris](https://www.astro.com/swisseph/swephprg.htm) 2.10.03 with `SIDM_LAHIRI` and `FLG_SIDEREAL`. The returned MC, Porphyry centres and Sripati starts come directly from `houses_ex`. The test assigns the separate Swiss graha longitudes to the nearest preceding Swiss boundary. No app calculation enters the fixture.

```sh
python3 scripts/generate-sripati-reference.py | cmp - src/panchang/__tests__/fixtures/kundali-sripati.json
TZ=Asia/Kolkata node_modules/.bin/tsx --test src/panchang/__tests__/bhavChalit.test.ts
```

| Check | Observed across 15 cities × 10 instants | Gate |
| --- | --- | --- |
| Upper meridian | 0.00000427° maximum error | ≤0.012° |
| 1,800 centres | 0.00001291° maximum error | ≤0.012° |
| 1,800 starts | 0.00001008° maximum error (rounded up) | ≤0.012° |
| Chalit houses | 1,350 of 1,350 match the independent reference | Exact |

306 placements use a different house than whole-sign D1 in this matrix. This reflects the two house conventions. It gives no population estimate or guarantee near other crossings. Tests check each start and both sides, the 360° wrap, unequal spans and unchanged natal data. Ujjain on 14 August 1992 at 05:42 IST moves Moon 8 → 7, Rahu 6 → 5 and Ketu 12 → 11 while preserving the report. Chennai on 3 November 1966 at 11:45 IST retains every house, including Saturn in Meena.

The [prior iOS run](https://github.com/persisharma/aadhyatma/actions/runs/50006740020/job/154147705178) failed on pre-correction expected dates. For the Ujjain fixture the independent Mars end plus 18 Rahu years gives 18 January 2012 IST. Adding 16 Jupiter years gives 18 January 2028. Rahu starts 102/120 of the way through Jupiter on 25 August 2025 IST. The recorded screen and app agree. Only the two Maestro expectations changed. A native rerun is a separate gate.

## Divisional signs and fourth D1 sample · 18 December 2026

The [D9/D10 audit and reproduction steps](../../../docs/roadmap/conventions/kundali-divisions.md) extend the historical three runs above. The 150-chart baseline passes. Seed 20261219 adds one D1 sign disagreement for retrograde Jupiter on 23 April 2019 IST. The stricter optional `--divisions` check also reports four D9 and six D10 sign differences across all four seeds. The shared engine and production patch are unchanged. Keep the wider accuracy gate open.
