import assert from 'node:assert/strict';
import { test } from 'node:test';

import { getObservancesForDate, isObservanceDataReady, matchesLunarTithiRuleOnDate, resolveObservancesForYear, resolveObservancesForYearLive, searchObservances } from '../festivalEngine';
import { getRuleById } from '../vratCatalog';

// CI guard for the "Janmashtami one lunar month early" class of bug. The full cross-check
// (engine vs independently muhurta-recomputed dates for every major festival, 2025-2027)
// lives in scripts/verify-observances.mts (`npm run verify:observances`) — too heavy for a
// unit run. Here we assert, fast, against authoritative anchor dates (drikpanchang/Uj/IST)
// that every anchored festival lands on EXACTLY its published day. A ±1-day tolerance used
// to live here and hid Dussehra, Diwali, Dhanteras and Maha Shivaratri sitting a day late
// for years (Sept 2026 audit) — a day off is a wrong date, not a rounding error.
const iso = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
// The published references below start in 2023, a year before the baked table
// (2024–2035). The app fills such a year from a background scan (see
// `uncoveredYear.test.ts`), so here it is read straight from the live scan — the
// same rules, resolved once per year.
const liveYears = new Map<number, ReturnType<typeof resolveObservancesForYearLive>>();
function yearObservances(year: number) {
  if (isObservanceDataReady(year, 'purnimant')) return resolveObservancesForYear(year, 'purnimant');
  let live = liveYears.get(year);
  if (!live) {
    live = resolveObservancesForYearLive(year, 'purnimant');
    liveYears.set(year, live);
  }
  return live;
}

function engineDate(id: string, year: number): string | null {
  const o = yearObservances(year).find((x) => x.rule.id === id);
  return o ? iso(o.date) : null;
}
const dayDiff = (a: string, b: string) => Math.abs((new Date(a).getTime() - new Date(b).getTime()) / 86400000);

test('Vaikuntha Chaturdashi is searchable and calendar-visible on the published dates', () => {
  const id = 'vaikuntha-chaturdashi';
  const cases = [
    new Date(2025, 10, 4), new Date(2026, 10, 23), new Date(2027, 10, 12),
  ];
  for (const query of ['Vaikunth Chaturdashi', 'वैकुंठ चतुर्दशी', 'बैकुण्ठ चतुर्दशी']) {
    assert.ok(searchObservances(query).some((rule) => rule.id === id), query);
  }
  for (const system of ['purnimant', 'amanta'] as const) {
    for (const date of cases) {
      assert.ok(getObservancesForDate(date, system).some((item) => item.rule.id === id), iso(date));
    }
    for (let year = 2024; year <= 2031; year += 1) {
      const dates = resolveObservancesForYear(year, system).filter((item) => item.rule.id === id);
      assert.equal(dates.length, 1, `${system} ${year}`);
      const rule = dates[0].rule;
      assert.equal(rule.dayRule, 'nishita');
      assert.ok(matchesLunarTithiRuleOnDate(rule, dates[0].date, system), `${system} ${year}: bundled and live day differ`);
    }
  }
});

// Real published civil dates (Ujjain/IST). Source of truth — NOT engine output.
const ANCHORS: Record<string, string> = {
  'janmashtami:2025': '2025-08-15', 'janmashtami:2026': '2026-09-04',
  'maha-shivaratri:2025': '2025-02-26', 'maha-shivaratri:2026': '2026-02-15', 'maha-shivaratri:2027': '2027-03-06',
  'ganesh-chaturthi:2025': '2025-08-27', 'ganesh-chaturthi:2026': '2026-09-14',
  'diwali:2025': '2025-10-20', 'ram-navami:2025': '2025-04-06', 'narada-jayanti:2025': '2025-05-13',
  'holi:2025': '2025-03-14', 'dussehra:2025': '2025-10-02', 'navratri-start:2025': '2025-09-22',
};

test('every anchored festival lands on its published day exactly', () => {
  for (const [key, expected] of Object.entries(ANCHORS)) {
    const [id, yearStr] = key.split(':');
    const got = engineDate(id, Number(yearStr));
    assert.ok(got, `${key}: festival must resolve (got nothing)`);
    assert.equal(got, expected, `${key}: resolved ${got} but the published date is ${expected}`);
  }
});

// ─── Day-rule audit (Sept 2026) ──────────────────────────────────────────────
// Every date below was READ from a published almanac (Drik Panchang for New Delhi
// unless noted) while retagging each rule's day convention — never engine output.
// A rule whose convention is wrong fails here on the exact day, not in a warning.
const DAY_RULE_PUBLISHED: Record<string, string> = {
  // aparahna — Vijayadashami
  'dussehra:2024': '2024-10-12', 'dussehra:2026': '2026-10-20', 'dussehra:2027': '2027-10-09',
  'dussehra:2028': '2028-09-27', 'dussehra:2029': '2029-10-16',
  // pradosh — Lakshmi Puja, Dhanteras-family evening rites
  'diwali:2024': '2024-10-31', 'diwali:2026': '2026-11-08', 'diwali:2028': '2028-10-17',
  'diwali:2029': '2029-11-05', 'diwali:2030': '2030-10-26',
  'ahoi-ashtami:2026': '2026-11-01', 'parashurama-jayanti:2025': '2025-04-29',
  'dattatreya-jayanti:2024': '2024-12-14', 'bachh-baras:2026': '2026-09-07',
  // nishita — the midnight puja
  'maha-shivaratri:2028': '2028-02-23', 'maha-shivaratri:2029': '2029-02-11',
  'sharad-purnima:2024': '2024-10-16', 'sharad-purnima:2026': '2026-10-25',
  'kojagara-puja:2024': '2024-10-16', 'kojagara-puja:2026': '2026-10-25',
  // ratri — pradosh, else nishita
  'kaal-bhairav-jayanti:2024': '2024-11-22', 'kaal-bhairav-jayanti:2027': '2027-11-20',
  // madhyahna
  'sita-navami:2025': '2025-05-05', 'ganga-saptami:2025': '2025-05-03',
  'vat-savitri-vrat:2025': '2025-05-26', 'vat-savitri-vrat:2026': '2026-05-16',
  // sunset-last — Narasimha's sayankal
  'narasimha-jayanti:2024': '2024-05-21', 'narasimha-jayanti:2025': '2025-05-11',
  'narasimha-jayanti:2026': '2026-04-30', 'narasimha-jayanti:2027': '2027-05-18',
  // purvahna — three muhurtas past sunrise
  'akshaya-tritiya:2026': '2026-04-19', 'akshaya-tritiya:2027': '2027-05-09', 'akshaya-tritiya:2028': '2028-04-27',
  // pradosh-next — Rangwali Holi, the morning after Holika Dahan
  'holi:2027': '2027-03-22', 'holi:2028': '2028-03-11', 'holi:2029': '2029-03-01',
  // stayed udaya — checked because another convention would have moved them
  'bhai-dooj:2026': '2026-11-11', 'radha-ashtami:2026': '2026-09-19', 'radha-ashtami:2027': '2027-09-08',
  'janmashtami:2027': '2027-08-25', 'shani-jayanti:2025': '2025-05-27',
  // Dec 2026 nirnaya audit — these seven follow a non-udaya convention in principle
  // (Radha Ashtami/Vamana madhyahna, Bhai Dooj/Chitragupta aparahna, Chhath sandhya,
  // Narak pre-dawn, Tulsi pradosh), but Drik-Ujjain publishes the SUNRISE day for every
  // verifiable year (≤2031): the instant/span matchers' first-of-two tie-break would
  // diverge from Drik's window/later rule (Radha 2027 covers both middays → Drik keeps
  // the later Sep 8; the madhyahna matcher took Sep 7), so they are left on udaya. Chhath
  // 2030/2031 are Drik-Ujjain verified (geoname 1253914); the rest match the published
  // date. See docs/engineering/panchang-day-rule-audit-2026-12.md.
  'chhath-puja:2030': '2030-11-01', 'chhath-puja:2031': '2031-11-20',
  'bhai-dooj:2027': '2027-10-31', 'chitragupta-puja:2026': '2026-11-11',
  'radha-ashtami:2025': '2025-08-31', 'vamana-jayanti:2027': '2027-09-12',
  'narak-chaturdashi:2025': '2025-10-20', 'tulasi-vivah:2027': '2027-11-11',
  // madhyahna — Maha Navami (added with the audit; Drik, India TV, Samvat)
  'maha-navami:2024': '2024-10-11', 'maha-navami:2025': '2025-10-01', 'maha-navami:2026': '2026-10-19',
  'maha-navami:2027': '2027-10-08', 'maha-navami:2028': '2028-09-26', 'maha-navami:2029': '2029-10-15',
  // Dec 2026 full-catalog sweep — three rules whose udaya date DEMONSTRABLY split
  // from the published day, fixed with first-of-two window matchers and verified
  // against live Drik Panchang (and Prokerala/BAPS/purohit.io cross-checks):
  // purvahna-first (Vasant Panchami's forenoon Saraswati puja — Drik's own stated
  // "Panchami prevailing at Purvahna Kala" rule), aparahna-first (Durva Ashtami's
  // Purva Viddha afternoon puja — Drik marks it Purva Viddha), pradosh-window
  // (Dhanteras' Trayodashi opening inside the pradosh kaal). The discriminating
  // years — vasant/dhanteras 2028, durva 2026/2027 — all opened a day later under
  // udaya. (Govardhan Puja was NOT retagged: Drik/every standard panchang keep the
  // udaya-pratahkala Pratipada day, e.g. 10 Nov 2026 for New Delhi/Ujjain; only
  // Mumbai/abroad take the sayankala day, so udaya is correct.)
  'vasant-panchami:2025': '2025-02-02', 'vasant-panchami:2026': '2026-01-23',
  'vasant-panchami:2027': '2027-02-11', 'vasant-panchami:2028': '2028-01-31',
  'durva-ashtami:2025': '2025-08-31', 'durva-ashtami:2026': '2026-09-18',
  'durva-ashtami:2027': '2027-09-07', 'durva-ashtami:2028': '2028-08-27',
  'dhanteras:2025': '2025-10-18', 'dhanteras:2026': '2026-11-06',
  'dhanteras:2027': '2027-10-27', 'dhanteras:2028': '2028-10-15',
};

