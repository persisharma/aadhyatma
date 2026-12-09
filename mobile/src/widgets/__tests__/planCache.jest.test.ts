import AsyncStorage from '@react-native-async-storage/async-storage';
import { cachedWidgetPlan, WIDGET_PLAN_CACHE_KEY } from '../planCache';
import { planWidgetPayload, type WidgetPlanInput } from '../planPayload';
import { runningTithi } from '../planner';
import { stableWidgetPayloadKey } from '../contract';
import { DEFAULT_LOCATION } from '@/panchang/locations';
import * as festivals from '@/panchang/festivalEngine';
import { currentBuildFingerprint } from '@/utils/buildFingerprint';
import { clearDerivedCaches } from '@/utils/derivedCacheReset';

jest.mock('@/utils/buildFingerprint', () => ({ currentBuildFingerprint: jest.fn(() => 'build-a') }));

const input: WidgetPlanInput = {
  generatedAt: new Date('2026-09-21T06:00:00Z'), locale: 'hi', location: DEFAULT_LOCATION,
  calendarSystem: 'purnimant', deviceTimeZone: 'Asia/Kolkata', activity: {},
};

beforeEach(async () => {
  jest.restoreAllMocks();
  await AsyncStorage.clear();
  (currentBuildFingerprint as jest.Mock).mockReturnValue('build-a');
});

test('a second launch reads the persisted window with zero new solves and fresh language/Japam totals', async () => {
  const compute = jest.fn(planWidgetPayload);
  const first = await cachedWidgetPlan(input, compute);
  const second = await cachedWidgetPlan({ ...input, locale: 'en', activity: {
    '2026-09-21': { reads: {}, japa: { 'om-namah-shivaya': { beads: 23, rounds: 2 } } },
  } }, compute);
  expect(compute).toHaveBeenCalledTimes(1);
  expect(second.panchang.days).toEqual(first.panchang.days);
  expect(second.locale).toBe('en');
  expect(second.japam.totalBeads).toBe(23);
  expect(second.japam.totalRounds).toBe(2);
  const stored = JSON.parse((await AsyncStorage.getItem(WIDGET_PLAN_CACHE_KEY))!);
  expect(stored.payload.japam.totalBeads).toBe(0);
  expect(stored.payload.japam.lastUsedMantraId).toBeUndefined();
});

test.each([
  ['date rollover', { generatedAt: new Date('2026-09-22T06:00:00Z') }],
  ['calendar', { calendarSystem: 'amanta' }],
  ['time zone', { deviceTimeZone: 'America/Los_Angeles' }],
  ['coordinates even with the same city id', { location: { ...DEFAULT_LOCATION, latitude: 12.97, longitude: 77.59 } }],
] as const)('%s invalidates the window', async (_name, change) => {
  const compute = jest.fn(planWidgetPayload);
  await cachedWidgetPlan(input, compute);
  await cachedWidgetPlan({ ...input, ...change }, compute);
  expect(compute).toHaveBeenCalledTimes(2);
});

test('an OTA invalidates the window even when appVersion is unchanged', async () => {
  const compute = jest.fn(planWidgetPayload);
  await cachedWidgetPlan(input, compute);
  (currentBuildFingerprint as jest.Mock).mockReturnValue('build-b');
  await cachedWidgetPlan(input, compute);
  expect(compute).toHaveBeenCalledTimes(2);
});

test('city observance upgrades invalidate cached fallback labels', async () => {
  const compute = jest.fn(planWidgetPayload);
  const read = jest.spyOn(festivals, 'getObservancesForDateKey').mockReturnValue([]);
  await cachedWidgetPlan(input, compute);
  read.mockReturnValue([{ rule: { id: 'changed', nameHi: 'पर्व', nameEn: 'Festival' } }] as never);
  const payload = await cachedWidgetPlan(input, compute);
  expect(compute).toHaveBeenCalledTimes(2);
  expect(payload.panchang.days[0].vrat?.en).toBe('Festival');
});

test('a corrupt cache and a failed cache write still return a fresh plan', async () => {
  await AsyncStorage.setItem(WIDGET_PLAN_CACHE_KEY, '{bad');
  const compute = jest.fn(planWidgetPayload);
  jest.spyOn(AsyncStorage, 'setItem').mockRejectedValueOnce(new Error('disk unavailable'));
  expect((await cachedWidgetPlan(input, compute)).panchang.days).toHaveLength(14);
  expect(compute).toHaveBeenCalledTimes(1);
});

test('cancellation during calculation publishes and persists nothing', async () => {
  let cancelled = false;
  const pending = cachedWidgetPlan(input, planWidgetPayload, () => cancelled);
  setTimeout(() => { cancelled = true; }, 0);
  await expect(pending).rejects.toThrow('cancelled');
  expect(await AsyncStorage.getItem(WIDGET_PLAN_CACHE_KEY)).toBeNull();
});

test('build-change sweeping clears only the derived widget window', async () => {
  await AsyncStorage.multiSet([[WIDGET_PLAN_CACHE_KEY, 'cache'], ['@vedansh/japam-counter', 'private']]);
  await clearDerivedCaches();
  expect(await AsyncStorage.getItem(WIDGET_PLAN_CACHE_KEY)).toBeNull();
  expect(await AsyncStorage.getItem('@vedansh/japam-counter')).toBe('private');
});

test('a pre-fix Dec 8 cache republishes the Dec 9 handover, then reuses the corrected window', async () => {
  const dec8 = { ...input, generatedAt: new Date('2026-12-08T08:00:00+05:30'), location: DEFAULT_LOCATION };
  const compute = jest.fn(planWidgetPayload);
  const current = await cachedWidgetPlan(dec8, compute);
  const record = JSON.parse((await AsyncStorage.getItem(WIDGET_PLAN_CACHE_KEY))!);
  const parts = JSON.parse(record.key);
  parts[0] = 'solar-heritage-verse-rows-v2';
  record.key = JSON.stringify(parts);
  for (const day of record.payload.panchang.days) delete day.beforeSunriseTithi;
  const oldKey = stableWidgetPayloadKey(record.payload);
  await AsyncStorage.setItem(WIDGET_PLAN_CACHE_KEY, JSON.stringify(record));

  const refreshed = await cachedWidgetPlan(dec8, compute);
  const cached = await cachedWidgetPlan(dec8, compute);
  expect(compute).toHaveBeenCalledTimes(2);
  expect(stableWidgetPayloadKey(refreshed)).not.toBe(oldKey);
  expect(cached).toEqual(current);
  expect(runningTithi(cached.panchang.days[1], new Date('2026-12-09T02:00:00+05:30')).name.en).toBe('Amavasya');
});
