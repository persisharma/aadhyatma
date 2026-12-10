import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppState, Platform, type AppStateStatus } from 'react-native';
import * as Speech from 'expo-speech';
import { ReadAloudProvider, START_WATCHDOG_MS, useReadAloud } from '@/contexts/ReadAloudContext';
import { ReadAloudPrefsProvider } from '@/contexts/ReadAloudPrefsContext';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { ShareProvider } from '@/utils/shareVerse';
import GarudPuranReaderScreen from '../GarudPuranReaderScreen';
import KathaVachanReaderScreen from '../KathaVachanReaderScreen';
import { VOICE_PROBE_DELAY_MS } from '../_useReaderReadAloud';

const navigation = { goBack: jest.fn(), replace: jest.fn() } as never;
const nativeList = jest.mocked(Speech.getAvailableVoicesAsync);
const speak = jest.mocked(Speech.speak);
let controller!: ReturnType<typeof useReadAloud>;
function Capture() {
  controller = useReadAloud();
  return null;
}
function journey(lang: Lang, reader: 'garud' | 'katha') {
  return <GitaLanguageProvider initialLang={lang}><ReadAloudPrefsProvider><ReadAloudProvider>
    <Capture /><ShareProvider>{reader === 'garud'
      ? <GarudPuranReaderScreen navigation={navigation} route={{ key: 'g', name: 'GarudPuranReader', params: { chapter: 1 } }} />
      : <KathaVachanReaderScreen navigation={navigation} route={{ key: 'k', name: 'KathaVachanReader', params: { chapter: 1 } }} />}
    </ShareProvider></ReadAloudProvider></ReadAloudPrefsProvider></GitaLanguageProvider>;
}

let tree: TestRenderer.ReactTestRenderer;
const listeners = new Set<(state: AppStateStatus) => void>();
const voices = (langs: Lang[]) => langs.map(lang => ({
  identifier: lang, language: lang + '-IN', name: lang, quality: 'Default' as Speech.VoiceQuality,
}));
const advance = async (ms: number) => act(async () => { jest.advanceTimersByTime(ms); });
async function foreground() {
  for (const state of ['background', 'active'] as const) {
    await act(async () => { listeners.forEach(listener => listener(state)); });
  }
}
function button(label: string) {
  return tree.root.findAll(node => node.props.accessibilityLabel === label && typeof node.props.onPress === 'function');
}
async function pressListen() {
  const buttons = button('Read aloud');
  expect(buttons).toHaveLength(1);
  await act(async () => { buttons[0].props.onPress(); });
  return speak.mock.calls[speak.mock.calls.length - 1][1]!;
}
beforeEach(() => {
  jest.useFakeTimers();
  jest.replaceProperty(Platform, 'OS', 'android');
  jest.spyOn(AppState, 'addEventListener').mockImplementation((_, callback) => {
    listeners.add(callback);
    return { remove: () => listeners.delete(callback) };
  });
  speak.mockClear();
  nativeList.mockClear();
});
afterEach(async () => {
  if (tree) await act(async () => tree.unmount());
  listeners.clear();
  jest.restoreAllMocks();
  jest.useRealTimers();
});

test.each<Lang>(['en', 'gu', 'kn'])('a healthy %s reader never enumerates voices again for missing Hindi', async lang => {
  nativeList.mockResolvedValue(voices([lang]));
  await act(async () => { tree = TestRenderer.create(journey(lang, 'garud')); });
  await advance(VOICE_PROBE_DELAY_MS - 1);
  expect(nativeList).toHaveBeenCalledTimes(0);
  await advance(1);
  expect(nativeList).toHaveBeenCalledTimes(1);
  await foreground();
  await foreground();
  expect(nativeList).toHaveBeenCalledTimes(1);
  expect(button('Read aloud')).toHaveLength(1);
});