test('the audited day rules land on their published dates exactly', () => {
  for (const [key, expected] of Object.entries(DAY_RULE_PUBLISHED)) {
    const [id, yearStr] = key.split(':');
    assert.equal(engineDate(id, Number(yearStr)), expected, `${key}`);
  }
});

// Maha Navami resolves once a year, and on the Ashvin Durgashtami day or the
// day after it — never before, never two days on.
test('Maha Navami resolves once a year, on the Durgashtami day or the next', () => {
  for (let year = 2024; year <= 2031; year += 1) {
    const dates = engineDates('maha-navami', year);
    assert.equal(dates.length, 1, `${year}: ${dates.join(' ') || 'none'}`);
    const ashtami = engineDates('masik-durgashtami', year).find((a) => {
      const gap = (new Date(dates[0]).getTime() - new Date(a).getTime()) / 86400000;
      return gap === 0 || gap === 1;
    });
    assert.ok(ashtami, `${year}: Maha Navami ${dates[0]} is not on or after a Durgashtami day`);
  }
});

// Drik's 2026 monthly lists (New Delhi). Skanda Sashti leaves out 24 Mar: shashthi
// opens 23 Mar 6:39 PM, after Delhi's sunset but before Ujjain's, so the two
// cities genuinely differ and the Ujjain table correctly says 23 Mar.
const MONTHLY_PUBLISHED_2026: Record<string, string[]> = {
  'masik-shivaratri': ['03-17', '04-15', '05-15', '09-09', '11-07', '12-07'],
  'pradosh-vrat-shukla': ['01-30', '04-28'],
  'masik-kalashtami': ['01-10', '02-09', '03-11', '04-10', '05-09', '06-08', '07-07', '08-05', '09-04', '10-03', '11-01', '12-01', '12-30'],
  'purnima-vrat': ['01-03', '02-01', '03-03', '05-01', '07-29', '08-27', '09-26', '11-24', '12-23'],
  'shree-satyanarayan-vrat': ['02-01', '03-03', '04-01', '05-01', '05-30', '06-29', '08-27', '11-24', '12-23'],
  'skanda-sashti': ['02-22', '04-22', '05-21', '06-19', '07-19', '08-17', '09-16', '10-16'],
  'masik-durgashtami': ['01-26', '02-24', '03-26', '04-24', '05-23', '06-22', '07-21', '08-20', '09-19', '10-19', '11-17', '12-17'],
};

test('monthly vrats land on every 2026 date Drik lists', () => {
  for (const [id, days] of Object.entries(MONTHLY_PUBLISHED_2026)) {
    const dates = engineDates(id, 2026);
    for (const day of days) assert.ok(dates.includes(`2026-${day}`), `${id}: 2026-${day} missing (got ${dates.join(' ')})`);
  }
});

// ── Published-rule audit (Oct 2026, RULEBOOK §23.14–23.17) ──────────────────
// Every date below was READ from DrikPanchang (New Delhi) or a source quoting it,
// cross-checked against a second source where one was found; the rules that
// produce them are in `specialDayRules.ts`. Ujjain (this table) and New Delhi
// agree on every row. 2023 is outside the bundled table and resolves live.

// Raksha Bandhan — Bhadra rule. 2023, 2029, 2031: Purnima holds under 3 muhurtas
// past the second sunrise, so Rakhi is the first day after Bhadra ends.
const RAKHI_PUBLISHED: Record<number, string> = {
  2023: '2023-08-30', 2024: '2024-08-19', 2025: '2025-08-09', 2026: '2026-08-28', 2027: '2027-08-17',
  2028: '2028-08-05', 2029: '2029-08-23', 2030: '2030-08-13', 2031: '2031-08-02',
};
// Rangwali Holi — the day after Holika Dahan. 2023 and 2026: Bhadra past midnight
// and the next day holds Purnima 3½ prahars, so Dahan moved a day (7 Mar / 3 Mar).
const HOLI_PUBLISHED: Record<number, string> = {
  2023: '2023-03-08', 2024: '2024-03-25', 2025: '2025-03-14', 2026: '2026-03-04', 2027: '2027-03-22',
  2028: '2028-03-11', 2029: '2029-03-01', 2030: '2030-03-20', 2031: '2031-03-09',
};
// Janmashtami — Smarta (Nishita + Rohini) and, only where it differs, Vaishnava.
// 2025: Smarta 15 Aug (Ashtami at the 15th's Nishita), Vaishnava/ISKCON 16 Aug.
// 2027: one date, 25 Aug (Ashtami opened after the 24th's sunset; Rohini joins it
// by day on the 25th). 2030 Smarta is not in any source read — not pinned.
const JANMASHTAMI_PUBLISHED: Record<number, { smarta: string; vaishnava: string | null }> = {
  2023: { smarta: '2023-09-06', vaishnava: '2023-09-07' },
  2024: { smarta: '2024-08-26', vaishnava: null },
  2025: { smarta: '2025-08-15', vaishnava: '2025-08-16' },
  2026: { smarta: '2026-09-04', vaishnava: null },
  2027: { smarta: '2027-08-25', vaishnava: null },
  2028: { smarta: '2028-08-13', vaishnava: null },
  2029: { smarta: '2029-09-01', vaishnava: null },
};
// Ekadashi — Dharmasindhu (Drik's Smarta + "Vaishnava <name> Ekadashi"). Covers
// every pattern: Dashami at arunodaya (Vijaya 2024), Ekadashi on two sunrises →
// Smarta the second (Nirjala 2024, Rama 2024), Dwadashi on two sunrises → the
// Vaishnava Mahadvadashi (Nirjala 2025, Kamada 2023), Dwadashi on no sunrise →
// Smarta the Dashami-sunrise day (Dev Uthani 2025), Ekadashi on no sunrise
// (Yogini 2025/2026, Dev Uthani 2026).
const EKADASHI_PUBLISHED: [id: string, smarta: string, vaishnava: string | null][] = [
  ['kamada-ekadashi', '2023-04-01', '2023-04-02'], ['amalaki-ekadashi', '2023-03-03', null],
  ['vijaya-ekadashi', '2024-03-06', '2024-03-07'], ['apara-ekadashi', '2024-06-02', '2024-06-03'],
  ['nirjala-ekadashi', '2024-06-18', null], ['rama-ekadashi', '2024-10-28', null],
  ['papmochani-ekadashi', '2025-03-25', '2025-03-26'], ['nirjala-ekadashi', '2025-06-06', '2025-06-07'],
  ['yogini-ekadashi', '2025-06-21', '2025-06-22'], ['dev-uthani-ekadashi', '2025-11-01', '2025-11-02'],
  ['yogini-ekadashi', '2026-07-10', '2026-07-11'], ['dev-uthani-ekadashi', '2026-11-20', '2026-11-21'],
  ['vijaya-ekadashi', '2027-03-04', null], ['kamika-ekadashi', '2027-07-29', '2027-07-30'],
  ['rama-ekadashi', '2027-10-25', '2027-10-26'], ['kamada-ekadashi', '2028-04-05', '2028-04-06'],
  ['aja-ekadashi', '2028-08-16', '2028-08-17'],
];
// Drik's full Smarta Ekadashi list for 2025 (25 dates, three Putradas).
const SMARTA_EKADASHI_2025 = [
  '2025-01-10', '2025-01-25', '2025-02-08', '2025-02-24', '2025-03-10', '2025-03-25', '2025-04-08',
  '2025-04-24', '2025-05-08', '2025-05-23', '2025-06-06', '2025-06-21', '2025-07-06', '2025-07-21',
  '2025-08-05', '2025-08-19', '2025-09-03', '2025-09-17', '2025-10-03', '2025-10-17', '2025-11-01',
  '2025-11-15', '2025-12-01', '2025-12-15', '2025-12-30',
];

