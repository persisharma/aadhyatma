# Ahmedabad observance audit follow-up · 13 December 2026

Reviewed against main `37fcae6`. These are civil-day rules and local intervals.
The dates below are independent test references. The engine computes each city
offline. Its published-clock tolerance is three minutes with exact civil dates.
All Ahmedabad examples use IST, latitude 23.0225, longitude 72.5714, elevation 53 m.

## Observances

- **Durva Ashtami** falls on 7 September 2027. [Nirnaya Sindhu, Bhadrapada,
  Durvashtami](https://whm.cdsharma.in/dharma-nirnay?g=ns&p=17&t=path)
  prefers the earlier Ashtami joined to Saptami and discusses Rauhina,
  Jyeshtha, Mula and the exception if the stars cannot be avoided.
  Check the ninth daylight muhurta for Ashtami on consecutive days. Prefer
  the earlier qualifying day, switching to a clear candidate if necessary.
  Retain the first when both are obstructed. If neither qualifies, retain
  the sunrise match. The latter is a fallback. The special Agastya and solar
  sign traditions remain outside this regional calendar decision.
  [Prokerala](https://www.prokerala.com/festivals/durva-ashtami.html) gives
  18 September 2026, 7 September 2027 and 27 August 2028.
  [Drik Gujarati](https://www.drikpanchang.com/gujarati/calendar/gujarati-calendar.html?geoname-id=1279233&year=2027)
  separately places Radhashtami on 8 September 2027.
- **Gujarati Bol Choth** retains the existing cow-and-calf observance,
  both stories and the saved `bahula-chaturthi` ID.
  [myPanchang](https://www.mypanchang.com/hi/bahulachaturthi/ahmedabad?yr=2027)
  specifies the last three daylight muhurtas and gives 16:33–19:07 on
  21 August. [BAPS](https://www.baps.org/Calendar/2027/August.aspx) agrees
  on the date. The Chaturthi overlap is about 14 minutes on the 20th and
  154 on the 21st. Using the longer overlap reproduces adjacent published
  years as well. Sunrise on equal or absent coverage is an implementation
  fallback. Show only the intersection for cow worship. Sankashti and
  Bhadwa Chauth retain moonrise on the 20th.
- **Thai Pusam** follows the [published Tamil selection rule](https://purohit.io/festivals/thaipusam?city=ahmedabad).
  Use the later Poosam if the solar month contains two. Prefer unique
  daytime Poosam with Purnima, then Poosam at sunrise. The overlap gives
  22 January 2027 even though Poosam touches sunrise on the 23rd.
  [Drik 2025](https://www.drikpanchang.com/festivals/thaipusam/thaipusam-date-time.html?year=2025)
  and [Om Muruga 2033](https://ommurugacalendar.com/festivals/thaipusam?la=en&year=2033)
  cover the later returns.

## Ritual windows

- **Holika Dahan** stays on 21 March 2027. [Drik Ahmedabad](https://www.drikpanchang.com/festivals/holi/festivals-holika-dahan-timings.html?geoname-id=1279233&year=2027)
  gives 18:51–21:13 and [Delhi](https://www.drikpanchang.com/festivals/holi/festivals-holika-dahan-timings.html?geoname-id=1261481&year=2027)
  gives 18:33–20:55. On Purnima, the fourth prahara begins 22.5 proportional
  ghatis into Vishti. The preceding three are Punchha
  ([Muhurta Chintamani, university text](https://www.uou.ac.in/sites/default/files/slm/MAJY-507.pdf#page=162)).
  The published Punchha is 01:26–02:31 on the 22nd, then Mukha until 04:20.
  When Punchha starts after the local night midpoint, label the Pradosh
  exception and clip to Purnima before Punchha. Other unresolved late
  Bhadra cases retain guidance. The shifted-evening branch remains separate.
- **Diwali** follows [Dharma Sindhu, Lakshmi Pujan](https://www.transliteral.org/pages/z80505062219/view)
  for Pradosh during Amavasya. [Drik Ahmedabad](https://www.drikpanchang.com/festivals/lakshmipuja/festivals-lakshmipuja-timings.html?geoname-id=1279233&year=2027)
  gives 18:04–19:05 on 29 October, with Vrishabha from 19:02.
  Include the fixed-lagna preference within this interval. The
  [Delhi 2026](https://www.drikpanchang.com/festivals/lakshmipuja/festivals-lakshmipuja-timings.html?geoname-id=1261481&year=2026)
  fixture checks both intervals. Dhanteras keeps its own earlier recipe.

## Delivery

Bump the city observance cache to v15. Preserve follows and day inputs.
Run the precomputed generator in Asia/Kolkata for both systems, 2024–2035.
Compare the old and new lists by rule ID and date. Only Durva Ashtami,
Bahula Chaturthi and Thai Pusam may change. Use the real day matcher, ritual
solver and share formatter in the Ahmedabad regression suite.
