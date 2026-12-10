import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Animated, Linking, Text } from 'react-native';
import type { Lang } from '@/data/gita/language';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';

/**
 * W15 on the counter (design.md §35): an alarm set from the ⏰ says what happened —
 * set, refused permission (with the Settings path) or the eight-alarm cap — a mantra
 * without a ring tune says why it has no alarm, and the reset sheet can take back the
 * last bead.
 */

const mockGetItem = jest.fn((_key: string) => Promise.resolve<string | null>(null));
jest.mock('@/utils/useReducedMotion', () => ({ useReducedMotion: () => true }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (effect: () => void | (() => void)) => require('react').useEffect(effect, [effect]),
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: (key: string) => mockGetItem(key),
  setItem: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-haptics', () => ({
  notificationAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  NotificationFeedbackType: { Success: 'success' },
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium' },
}));
jest.mock('expo-linear-gradient', () => {
  const r = require('react');
  const { View } = require('react-native');
  return { LinearGradient: ({ children, ...p }: Record<string, unknown>) => r.createElement(View, p, children) };
});
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(() => Promise.resolve('x')) }));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));
// Captures the counter's props to the recording player (onIteration, onPlayingChange, stopToken).
const mockAudio: { props: Record<string, any> | null } = { props: null };
jest.mock('@/components/JapamAudioPlayer', () => (props: Record<string, any>) => {
  mockAudio.props = props;
  return null;
});
// The editor is stubbed to its contract: the counter passes `onCreate`, the test calls it.
const mockEditor: { props: Record<string, any> | null } = { props: null };
jest.mock('@/screens/JapamAlarmsScreen', () => ({
  AlarmEditorSheet: (props: Record<string, any>) => { mockEditor.props = props; return null; },
}));
const mockAlarms = { canAdd: true, addAlarm: jest.fn(), updateAlarm: jest.fn(), removeAlarm: jest.fn() };
jest.mock('@/contexts/JapamAlarmsContext', () => ({ useJapamAlarms: () => mockAlarms }));
const mockOpenSettings = jest.fn(() => Promise.resolve());


const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
const { ShareProvider } = jest.requireActual<typeof import('@/utils/shareVerse')>('@/utils/shareVerse');
const { JapamCounterProvider, useJapamCounter } = jest.requireActual<typeof import('@/contexts/JapamCounterContext')>(
  '@/contexts/JapamCounterContext'
);
const JapamCounterScreen = jest.requireActual<typeof import('../JapamCounterScreen')>('../JapamCounterScreen').default;

const nav: any = { goBack() {}, navigate() {}, replace() {} };
const WITH_TUNE = 'om-namah-shivaya';
const WITHOUT_TUNE = 'mahalakshmi-mantra';
const DRAFT = { mantraId: WITH_TUNE, time: { hour: 5, minute: 30 } };

let counter: ReturnType<typeof useJapamCounter>;
function Probe() { counter = useJapamCounter(); return null; }

let mounted: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  jest.useFakeTimers();
  jest.spyOn(Animated, 'timing').mockImplementation(() => ({ start: jest.fn(), stop: jest.fn(), reset: jest.fn() }));
  jest.spyOn(Linking, 'openSettings').mockImplementation(mockOpenSettings);
  mockGetItem.mockReset().mockResolvedValue(null);
  mockAlarms.canAdd = true;
  mockAlarms.addAlarm.mockReset();
  mockOpenSettings.mockClear();
  mockEditor.props = null;
});
afterEach(() => {
  act(() => mounted?.unmount());
  mounted = null;
  jest.useRealTimers();
  jest.restoreAllMocks();
});

async function renderJapam(mantraId: string, lang: Lang = 'en') {
  let tree: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}><ShareProvider>
        <JapamCounterProvider>
          <Probe />
          <JapamCounterScreen navigation={nav} route={{ key: 'k', name: 'JapamCounter', params: { mantraId } } as any} />
        </JapamCounterProvider>
      </ShareProvider></GitaLanguageProvider></ThemeProvider></FontScaleProvider>
    );
  });
  mounted = tree!;
  return tree!;
}
const texts = (tree: TestRenderer.ReactTestRenderer) =>
  tree.root.findAllByType(Text).map((n) => [n.props.children].flat().join(''));
const pressable = (tree: TestRenderer.ReactTestRenderer, match: (p: Record<string, unknown>) => boolean) =>
  tree.root.findAll((n) => typeof n.props.onPress === 'function' && match(n.props))[0];
const byTestId = (tree: TestRenderer.ReactTestRenderer, id: string) => pressable(tree, (p) => p.testID === id);
const byLabel = (tree: TestRenderer.ReactTestRenderer, label: string) => pressable(tree, (p) => p.accessibilityLabel === label);
const notice = (tree: TestRenderer.ReactTestRenderer, kind: string) =>
  tree.root.findAll((n) => n.props.testID === `japam-alarm-notice-${kind}`)[0];
const create = async () => { await act(async () => { await mockEditor.props!.onCreate(DRAFT); }); };