test('Raksha Bandhan follows the Bhadra rule on every published date 2023–2031', () => {
  for (const [year, date] of Object.entries(RAKHI_PUBLISHED)) {
    assert.ok(engineDates('raksha-bandhan', +year).includes(date), `${year}: want ${date}, got ${engineDates('raksha-bandhan', +year)}`);
  }
});

test('Rangwali Holi is the day after the Bhadra-ruled Holika Dahan, 2023–2031', () => {
  for (const [year, date] of Object.entries(HOLI_PUBLISHED)) {
    assert.ok(engineDates('holi', +year).includes(date), `${year}: want ${date}, got ${engineDates('holi', +year)}`);
  }
});

test('Janmashtami: Smarta on its published day, the Vaishnava row only where Drik prints one', () => {
  for (const [year, { smarta, vaishnava }] of Object.entries(JANMASHTAMI_PUBLISHED)) {
    assert.deepEqual(engineDates('janmashtami', +year), [smarta], `${year} Smarta`);
    assert.deepEqual(engineDates('janmashtami-vaishnava', +year), vaishnava ? [vaishnava] : [], `${year} Vaishnava`);
  }
});

test('Ekadashi: Smarta and Vaishnava days match every published pair', () => {
  for (const [id, smarta, vaishnava] of EKADASHI_PUBLISHED) {
    const year = +smarta.slice(0, 4);
    assert.ok(engineDates(id, year).includes(smarta), `${id} Smarta ${smarta}: got ${engineDates(id, year)}`);
    const v = engineDates(`vaishnava-${id}`, year);
    if (vaishnava) assert.ok(v.includes(vaishnava), `${id} Vaishnava ${vaishnava}: got ${v}`);
    else assert.ok(!v.some((d) => dayDiff(d, smarta) <= 2), `${id} ${smarta}: no Vaishnava row expected, got ${v}`);
  }
});

test('Smarta Ekadashi 2025 is exactly Drik\'s list — including the second Putrada on 30 Dec', () => {
  const got = resolveObservancesForYear(2025, 'purnimant')
    .filter((x) => x.rule.dayRule === 'ekadashi' && x.rule.category === 'vrat' && x.rule.marker === 'halfmoon')
    .map((x) => iso(x.date));
  assert.deepEqual([...new Set(got)].sort(), SMARTA_EKADASHI_2025);
});

test('Darsha Amavasya takes the day of greater aparahna cover (Feb 2029: 13th, not the midpoint 12th)', () => {
  const feb = (y: number) => engineDates('darsha-amavasya', y).filter((d) => d.slice(5, 7) === '02');
  assert.deepEqual(feb(2029), ['2029-02-13']);
  // Published 2025 Darsha list (Drik): the three days that differ from the sunrise row.
  for (const d of ['2025-05-26', '2025-08-22', '2025-11-19']) assert.ok(engineDates('darsha-amavasya', 2025).includes(d), d);
});

test('Maha Shivaratri is in February (Phalguna), never January (Magha)', () => {
  for (const year of [2025, 2026]) {
    const got = engineDate('maha-shivaratri', year);
    assert.ok(got, `Maha Shivaratri ${year} must resolve`);
    assert.equal(new Date(got!).getMonth(), 1, `Maha Shivaratri ${year} must be February, got ${got}`);
  }
});

// ─── Chandrodaya (moonrise-vyapini) day selection ────────────────────────────
// Sankashti Chaturthi and Karwa Chauth are fixed by the tithi running at
// MOONRISE, not at sunrise: the vrat ends with the moon sighting and arghya.
// Krishna Chaturthi typically opens mid-morning and closes before the next
// mid-morning, so udaya matching named the day AFTER the night the moon is
// worshipped — Bhadrapada 2026 resolved to 1 Sep, whose 9:22 PM moonrise falls
// in Panchami, instead of 31 Aug, whose 8:39 PM moonrise falls in Chaturthi.
// These are published civil dates (Ujjain/IST), NOT engine output.
const SANKASHTI_2025 = [
  '2025-01-17', '2025-02-16', '2025-03-17', '2025-04-16', '2025-05-16', '2025-06-14',
  '2025-07-14', '2025-08-12', '2025-09-10', '2025-10-10', '2025-11-08', '2025-12-07',
];

function engineDates(id: string, year: number): string[] {
  return yearObservances(year)
    .filter((x) => x.rule.id === id)
    .map((x) => iso(x.date));
}

test('Sankashti Chaturthi lands on the moonrise day for every lunation of 2025', () => {
  assert.deepEqual(engineDates('sankashti-chaturthi-vrat', 2025), SANKASHTI_2025);
});

test('Sankashti Chaturthi is on 31 Aug 2026, the night Chaturthi covers moonrise', () => {
  // The reported case: Chaturthi runs 31 Aug 8:51 AM → 1 Sep 7:42 AM, so only
  // the 31st has a moon to break the fast by.
  const dates = engineDates('sankashti-chaturthi-vrat', 2026);
  assert.ok(dates.includes('2026-08-31'), `expected 2026-08-31 in ${dates.join(' ')}`);
  assert.ok(!dates.includes('2026-09-01'), `2026-09-01 has no Chaturthi moonrise: ${dates.join(' ')}`);
});

test('every lunation keeps exactly one Sankashti Chaturthi', () => {
  // Guards both chandrodaya edges: the "first of two" dedupe when the tithi
  // spans two moonrises (Mar 2025, Jun 2026) must not emit twice, and the udaya
  // fallback when no moonrise falls inside it (Kartik 2025) must not drop one.
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    const dates = engineDates('sankashti-chaturthi-vrat', year);
    assert.ok(dates.length >= 12 && dates.length <= 13, `${year}: got ${dates.length} Sankashtis`);
    assert.equal(new Set(dates).size, dates.length, `${year}: duplicate Sankashti dates`);
    for (let i = 1; i < dates.length; i += 1) {
      const gap = dayDiff(dates[i - 1], dates[i]);
      assert.ok(gap >= 28 && gap <= 31, `${year}: ${dates[i - 1]} → ${dates[i]} is ${gap} days apart`);
    }
  }
});

test('Karwa Chauth falls on its month’s Sankashti Chaturthi', () => {
  // Both are Kartik Krishna Chaturthi under the same moonrise convention; a day
  // apart would put the same tithi's vrats on different nights.
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    const [karwa] = engineDates('karwa-chauth', year);
    assert.ok(karwa, `${year}: Karwa Chauth must resolve`);
    assert.ok(
      engineDates('sankashti-chaturthi-vrat', year).includes(karwa),
      `${year}: Karwa Chauth ${karwa} is not a Sankashti date`
    );
  }
});

test('Karwa Chauth matches its published dates', () => {
  assert.equal(engineDates('karwa-chauth', 2024)[0], '2024-10-20');
  assert.equal(engineDates('karwa-chauth', 2025)[0], '2025-10-10');
  assert.equal(engineDates('karwa-chauth', 2026)[0], '2026-10-29');
});

