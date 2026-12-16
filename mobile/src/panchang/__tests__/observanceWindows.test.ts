import assert from 'node:assert/strict';
import { test } from 'node:test';
import { addDays } from '../calendarGrid';
import { getObservancesForDateKey, matchesRuleOnDate, resolveObservancesForYear } from '../festivalEngine';
import { PRADOSH_UJJAIN } from './fixtures/pradoshUjjain';
import { getRuleById } from '../vratCatalog';

// Independent interval calculations and source choices in
// docs/engineering/panchang-day-rule-audit-2026-12.md. Include both directions,
// unchanged controls, and a lunation missing both evenings.
const examples = {
  'pradosh-vrat-krishna': [
    '2027-01-05', '2027-05-03', '2028-10-15', '2029-04-11', '2029-11-04',
    '2030-06-28', '2031-01-20', '2032-09-02', '2034-12-08',
  ],
  'pradosh-vrat-shukla': [
    '2024-07-18', '2030-01-16', '2031-12-25', '2034-04-01',
    '2034-06-28', '2035-02-19', '2035-06-17',
  ],
  'ahoi-ashtami': ['2026-11-01', '2032-10-26'],
  'dhanteras': ['2028-10-15', '2029-11-04'],
  'vasant-panchami': ['2028-01-31', '2035-02-13'],
  'makar-sankranti': ['2026-01-14', '2027-01-15', '2028-01-15', '2031-01-15', '2035-01-15'],
};
for (const [id, dates] of Object.entries(examples)) {
  for (const iso of dates) test(`${id} uniquely resolves around ${iso} in both calendars`, () => {
    const rule = getRuleById(id)!;
    const date = new Date(iso + 'T00:00:00');
    for (const system of ['purnimant', 'amanta'] as const) {
      for (const offset of [0, -1, 1]) {
        const candidate = addDays(date, offset);
        const key = [candidate.getFullYear(), candidate.getMonth() + 1, candidate.getDate()]
          .map(n => String(n).padStart(2, '0')).join('-');
        assert.equal(matchesRuleOnDate(rule, candidate, system), offset === 0, 'live ' + key);
        assert.equal(getObservancesForDateKey(key, system).filter(row => row.rule.id === id).length,
          Number(offset === 0), 'bundled ' + key);
      }
    }
  });
}
test('the closer January 2030 contest reverses between Ujjain and Delhi', () => {
  const rule = getRuleById('pradosh-vrat-shukla')!;
  const delhi = { latitude: 28.6139, longitude: 77.209, elevation: 216 };
  // Ujjain has only ~4 minutes more overlap on the 16th. A fixed minimum
  // margin would lose that day. Delhi has more coverage on the 17th.
  for (const system of ['purnimant', 'amanta'] as const) {
    for (const day of [16, 17]) {
      const date = new Date(2030, 0, day);
      assert.equal(matchesRuleOnDate(rule, date, system), day === 16, system + ' Ujjain');
      assert.equal(matchesRuleOnDate(rule, date, system, delhi), day === 17, system + ' Delhi');
    }
  }
});

test('all 297 Ujjain Pradosh vrats in each calendar match independent ephemeris dates', () => {
  for (const system of ['purnimant', 'amanta'] as const) {
    let total = 0;
    for (const [id, dates] of Object.entries(PRADOSH_UJJAIN)) {
      for (const [year, expected] of Object.entries(dates)) {
        const actual = resolveObservancesForYear(Number(year), system)
          .filter(o => o.rule.id === id).map(o => o.date);
        const monthDays = actual.map(d => [d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'));
        assert.deepEqual(monthDays, expected.split(' '), `${id} ${year} ${system}`);
        total += actual.length;
      }
    }
    assert.equal(total, 297);
  }
});

test('Narak Chaturdashi follows the bath morning, including both missed moonrises', () => {
  const rule = getRuleById('narak-chaturdashi')!;
  const expected = ['10-31', '10-20', '11-08', '10-28', '10-17', '11-05',
    '10-26', '11-13', '11-02', '10-22', '11-09', '10-30'];
  for (const system of ['purnimant', 'amanta'] as const) {
    for (const [index, md] of expected.entries()) {
      const year = 2024 + index;
      const key = year + '-' + md;
      const date = new Date(key + 'T00:00:00');
      for (const offset of [-1, 0, 1]) {
        assert.equal(matchesRuleOnDate(rule, addDays(date, offset), system), offset === 0, key);
      }
      const rows = resolveObservancesForYear(year, system).filter(o => o.rule.id === rule.id);
      assert.deepEqual(rows.map(o => o.date), [date], key);
    }
    assert.ok(getObservancesForDateKey('2030-10-25', system).some(o => o.rule.id === 'hanuman-jayanti-kartik'));
  }
});
