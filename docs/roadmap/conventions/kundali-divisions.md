# Navamsa and Dashamsa · PRD-47 §2.2

18 December 2026 · Calculation review only. The [projection](../../../mobile/src/panchang/kundaliDivisions.ts) is separate from the stored profile, D1, interpretations, reports, Dasha and Gochar. It has no screen or startup caller.

## Rules and worked examples

Use the forward sign sequences in [Brihat Parashara Hora Shastra, chapter 6, verses 12–14](https://kalkaisa.com/en/shodh/granth/brihat-parashara-hora/6), checked against [R. Santhanam's translation and tables](https://storage.yandexcloud.net/j108/library/hr6fkynz/Maharishi_Parashara_-_Brihat_Parasara_Hora_Sastra_%28Vol._1%29.pdf#page=71). The reversed order in verse 14 concerns the presiding deities. Count signs forward for both parities. Count the starting sign as one.

- **D9** divides each sign into nine parts of 3°20′. Start from the natal sign for movable signs, its ninth for fixed signs and its fifth for dual signs. At 10° in Vrishabha the fourth part begins. Count Makara, Kumbha, Meena, Mesha. At 10° in Mithuna the fourth part is Makara.
- **D10** divides each sign into ten parts of 3°. Start from the natal sign for odd signs and its ninth for even signs. At 9° in Vrishabha the fourth part begins in Mesha. At 30° absolute longitude both sides map to Makara. At 60° the result jumps from Tula to Mithuna. Derive the neighbouring sign by mapping the adjacent part.
- Map the unrounded sidereal Lagna and all nine grahas separately using start-inclusive intervals. Count whole-sign houses from that division's Lagna. A changed Lagna can move a planet to a different house even when its sign is stable. Never use these houses for D1 readings.
- The 0.012° review band uses the original longitude. Flag a different sign across the edge. The time comparison computes two specific endpoints at the requested offset, with no claim about intervening instants. Never round, change the saved time, or infer a time error from proximity.

## Independent checks

[Regression tests](../../../mobile/src/panchang/__tests__/kundaliDivisions.test.ts) check all 108 and 120 starts, both sides, wrap, all twelve ascendants, house reconstruction, immutability and offset comparisons. The original 150-chart reference matrix passes for both divisions. The full audit independently maps Swiss longitudes by binary search and a table of starting signs. It exits nonzero on **any** sign disagreement, including those flagged for review. A passing boundary test means the alternative is identified, not that the reference agrees.

From mobile with the [pinned reference environment](../../../mobile/src/panchang/KUNDALI_VERIFICATION.md#reference) and EPHE pointing to the verified files, run each check independently.

```sh
TZ=Asia/Kolkata node --import tsx --test src/panchang/__tests__/kundaliDivisions.test.ts
python3 scripts/audit-kundali-precision.py --ephemeris-path "$EPHE" --baseline --divisions
for seed in 20261216 20261217 20261218 20261219; do
  python3 scripts/audit-kundali-precision.py --ephemeris-path "$EPHE" --seed "$seed" --divisions
done
```

Disagreements below count positions separately for each chart type. Each seed supplies 3,000 charts with ten positions each. A single Jupiter disagreement affects all three columns in the fourth sample.

| Sample | D1 | D9 | D10 | Trial D1 | Trial D9 | Trial D10 |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| Reference 150 | 0 | 0 | 0 | 0 | 0 | 0 |
| 20261216 | 0 | 0 | 1 | 0 | 0 | 1 |
| 20261217 | 0 | 1 | 2 | 0 | 0 | 0 |
| 20261218 | 0 | 1 | 1 | 0 | 0 | 0 |
| 20261219 | 1 | 2 | 2 | 0 | 0 | 1 |

**FAIL · exact sign parity.** The review band identifies the Swiss alternative in all ten D9/D10 cases. D10 Saturn at 02:46 UTC on 13 September 1979 changes one minute earlier. D10 Jupiter at 13:05 UTC on 11 June 2009 is stable at both one-minute endpoints.

**New D1 holdout.** At 01:34 IST on 23 April 2019 in Srinagar, retrograde Jupiter is at 240.001019632° in Vedansh (Dhanu) and 239.999393528° in Swiss (Vrischika). Bisection over 18:00–22:00 UTC on 22 April gives crossings at about 02:13:06 IST and 01:10:43 IST respectively. The mean Lahiri difference is less than 0.000001°. This exceeds the duration of the previously documented Saturn ambiguity. Preserve the exact sign checks and reopen the shared precision review.

## Reproducible isolated trial

The [generator](../../../mobile/scripts/generate-vsop-patch.py) can emit an additional development diff. Use a disposable copy with the normal Earth and Saturn patch already installed. The default generator remains byte-identical. Use the same Python environment as above.

```sh
for suffix in mer ven mar jup; do
  curl -fsSL "https://cdn.jsdelivr.net/gh/ctdk/vsop87@master/VSOP87B.$suffix" -o "$EPHE/VSOP87B.$suffix"
done
python3 scripts/generate-vsop-patch.py "$EPHE" --trial > "$EPHE/extra-planets.diff"
patch -p1 < "$EPHE/extra-planets.diff"
# Repeat the baseline and four audit commands in the disposable copy.
```

This applies the existing VSOP87B coefficient rule to Mercury, Venus, Mars and Jupiter. Both module builds reproduce the candidate. The CommonJS file grows by 66,055 bytes before bundling. The trial places the same Jupiter crossing at 01:11:39 IST. It still disagrees on D10 Saturn and Moon. A separate 10⁻⁸ cut-off for all six bodies increased the CommonJS file to 717,921 bytes and introduced another D10 Mars disagreement in seed 20261218. Neither trial is active. Review downstream effects on existing birth charts, transit dates, reports and performance before any shared calculation change. Repeat all independent checks after a change.
