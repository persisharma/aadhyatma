import assert from 'node:assert/strict';
import { test } from 'node:test';

import { __resetPanchangPrefsForTests } from '../panchangPrefs';
import { nextObservanceForEntry, type TithiRule } from '../pitruSmaran';

// W24 — saved पितृ स्मरण entries must never move.
//
// A stored `TithiRule` is PURNIMANT and has no convention field. The edit screen
// now says so and previews the next date, and any future entry-time conversion
// for amanta families must leave these answers untouched: this table pins what
// every stored rule resolved to on main `cd90c58` (TZ=Asia/Kolkata, the engine
// default Ujjain), for both reckonings, from two different "today"s.
//
// Anchors already published elsewhere in this suite agree with it: Magha Krishna
// Ashtami → 29 Jan 2027 (`pitruSmaran.test.ts`), and the 2027 Sarvapitri
// Amavasya → 29 Sep 2027 (the published Pitru Paksha fortnights).

type Row = [from: string, rule: TithiRule | 'sarvapitri', shraddha: string, janma: string | null];

const PINNED: Row[] = [
  ['2026-12-10', { lunarMonth: 11, paksha: 'krishna', tithi: 8 }, '2027-01-29', '2027-01-29'],
  ['2026-12-10', { lunarMonth: 1, paksha: 'shukla', tithi: 9 }, '2027-04-14', '2027-04-15'],
  ['2026-12-10', { lunarMonth: 7, paksha: 'krishna', tithi: 15 }, '2027-09-29', '2027-09-30'],
  ['2026-12-10', { lunarMonth: 7, paksha: 'krishna', tithi: 7 }, '2027-09-22', '2027-09-22'],
  ['2026-12-10', { lunarMonth: 8, paksha: 'krishna', tithi: 11 }, '2027-10-25', '2027-10-25'],
  ['2026-12-10', { lunarMonth: 3, paksha: 'shukla', tithi: 15 }, '2027-06-18', '2027-06-18'],
  ['2026-12-10', { lunarMonth: 3, paksha: 'krishna', tithi: 1 }, '2027-05-21', '2027-05-21'],
  ['2026-12-10', { lunarMonth: 12, paksha: 'shukla', tithi: 1 }, '2027-03-09', '2027-03-09'],
  ['2026-12-10', { lunarMonth: 6, paksha: 'shukla', tithi: 15 }, '2027-09-15', '2027-09-15'],
  ['2026-12-10', 'sarvapitri', '2027-09-29', null],
  ['2027-06-01', { lunarMonth: 11, paksha: 'krishna', tithi: 8 }, '2028-01-18', '2028-01-19'],
  ['2027-06-01', { lunarMonth: 1, paksha: 'shukla', tithi: 9 }, '2028-04-03', '2028-04-04'],
  ['2027-06-01', { lunarMonth: 7, paksha: 'krishna', tithi: 15 }, '2027-09-29', '2027-09-30'],
  ['2027-06-01', { lunarMonth: 7, paksha: 'krishna', tithi: 7 }, '2027-09-22', '2027-09-22'],
  ['2027-06-01', { lunarMonth: 8, paksha: 'krishna', tithi: 11 }, '2027-10-25', '2027-10-25'],
  ['2027-06-01', { lunarMonth: 3, paksha: 'shukla', tithi: 15 }, '2027-06-18', '2027-06-18'],
  ['2027-06-01', { lunarMonth: 3, paksha: 'krishna', tithi: 1 }, '2028-05-09', '2028-05-09'],
  ['2027-06-01', { lunarMonth: 12, paksha: 'shukla', tithi: 1 }, '2028-02-26', '2028-02-26'],
  ['2027-06-01', { lunarMonth: 6, paksha: 'shukla', tithi: 15 }, '2027-09-15', '2027-09-15'],
  ['2027-06-01', 'sarvapitri', '2027-09-29', null],
];

function fromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number);
  return new Date(y, m - 1, d);
}

function toKey(date: Date | null): string | null {
  if (!date) return null;
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

function resolveAll(): [string | null, string | null][] {
  return PINNED.map(([from, rule]) => [
    toKey(nextObservanceForEntry({ tithiRule: rule }, fromKey(from))),
    rule === 'sarvapitri' ? null : toKey(nextObservanceForEntry({ tithiRule: rule }, fromKey(from), {}, 'janma')),
  ]);
}

test('saved entries resolve to exactly the dates they resolved to before W24', () => {
  assert.deepEqual(resolveAll(), PINNED.map(([, , shraddha, janma]) => [shraddha, janma]));
});

test('the app-wide amanta setting does not move a saved entry', () => {
  __resetPanchangPrefsForTests('amanta');
  try {
    assert.deepEqual(resolveAll(), PINNED.map(([, , shraddha, janma]) => [shraddha, janma]));
  } finally {
    __resetPanchangPrefsForTests('purnimant');
  }
});

// The edit screen's convention note makes two calendar statements. They are the
// engine's own behaviour, pinned here so the note cannot drift from it:
//   • a Shukla-paksha day carries the same month name in both reckonings;
//   • a Krishna-paksha day of an ordinary (nija) month is named one month later
//     in purnimant than in amanta — the shipped Pitru lesson's example, purnimant
//     Ashwin Krishna = amanta Bhadrapada Krishna.
// An adhik month's Krishna paksha keeps ONE name in both (2026: Adhik Jyeshtha),
// which is why a blanket "+1 month" entry-time conversion is NOT shipped: it
// needs a domain reviewer's rule for adhik years first (plan Q7, PENDING).
test('the convention note matches the engine: shukla months agree, nija krishna months differ by one', async () => {
  const { computeTithiAndMonth } = await import('../engine');
  let adhikKrishnaDays = 0;
  for (let day = new Date(2026, 0, 1); day < new Date(2028, 0, 1); day = new Date(day.getFullYear(), day.getMonth(), day.getDate() + 1)) {
    const purnimant = computeTithiAndMonth(day, { calendarSystem: 'purnimant' });
    const amanta = computeTithiAndMonth(day, { calendarSystem: 'amanta' });
    assert.equal(purnimant.tithiIndex, amanta.tithiIndex, `${day.toDateString()}: the physical tithi is the same`);
    assert.equal(purnimant.paksha, amanta.paksha);
    if (purnimant.paksha === 'shukla') {
      assert.equal(purnimant.lunarMonth, amanta.lunarMonth, `${day.toDateString()}: shukla month`);
    } else if (purnimant.isAdhik) {
      adhikKrishnaDays += 1;
      assert.equal(purnimant.lunarMonth, amanta.lunarMonth, `${day.toDateString()}: adhik krishna month`);
    } else {
      assert.equal(purnimant.lunarMonth, (amanta.lunarMonth % 12) + 1, `${day.toDateString()}: nija krishna month`);
    }
  }
  assert.ok(adhikKrishnaDays > 0, 'the 2026 adhik month is inside the sampled range');
  const pitruPaksha = new Date(2026, 9, 3); // inside the published 2026 fortnight
  assert.equal(computeTithiAndMonth(pitruPaksha, { calendarSystem: 'purnimant' }).lunarMonth, 7);
  assert.equal(computeTithiAndMonth(pitruPaksha, { calendarSystem: 'amanta' }).lunarMonth, 6);
});