test('English reads again after a Hindi story fails to start in the same provider', async () => {
  nativeList.mockResolvedValue(voices(['en', 'hi']));
  await act(async () => { tree = TestRenderer.create(journey('en', 'garud')); });
  await advance(VOICE_PROBE_DELAY_MS);
  const english = await pressListen();
  expect(english.voice).toBe('en');
  act(() => { english.onStart?.(); });
  await act(async () => tree.update(journey('en', 'katha')));
  const hindi = await pressListen();
  expect(hindi.voice).toBe('hi');
  await advance(START_WATCHDOG_MS);
  expect(button('Read aloud unavailable')).toHaveLength(1);
  await act(async () => tree.update(journey('en', 'garud')));
  const resumed = await pressListen();
  expect(resumed.voice).toBe('en');
  act(() => { hindi.onError?.(new Error('late')); resumed.onStart?.(); });
  await advance(START_WATCHDOG_MS);
  expect(button('Pause reading aloud')).toHaveLength(1);
  await act(async () => tree.update(journey('en', 'katha')));
  expect(button('Read aloud unavailable')).toHaveLength(1);
  nativeList.mockRejectedValueOnce(new Error('TTS service unavailable'));
  await foreground();
  expect(button('Read aloud unavailable')).toHaveLength(1);
  expect(controller.availabilityFor?.('en')).toBe('ready');
  await foreground();
  expect(nativeList).toHaveBeenCalledTimes(3);
  expect((await pressListen()).voice).toBe('hi');
});

test('start stays identical across refresh and consults the latest availability for an explicit target', async () => {
  nativeList.mockResolvedValue(voices(['en']));
  await act(async () => { tree = TestRenderer.create(journey('en', 'garud')); });
  const start = controller.start;
  await advance(VOICE_PROBE_DELAY_MS);
  expect(controller.start).toBe(start);
  const session: Parameters<typeof start>[0] = {
    sourceId: 'saved-hindi', speechTarget: 'hi', totalPages: 1,
    chunksFor: () => [{ id: 'one', part: 'verse', text: 'कथा' }], scrollToPage: () => {},
  };
  await act(async () => start(session, 0));
  expect(speak).not.toHaveBeenCalled();
  nativeList.mockResolvedValue(voices(['en', 'hi']));
  await act(async () => controller.refreshVoices('hi'));
  expect(controller.start).toBe(start);
  await act(async () => start(session, 0));
  expect(speak.mock.calls[0][1]?.voice).toBe('hi');
});

test('late English onStart leaves the current Hindi watchdog armed', async () => {
  nativeList.mockResolvedValue(voices(['en', 'hi']));
  await act(async () => { tree = TestRenderer.create(journey('en', 'garud')); });
  await advance(VOICE_PROBE_DELAY_MS);
  const english = await pressListen();
  await act(async () => tree.update(journey('en', 'katha')));
  await pressListen();
  act(() => { english.onStart?.(); });
  await advance(START_WATCHDOG_MS);
  expect(button('Read aloud unavailable')).toHaveLength(1);
  expect(controller.availabilityFor?.('en')).toBe('ready');
});

test('a Hindi retry made while another voice check runs still clears the Hindi failure', async () => {
  nativeList.mockResolvedValue(voices(['en', 'hi']));
  await act(async () => { tree = TestRenderer.create(journey('en', 'katha')); });
  await advance(VOICE_PROBE_DELAY_MS);
  await pressListen();
  await advance(START_WATCHDOG_MS);
  expect(controller.availabilityFor?.('hi')).toBe('unavailable');
  let finish!: (list: Speech.Voice[]) => void;
  nativeList.mockImplementationOnce(() => new Promise(resolve => { finish = resolve; }));
  await act(async () => controller.refreshVoices('en'));
  await act(async () => controller.refreshVoices('hi'));
  await act(async () => finish(voices(['en', 'hi'])));
  expect(controller.availabilityFor?.('hi')).toBe('ready');
  expect(nativeList).toHaveBeenCalledTimes(2);
});
