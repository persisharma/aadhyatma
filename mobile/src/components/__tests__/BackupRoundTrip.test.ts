import AsyncStorage from '@react-native-async-storage/async-storage';
import {
  exportBackup,
  pickBackupFile,
  applyRestore,
  readBackupEnvelope,
  reloadAfterRestore,
} from '@/backup/backupIo';
import { buildBackupEnvelope } from '@/backup/envelope';

let mockFile = '';
let mockShared = '';
const mockReload = jest.fn();
jest.mock('expo', () => ({ reloadAppAsync: (reason: string) => mockReload(reason) }));
jest.mock('expo-crypto', () => ({
  CryptoDigestAlgorithm: { SHA256: 'sha256' },
  digestStringAsync: async (algorithm: string, data: string) =>
    jest.requireActual('node:crypto').createHash(algorithm).update(data).digest('hex'),
}));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: async () => true,
  shareAsync: async () => {
    mockShared = mockFile;
  },
}));
jest.mock('expo-file-system', () => ({
  Paths: { cache: 'cache' },
  File: class {
    static async pickFileAsync(): Promise<{ size: number; text: () => Promise<string> }> {
      return { size: mockShared.length, text: async () => mockShared };
    }
    uri = 'cache/copy.json';
    get size() {
      return mockFile.length;
    }
    get exists() {
      return !!mockFile;
    }
    write(payload: string) {
      mockFile = payload;
    }
    delete() {
      mockFile = '';
    }
  },
}));
const language = '@vedansh/language';
const family = '@vedansh/pitru-smaran';
beforeEach(async () => {
  await AsyncStorage.clear();
  mockShared = '';
  jest.clearAllMocks();
});
test('exports only opted-in groups, cleans cache and detects changed data before writing', async () => {
  await AsyncStorage.multiSet([
    [language, 'kn'],
    [family, '[]'],
    ['@vedansh/private-study-v1', 'secret'],
  ]);
  await exportBackup();
  expect(mockFile).toBe('');
  expect(mockShared).not.toContain('secret');
  expect(mockShared).not.toContain(family);
  const picked = await pickBackupFile();
  if (!picked.picked || !picked.result.ok) throw new Error('Expected a valid file');
  await AsyncStorage.setItem(language, 'hi');
  const before = await readBackupEnvelope();
  await AsyncStorage.setItem(language, 'te');
  await expect(applyRestore(picked.result.envelope, before)).rejects.toThrow('Data changed');
  expect(await AsyncStorage.getItem(language)).toBe('te');
  await applyRestore(picked.result.envelope, await readBackupEnvelope());
  expect(await AsyncStorage.getItem(language)).toBe('kn');
  mockShared = mockShared.replace('"kn"', '"hi"');
  expect(await pickBackupFile()).toMatchObject({ picked: true, result: { ok: false, reason: 'corrupt' } });
  await exportBackup(new Date(), true);
  expect(mockShared).toContain(family);
  expect(mockShared).not.toContain('secret');
  expect(await reloadAfterRestore()).toBe(true);
  expect(mockReload).toHaveBeenCalledTimes(1);
});
test('a partial storage error restores the previous phone values and removes new entries', async () => {
  await AsyncStorage.setItem(language, 'en');
  const before = await readBackupEnvelope();
  const file = buildBackupEnvelope(
    [
      [language, 'hi'],
      [family, '[]'],
    ],
    { appVersion: 'test', now: new Date() },
  );
  jest.spyOn(AsyncStorage, 'multiSet').mockImplementationOnce(async () => {
    await AsyncStorage.setItem(language, 'hi');
    await AsyncStorage.setItem(family, '[]');
    throw new Error('storage error');
  });
  await expect(applyRestore(file, before)).rejects.toThrow('storage error');
  expect(await AsyncStorage.getItem(language)).toBe('en');
  expect(await AsyncStorage.getItem(family)).toBeNull();
  jest.restoreAllMocks();
});