test('the live matcher agrees with the shipped table on the reported dates', () => {
  // resolveObservancesForYear reads precomputedObservances.ts; this pins the
  // MATCHER itself, so a regression is caught even without regenerating, and a
  // stale table is caught when it is regenerated but the matcher moved.
  const rule = getRuleById('sankashti-chaturthi-vrat');
  assert.ok(rule, 'sankashti-chaturthi-vrat must exist');
  assert.equal(matchesLunarTithiRuleOnDate(rule!, new Date(2026, 7, 31, 12), 'purnimant'), true);
  assert.equal(matchesLunarTithiRuleOnDate(rule!, new Date(2026, 8, 1, 12), 'purnimant'), false);
  // Kartik 2025: no moonrise falls inside Chaturthi, so the udaya day stands.
  assert.equal(matchesLunarTithiRuleOnDate(rule!, new Date(2025, 9, 10, 12), 'purnimant'), true);
  assert.equal(matchesLunarTithiRuleOnDate(rule!, new Date(2025, 9, 9, 12), 'purnimant'), false);
});

// ─── Teej family ──────────────────────────────────────────────────────────────
// The catalog carried only Hartalika Teej (Bhadrapada SHUKLA 3); Hariyali Teej
// (Shravana Shukla 3) and Kajari/Badi Teej (Bhadrapada Krishna 3) were missing
// entirely, so the biggest women's vrat days rendered "no vrat or festival"
// (Aug 2026 report — 31 Aug 2026 is Kajari Teej AND Sankashti Chaturthi).
// Published civil dates (drikpanchang/prokerala, udaya tithi), NOT engine output.
test('Hariyali and Kajari Teej match their published dates', () => {
  assert.equal(engineDates('hariyali-teej', 2024)[0], '2024-08-07');
  assert.equal(engineDates('hariyali-teej', 2025)[0], '2025-07-27');
  assert.equal(engineDates('hariyali-teej', 2026)[0], '2026-08-15');
  assert.equal(engineDates('kajari-teej', 2024)[0], '2024-08-22');
  assert.equal(engineDates('kajari-teej', 2025)[0], '2025-08-12');
  assert.equal(engineDates('kajari-teej', 2026)[0], '2026-08-31');
});

test('the three Teej land in order: Hariyali, then Kajari, then Hartalika', () => {
  // Shukla 3 → next Krishna 3 → next Shukla 3: ~15 days apart each. A month
  // mix-up (the amanta/purnimant trap Janmashtami once fell into) breaks this.
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    const [hariyali] = engineDates('hariyali-teej', year);
    const [kajari] = engineDates('kajari-teej', year);
    const [hartalika] = engineDates('hartalika-teej', year);
    assert.ok(hariyali && kajari && hartalika, `${year}: all three Teej must resolve`);
    const gap1 = dayDiff(hariyali, kajari);
    const gap2 = dayDiff(kajari, hartalika);
    assert.ok(new Date(hariyali) < new Date(kajari) && new Date(kajari) < new Date(hartalika), `${year}: order broke (${hariyali}, ${kajari}, ${hartalika})`);
    assert.ok(gap1 >= 13 && gap1 <= 17, `${year}: Hariyali → Kajari gap ${gap1}`);
    assert.ok(gap2 >= 13 && gap2 <= 17, `${year}: Kajari → Hartalika gap ${gap2}`);
  }
});

// ─── Bahula Chaturthi / Bol Choth ─────────────────────────────────────────────
// The named women's vrat for children on Bhadrapada Krishna Chaturthi — the
// generic monthly Sankashti card alone did not convey it (Aug 2026 report,
// "Chauth too"). Chandrodaya like its Sankashti sibling: the fast concludes
// after the evening Godhuli puja and moonrise. Published dates, NOT engine output.
test('Bahula Chaturthi matches its published godhuli dates (Drik-Ujjain)', () => {
  // Bahula Chaturthi / Bol Choth's second cow-and-calf puja is at the evening
  // GODHULI (pradosh), not the later Krishna-Chaturthi moonrise, so it can fall a
  // day after its Sankashti / Bhadwa Chauth siblings when the Chaturthi opens
  // between dusk and moonrise (2027: Bahula 21 Aug vs Sankashti 20 Aug; Drik
  // confirms the godhuli day). Dates independently verified against Drik Panchang
  // (Ahmedabad), the BAPS calendar and modernastro — see festivals.ts.
  const PUBLISHED: Record<number, string> = {
    2025: '2025-08-12', 2026: '2026-08-31', 2027: '2027-08-21', 2028: '2028-08-09',
  };
  for (const [year, date] of Object.entries(PUBLISHED)) {
    assert.equal(engineDates('bahula-chaturthi', Number(year))[0], date, `${year}: Bahula Chaturthi`);
  }
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    const dates = engineDates('bahula-chaturthi', year);
    assert.equal(dates.length, 1, `${year}: exactly one Bahula Chaturthi, got ${dates.join(' ')}`);
    // Shares Bhadrapada Krishna Chaturthi with the monthly Sankashti (moonrise)
    // vrat; the godhuli day is that day or the one after it (RULEBOOK §23.4).
    assert.ok(
      engineDates('sankashti-chaturthi-vrat', year).some((s) => {
        const gap = (new Date(dates[0]).getTime() - new Date(s).getTime()) / 86400000;
        return gap === 0 || gap === 1;
      }),
      `${year}: Bahula Chaturthi ${dates[0]} is not a Sankashti day nor the godhuli evening after one`
    );
  }
});

// ─── Madhyahna (midday-vyapini) day selection ─────────────────────────────────
// Ganesh Chaturthi (sthapana), Ram Navami (janma) and the monthly Vinayaka
// Chaturthi are fixed by the tithi at MIDDAY. When the tithi opens shortly
// after sunrise, udaya matching named the day after the midday actually
// worshipped: Ganesh Chaturthi 2026 (Chaturthi 14 Sep 7:06 AM → 15 Sep
// 7:44 AM) resolved to 15 Sep while every published almanac says 14 Sep.
// Published civil dates, NOT engine output.
test('Ganesh Chaturthi and Ram Navami match their published dates exactly', () => {
  assert.equal(engineDate('ganesh-chaturthi', 2024), '2024-09-07');
  assert.equal(engineDate('ganesh-chaturthi', 2025), '2025-08-27');
  assert.equal(engineDate('ganesh-chaturthi', 2026), '2026-09-14');
  assert.equal(engineDate('ram-navami', 2024), '2024-04-17');
  assert.equal(engineDate('ram-navami', 2025), '2025-04-06');
  assert.equal(engineDate('ram-navami', 2026), '2026-03-26');
});

test('the monthly Vinayaka Chaturthi rides the Ganesh Chaturthi day (RULEBOOK §23.4)', () => {
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    const [ganesh] = engineDates('ganesh-chaturthi', year);
    const vinayaka = engineDates('vinayaka-chaturthi-vrat', year);
    assert.ok(ganesh, `${year}: Ganesh Chaturthi must resolve`);
    assert.ok(vinayaka.includes(ganesh), `${year}: Vinayaka dates miss Ganesh Chaturthi ${ganesh}`);
    assert.ok(vinayaka.length >= 12 && vinayaka.length <= 13, `${year}: ${vinayaka.length} Vinayaka Chaturthis`);
    assert.equal(new Set(vinayaka).size, vinayaka.length, `${year}: duplicate Vinayaka dates`);
  }
});

test('Bhadwa Chauth (Chauth Mata vrat) rides the Sankashti moonrise day', () => {
  // The Rajasthani identity of Bhadrapada Krishna Chaturthi: the fast ends with
  // the evening MOON arghya (chandrodaya), so it shares the moonrise day with the
  // monthly Sankashti vrat — which is the day Bahula Chaturthi's godhuli/pradosh
  // puja rides OR the day before it (2027: Bhadwa 20 Aug, Bahula 21 Aug). RULEBOOK §23.4.
  assert.equal(engineDates('bhadwa-chauth', 2026)[0], '2026-08-31');
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    const [bhadwa] = engineDates('bhadwa-chauth', year);
    assert.ok(
      engineDates('sankashti-chaturthi-vrat', year).includes(bhadwa),
      `${year}: Bhadwa Chauth ${bhadwa} is not that month's Sankashti moonrise day`
    );
    const [bahula] = engineDates('bahula-chaturthi', year);
    const gap = (new Date(bahula).getTime() - new Date(bhadwa).getTime()) / 86400000;
    assert.ok(gap === 0 || gap === 1, `${year}: Bhadwa Chauth ${bhadwa} should be Bahula's day ${bahula} or the day before`);
  }
});

