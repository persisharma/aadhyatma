// From backend/ with both packages installed:
// npm test -- --runInBand --roots ../docs/engineering/evidence --runTestsByPath ../docs/engineering/evidence/push-install-link.test.cjs
const path = require('node:path');
const mobile = path.resolve(__dirname, '../../../mobile');
const notifications = path.join(mobile, 'src/notifications');
const endpoint = 'https://registry.invalid/api/mobile/devices';
const token = 'ExponentPushToken[synthetic-install-link]';

test.each(['ios', 'android'])('retry a partial device registration on %s', async (platform) => {
  jest.resetModules();
  const storage = new Map();
  const devices = new Set();
  const links = new Map();
  const responses = [];
  let available = false;
  let fingerprintWrites = 0;
  const { PUSH_TOKEN_SYNC_KEY, INSTALL_ID_KEY } = require(path.join(notifications, 'pushTokenPure'));
  function mockNative(name, implementation) {
    jest.doMock(require.resolve(name, { paths: [mobile] }), () => implementation);
  }
  mockNative('@react-native-async-storage/async-storage', {
    getItem: async (key) => storage.get(key) ?? null,
    setItem: async (key, value) => {
      storage.set(key, value);
      if (key === PUSH_TOKEN_SYNC_KEY) fingerprintWrites++;
    },
  });
  mockNative('react-native', { Platform: { OS: platform } });
  mockNative('expo-crypto', { randomUUID: () => '11111111-2222-3333-4444-555555555555' });
  mockNative('expo-notifications', {
    getPermissionsAsync: async () => ({ status: 'granted' }),
    getExpoPushTokenAsync: async () => ({ data: token }),
  });
  jest.doMock('@/lib/prisma', () => ({ prisma: {
    deviceRegistration: { createMany: async ({ data, skipDuplicates }) => {
      expect(skipDuplicates).toBe(true);
      const previous = devices.size;
      for (const { deviceId } of data) devices.add(deviceId);
      return { count: devices.size - previous };
    } },
    install: { upsert: async ({ where, create, update }) => {
      if (!available) throw new Error('synthetic link outage');
      links.set(where.installId, links.has(where.installId) ? update : create);
    } },
  } }));
  const { POST } = require('@/app/api/mobile/devices/route');
  const { syncPushToken } = require(path.join(notifications, 'pushToken'));
  const key = 'synthetic-fixture-key';
  jest.replaceProperty(process, 'env', { ...process.env, DEVICE_REGISTRATION_API_KEY: key,
    EXPO_PUBLIC_DEVICE_REGISTRATION_API_KEY: key, EXPO_PUBLIC_PUSH_REGISTRY_URL: endpoint });
  jest.spyOn(global, 'fetch').mockImplementation(async (url, init) => {
    expect(url).toBe(endpoint);
    const response = await POST(new Request(url, init));
    responses.push(response.status);
    return response;
  });
  jest.useFakeTimers();
  try {
    async function sync() {
      const start = responses.length;
      const pending = syncPushToken();
      await jest.advanceTimersByTimeAsync(60_000);
      const { status } = await pending;
      return [status, responses.slice(start), devices.size, links.size, fingerprintWrites];
    }
    const failed = await sync();
    available = true;
    const recovered = await sync();
    const unchanged = await sync();
    const trace = [failed, recovered, unchanged];
    console.log(platform, JSON.stringify(trace));
    expect(trace).toEqual([
      ['failed', [503, 503, 503], 1, 0, 0],
      ['synced', [200], 1, 1, 1],
      ['unchanged', [], 1, 1, 1],
    ]);
    const installId = storage.get(INSTALL_ID_KEY);
    expect(links.get(installId)).toEqual({ installId, pushToken: token, platform });
    expect(storage.get(PUSH_TOKEN_SYNC_KEY)).toBe(`${installId}|${token}`);
  } finally {
    jest.useRealTimers();
    jest.restoreAllMocks();
  }
});
