import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoutineProvider, useRoutines } from '@/contexts/RoutineContext';
import RoutineCelebrationOverlay from '@/components/RoutineCelebrationOverlay';
import RoutineTodayScreen from '@/screens/RoutineTodayScreen';
import { Text } from 'react-native';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import { pruneDisabledRoutineReminders } from '@/notifications/routineScheduler';
import RoutineListScreen from '@/screens/RoutineListScreen';
import { RoutineButton } from '@/components/RoutineShell';
import RoutineReminderScheduler from '@/components/RoutineReminderScheduler';
import { resetNotificationFamiliesForTests } from '@/notifications/familyArm';
import type { Lang } from '@/data/gita/language';

const list = '@vedansh/routines', done = '@vedansh/routine-done', celebration = '@vedansh/routine-celebrated';
const mockStore = new Map<string, string>();
let mockListRead: Promise<void> | undefined;
const mockRejected = new Set<string>();
const mockPending = new Map<string, { identifier: string }>();
const mockReads: string[] = [];
const mockWrites: string[] = [];
const mockGoBack = jest.fn();
let mockPermission = 'granted';
let mockLang: Lang = 'en';
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async (key: string) => {
    mockReads.push(key);
    if (key === '@vedansh/routines' && mockListRead) await mockListRead;
    if (mockRejected.has(key)) throw new Error('read failed');
    return mockStore.get(key) ?? null;
  },
  setItem: async (key: string, value: string) => {
    mockWrites.push(key);
    if (mockWriteRejected.has(key)) throw new Error('write failed');
    mockStore.set(key, value);
  },
}));
const mockWriteRejected = new Set<string>();
jest.mock('expo-notifications', () => ({
  getAllScheduledNotificationsAsync: async () => [...mockPending.values()],
  cancelScheduledNotificationAsync: async (id: string) => { mockPending.delete(id); },
  scheduleNotificationAsync: async (slot: { identifier: string }) => { mockPending.set(slot.identifier, slot); return slot.identifier; },
  SchedulableTriggerInputTypes: { DATE: 'date' },
}));
jest.mock('@/notifications/notificationChannels', () => ({
  settleAfter: (_family: string, work: Promise<unknown>) => work, ensureFamilyChannel: async () => undefined,
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ permissionStatus: mockPermission, isLoading: false }),
}));
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: mockLang }) }));
jest.mock('@/contexts/UserActivityContext', () => ({
  ...jest.requireActual('@/contexts/UserActivityContext'),
  useUserActivity: () => ({ isLoading: false, currentStreak: () => 0, dayTotals: () => ({ perMantra: {} }) }),
}));
jest.mock('@/contexts/ReadingProgressContext', () => ({
  useReadingProgress: () => ({ isLoading: false, getProgress: () => undefined }),
}));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({}) }));
jest.mock('@/data/sadhana/useSadhanaToday', () => ({ useSadhanaToday: () => [] }));
jest.mock('@/components/RoutineCelebration', () => () => null);
jest.mock('@/components/CachedArtwork', () => () => null);
jest.mock('@/components/BackgroundLayer', () => () => null);
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }: React.PropsWithChildren) => children }));
jest.mock('@/data/routine/units', () => ({ resolveRoutineItem: () => ({ titleHi: 'हनुमान', titleEn: 'Hanuman', subHi: 'पाठ', subEn: 'Reading' }), isItemAutoComplete: () => false }));

const record = { id: 'r', nameHi: 'साधना', nameEn: 'Morning', mode: 'daily',
  items: [{ id: 'a', sourceId: 'hanuman', kind: 'section' }], reminder: { hour: 10, minute: 0 } };
const morningSlot = 'routine-reminder:r:2026-12-08';
const suppressed = 'routine-reminder:r:2026-12-07';
const other = 'daily-verse:2026-12-07';
let ctx!: ReturnType<typeof useRoutines>;
let tree: TestRenderer.ReactTestRenderer;
function Probe() { ctx = useRoutines(); return null; }
function App({ today = false, overlay = false }: { today?: boolean; overlay?: boolean }) {
  return <FontScaleProvider><ThemeProvider><RoutineProvider><Probe /><RoutineReminderScheduler />{overlay && <RoutineCelebrationOverlay />}
    {today ? <RoutineTodayScreen navigation={{ goBack: mockGoBack } as never} route={{} as never} />
      : <RoutineListScreen navigation={{} as never} route={{} as never} />}
  </RoutineProvider></ThemeProvider></FontScaleProvider>;
}
const mount = (today = false, overlay = false) => act(async () => { tree = TestRenderer.create(<App today={today} overlay={overlay} />); });
const retry = async (label = 'Retry') => {
  const button = tree.root.findAllByType(RoutineButton).find(b => b.props.label === label);
  expect(button).toBeDefined();
  await act(async () => { button!.props.onPress(); });
};

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 7, 6));
  mockListRead = undefined; mockLang = 'en'; mockPermission = 'granted';
  mockRejected.clear(); mockWriteRejected.clear(); mockStore.clear(); mockPending.clear(); mockReads.length = 0; mockWrites.length = 0; mockGoBack.mockClear();
  resetNotificationFamiliesForTests();
  mockStore.set(list, JSON.stringify([record]));
  mockStore.set(done, JSON.stringify({ date: '2026-12-07', marks: { 'r:a': 123 } }));
  mockStore.set(celebration, JSON.stringify({ date: '2026-12-07', sig: 'r:a' }));
  for (const identifier of [morningSlot, other]) mockPending.set(identifier, { identifier });
});
afterEach(() => { act(() => tree?.unmount()); jest.useRealTimers(); });