// ─── Regional wave 1: Rajasthani, Bihari/Maithil and Jain observances ─────────
// Sept 2026 report: "a lot of important dates like Goga Navami missing from the
// calendar". Five Rajasthani rules already shipped as catalog-only entries with a
// katha but NO tithi (Gangaur, Sakat Chauth, Shitala Saptami, Bachh Baras, Asha
// Dashami), so they could never resolve to a day; the rest are new. Every date
// below is a PUBLISHED civil date (Ujjain/IST), never engine output — see the
// per-rule source comments in festivals.ts.
const REGIONAL_PUBLISHED: Record<string, string> = {
  // Rajasthan
  'sakat-chauth:2025': '2025-01-17',      'sakat-chauth:2026': '2026-01-06',
  'shitala-saptami:2026': '2026-03-10',
  'shitala-ashtami:2026': '2026-03-11',
  'dasha-mata-vrat:2026': '2026-03-13',
  'gangaur:2025': '2025-03-31',           'gangaur:2026': '2026-03-21',
  'goga-navami:2025': '2025-08-17',       'goga-navami:2026': '2026-09-05',
  'teja-dashami:2025': '2025-09-02',      'teja-dashami:2026': '2026-09-21',
  // Bachh Baras is pinned in DAY_RULE_PUBLISHED (pradosh). 2025 is left out on
  // purpose: Drik reads pradosh (19 Aug) and sunrise almanacs 20 Aug.
  'asha-dashami:2026': '2026-07-24',
  // Bihar / Mithila
  'chaiti-chhath:2026': '2026-03-24',
  'madhushravani:2026': '2026-08-15',
  'chitragupta-puja:2026': '2026-11-11',
  'kartik-purnima:2025': '2025-11-05',    'kartik-purnima:2026': '2026-11-24',
  // Pan-Hindu gaps found by the same audit
  'chaitra-navratri-start:2025': '2025-03-30', 'chaitra-navratri-start:2026': '2026-03-19',
  'mahavir-jayanti:2025': '2025-04-10',   'mahavir-jayanti:2026': '2026-03-31',
};

test('regional wave-1 observances match their published dates exactly', () => {
  for (const [key, expected] of Object.entries(REGIONAL_PUBLISHED)) {
    const [id, yearStr] = key.split(':');
    assert.equal(engineDate(id, Number(yearStr)), expected, `${key} moved`);
  }
});

// All seventeen, including the three whose published date is contested or
// unstated (`ramdev-jayanti`, `sama-chakeva`, `bachh-baras`) and therefore absent
// from REGIONAL_PUBLISHED — they still must resolve, and resolve once.
const WAVE_1_IDS = [
  'sakat-chauth', 'shitala-saptami', 'shitala-ashtami', 'dasha-mata-vrat',
  'chaitra-navratri-start', 'gangaur', 'chaiti-chhath', 'mahavir-jayanti',
  'asha-dashami', 'madhushravani', 'goga-navami', 'bachh-baras',
  'ramdev-jayanti', 'teja-dashami', 'chitragupta-puja', 'sama-chakeva',
  'kartik-purnima',
];

test('every regional wave-1 rule resolves exactly once a year, 2024-2031', () => {
  assert.equal(WAVE_1_IDS.length, 17);
  for (const key of Object.keys(REGIONAL_PUBLISHED)) {
    assert.ok(WAVE_1_IDS.includes(key.split(':')[0]), `${key} is not a wave-1 id`);
  }
  for (const id of WAVE_1_IDS) {
    for (let year = 2024; year <= 2031; year += 1) {
      const dates = engineDates(id, year);
      assert.equal(dates.length, 1, `${id} ${year}: expected one occurrence, got ${dates.join(' ') || 'none'}`);
    }
  }
});

// Sibling-day invariants (RULEBOOK §23.4): rules that name the SAME tithi as an
// already-shipped rule must land on the same civil day, or the calendar shows one
// household observance on two nights.
test('regional rules ride the shipped rule that shares their tithi', () => {
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    // Sakat Chauth IS Magha's Sankashti Chaturthi — hence the shared chandrodaya dayRule.
    const [sakat] = engineDates('sakat-chauth', year);
    assert.ok(
      engineDates('sankashti-chaturthi-vrat', year).includes(sakat),
      `${year}: Sakat Chauth ${sakat} is not a Sankashti Chaturthi day`
    );
    // Chitragupta Puja is Yama Dwitiya — the Bhai Dooj day.
    assert.equal(engineDate('chitragupta-puja', year), engineDate('bhai-dooj', year), `${year}: Chitragupta ≠ Bhai Dooj`);
    // Kartik Purnima (the udaya snan) is the monthly purnima vrat's day or the
    // morning after it: the vrat is pradosh-vyapini and keeps the evening before
    // when the purnima opens in daylight (Drik 2027: vrat 13 Nov, snan 14 Nov).
    const [kartikPurnima] = engineDates('kartik-purnima', year);
    assert.ok(
      engineDates('purnima-vrat', year).some((vrat) => [0, 1].includes(dayDiff(vrat, kartikPurnima))),
      `${year}: Kartik Purnima ${kartikPurnima} is neither a Purnima vrat day nor the morning after one`
    );
    // Madhushravani closes on Shravana Shukla Tritiya — the Hariyali Teej day.
    assert.equal(engineDate('madhushravani', year), engineDate('hariyali-teej', year), `${year}: Madhushravani ≠ Hariyali Teej`);
    // Basoda: Shitala Ashtami is the day after Shitala Saptami whenever neither
    // tithi is kshaya/vriddhi; allow the 2-day gap a vriddhi Saptami produces.
    const gap = dayDiff(engineDate('shitala-saptami', year)!, engineDate('shitala-ashtami', year)!);
    assert.ok(gap >= 1 && gap <= 2, `${year}: Shitala Saptami→Ashtami gap is ${gap} days`);
    // Sama Chakeva opens on Kartika Shukla Saptami — the day after Chhath's Shashthi.
    const chhathToSama = (new Date(engineDate('sama-chakeva', year)!).getTime()
      - new Date(engineDate('chhath-puja', year)!).getTime()) / 86400000;
    assert.ok(chhathToSama >= 1 && chhathToSama <= 2, `${year}: Chhath → Sama Chakeva gap is ${chhathToSama} days`);
    // Sama Chakeva is immersed on Kartik Purnima, so it must open before it.
    assert.ok(
      new Date(engineDate('sama-chakeva', year)!) < new Date(engineDate('kartik-purnima', year)!),
      `${year}: Sama Chakeva does not open before its Kartik Purnima immersion`
    );
    // The Ramdevra fair runs Bhadrapada Shukla Dwitiya → Ekadashi, so Ramdev
    // Jayanti opens roughly eight days before Teja Dashami (Shukla Dashami).
    const ramdevToTeja = (new Date(engineDate('teja-dashami', year)!).getTime()
      - new Date(engineDate('ramdev-jayanti', year)!).getTime()) / 86400000;
    assert.ok(ramdevToTeja >= 7 && ramdevToTeja <= 9, `${year}: Ramdev Jayanti → Teja Dashami span is ${ramdevToTeja} days`);
    // Chaitra Navratri opens the nine days that close on Ram Navami.
    const navratri = engineDate('chaitra-navratri-start', year)!;
    const ramNavami = engineDate('ram-navami', year)!;
    const span = (new Date(ramNavami).getTime() - new Date(navratri).getTime()) / 86400000;
    assert.ok(span >= 7 && span <= 10, `${year}: Chaitra Navratri → Ram Navami span is ${span} days`);
  }
});

// Chaiti Chhath is the SPRING Chhath — the same rite six lunar months from the
// Kartik one. Both must resolve, and they must never collapse onto one season.
test('both Chhaths resolve, roughly half a year apart', () => {
  for (const year of [2025, 2026, 2027]) {
    const chaiti = engineDate('chaiti-chhath', year)!;
    const kartik = engineDate('chhath-puja', year)!;
    assert.ok(chaiti && kartik, `${year}: both Chhaths must resolve`);
    const gap = dayDiff(chaiti, kartik);
    assert.ok(gap > 180 && gap < 250, `${year}: Chhath gap is ${gap} days (${chaiti} → ${kartik})`);
  }
});

