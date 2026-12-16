import AsyncStorage from '@react-native-async-storage/async-storage';
import { warmObservanceCache } from '../../observanceCache';
import { resolveObservancesForYearLiveChunked } from '../../festivalEngine';
import { getStoredObservanceYear } from '../../observanceStore';

jest.mock('../../festivalEngine', () => ({ resolveObservancesForYearLiveChunked: jest.fn() }));
const scan = jest.mocked(resolveObservancesForYearLiveChunked);
const guwahati = { cityId: 'guwahati', latitude: 26.14, longitude: 91.74, elevation: 0 };
const patna = { cityId: 'patna', latitude: 25.59, longitude: 85.14, elevation: 0 };

test('a queued latest city runs after an in-flight failure and supersedes the older retry', async () => {
  let started!: () => void;
  let reject!: (reason: Error) => void;
  const scanning = new Promise<void>(resolve => { started = resolve; });
  scan.mockImplementationOnce(() => new Promise((_resolve, fail) => {
    reject = fail;
    started();
  })).mockResolvedValue([]);
  const first = warmObservanceCache(guwahati, 'purnimant', [2027, 2028]);
  await scanning;
  const stale = warmObservanceCache(guwahati, 'purnimant', [2027, 2028]);
  const current = warmObservanceCache(patna, 'purnimant', [2027, 2028]);
  reject(new Error('failed first year'));
  await expect(first).rejects.toThrow('failed first year');
  await Promise.all([stale, current]);
  expect(scan.mock.calls.map(([year, , city]) => [city.cityId, year])).toEqual([
    ['guwahati', 2027], ['patna', 2027], ['patna', 2028],
  ]);
  expect(getStoredObservanceYear('guwahati', 'purnimant', 2027)).toBeNull();
  const stored = (await AsyncStorage.getAllKeys()).filter(key => key.includes(':patna:purnimant:'));
  expect(stored).toHaveLength(2);
  await warmObservanceCache(patna, 'purnimant', [2027, 2028]);
  expect(scan).toHaveBeenCalledTimes(3);
});
