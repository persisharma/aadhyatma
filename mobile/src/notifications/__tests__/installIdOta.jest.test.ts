// Model the native inventory of an older binary. Unlike the global Jest stubs,
// requiring a package whose native module is missing must fail immediately.
const mockProbe = jest.fn();
const mockLoad = jest.fn();
const mockWrite = jest.fn();
jest.mock('expo-modules-core', () => ({ requireOptionalNativeModule: mockProbe }));
jest.mock('expo-secure-store', () => {
  mockLoad('ExpoSecureStore');
  return { getItemAsync: async () => 'vd-existing-123456', setItemAsync: mockWrite, AFTER_FIRST_UNLOCK: 7 };
});
jest.mock('expo-application', () => {
  mockLoad('ExpoApplication');
  return { getAndroidId: () => 'device-seed' };
});
jest.mock('expo-crypto', () => ({ randomUUID: () => '11111111-2222-3333-4444-555555555555' }));

function loadBinary(os: 'ios' | 'android', present?: string) {
  jest.resetModules();
  jest.clearAllMocks();
  jest.doMock('react-native', () => ({ Platform: { OS: os } }));
  mockProbe.mockImplementation(name => name === present ? {} : null);
  mockLoad.mockImplementation(name => {
    if (name !== present) throw new Error("Cannot find native module '" + name + "'");
  });
  return require('../installId') as typeof import('../installId');
}

test.each(['ios', 'android'] as const)('%s OTA without native providers can start, mint and reuse an ID', async os => {
  const { getInstallId } = loadBinary(os);
  expect(mockLoad).not.toHaveBeenCalled();
  const storage = require('@react-native-async-storage/async-storage');
  await storage.clear();
  const id = await getInstallId();
  expect(id).toMatch(/^vd-/);
  expect(await getInstallId()).toBe(id);
  expect(mockLoad).not.toHaveBeenCalled();
});

test('a newer iOS binary recovers and backfills its Keychain ID', async () => {
  const { getInstallId } = loadBinary('ios', 'ExpoSecureStore');
  await require('@react-native-async-storage/async-storage').clear();
  expect(await getInstallId()).toBe('vd-existing-123456');
  expect(await getInstallId()).toBe('vd-existing-123456');
  expect(mockWrite).toHaveBeenCalledWith(expect.any(String), 'vd-existing-123456', { keychainAccessible: 7 });
  expect(mockLoad).not.toHaveBeenCalledWith('ExpoApplication');
});

test('Android with Application keeps its derived ID without loading SecureStore', async () => {
  const { getInstallId } = loadBinary('android', 'ExpoApplication');
  await require('@react-native-async-storage/async-storage').clear();
  expect(await getInstallId()).toMatch(/^vd-d-/);
  expect(mockLoad).not.toHaveBeenCalledWith('ExpoSecureStore');
});