// Bachh Baras is worshipped in the evening godhuli/pradosh hour and Drik publishes
// it pradosh-vyapini (7 Sep 2026). It carried a known udaya shift until the
// `pradosh` dayRule landed (Sept 2026); the evening is now what fixes its day.
test('Bachh Baras is kept on its pradosh evening', () => {
  assert.equal(engineDate('bachh-baras', 2026), '2026-09-07');
  assert.equal(engineDate('bachh-baras', 2025), '2025-08-19', 'the evening dwadashi covers');
});

// ─── दर्श अमावस्या (aparahna) ──────────────────────────────────────────────────
// The same amavasya as `amavasya-vrat`, read by the other published convention.
// पितृ तर्पण is an afternoon rite, so Drik fixes दर्श अमावस्या by the tithi over
// aparahna and the plain snan-daan अमावस्या by the tithi at sunrise; when the
// amavasya opens between the two, the rows land on different days. Reported from
// the app: 10 Sep 2026 shows amavasya from 10:33 AM for the rest of the day and
// carried no amavasya observance at all, because only the udaya rule shipped.
// Published civil dates, NOT engine output — drikpanchang.com/vrats/amavasyadates.html
// (2026 list, read 2026-09-10), which prints the two rows under different names: the
// aparahna row is "Darsha Amavasya" every month, the udaya row carries the lunar month.
test('Darsha Amavasya matches its published aparahna dates', () => {
  const darsha = engineDates('darsha-amavasya', 2026);
  const udaya = engineDates('amavasya-vrat', 2026);
  // Bhadrapada: amavasya 10 Sep 10:33 AM → 11 Sep 8:56 AM. Drik: Sep 10 "Darsha
  // Amavasya", Sep 11 "Bhadrapada Amavasya". The reported case.
  assert.ok(darsha.includes('2026-09-10'), 'Darsha 10 Sep');
  assert.ok(udaya.includes('2026-09-11'), 'udaya row 11 Sep');
  // Kartika: Drik puts Darsha on Nov 8, the udaya row on Nov 9.
  assert.ok(darsha.includes('2026-11-08'), 'Darsha 8 Nov');
  assert.ok(udaya.includes('2026-11-09'), 'udaya row 9 Nov');
  // Chaitra: amavasya 18 Mar 8:25 AM → 19 Mar 6:52 AM (India TV, retrieved 2026-09-10).
  assert.ok(darsha.includes('2026-03-18'), 'Darsha 18 Mar');
  assert.ok(udaya.includes('2026-03-19'), 'udaya row 19 Mar');
});

test('Darsha Amavasya and the udaya row coincide when the amavasya covers both instants', () => {
  // The other half of the contract, and a different path — BOTH rules fire on one
  // day, which is what Drik prints there too. Ashwina 2026: amavasya 9 Oct 9:35 PM →
  // 10 Oct 9:19 PM, so it covers 10 Oct's sunrise AND its aparahna, and Drik's 10 Oct
  // row reads "Darsha Amavasya / Ashwina Amavasya". A regression that made the two
  // rules always differ would pass every one-sided assertion above.
  assert.ok(engineDates('darsha-amavasya', 2026).includes('2026-10-10'), 'Darsha 10 Oct');
  assert.ok(engineDates('amavasya-vrat', 2026).includes('2026-10-10'), 'udaya row 10 Oct');
});

test('Darsha Amavasya and the udaya Amavasya Vrat stay one day apart at most', () => {
  // They are one tithi under two conventions, so §23.4's shared-dayRule rule does
  // NOT apply — but they may never drift further than the convention itself can
  // move them. A larger gap means one of the two matched the wrong lunation.
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    const darsha = engineDates('darsha-amavasya', year);
    const udaya = engineDates('amavasya-vrat', year);
    assert.equal(darsha.length, udaya.length, `${year}: ${darsha.length} Darsha vs ${udaya.length} Amavasya Vrat`);
    assert.equal(new Set(darsha).size, darsha.length, `${year}: duplicate Darsha Amavasya dates`);
    for (let i = 0; i < darsha.length; i += 1) {
      const gap = (new Date(udaya[i]).getTime() - new Date(darsha[i]).getTime()) / 86400000;
      assert.ok(gap === 0 || gap === 1, `${year}: Darsha ${darsha[i]} vs Amavasya Vrat ${udaya[i]}`);
    }
  }
});

test('every lunation keeps exactly one Darsha Amavasya', () => {
  // Guards both aparahna edges through the shared instant matcher: the "first of
  // two" dedupe must not emit twice, and the udaya fallback when NO day's
  // aparahna carries the amavasya must not drop one. Ashadha 2026 is the pinned
  // fallback case — the amavasya ends 14 Jul 3:13:30 PM, twenty seconds before
  // that day's aparahna midpoint, so case (c) recovers the sunrise day.
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    const dates = engineDates('darsha-amavasya', year);
    assert.ok(dates.length >= 12 && dates.length <= 13, `${year}: got ${dates.length} Darsha Amavasyas`);
    for (let i = 1; i < dates.length; i += 1) {
      const gap = dayDiff(dates[i - 1], dates[i]);
      assert.ok(gap >= 28 && gap <= 31, `${year}: ${dates[i - 1]} → ${dates[i]} is ${gap} days apart`);
    }
  }
  assert.ok(engineDates('darsha-amavasya', 2026).includes('2026-07-14'), 'Ashadha 2026 udaya fallback');
});

test('the live aparahna matcher agrees with the shipped table (RULEBOOK §23.9)', () => {
  // Pins the MATCHER, not the baked table: a regression is caught even without
  // regenerating, and a stale table is caught once it is.
  const darsha = getRuleById('darsha-amavasya');
  const udaya = getRuleById('amavasya-vrat');
  assert.ok(darsha && udaya, 'both amavasya rules must exist');
  assert.equal(matchesLunarTithiRuleOnDate(darsha!, new Date(2026, 8, 10, 12), 'purnimant'), true);
  assert.equal(matchesLunarTithiRuleOnDate(darsha!, new Date(2026, 8, 11, 12), 'purnimant'), false);
  assert.equal(matchesLunarTithiRuleOnDate(udaya!, new Date(2026, 8, 11, 12), 'purnimant'), true);
  assert.equal(matchesLunarTithiRuleOnDate(udaya!, new Date(2026, 8, 10, 12), 'purnimant'), false);
});

// ── Universal gaps + Tamil/Kerala wave (Sept 2026) ──────────────────────────
//
// Real published civil dates, each read in a source and named in the comment
// above its rule in festivals.ts (RULEBOOK §23a.3). Source of truth — NOT engine
// output. Unlike ANCHORS above these are EXACT: every rule here was verified to
// the day before it shipped, and any rule that could not be was held back.
const WAVE_2_PUBLISHED: Record<string, string> = {
  // Appendix C — universal gaps that belong to everyone
  'ratha-saptami:2026': '2026-01-25',
  'rang-panchami:2026': '2026-03-08',
  'shani-jayanti:2026': '2026-05-16',
  'radha-ashtami:2026': '2026-09-19',
  'hanuman-jayanti-kartik:2026': '2026-11-08',
  'gopashtami:2026': '2026-11-17',
  'champa-shashthi:2026': '2026-12-15',
  // Solar — rides Kanya Sankranti
  'vishwakarma-puja:2026': '2026-09-17',
  // Tamil & Malayalam
  'thai-pusam:2026': '2026-02-01',
  'panguni-uthiram:2026': '2026-04-01',
  'chitra-pournami:2026': '2026-05-01',
  'vaikasi-visakam:2026': '2026-05-30',
  'karkidaka-vavu:2026': '2026-08-12',
  'karthigai-deepam:2026': '2026-11-24',
};

test('wave-2 observances match their published dates exactly', () => {
  for (const [key, expected] of Object.entries(WAVE_2_PUBLISHED)) {
    const [id, yearStr] = key.split(':');
    assert.equal(engineDate(id, Number(yearStr)), expected, `${key} moved`);
  }
});

const WAVE_2_IDS = [
  'ratha-saptami', 'rang-panchami', 'shani-jayanti', 'radha-ashtami',
  'hanuman-jayanti-kartik', 'gopashtami', 'champa-shashthi', 'vishwakarma-puja',
  'thai-pusam', 'panguni-uthiram', 'chitra-pournami', 'vaikasi-visakam',
  'karkidaka-vavu', 'karthigai-deepam', 'avani-avittam',
];

