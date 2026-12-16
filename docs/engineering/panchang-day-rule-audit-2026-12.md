# How Vedansh selects these observance days

## Scope and evidence

Compared with `7a5ad6dcc`, 17 Ujjain observance dates move by one day across
2024–2035. The same 17 changes occur in each of Purnimant and Amanta. Six IDs
change, counting the two pakshas separately. The tithi itself, rule IDs,
followed vrats, regional lenses and notification preferences stay unchanged.
City cache v18 replaces v16 scans that used a yearly Lahiri approximation
and v17 scans that used the earlier festival rules. Ujjain remains the
bundled fallback while another city's scan is pending.

Vedansh calculates the tithi from geocentric lunar elongation and uses local
sunrise and sunset on Indian civil dates. A published date is a comparison.
Record the rite, the tradition and the astronomical interval before changing
a rule. Neither matching a publisher nor passing an internal calculation
establishes that a convention is universal.

## Monthly Pradosh

[Dharma Sindhu, Trayodashi nirnaya](https://whm.cdsharma.in/dharma-nirnay?g=ds&p=4&t=path)
places the vrata in the first three night muhurtas. Measure the intersection
of Trayodashi with sunset through one fifth of the night ending at the next
sunrise. Use the actual tithi boundaries. A midpoint can miss an entire
eligible evening, as on 15 October 2028.

### Decision and evidence

For both monthly vrats, compare unrounded overlap durations at the selected
location. Keep this decision separate from other evening observances.

| Trayodashi in the two local Pradosh windows | Vedansh selects |
|---|---|
| Only one evening, including partial coverage | That evening |
| Both evenings fully covered | Second, even when the nights differ in length |
| Both touched, at least one partial, unequal coverage | Longer overlap |
| Equal partial coverage | Second |
| Neither touched | Later sunrise anchor, without inventing a puja window |

**Why this interpretation.** Dharma Sindhu allows an earlier evening with
more coverage if there is enough time for Shiva puja and the night meal
(nakta). Its [Nakta passage](https://www.transliteral.org/pages/z80420215457/view)
explicitly cautions against using greater duration alone. The
[IGNOU explanation, p. 278](https://egyankosh.ac.in/bitstream/123456789/80295/1/Unit-2.pdf#page=13)
asks whether the rites can finish before Trayodashi ends. In a two-evening
case the tithi continues overnight, so Vedansh treats this condition as
satisfied for the first evening. This is an inference. The engine does
not measure the time a household needs or certify that both rites fit
inside Pradosh. A stricter reading of *tadadhikyam* could require the
additional time itself to suffice.

| Alternative considered | Verdict and reason |
|---|---|
| Always take the second evening | A valid alternative described by IGNOU under Kalamadhava. It omits Dharma Sindhu's allowance for the first evening. In Ujjain this would change 15 of the 28 two-evening cases in 2024–2035. |
| Require one muhurta for the rites or a fixed margin between evenings | Rejected. Neither passage specifies a numeric minimum. The three muhurtas define the comparison window. |
| Sample only sunset, sunrise or the midpoint | Rejected. A partial overlap can miss a sample. |
| Copy a publisher's dates or take a vote | Rejected. The local calculation works independently of publisher availability and makes disagreements inspectable. |

### Ujjain dates changed relative to main

Independent Swiss Ephemeris overlaps below are in minutes, earlier evening
first. Dates in the last column are the new Ujjain dates. The comparison
includes every occurrence, including years with 13 of one paksha.

| Paksha | Previous date | Earlier / later minutes | Selected date |
|---|---|---|---|
| Shukla | 19 Jul 2024 | 37 / 28 | 18 Jul 2024 |
| Krishna | 4 Jan 2027 | 137 / 159 | 5 Jan 2027 |
| Krishna | 4 May 2027 | 62 / 36 | 3 May 2027 |
| Krishna | 16 Oct 2028 | 73 / 0 | 15 Oct 2028 |
| Krishna | 10 Apr 2029 | 71 / 137 | 11 Apr 2029 |
| Krishna | 27 Jun 2030 | 78 / 125 | 28 Jun 2030 |
| Krishna | 21 Jan 2031 | 26 / 0 | 20 Jan 2031 |
| Krishna | 1 Sep 2032 | 110 / 137 | 2 Sep 2032 |
| Shukla | 31 Mar 2034 | 110 / 120 | 1 Apr 2034 |
| Krishna | 7 Dec 2034 | 135 / 159 | 8 Dec 2034 |
| Shukla | 20 Feb 2035 | 41 / 0 | 19 Feb 2035 |

Keep 25 December 2031, 28 June 2034 and 17 June 2035 unchanged.
The first evening has more coverage in each case (157/87, 125/73 and
125/72 minutes respectively). The earlier blanket second-day proposal
would have shifted all three.

### Publisher checks, 16 December 2026

The Ujjain examples below use the same coordinates for each calculation.
Publisher links show their calendar outputs. They do not establish the
publisher's internal algorithm.

| Ujjain evenings | Minutes, first / second | Vedansh | Drik | AstroSage | Prokerala |
|---|---:|---|---|---|---|
| 18–19 Jul 2024 | 37.2 / 27.5 | 18 | [18](https://www.drikpanchang.com/vrats/pradoshdates.html?year=2024&geoname-id=1253914) | [18](https://panchang.astrosage.com/festival/pradosh-vrat?date=2024&language=en&lid=1253914) | [19](https://www.prokerala.com/astrology/pradosh-vrat-19-july-2024-timings.htm) |
| 4–5 Jan 2027 | 137.2 / 158.8 | 5 | [5](https://www.drikpanchang.com/vrats/pradoshdates.html?year=2027&geoname-id=1253914) | [5](https://panchang.astrosage.com/festival/pradosh-vrat?date=2027&language=en&lid=1253914) | [5](https://www.prokerala.com/astrology/panchang/2027-january-05.html) |
| 3–4 May 2027 | 61.9 / 35.7 | 3 | [3](https://www.drikpanchang.com/vrats/pradoshdates.html?year=2027&geoname-id=1253914) | [3](https://panchang.astrosage.com/festival/pradosh-vrat?date=2027&language=en&lid=1253914) | [3](https://www.prokerala.com/astrology/panchang/2027-may-03.html) and [4](https://www.prokerala.com/astrology/panchang/2027-may-04.html) |
| 16–17 Jan 2030 | 126.5 / 122.2 | 16 | [16](https://www.drikpanchang.com/vrats/pradoshdates.html?year=2030&geoname-id=1253914) | [16](https://panchang.astrosage.com/festival/pradosh-vrat?date=2030&language=en&lid=1253914) | [17](https://www.prokerala.com/astrology/panchang/2030-january-17.html) |

In New Delhi the same January 2030 tithi overlaps for 114.7 and 137.9
minutes. Vedansh selects 17 January there. [Drik](https://www.drikpanchang.com/vrats/pradoshdates.html?year=2030&geoname-id=1261481)
lists the 17th and [AstroSage](https://panchang.astrosage.com/festival/pradosh-vrat?date=2030&language=en&lid=1261481)
lists the 16th. Both calendar systems test the city split.

For the annual comparison, vary the year in the linked Ujjain lists,
confirm the city heading and compare the set of civil dates against
`pradoshUjjain.ts`. Drik matched all 198 dates returned for 2024–2031.
AstroSage matched 292 of 297 expected dates for 2024–2035. Its lists
give 22 Jan 2024, 28 Feb 2026, 29 Dec 2032 and 31 Mar 2034 where the
second evening has greater coverage (51/152, 14/40, 27/86 and 110/120
minutes). Its [2029 list](https://panchang.astrosage.com/festival/pradosh-vrat?date=2029&language=en&lid=1253914)
omits the 4 November occurrence where both evenings have zero overlap.
Prokerala was checked only on the examples shown above.

## Other six changes

| Observance | Previous → selected | Selection and limits |
|---|---|---|
| Makar Sankranti | 14 → 15 January in 2027, 2031 and 2035 | [Dharma Sindhu, Sankranti](https://whm.cdsharma.in/dharma-nirnay?g=ds&p=1&t=path) gives the next daylight for a night ingress into Makara, with a three-ghati evening exception. Keep an ingress through local sunset + 72 minutes on that civil date. An ingress after midnight but before dawn already belongs to the upcoming daylight's civil date. The other solar rows still mark the ingress. |
| Vasant Panchami | 1 Feb → 31 Jan 2028 | [Dharma Sindhu, Magha](https://cdsharma.in/dharma-nirnay?g=ds&p=19&t=path) selects day two only when it alone has Purvahna. Vedansh uses Pratah and Sangava, ending at the start of Madhyahna (40% of daylight), following the [five-part day](https://vedicpupil.in/hi/library/books/matsya-purana/chapter-4). Panchami starts about 07:15 on 31 Jan and ends about 09:28 on 1 Feb. Both mornings qualify. A definition extending to solar noon could differ in other years. |
| Dhanteras | 16 → 15 Oct 2028 | [Dharma Sindhu, Yama lamp](https://cdsharma.in/dharma-nirnay?g=ds&p=16&t=path) ties the rite to nightfall. Vedansh uses positive Pradosh overlap, with the [later day for both or neither](https://astroscorpio.com/dhanteras/2026). The 15th has about 73 minutes and the 16th has none. On 3–4 Nov 2029 neither evening overlaps in Ujjain. Keep 4 Nov under this convention even if a publisher lists 3 Nov. |
| Ahoi Ashtami | 25 → 26 Oct 2032 | [Evening worship and star or moon sighting](https://shivpanchang.com/festival/ahoi-ashtami) motivate a separate evening rule. Ashtami begins about 19:04 on the 25th. The 26th has the whole evening window, versus about 80 minutes on the 25th. Prefer the full second evening, otherwise the longer overlap, with a tie going to the sunrise day. This is an explicit household-calendar convention. No universal Ahoi tie-break or prediction of visible stars is claimed. |

Swiss Ephemeris with Lahiri places the three late Makara ingresses near
21:10, 21:52 and 22:28 IST. Vedansh uses the shared instant-based Lahiri
calculation. Each ingress is well past Ujjain's cutoff of about 19:13.
A near-boundary ingress warrants renewed comparison.

The generic evening midpoint rule stays unchanged for Diwali, Bachh Baras,
Parashurama Jayanti and Dattatreya Jayanti. The puja window on a selected
day can have additional constraints such as Vrishabha lagna. No unrelated
date changes were found. Thai Pusam, Durva Ashtami and Bol Choth were already
handled by their own rules.

## Reproduction

Run from `mobile/` with dependencies installed. The Python audit is optional
developer tooling and has no mobile runtime dependency.

```sh
uv run --python 3.11 --with pyswisseph==2.10.3.2 python scripts/check-pradosh-ephemeris.py
TZ=Asia/Kolkata npx tsx scripts/gen-precomputed-observances.mts
VERIFY_YEARS=2024-2035 npm run verify:observances
npm run test:engine
```

The Python check enumerates both Trayodashis directly from 144° and 324°
elongation crossings, ending 12° later, using Moshier, Ujjain at 23.1765° N,
75.7885° E, 494 m and local solar rise/set. It checks all 297 dates in
`pradoshUjjain.ts` using independent astronomy and the same day convention. The TypeScript verifier compares the complete
series in both calendars and the existing annual subset. Its annual
calculations share astronomy inputs with the app. Regression tests check
the live matcher and table on both sides of each moved date, the January
2030 city split and the Makar cutoff. These checks do not certify every
tradition, every city, or every catalog entry independently.

## Narak Chaturdashi and the Deepavali timeline

[Dharma Sindhu, Ashvina Krishna Chaturdashi](https://cdsharma.in/dharma-nirnay?g=ds&p=16&t=path)
ties Abhyanga Snan to pre-sunrise moonrise. In Vedansh the first qualifying
moonrise wins. If neither qualifies, retain the morning with Chaturdashi
before sunrise. When the tithi skips sunrise entirely, take the morning
after it opens. This selects the observance day without promising a precise
bath time or changing other Chaturdashi rites.

Ujjain checks with Swiss Ephemeris (Moshier, times approximate, IST) follow.
The app uses the geometric lunar centre for moonrise. Apparent upper-limb
rise can differ by several minutes.

| Year | Chaturdashi interval | Decision |
|---|---|---|
| 2028 | 16 Oct 15:46 to 17 Oct 12:06 | The 17th covers pre-dawn moonrise. Lakshmi Puja falls that evening. |
| 2030 | 25 Oct 07:11 to 26 Oct 04:41 | Both moonrises and sunrises miss the tithi. Choose 26 Oct. |
| 2031 | 13 Nov 05:37 to 14 Nov 04:25 | Both moonrises miss, but 13 Nov has pre-sunrise coverage. |

For Delhi in 2030 [Purohit](https://purohit.io/festivals/narak_chaturdashi/2030)
falls back to the opening date. [Drik](https://www.drikpanchang.com/festivals/abhyangsnan/festivals-abhyangsnan-timings.html?lang=en&year=2030)
uses the following morning. Vedansh follows the skipped-tithi bath exception in
the text above. The 2030 change is the only additional Ujjain move in 2024–2035.
The timeline now resolves all five rules by date. No civil gap implies a rite.

For the [day-long Pradosh practice](https://nyganeshtemple.org/pradosham/),
the fasting window starts at sunrise on the selected day and ends after
evening Shiva puja. On 3 May 2027 in Ujjain the day starts in Dwadashi.
Waiting for a Trayodashi sunrise would put the start after that evening's puja.
