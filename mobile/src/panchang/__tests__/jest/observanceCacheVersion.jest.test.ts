import AsyncStorage from '@react-native-async-storage/async-storage';
import { hydrateObservanceCache } from '../../observanceCache';
import { getStoredObservanceYear } from '../../observanceStore';

jest.mock('@/utils/derivedCacheReset', () => ({ awaitDerivedCacheReset: jest.fn(async () => {}) }));

// Neither earlier cache contains both the Lahiri and festival rule corrections.
it('discards old city dates and rehydrates the new observance without changing follows', async () => {
  const city = 'occasion-cache-regression';
  const follows = '@vedansh/vrat-follows';
  await AsyncStorage.clear();
  await AsyncStorage.setItem(follows, JSON.stringify(['pradosh-vrat-krishna', 'bahula-chaturthi']));
  const existing = [['pradosh-vrat-krishna', '2027-01-04'], ['bahula-chaturthi', '2027-08-20']];
  const current = [['pradosh-vrat-krishna', '2027-01-05'], ['bahula-chaturthi', '2027-08-21']];
  for (const system of ['purnimant', 'amanta'] as const) {
    for (const version of [14, 15, 16, 17]) {
      await AsyncStorage.setItem(`@vedansh:observances:v${version}:${city}:${system}:2027`, JSON.stringify(existing));
    }
    await AsyncStorage.setItem(`@vedansh:observances:v18:${city}:${system}:2027`, JSON.stringify(current));
  }
  await hydrateObservanceCache(city, ['purnimant', 'amanta'], [2027]);
  for (const system of ['purnimant', 'amanta'] as const) {
    for (const version of [14, 15, 16, 17]) {
      expect(await AsyncStorage.getItem(`@vedansh:observances:v${version}:${city}:${system}:2027`)).toBeNull();
    }
    expect(getStoredObservanceYear(city, system, 2027)).toEqual(current);
  }
  expect(await AsyncStorage.getItem(follows)).toBe(JSON.stringify(['pradosh-vrat-krishna', 'bahula-chaturthi']));
});
