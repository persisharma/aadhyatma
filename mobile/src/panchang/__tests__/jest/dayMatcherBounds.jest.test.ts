import * as engine from '../../engine';
import { matchesRuleOnDate, matchesRuleOnDateSteps } from '../../festivalEngine';
import { OBSERVANCE_RULES } from '../../festivals';
const location = { cityId: 'jaipur', latitude: 26.9124, longitude: 75.7873, elevation: 431 };
const relative = OBSERVANCE_RULES.find(r => r.id === 'varalakshmi-vrat')!;
afterEach(() => jest.restoreAllMocks());
test('a non-Friday relative check does zero astronomy rather than a full-year scan', () => {
  const reads = jest.spyOn(engine, 'computeTithiAndMonth');
  expect(matchesRuleOnDate(relative, new Date(2026, 10, 8), 'purnimant', location)).toBe(false);
  expect(reads).not.toHaveBeenCalled();
});
test('a Friday only examines seven forward anchors, yielding between each', () => {
  const reads = jest.spyOn(engine, 'computeTithiAndMonth').mockReturnValue({ tithiIndex: 0, lunarMonth: 1, isAdhik: false } as any);
  const work = matchesRuleOnDateSteps(relative, new Date(2026, 10, 6), 'purnimant', location);
  let count = 0;
  for (;;) { const next = work.next(); if (next.done) { expect(next.value).toBe(false); break; } count++; }
  expect(count).toBe(7);
  expect(reads.mock.calls.length).toBeLessThanOrEqual(21);
  for (const [date] of reads.mock.calls) expect((date as Date).getMonth()).toBe(10);
});
test('a solar check uses only the queried civil-day boundaries', () => {
  const reads = jest.spyOn(engine, 'getSiderealSunLng');
  const rule = OBSERVANCE_RULES.find(r => r.id === 'kumbha-sankranti')!;
  expect(matchesRuleOnDate(rule, new Date(2026, 1, 13), 'purnimant', location)).toBe(true);
  expect(reads).toHaveBeenCalledTimes(2);
  expect(reads.mock.calls.map(([date]) => date.getDate())).toEqual([13, 14]);
});

test('Makar uses local sunset plus three ghatis, including the cutoff, without a year scan', () => {
  const rule = OBSERVANCE_RULES.find(r => r.id === 'makar-sankranti')!;
  const date = new Date(2027, 0, 14);
  const tomorrow = new Date(2027, 0, 15);
  const sunset = new Date('2027-01-14T18:00:00+05:30');
  const sets = jest.spyOn(engine, 'sunsetForDate').mockReturnValue(sunset);
  const reads = jest.spyOn(engine, 'getSiderealSunLng');
  for (const delay of [0, 60, 72, 73, 180]) {
    reads.mockImplementation(t => 270 + (+t - +sunset - delay * 60000) / 86400000);
    reads.mockClear();
    expect(matchesRuleOnDate(rule, date, 'purnimant', location)).toBe(delay <= 72);
    expect(matchesRuleOnDate(rule, tomorrow, 'purnimant', location)).toBe(delay > 72);
    expect(reads.mock.calls.length).toBeLessThanOrEqual(7);
    expect(sets).toHaveBeenCalledWith(date, { location });
  }
});

test('Narak checks at most two local mornings and only near Kartik Chaturdashi', () => {
  const rule = OBSERVANCE_RULES.find(r => r.id === 'narak-chaturdashi')!;
  const rises = jest.spyOn(engine, 'moonriseFor');
  expect(matchesRuleOnDate(rule, new Date(2030, 3, 1), 'purnimant', location)).toBe(false);
  expect(rises).not.toHaveBeenCalled();
  expect(matchesRuleOnDate(rule, new Date(2030, 9, 26), 'purnimant', location)).toBe(true);
  expect(rises.mock.calls.map(([date]) => date.getDate())).toEqual([25, 26]);
  expect(rises.mock.calls.every(([, city]) => city === location)).toBe(true);
});
