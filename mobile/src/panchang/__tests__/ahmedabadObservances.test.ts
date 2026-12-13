import assert from 'node:assert/strict';
import test from 'node:test';
import { runSynchronously } from '../backgroundWork';
import { matchesRuleOnDate } from '../festivalEngine';
import { OBSERVANCE_RULES } from '../festivals';
import { findTimingOccurrences, solveOccasion } from '../occasionTimings';
import { computeDayInputs, dayAt } from '../panchangDayStore';
import { occasionShareText } from '../occasionTimingFormat';
import { civilFieldsOf } from '../civilTime';

// Independent source ledger and conventions: docs/reviews/ahmedabad-observances.md.
const location = { cityId: 'ahmedabad', latitude: 23.0225, longitude: 72.5714, elevation: 53 };
for (const calendarSystem of ['purnimant', 'amanta'] as const) {
  const options = { calendarSystem, location };
  for (const [id, year, month, day] of [
    ['durva-ashtami', 2026, 9, 18], ['durva-ashtami', 2027, 9, 7], ['durva-ashtami', 2028, 8, 27],
    ['radha-ashtami', 2027, 9, 8], ['bahula-chaturthi', 2026, 8, 31],
    ['bahula-chaturthi', 2027, 8, 21], ['bahula-chaturthi', 2028, 8, 9],
    ['sankashti-chaturthi-vrat', 2027, 8, 20], ['bhadwa-chauth', 2027, 8, 20],
    ['thai-pusam', 2027, 1, 22], ['holi', 2027, 3, 22],
  ] as const) test(`${calendarSystem} Ahmedabad ${id} ${year}-${month}-${day} only`, () => {
    const rule = OBSERVANCE_RULES.find(r => r.id === id)!;
    const date = new Date(year, month - 1, day);
    assert.deepEqual([-1, 0, 1].map(i => matchesRuleOnDate(rule, dayAt(date, i), calendarSystem, location)),
      [false, true, false]);
  });

  for (const [id, month, day, expected] of [
    ['holi', 3, 21, [['18:51', '21:13']]],
    ['bahula-chaturthi', 8, 21, [['16:33', '19:07']]],
    ['diwali', 10, 29, [['18:04', '19:05'], ['19:02', '19:05']]],
  ] as const) test(`${calendarSystem} Ahmedabad ${id} 2027 ritual windows`, () => {
    const date = new Date(2027, month - 1, day);
    const found = runSynchronously(findTimingOccurrences(date, options, new Set(), id));
    assert.equal(found.length, 1);
    const item = solveOccasion(found[0], [0, 1].map(i => computeDayInputs(dayAt(date, i), options)), location);
    assert.equal(item.windows.length, expected.length);
    item.windows.forEach((w, index) => {
      assert.ok(w.start < w.end);
      [w.start, w.end].forEach((instant, side) => {
        const f = civilFieldsOf(instant);
        assert.deepEqual([f.year, f.month + 1, f.day], [2027, month, day]);
        const [h, m] = expected[index][side].split(':').map(Number);
        assert.ok(Math.abs(f.hour * 60 + f.minute - (h * 60 + m)) <= 3, instant.toISOString());
      });
    });
    for (const lang of ['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const) {
      const text = occasionShareText([item], date, lang);
      assert.ok(text.length > 0 && !text.includes('undefined'));
      assert.equal(text.split('\n').length, 1 + expected.length + Number(!!item.noteHi));
    }
    if (id === 'holi') assert.match(item.windows[0].labelEn, /Bhadra/);
    if (id === 'diwali') {
      assert.match(item.windows[0].labelEn, /Amavasya/);
      assert.match(item.windows[1].labelEn, /Vrishabha/);
      assert.ok(item.windows[0].start < item.windows[1].start);
      assert.equal(+item.windows[0].end, +item.windows[1].end);
    }
  });
}
