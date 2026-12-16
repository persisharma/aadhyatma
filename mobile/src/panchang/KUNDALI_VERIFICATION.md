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

Run on 24 July 2026:

| Check | Result |
|---|---:|
| Charts | 150 |
| Graha placements | 1,350 |
| Maximum ayanamsa difference | 0.004345° |
| Maximum Lagna difference | 0.009195° |
| Maximum graha-longitude difference | 0.009331° |
| Lagna-rashi mismatches | 0 |
| Graha-rashi mismatches | 0 |
| Nakshatra mismatches | 0 |
| Pada mismatches | 0 |
| Whole-sign-house mismatches | 0 |
| Retrograde-state mismatches | 0 |
| First Mahadasha-lord mismatches | 0 |
| Birth Antardasha-lord mismatches | 0 |
| Maximum first-Mahadasha boundary delta | 4.452 days |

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
# Separately regenerate only the six Swiss ingress brackets and compare before committing.
python scripts/audit-kundali-precision.py --ephemeris-path "$EPHE" --write-edges "$EPHE/edges.json"
cmp "$EPHE/edges.json" src/panchang/__tests__/fixtures/kundali-swiss-ingress.json
```

**FAIL on the baseline.** The command prints JSON and exits 1 for D1 sign differences or angular errors beyond the existing limits. Do not suppress its exit status or substitute the passing 150-chart result. Normal engine tests also check sign and longitude 12 hours either side of the three disputed instants. These six brackets are generated by Swiss alone and do not resolve the central disagreements.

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

The experiment removes the three angular outliers but leaves one D1 discrepancy (Kolkata). Investigate mean versus apparent longitude and nutation conventions before changing the shared model. Compare candidate results on unseen instants too. Preserve decimal-year Kundali inputs and audit calendar-year Panchang callers separately. Any change to the shared offset can move Panchang transitions, Muhurat, birth signs, Guna Milan, Namkaran, Dasha, transits and report dates. Check persisted caches, regenerate the independent corpus and review those changes before rollout.

### Epoch and nutation experiment — offline only

The script also tests a candidate that can be computed without a runtime oracle. It uses the Swiss mean Lahiri value at JD 2451545 UT (`swe.get_ayanamsa_ut(2451545.0)` in the configured SIDM_LAHIRI mode), keeps the current 0.01396° annual rate per 365.25 days and subtracts Astronomy Engine's nutation in longitude (`e_tilt().dpsi` in arcseconds divided by 3600) for apparent positions and Lagna. Mean Rahu and Ketu use only the mean correction. This is a post-processing experiment on the existing chart. It does not recompute Dasha, speed, transits, chart interpretations or Panchang.

Run the same command with `--baseline` for the 150 reference charts and `--seed 20261217` for a second synthetic sample. The exit code always reflects the current app model. Compare `divisions` with `epochAndNutationExperiment.divisions` in stdout.

| Sample | D1 charts differing, current → trial | 9 segments | 10 segments | 60 segments |
| --- | ---: | ---: | ---: | ---: |
| Original 150 | 0 → 0 | 0 → 0 | 0 → 0 | 1 → 0 |
| Seed 20261216 | 3 → 0 | 27 → 0 | 32 → 3 | 201 → 28 |
| Seed 20261217 | 5 → 0 | 37 → 6 | 41 → 3 | 246 → 24 |

The trial's maximum absolute position error over these runs was below 0.0054°. The original 150-chart data regenerated locally with floating-point differences up to 3.32e-11° for graha longitude, 9.53e-10° for Lagna and 3.32e-8°/day for speed. Non-numeric fields matched. The checked-in corpus remains unchanged.

**Pending before adoption.** Validate the frame convention separately for planets, mean nodes and the horizon calculation. Verify the actual shared-path implementation against the full corpus and independent boundary instants, including Dasha and all sibling callers. Compare exact sector ownership across existing consumers before wiring the new helpers. For example, flooring `(7 * 360 / 27) / (360 / 27)` in JavaScript yields 6, while the rational start of sector 7 belongs to 7. The new segment helper tests this independently. Existing natal and Panchang flooring have not been migrated. Keep birth-time sensitivity separate from ephemeris error.