describe('alarm set from the counter', () => {
  test('success confirms with the time, then clears itself', async () => {
    mockAlarms.addAlarm.mockResolvedValue({ id: 'a1', ...DRAFT });
    const tree = await renderJapam(WITH_TUNE);
    await act(async () => byLabel(tree, 'Set an alarm for this mantra').props.onPress());
    expect(mockEditor.props!.state).toEqual({ kind: 'new' });
    await create();
    expect(mockEditor.props!.state).toBeNull();
    expect(notice(tree, 'set')).toBeDefined();
    expect(texts(tree)).toContain('Alarm set for 05:30');
    await act(async () => { jest.advanceTimersByTime(5000); });
    expect(notice(tree, 'set')).toBeUndefined();
  });

  test('a refused permission says so, offers Settings and stays until dismissed', async () => {
    mockAlarms.addAlarm.mockResolvedValue(null);
    const tree = await renderJapam(WITH_TUNE);
    await act(async () => byLabel(tree, 'Set an alarm for this mantra').props.onPress());
    await create();
    expect(mockEditor.props!.state).toBeNull();
    expect(notice(tree, 'permission')).toBeDefined();
    expect(texts(tree).join(' ')).toContain('Settings → Notifications');
    await act(async () => { jest.advanceTimersByTime(60000); });
    expect(notice(tree, 'permission')).toBeDefined();
    await act(async () => byTestId(tree, 'japam-alarm-notice-settings').props.onPress());
    expect(mockOpenSettings).toHaveBeenCalledTimes(1);
    await act(async () => byTestId(tree, 'japam-alarm-notice-dismiss').props.onPress());
    expect(notice(tree, 'permission')).toBeUndefined();
  });

  test('the eight-alarm cap is named, with where to remove one', async () => {
    mockAlarms.canAdd = false;
    mockAlarms.addAlarm.mockResolvedValue(null);
    const tree = await renderJapam(WITH_TUNE);
    await act(async () => byLabel(tree, 'Set an alarm for this mantra').props.onPress());
    await create();
    expect(notice(tree, 'cap')).toBeDefined();
    expect(texts(tree).join(' ')).toContain('you already have 8');
    expect(byTestId(tree, 'japam-alarm-notice-settings')).toBeUndefined();
  });

  test('a save that fails closes the sheet and says so, never blaming permission', async () => {
    mockAlarms.addAlarm.mockRejectedValue(new Error('disk'));
    const tree = await renderJapam(WITH_TUNE);
    await act(async () => byLabel(tree, 'Set an alarm for this mantra').props.onPress());
    await create();
    expect(mockEditor.props!.state).toBeNull();
    expect(notice(tree, 'failed')).toBeDefined();
    expect(notice(tree, 'permission')).toBeUndefined();
    expect(byTestId(tree, 'japam-alarm-notice-settings')).toBeUndefined();
  });

  test('leaving with a confirmation showing releases its timer', async () => {
    mockAlarms.addAlarm.mockResolvedValue({ id: 'a1', ...DRAFT });
    const tree = await renderJapam(WITH_TUNE);
    await create();
    const clear = jest.spyOn(global, 'clearTimeout');
    act(() => tree.unmount());
    mounted = null;
    expect(clear).toHaveBeenCalled();
    act(() => { jest.advanceTimersByTime(10000); });
  });
});

describe('a mantra without a ring tune', () => {
  test.each([
    ['en', 'No alarm for this mantra — find out why', 'only a few mantras have one'],
    ['hi', 'इस मंत्र के लिए स्मरण उपलब्ध नहीं — कारण जानें', 'धुन अभी कुछ ही मंत्रों के लिए है'],
  ] as [Lang, string, string][])('%s: the muted alarm says why instead of being absent', async (lang, label, reason) => {
    const tree = await renderJapam(WITHOUT_TUNE, lang);
    expect(byLabel(tree, 'Set an alarm for this mantra')).toBeUndefined();
    const muted = byTestId(tree, 'japam-alarm-unavailable');
    expect(muted.props.accessibilityLabel).toBe(label);
    await act(async () => muted.props.onPress());
    expect(mockEditor.props!.state).toBeNull();
    expect(notice(tree, 'no-tune')).toBeDefined();
    expect(texts(tree).join(' ')).toContain(reason);
  });
});

describe('undo last bead', () => {
  const tap = async (tree: TestRenderer.ReactTestRenderer, times: number) => {
    for (let i = 0; i < times; i++) await act(async () => { byTestId(tree, 'japam-counter-mala').props.onPress(); });
  };
  test('the reset sheet takes back one stray bead, and only one', async () => {
    const tree = await renderJapam(WITH_TUNE);
    await tap(tree, 3);
    expect(counter.getEntry(WITH_TUNE).count).toBe(3);
    await act(async () => byLabel(tree, 'Reset or clear the count').props.onPress());
    const undo = byTestId(tree, 'japam-undo-bead');
    expect(undo.props.disabled).toBe(false);
    expect(undo.props.accessibilityLabel).toBe('Undo last bead');
    await act(async () => undo.props.onPress());
    expect(counter.getEntry(WITH_TUNE).count).toBe(2);
    await act(async () => byLabel(tree, 'Reset or clear the count').props.onPress());
    expect(tree.root.findAll((n) => n.props.testID === 'japam-undo-bead' && n.props.disabled === true).length).toBeGreaterThan(0);
  });

  test('a count restored from storage has nothing to undo', async () => {
    mockGetItem.mockImplementation((key: string) => Promise.resolve(
      key === '@vedansh/japam-counter' ? JSON.stringify({ [WITH_TUNE]: { count: 12, rounds: 1, updatedAt: 5 } }) : null));
    const tree = await renderJapam(WITH_TUNE);
    await act(async () => byLabel(tree, 'Reset or clear the count').props.onPress());
    expect(tree.root.findAll((n) => n.props.testID === 'japam-undo-bead' && n.props.disabled === true).length).toBeGreaterThan(0);
    expect(counter.getEntry(WITH_TUNE).count).toBe(12);
  });
});