it.each(['reject', 'malformed', 'wrong shape', 'bad reminder', 'empty bytes'])('preserves unknown routines on %s and restores via Retry', async failure => {
  if (failure === 'reject') mockRejected.add(list);
  else mockStore.set(list, { malformed: '{', 'wrong shape': '{}', 'bad reminder': JSON.stringify([{ ...record, reminder: { hour: 70 } }]), 'empty bytes': '' }[failure]!);
  const bytes = mockStore.get(list);
  await mount();
  expect(ctx.listStatus).toBe('error');
  expect(tree.root.findAllByType(RoutineButton).map(b => b.props.label)).toEqual(['Retry']);
  expect(alerts()[0].props.children.includes('routine list format')).toBe(failure !== 'reject');
  const stale = ctx;
  act(() => {
    expect(stale.createRoutine('नई', 'New', 'daily')).toBe('');
    stale.deleteRoutine('r'); stale.setReminder('r', undefined); stale.removeItem('r', 'a');
  });
  expect(mockStore.get(list)).toBe(bytes);
  expect([...mockPending.keys()]).toEqual([morningSlot, other]);
  mockRejected.clear(); mockStore.set(list, JSON.stringify([record]));
  await retry();
  expect(ctx.routines).toEqual([record]);
  act(() => {
    stale.createRoutine('नई', 'First', 'daily'); stale.createRoutine('नई', 'Second', 'daily');
    stale.setReminder('r', { hour: 8, minute: 30 });
  });
  expect(JSON.parse(mockStore.get(list)!).map((r: typeof record) => r.nameEn)).toEqual(['Morning', 'First', 'Second']);
  expect(ctx.routines[0].reminder).toEqual({ hour: 8, minute: 30 });
  expect(mockPending.has(other)).toBe(true);
});

it.each([done, celebration])('loads the list independently of %s and retries only the failed key', async failed => {
  mockRejected.add(failed);
  await mount();
  expect(ctx.routines).toEqual([record]);
  expect(mockPending.has(suppressed)).toBe(false);
  if (failed === done) expect([...mockPending.keys()]).toEqual([morningSlot, other]);
  else expect(mockPending.size).toBeGreaterThan(2);
  const original = mockStore.get(failed);
  act(() => {
    if (failed === done) ctx.unmarkManualDone('r:a'); else ctx.markCelebrated('other');
    ctx.createRoutine('नई', 'New', 'daily');
  });
  expect(mockStore.get(failed)).toBe(original);
  mockReads.length = 0; mockRejected.clear();
  await retry();
  expect(mockReads).toEqual([failed]);
  expect(ctx.isManualDone('r:a')).toBe(true);
  expect(ctx.celebratedSignatureToday).toBe('r:a');
  expect(ctx.routines).toHaveLength(2);
  expect(mockPending.has(suppressed)).toBe(false);
  expect(mockPending.has(other)).toBe(true);
});

it.each(['delete', 'disable', 'revoke'])('clears routine slots on %s during a read failure', async action => {
  mockRejected.add(action === 'revoke' ? list : done);
  const secondSlot = 'routine-reminder:keep:2026-12-08';
  mockStore.set(list, JSON.stringify([record, { ...record, id: 'keep' }]));
  mockPending.set(secondSlot, { identifier: secondSlot });
  await mount();
  await act(async () => {
    if (action === 'delete') ctx.deleteRoutine('r');
    else if (action === 'disable') ctx.setReminder('r', undefined);
    else { mockPermission = 'denied'; tree.update(<App />); }
  });
  expect([...mockPending.keys()]).toEqual(action === 'revoke' ? [other] : [other, secondSlot]);
});

