import AsyncStorage from '@react-native-async-storage/async-storage';
import { hydrateObservanceCache } from '../../observanceCache';
import { getStoredObservanceYear } from '../../observanceStore';

jest.mock('@/utils/derivedCacheReset', () => ({ awaitDerivedCacheReset: jest.fn(async () => {}) }));

// v16 moves Vasant Panchami, Dhanteras, Makar Sankranti and the Pradosh vrat.
// Previously scanned cities must reload their observance year to pick up the new
// dates, while saved follows stay intact.
it('discards old city dates and rehydrates the new observance without changing follows', async () => {
  const city = 'occasion-cache-regression';
  const follows = '@vedansh/vrat-follows';
  await AsyncStorage.clear();
  await AsyncStorage.setItem(follows, JSON.stringify(['pradosh-vrat-krishna']));
  const existing = [['pradosh-vrat-krishna', '2027-01-04']];
  const current = [['pradosh-vrat-krishna', '2027-01-05']];
  for (const system of ['purnimant', 'amanta'] as const) {
    await AsyncStorage.setItem(`@vedansh:observances:v15:${city}:${system}:2027`, JSON.stringify(existing));
    await AsyncStorage.setItem(`@vedansh:observances:v16:${city}:${system}:2027`, JSON.stringify(current));
  }
  await hydrateObservanceCache(city, ['purnimant', 'amanta'], [2027]);
  for (const system of ['purnimant', 'amanta'] as const) {
    expect(await AsyncStorage.getItem(`@vedansh:observances:v15:${city}:${system}:2027`)).toBeNull();
    expect(getStoredObservanceYear(city, system, 2027)).toEqual(current);
  }
  expect(await AsyncStorage.getItem(follows)).toBe(JSON.stringify(['pradosh-vrat-krishna']));
});
