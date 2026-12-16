import AsyncStorage from '@react-native-async-storage/async-storage';
import * as Crypto from 'expo-crypto';
import { getAndroidAlias, getInstallId } from '../installId';
import { INSTALL_ID_KEY, deriveInstallIdFromSeed } from '../pushTokenPure';
import type { DurableInstallIdIO } from '../durableInstallId';

jest.mock('expo-crypto', () => ({
  randomUUID: jest.fn(() => '11111111-2222-3333-4444-555555555555'),
}));

/** A fake durable IO whose every source is empty unless a test fills it. */
function fakeIO(overrides: Partial<DurableInstallIdIO> = {}): {
  io: DurableInstallIdIO;
  writes: string[];
} {
  const writes: string[] = [];
  const io: DurableInstallIdIO = {
    readKeychain: jest.fn(async () => null),
    writeKeychain: jest.fn(async (id: string) => {
      writes.push(id);
    }),
    readAndroidSeed: jest.fn(() => null),
    ...overrides,
  };
  return { io, writes };
}

beforeEach(async () => {
  jest.clearAllMocks();
  await AsyncStorage.clear();
});

test('simultaneous registrar and heartbeat resolve one UUID and one Keychain write', async () => {
  const { io, writes } = fakeIO();
  const ids = await Promise.all([getInstallId(100, io), getInstallId(101, io)]);
  expect(ids[0]).toBe(ids[1]);
  expect(Crypto.randomUUID).toHaveBeenCalledTimes(1);
  expect(writes).toEqual([ids[0]]);
  expect(await AsyncStorage.getItem(INSTALL_ID_KEY)).toBe(ids[0]);
});

test('a transient read failure does not overwrite a previous id or block retries', async () => {
  const { io, writes } = fakeIO();
  await AsyncStorage.setItem(INSTALL_ID_KEY, 'vd-existing-123456');
  jest.mocked(AsyncStorage.getItem).mockRejectedValueOnce(new Error('unavailable'));
  await expect(getInstallId(100, io)).rejects.toThrow('unavailable');
  expect(writes).toEqual([]);
  expect(await getInstallId(101, io)).toBe('vd-existing-123456');
  expect(Crypto.randomUUID).not.toHaveBeenCalled();
});

test('an Android update reports the alias a clean reinstall derives', async () => {
  const { io } = fakeIO({ readAndroidSeed: () => 'abcdef1234567890' });
  await AsyncStorage.setItem(INSTALL_ID_KEY, 'vd-existing-123456');
  const legacy = await getInstallId(100, io);
  expect(legacy).toBe('vd-existing-123456');
  const alias = getAndroidAlias(legacy, io);
  await AsyncStorage.clear();
  const reinstalled = await getInstallId(200, io);
  expect(alias).toBe(reinstalled);
  expect(getAndroidAlias(reinstalled, io)).toBeUndefined();
});

test('an id already in AsyncStorage is returned unchanged (survives app updates)', async () => {
  await AsyncStorage.setItem(INSTALL_ID_KEY, 'vd-existing-123456');
  const { io } = fakeIO();
  const id = await getInstallId(1700000000000, io);
  expect(id).toBe('vd-existing-123456');
});

test('an existing id is backfilled into the Keychain for future reinstalls', async () => {
  await AsyncStorage.setItem(INSTALL_ID_KEY, 'vd-existing-123456');
  const { io, writes } = fakeIO();
  await getInstallId(1700000000000, io);
  expect(writes).toContain('vd-existing-123456');
});

test('iOS reinstall recovers the id from the Keychain and re-caches it', async () => {
  const { io } = fakeIO({ readKeychain: jest.fn(async () => 'vd-keychain-abcdef') });
  const id = await getInstallId(1700000000000, io);
  expect(id).toBe('vd-keychain-abcdef');
  expect(await AsyncStorage.getItem(INSTALL_ID_KEY)).toBe('vd-keychain-abcdef');
});

test('Android reinstall derives a stable id from ANDROID_ID — same seed, same id', async () => {
  const seed = 'a1b2c3d4e5f60718';
  const { io } = fakeIO({ readAndroidSeed: jest.fn(() => seed) });
  const id = await getInstallId(1700000000000, io);
  expect(id).toBe(deriveInstallIdFromSeed(seed));
  expect(await AsyncStorage.getItem(INSTALL_ID_KEY)).toBe(id);
});

test('a truly fresh device mints a random id and persists it to storage and Keychain', async () => {
  const { io, writes } = fakeIO();
  const id = await getInstallId(1700000000000, io);
  expect(id).toMatch(/^vd-/);
  expect(await AsyncStorage.getItem(INSTALL_ID_KEY)).toBe(id);
  await Promise.resolve();
  expect(writes).toContain(id);
});

test('the Keychain id wins over the Android seed (iOS path never derives from ANDROID_ID)', async () => {
  const { io } = fakeIO({
    readKeychain: jest.fn(async () => 'vd-keychain-abcdef'),
    readAndroidSeed: jest.fn(() => 'should-not-be-used'),
  });
  const id = await getInstallId(1700000000000, io);
  expect(id).toBe('vd-keychain-abcdef');
});