it.each<[Lang, string]>([['en','Retry'], ['hi','फिर प्रयास करें'], ['gu','ફરી પ્રયાસ કરો'], ['kn','ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ'], ['mr','पुन्हा प्रयत्न करा'], ['te','మళ్లీ ప్రయత్నించండి']])('allows genuine first creation after Retry in %s', async (lang, label) => {
  mockLang = lang; mockRejected.add(list); mockStore.delete(list);
  await mount();
  mockRejected.clear(); await retry(label);
  expect(ctx.listStatus).toBe('ready');
  expect(ctx.routines).toEqual([]);
  act(() => { ctx.createRoutine('नई', 'First', 'daily'); });
  expect(JSON.parse(mockStore.get(list)!)).toMatchObject([{ nameEn: 'First' }]);
});

it.each<[string, Lang, string, string]>([
  [list, 'en', 'Retry', 'Your latest routine change could not be saved.'],
  [done, 'hi', 'फिर प्रयास करें', 'साधना में किया गया आपका पिछला बदलाव सहेजा नहीं जा सका।'],
  [list, 'gu', 'ફરી પ્રયાસ કરો', 'સાધનામાં કરેલો તમારો છેલ્લો ફેરફાર સાચવી શકાયો નથી.'],
  [done, 'kn', 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', 'ಸಾಧನೆಯಲ್ಲಿ ನೀವು ಮಾಡಿದ ಇತ್ತೀಚಿನ ಬದಲಾವಣೆಯನ್ನು ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.'],
  [list, 'mr', 'पुन्हा प्रयत्न करा', 'साधनेत केलेला तुमचा शेवटचा बदल जतन होऊ शकला नाही.'],
  [done, 'te', 'మళ్లీ ప్రయత్నించండి', 'సాధనలో మీరు చేసిన తాజా మార్పును సేవ్ చేయలేకపోయాము.'],
])('surfaces a failed %s write in %s and saves the latest value on Retry', async (key, lang, label, message) => {
  mockLang = lang;
  await mount();
  mockWriteRejected.add(key);
  const original = mockStore.get(key);
  await act(async () => {
    if (key === list) ctx.createRoutine('नई', 'New', 'daily'); else ctx.unmarkManualDone('r:a');
  });
  expect(mockStore.get(key)).toBe(original);
  expect(ctx.saveFailed).toBe(true);
  expect(alerts().map(a => a.props.children)).toEqual([message]);
  // The edit stays visible in memory so Retry can persist it.
  if (key === list) expect(ctx.routines).toHaveLength(2); else expect(ctx.isManualDone('r:a')).toBe(false);
  mockWriteRejected.clear();
  await retry(label);
  expect(ctx.saveFailed).toBe(false);
  expect(alerts()).toHaveLength(0);
  if (key === list) expect(JSON.parse(mockStore.get(list)!).map((r: typeof record) => r.nameEn)).toEqual(['Morning', 'New']);
  else expect(JSON.parse(mockStore.get(done)!).marks).toEqual({});
});

it('clears a save failure once a later full-record write succeeds', async () => {
  await mount();
  mockWriteRejected.add(list);
  await act(async () => { ctx.createRoutine('नई', 'First', 'daily'); });
  expect(ctx.saveFailed).toBe(true);
  mockWriteRejected.clear();
  await act(async () => { ctx.createRoutine('नई', 'Second', 'daily'); });
  expect(ctx.saveFailed).toBe(false);
  expect(JSON.parse(mockStore.get(list)!).map((r: typeof record) => r.nameEn)).toEqual(['Morning', 'First', 'Second']);
});

it('holds writes and pending slots while a slow primary read is unresolved', async () => {
  let release!: () => void;
  mockListRead = new Promise(resolve => { release = resolve; });
  await mount();
  const early = ctx;
  expect(early.listStatus).toBe('loading');
  act(() => { expect(early.createRoutine('', 'Too early', 'daily')).toBe(''); });
  expect(mockStore.get(list)).toBe(JSON.stringify([record]));
  expect([...mockPending.keys()]).toEqual([morningSlot, other]);
  await act(async () => { release(); });
  act(() => {
    early.addItem('r', { kind: 'section', sourceId: 'second' });
    early.markManualDone('r:second');
    early.markManualDone('r:third');
  });
  expect(ctx.routines[0].items.map(i => i.sourceId)).toEqual(['hanuman', 'second']);
  expect(Object.keys(JSON.parse(mockStore.get(done)!).marks)).toEqual(['r:a', 'r:second', 'r:third']);
});

const controls = () => tree.root.findAll(n => typeof n.props.onPress === 'function');
const alerts = () => tree.root.findAllByType(Text).filter(n => n.props.accessibilityRole === 'alert');

it.each([
  [done, '{'], [done, '{"date":"2026-12-07","marks":[]}'],
  [celebration, ''], [celebration, '{"date":"2026-12-07","sig":123}'],
])('recovers Today and its reminder window after reading malformed %s (%s)', async (key, bytes) => {
  mockStore.set(key, bytes);
  const original = new Map(mockStore);
  await mount(true);
  const offer = controls().find(n => typeof n.props.accessibilityState?.checked === 'boolean');
  expect({
    retry: alerts().length,
    offered: offer?.props.accessibilityState.checked,
    todaySlot: mockPending.has(suppressed),
    futureWindow: mockPending.has('routine-reminder:r:2026-12-09'),
    otherFamily: mockPending.has(other),
  }).toEqual({ retry: 0, offered: key === celebration, todaySlot: key === done, futureWindow: true, otherFamily: true });
  expect(ctx.celebratedSignatureToday).toBe(key === celebration ? null : 'r:a');
  expect(mockStore).toEqual(original);
  expect(mockWrites).toEqual([]);
  await act(async () => { offer!.props.onPress!({} as never); });
  expect(mockWrites).toEqual([done]);
  expect(mockStore.get(list)).toBe(original.get(list));
  expect(mockStore.get(celebration)).toBe(original.get(celebration));
  expect(mockPending.has(suppressed)).toBe(key === celebration);
  act(() => controls().find(n => n.props.accessibilityLabel === 'Back')!.props.onPress!({} as never));
  expect(mockGoBack).toHaveBeenCalledTimes(1);
});

it('prunes only slots belonging to disabled or deleted routine IDs, splitting at the last colon', async () => {
  const enabled = 'routine-reminder:group:active:2026-12-08';
  const disabled = 'routine-reminder:group:2026-12-08';
  const deleted = 'routine-reminder:group:deleted:2026-12-09';
  const similar = 'routine-reminder-preview:group:2026-12-08';
  mockPending.clear();
  for (const identifier of [enabled, disabled, deleted, similar, other]) mockPending.set(identifier, { identifier });
  await pruneDisabledRoutineReminders(new Set(['group:active']));
  expect([...mockPending.keys()]).toEqual([enabled, similar, other]);
});

it('preserves a damaged celebration record on cold launch into an already completed set', async () => {
  mockStore.set(celebration, '{');
  await mount(true, true);
  expect(mockWrites).toEqual([]);
  expect(mockStore.get(celebration)).toBe('{');
  expect(ctx.isManualDone('r:a')).toBe(true);
  await act(async () => { ctx.unmarkManualDone('r:a'); });
  await act(async () => { ctx.markManualDone('r:a'); });
  expect(mockWrites).toEqual([done, done, celebration]);
  expect(ctx.celebratedSignatureToday).toBe('r:a');
});

const actions = {
  en: ['Retry', 'Back'], hi: ['फिर प्रयास करें', 'वापस'],
  gu: ['ફરી પ્રયાસ કરો', 'પાછા'], kn: ['ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', 'ಹಿಂದೆ'],
  mr: ['पुन्हा प्रयत्न करा', 'मागे'], te: ['మళ్లీ ప్రయత్నించండి', 'వెనుకకు'],
};
const languageSizes = (Object.keys(actions) as Lang[]).flatMap(lang => ['M', 'L'].map(size => ({ lang, size })));
it.each(languageSizes)('keeps Today navigable during a read failure and restores legacy progress in $lang at $size', async ({ lang, size }) => {
  mockLang = lang;
  mockStore.set('@vedansh/font-scale', size);
  mockStore.set(done, JSON.stringify({ date: '2026-12-07', keys: ['r:a'] }));
  mockStore.set(celebration, '2026-12-07');
  mockRejected.add(done);
  await mount(true);
  expect(alerts()).toHaveLength(1);
  expect(controls().some(n => n.props.accessibilityState?.checked !== undefined)).toBe(false);
  act(() => controls().find(n => n.props.accessibilityLabel === actions[lang][1])!.props.onPress());
  expect(mockGoBack).toHaveBeenCalledTimes(1);
  await retry(actions[lang][0]); // Still failing: no reset or speculative refill.
  expect([...mockPending.keys()]).toEqual([morningSlot, other]);
  expect(alerts()).toHaveLength(1);
  mockRejected.clear();
  await retry(actions[lang][0]);
  expect(alerts()).toHaveLength(0);
  expect(controls().some(n => n.props.accessibilityState?.checked === true)).toBe(true);
  expect(ctx.manualDoneAt('r:a')).toBe(0);
  expect(ctx.celebratedSignatureToday).toBeNull();
  expect(mockPending.has('routine-reminder:r:2026-12-09')).toBe(true);
  expect(mockPending.has(suppressed)).toBe(false);
  expect(mockWrites).toEqual([]);
});
