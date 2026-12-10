import { audioControlLabels, nextRate, nextSleepMinutes, rateLabel, seekSeconds, sleepMinutesLeft } from '@/components/audio/audioControls';

test('speed steps 0.75 → 1 → 1.25 → 1.5 and wraps; an in-between saved rate joins the ladder', () => {
  expect([0.75, 1, 1.25, 1.5].map(nextRate)).toEqual([1, 1.25, 1.5, 0.75]);
  expect(nextRate(0.5)).toBe(0.75);
  expect(nextRate(1.1)).toBe(1.25);
  expect([1, 1.25, 0.75, 1.5].map(rateLabel)).toEqual(['1×', '1.25×', '0.75×', '1.5×']);
});

test('sleep minutes round up, and the chip steps to the next longer choice, then off', () => {
  expect(sleepMinutesLeft(null, 0)).toBeNull();
  expect(sleepMinutesLeft(1000, 1000)).toBeNull();
  expect(sleepMinutesLeft(60_001, 0)).toBe(2);
  expect(sleepMinutesLeft(15 * 60_000, 0)).toBe(15);
  expect([null, 15, 14, 30, 45, 60, 61].map(nextSleepMinutes)).toEqual([15, 30, 15, 45, 60, null, null]);
});

test('seek position is clamped to the track and safe before layout', () => {
  expect(seekSeconds(60, 240, 200)).toBe(50);
  expect(seekSeconds(-10, 240, 200)).toBe(0);
  expect(seekSeconds(999, 240, 200)).toBe(200);
  expect(seekSeconds(50, 0, 200)).toBe(0);
  expect(seekSeconds(50, 240, 0)).toBe(0);
  expect(seekSeconds(Number.NaN, 240, 200)).toBe(0);
});

test('labels are authored in all six languages', () => {
  for (const lang of ['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const) {
    const off = audioControlLabels(lang, 1.25, null);
    const on = audioControlLabels(lang, 1, 30);
    expect(off.speed).toContain('1.25×');
    expect(on.sleep).toContain('30');
    expect(on.sleepText).toContain('30');
    expect(off.sleep).not.toBe(on.sleep);
    expect(off.sleepText.length).toBeGreaterThan(0);
  }
});
