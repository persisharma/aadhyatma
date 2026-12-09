import { NativeModules, Platform } from 'react-native';
import { readConfiguredWidgets } from '../native';

const mockModule = { configuredKinds: jest.fn() };
jest.mock('expo-modules-core', () => ({ requireOptionalNativeModule: () => mockModule }));

test.each(['ios', 'android'])('%s reports only recognized configured kinds and rechecks removal', async os => {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: os });
  NativeModules.VedanshWidget = mockModule;
  mockModule.configuredKinds.mockResolvedValueOnce([]).mockResolvedValueOnce([
    'VedanshVerseWidget', 'another-widget', 'VedanshVerseWidget', 'VedanshPanchangWidget',
  ]).mockResolvedValueOnce(['VedanshPanchangWidget']).mockRejectedValueOnce(new Error('unknown'));
  expect(await readConfiguredWidgets()).toEqual(new Set());
  expect(await readConfiguredWidgets()).toEqual(new Set(['verse', 'panchang']));
  expect(await readConfiguredWidgets()).toEqual(new Set(['panchang']));
  expect(await readConfiguredWidgets()).toBeNull();
});

test('older Android module without query cannot report absence', async () => {
  Object.defineProperty(Platform, 'OS', { configurable: true, value: 'android' });
  NativeModules.VedanshWidget = {};
  expect(await readConfiguredWidgets()).toBeNull();
});