test('every wave-2 rule resolves exactly once a year, 2024-2031', () => {
  assert.equal(WAVE_2_IDS.length, 15);
  for (const key of Object.keys(WAVE_2_PUBLISHED)) {
    assert.ok(WAVE_2_IDS.includes(key.split(':')[0]), `${key} is not a wave-2 id`);
  }
  for (const id of WAVE_2_IDS) {
    for (let year = 2024; year <= 2031; year += 1) {
      const dates = engineDates(id, year);
      assert.equal(dates.length, 1, `${id} ${year}: expected one occurrence, got ${dates.join(' ') || 'none'}`);
    }
  }
});

// RULEBOOK §23.4: a rule naming the SAME tithi as a shipped rule must land on the
// same civil day. Chitra Pournami is deliberately NOT here — it is the Purnima of
// the Mesha SOLAR month, not of lunar Chaitra, so it must NOT track Hanuman
// Jayanti (2026: 1 May vs 2 Apr). That non-coincidence is asserted below.
test('wave-2 rules ride the shipped rule that shares their tithi', () => {
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    // Durva Ashtami shares Radha Ashtami's tithi (Bhadrapada Shukla Ashtami) but is
    // kept Purva Viddha (aparahna-first — the first day the Ashtami fills the
    // afternoon), while Radha Ashtami is udaya. Drik-Ujjain splits them when the
    // Ashtami opens after sunrise and closes before the next aparahna: Durva is then
    // Radha's day OR the day before, never after (2027: Durva 7 Sep, Radha 8 Sep).
    // Exact dates for both are pinned in DAY_RULE_PUBLISHED.
    assert.ok(dayDiff(engineDate('radha-ashtami', year)!, engineDate('durva-ashtami', year)!) <= 1,
      `${year}: Durva Ashtami should be within a day of Radha Ashtami`);
    assert.ok(new Date(engineDate('durva-ashtami', year)!) <= new Date(engineDate('radha-ashtami', year)!),
      `${year}: Durva Ashtami (Purva Viddha) must not fall after Radha Ashtami (udaya)`);
    // Equal only while Bhadra leaves Rakhi on the sunrise day — true 2024–2028; in
    // 2029 and 2031 Rakhi moves to the eve (RULEBOOK §23.15) and the Upakarma does not.
    assert.equal(engineDate('avani-avittam', year), engineDate('raksha-bandhan', year), `${year}: Avani Avittam ≠ Raksha Bandhan`);
    // NOT Shani Jayanti = Vat Savitri: the vrat is madhyahna-vyapini and Drik
    // splits them when the amavasya opens before midday (26 vs 27 May 2025).
    assert.equal(engineDate('vishwakarma-puja', year), engineDate('kanya-sankranti', year), `${year}: Vishwakarma Puja ≠ Kanya Sankranti`);
    // Champa Shashthi (Khandoba, sunrise shashthi) is Margashirsha's Skanda
    // Shashthi or the morning after it: the Tamil vrat keeps the day shashthi is
    // already running at sunset.
    const [champa] = engineDates('champa-shashthi', year);
    assert.ok(
      engineDates('skanda-sashti', year).some((skanda) => [0, 1].includes(dayDiff(skanda, champa))),
      `${year}: Champa Shashthi ${champa} is neither a Skanda Shashthi day nor the morning after one`
    );
    // Karkidaka Vavu is an amavasya, so the monthly amavasya vrat must cover it.
    const [vavu] = engineDates('karkidaka-vavu', year);
    assert.ok(engineDates('amavasya-vrat', year).includes(vavu), `${year}: Karkidaka Vavu ${vavu} missing from the Amavasya series`);
    // Every Somvati Amavasya is one of the amavasya vrat's own days, and a Monday.
    for (const somvati of engineDates('somvati-amavasya', year)) {
      assert.ok(engineDates('amavasya-vrat', year).includes(somvati), `${year}: Somvati ${somvati} is not an Amavasya Vrat day`);
      assert.equal(new Date(`${somvati}T12:00:00`).getDay(), 1, `${year}: Somvati ${somvati} is not a Monday`);
    }
  }
});

test('Chitra Pournami tracks the Mesha solar month, not lunar Chaitra', () => {
  // The whole point of the `solarMonth` constraint. If these ever coincide for
  // every year in the range, the constraint has stopped being applied.
  const divergent = [2025, 2026, 2027, 2028].filter(
    (year) => engineDate('chitra-pournami', year) !== engineDate('hanuman-jayanti', year)
  );
  assert.ok(divergent.length >= 3, `Chitra Pournami tracked Chaitra Purnima in ${4 - divergent.length} of 4 years`);
  assert.equal(engineDate('chitra-pournami', 2026), '2026-05-01');
  assert.equal(engineDate('hanuman-jayanti', 2026), '2026-04-02');
});

// The sankranti day is the civil day CONTAINING the ingress instant. This pins
// the Sept 2026 fix to findSolarFestivalDate, which previously named the day
// after (Makar Sankranti 2026 resolved to 15 Jan against a published 14 Jan;
// all twelve carried the same +1 shift). Published dates, not engine output.
// Makar Sankranti is observed on its Punya Kaal day: 2025/2026 ingress before
// sunset → the ingress day (14 Jan), but 2027/2031/2035 ingress after sunset →
// the next day (15 Jan). The other sankrantis keep the bare ingress day.
const SANKRANTI_PUBLISHED: Record<string, string> = {
  'makar-sankranti:2025': '2025-01-14', 'makar-sankranti:2026': '2026-01-14', 'makar-sankranti:2027': '2027-01-15',
  'makar-sankranti:2031': '2031-01-15', 'makar-sankranti:2035': '2035-01-15',
  'mesha-sankranti:2025': '2025-04-14', 'mesha-sankranti:2026': '2026-04-14',
  'kanya-sankranti:2025': '2025-09-17', 'kanya-sankranti:2026': '2026-09-17',
};

test('sankrantis land on their published day (ingress day, or Punya-Kaal next day for Makar)', () => {
  for (const [key, expected] of Object.entries(SANKRANTI_PUBLISHED)) {
    const [id, yearStr] = key.split(':');
    assert.equal(engineDate(id, Number(yearStr)), expected, `${key} moved`);
  }
  // All twelve still resolve once a year, and in ascending longitude order.
  for (const year of [2025, 2026, 2027]) {
    const ids = ['makar', 'kumbha', 'meena', 'mesha', 'vrishabha', 'mithuna', 'karka', 'simha', 'kanya', 'tula', 'vrishchika', 'dhanu'];
    const dates = ids.map((id) => engineDate(`${id}-sankranti`, year));
    for (const [i, date] of dates.entries()) assert.ok(date, `${ids[i]}-sankranti ${year} did not resolve`);
    const sorted = [...dates].sort();
    assert.deepEqual(dates, sorted, `${year}: sankrantis are out of order — ${dates.join(' ')}`);
  }
});

// ── Time-of-day day-selection fixes (Dec 2026 Jan-calendar audit vs Drik) ────
//
// Three rule classes were each a day off for a different reason; these pin the
// corrected days so no future regeneration silently reverts them. Dates are
// Drik Panchang (New Delhi), cross-checked against independent astronomy.
test('Makar Sankranti follows its Punya Kaal (after-sunset ingress → next day)', () => {
  // Before-sunset ingress keeps the ingress day; after-sunset moves to the next.
  assert.equal(engineDate('makar-sankranti', 2025), '2025-01-14');
  assert.equal(engineDate('makar-sankranti', 2026), '2026-01-14');
  assert.equal(engineDate('makar-sankranti', 2027), '2027-01-15'); // ingress 8:59 PM IST
  assert.equal(engineDate('makar-sankranti', 2031), '2031-01-15');
  assert.equal(engineDate('makar-sankranti', 2035), '2035-01-15');
});
test('Krishna Pradosh takes the later day when Trayodashi pervades two pradoshes', () => {
  // Jan 2027: Trayodashi opens after the 4 Jan sunset and fills the 5 Jan pradosh
  // whole → Tue 5 Jan (Bhauma Pradosh), not the 4th the first-covering rule gave.
  assert.equal(yearObservances(2027).filter((o) => o.rule.id === 'pradosh-vrat-krishna').map((o) => iso(o.date))[0], '2027-01-05');
});
test('Thai Pusam is the Pushya day at/nearest the Thai (Makara) Pournami', () => {
  // Not merely the first Pushya in the solar month: 2025 had Pushya on 15 Jan AND
  // 11 Feb; the festival is the one by the full moon (11 Feb). 2027: Pushya sits
  // on the 22 Jan Pournami itself, so 22 Jan, not the 23rd its sunrise rule gave.
  const tp: Record<number, string> = { 2025: '2025-02-11', 2026: '2026-02-01', 2027: '2027-01-22', 2028: '2028-02-09', 2029: '2029-01-30' };
  for (const [year, date] of Object.entries(tp)) assert.equal(engineDate('thai-pusam', Number(year)), date, `thai-pusam ${year}`);
});

