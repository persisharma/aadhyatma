import AsyncStorage from '@react-native-async-storage/async-storage';
import { hydrateObservanceCache } from '../../observanceCache';
import { getStoredObservanceYear } from '../../observanceStore';

jest.mock('@/utils/derivedCacheReset', () => ({ awaitDerivedCacheReset: jest.fn(async () => {}) }));

// v15 corrects Bol Choth and two other dates. Previously scanned cities must reload their
// observance year to pick up the new date, while saved follows stay intact.
it('discards old city dates and rehydrates the new observance without changing follows', async () => {
  const city = 'occasion-cache-regression';
  const follows = '@vedansh/vrat-follows';
  await AsyncStorage.clear();
  await AsyncStorage.setItem(follows, JSON.stringify(['bahula-chaturthi']));
  const existing = [['bahula-chaturthi', '2027-08-20']];
  const current = [['bahula-chaturthi', '2027-08-21']];
  for (const system of ['purnimant', 'amanta'] as const) {
    await AsyncStorage.setItem(`@vedansh:observances:v14:${city}:${system}:2027`, JSON.stringify(existing));
    await AsyncStorage.setItem(`@vedansh:observances:v15:${city}:${system}:2027`, JSON.stringify(current));
  }
  await hydrateObservanceCache(city, ['purnimant', 'amanta'], [2027]);
  for (const system of ['purnimant', 'amanta'] as const) {
    expect(await AsyncStorage.getItem(`@vedansh:observances:v14:${city}:${system}:2027`)).toBeNull();
    expect(getStoredObservanceYear(city, system, 2027)).toEqual(current);
  }
  expect(await AsyncStorage.getItem(follows)).toBe(JSON.stringify(['bahula-chaturthi']));
});