// ── Section A — pan-India jayantis and named days (Sept 2026 gap sweep) ──────
//
// Absent for everyone before this change (the Varaha Jayanti report). Published
// civil dates, each named in the comment above its rule in festivals.ts — NOT
// engine output. Exact, like wave 2: a rule whose engine date disagreed with its
// published date was held back (Lalita Panchami, Durga Ashtami, Maha Navami,
// Vaikuntha Chaturdashi) rather than tuned to agree.
const SECTION_A_PUBLISHED: Record<string, string> = {
  // Vishnu's avatars — Varaha and Hayagriva pin the aparahna day rule: both are
  // the day BEFORE their sunrise tithi in 2026.
  'matsya-jayanti:2026': '2026-03-21',
  'varaha-jayanti:2026': '2026-09-13',
  'vamana-jayanti:2026': '2026-09-23',
  'kalki-jayanti:2026': '2026-08-18',
  'hayagriva-jayanti:2026': '2026-08-27',
  'hal-shashthi:2026': '2026-09-02',
  // Saints and acharyas
  'surdas-jayanti:2025': '2025-05-02',      'surdas-jayanti:2026': '2026-04-21',
  'shankaracharya-jayanti:2025': '2025-05-02', 'shankaracharya-jayanti:2026': '2026-04-21',
  'tulsidas-jayanti:2026': '2026-08-19',
  'valmiki-jayanti:2026': '2026-10-26',
  'vallabhacharya-jayanti:2026': '2026-04-13',
  'kabir-jayanti:2026': '2026-06-29',
  // Devi jayantis and sampradaya days
  'baglamukhi-jayanti:2026': '2026-04-24',
  'dhumavati-jayanti:2026': '2026-06-22',
  'mahesh-navami:2026': '2026-06-23',
  'annapurna-jayanti:2025': '2025-12-04',   'annapurna-jayanti:2026': '2026-12-23',
  'narmada-jayanti:2026': '2026-01-25',
  'janaki-jayanti:2026': '2026-02-09',
  'phulera-dooj:2026': '2026-02-19',
  // Named days of the calendar
  'narak-chaturdashi:2026': '2026-11-08',
  'kaal-bhairav-jayanti:2025': '2025-11-12', 'kaal-bhairav-jayanti:2026': '2026-12-01',
  'mauni-amavasya:2026': '2026-01-18',
  'ganesh-jayanti:2026': '2026-01-22',
  'bhishma-ashtami:2026': '2026-01-26',
  'magha-purnima:2026': '2026-02-01',
  'ashadha-gupt-navratri:2026': '2026-07-15',
  'magha-gupt-navratri:2026': '2026-01-19',
};

// Forward years (read 2026-09-23). Only rows with Drik's own date or two
// agreeing sources; summary-only and location-ambiguous rows are left out.
const SECTION_A_FORWARD: Record<string, string> = {
  'matsya-jayanti:2027': '2027-04-09',
  'kalki-jayanti:2027': '2027-08-07',
  'surdas-jayanti:2027': '2027-05-10',       'shankaracharya-jayanti:2027': '2027-05-10',
  'vallabhacharya-jayanti:2027': '2027-05-02',
  'kabir-jayanti:2027': '2027-06-18',
  'baglamukhi-jayanti:2027': '2027-05-13',
  'valmiki-jayanti:2027': '2027-10-15',     'valmiki-jayanti:2028': '2028-10-03',
  'phulera-dooj:2027': '2027-03-10',        'phulera-dooj:2028': '2028-02-27',
  'narmada-jayanti:2027': '2027-02-13',
  'narak-chaturdashi:2027': '2027-10-28',
  'kaal-bhairav-jayanti:2027': '2027-11-20',
  'mauni-amavasya:2027': '2027-02-06',
  'magha-gupt-navratri:2027': '2027-02-07',
};

test('section-A observances match their published forward-year dates', () => {
  for (const [key, expected] of Object.entries(SECTION_A_FORWARD)) {
    const [id, yearStr] = key.split(':');
    assert.equal(engineDate(id, Number(yearStr)), expected, `${key} moved`);
  }
});

const SECTION_A_IDS = [
  'matsya-jayanti', 'varaha-jayanti', 'vamana-jayanti', 'kalki-jayanti',
  'hayagriva-jayanti', 'hal-shashthi', 'surdas-jayanti', 'shankaracharya-jayanti',
  'tulsidas-jayanti', 'valmiki-jayanti', 'vallabhacharya-jayanti', 'kabir-jayanti',
  'baglamukhi-jayanti', 'dhumavati-jayanti', 'mahesh-navami',
  'annapurna-jayanti', 'narmada-jayanti', 'janaki-jayanti', 'phulera-dooj',
  'narak-chaturdashi', 'kaal-bhairav-jayanti', 'mauni-amavasya', 'ganesh-jayanti',
  'bhishma-ashtami', 'magha-purnima', 'ashadha-gupt-navratri', 'magha-gupt-navratri',
];

test('section-A observances match their published dates exactly', () => {
  for (const [key, expected] of Object.entries(SECTION_A_PUBLISHED)) {
    const [id, yearStr] = key.split(':');
    assert.equal(engineDate(id, Number(yearStr)), expected, `${key} moved`);
  }
});

test('every section-A rule resolves exactly once a year, 2024-2031, and is pinned', () => {
  assert.equal(SECTION_A_IDS.length, 27);
  const pinned = new Set(Object.keys(SECTION_A_PUBLISHED).map((key) => key.split(':')[0]));
  for (const id of SECTION_A_IDS) {
    assert.ok(pinned.has(id), `${id} has no published date pinned`);
    for (let year = 2024; year <= 2031; year += 1) {
      const dates = engineDates(id, year);
      assert.equal(dates.length, 1, `${id} ${year}: expected one occurrence, got ${dates.join(' ') || 'none'}`);
    }
  }
});

// RULEBOOK §23a.4 — every section-A rule that names a shipped rule's tithi under
// the SAME day rule must land on that rule's day. Pairs whose day rules differ
// are not siblings (Valmiki Jayanti is udaya, Sharad Purnima nishita: Drik 7 vs
// 6 Oct 2025), and the test below refuses a pair that stops sharing one.
const SECTION_A_SIBLINGS: [string, string][] = [
  ['vallabhacharya-jayanti', 'varuthini-ekadashi'],
  ['shankaracharya-jayanti', 'surdas-jayanti'],
  ['narmada-jayanti', 'ratha-saptami'],
  ['narak-chaturdashi', 'hanuman-jayanti-kartik'],
];
// …and every one that is a named member of a monthly series must be one of its days.
const SECTION_A_SERIES: [string, string][] = [
  ['mauni-amavasya', 'amavasya-vrat'],
  ['kaal-bhairav-jayanti', 'masik-kalashtami'],
  ['ganesh-jayanti', 'vinayaka-chaturthi-vrat'],
];

test('section-A rules ride the shipped rule that shares their tithi', () => {
  for (const [id, other] of [...SECTION_A_SIBLINGS, ...SECTION_A_SERIES]) {
    assert.equal(getRuleById(id)?.dayRule, getRuleById(other)?.dayRule, `${id} and ${other} no longer share a day rule`);
  }
  for (const year of [2024, 2025, 2026, 2027, 2028]) {
    for (const [id, sibling] of SECTION_A_SIBLINGS) {
      assert.equal(engineDate(id, year), engineDate(sibling, year), `${year}: ${id} ≠ ${sibling}`);
    }
    for (const [id, series] of SECTION_A_SERIES) {
      const [day] = engineDates(id, year);
      assert.ok(engineDates(series, year).includes(day), `${year}: ${id} ${day} is not a ${series} day`);
    }
  }
});

test('Hayagriva Jayanti keeps its own (aparahna) day apart from Raksha Bandhan', () => {
  // Same Shravana Purnima, two published conventions. If these ever coincide in
  // 2026 the aparahna rule has stopped being applied.
  assert.equal(engineDate('hayagriva-jayanti', 2026), '2026-08-27');
  assert.equal(engineDate('raksha-bandhan', 2026), '2026-08-28');
});
