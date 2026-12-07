import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoutineProvider, useRoutines } from '@/contexts/RoutineContext';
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
let mockPermission = 'granted';
let mockLang: Lang = 'en';
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: async (key: string) => {
    mockReads.push(key);
    if (key === '@vedansh/routines' && mockListRead) await mockListRead;
    if (mockRejected.has(key)) throw new Error('read failed');
    return mockStore.get(key) ?? null;
  },
  setItem: async (key: string, value: string) => { mockStore.set(key, value); },
}));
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
  useUserActivity: () => ({ isLoading: false, dayTotals: () => ({ perMantra: {} }) }),
}));
jest.mock('@/contexts/ReadingProgressContext', () => ({
  useReadingProgress: () => ({ isLoading: false, getProgress: () => undefined }),
}));
jest.mock('@/components/BackgroundLayer', () => () => null);
jest.mock('expo-linear-gradient', () => ({ LinearGradient: () => null }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: ({ children }: React.PropsWithChildren) => children }));
jest.mock('@/data/routine/units', () => ({ resolveRoutineItem: () => ({}), isItemAutoComplete: () => false }));

const record = { id: 'r', nameHi: 'साधना', nameEn: 'Morning', mode: 'daily',
  items: [{ id: 'a', sourceId: 'hanuman', kind: 'section' }], reminder: { hour: 10, minute: 0 } };
const morningSlot = 'routine-reminder:r:2026-12-08';
const suppressed = 'routine-reminder:r:2026-12-07';
const other = 'daily-verse:2026-12-07';
let ctx!: ReturnType<typeof useRoutines>;
let tree: TestRenderer.ReactTestRenderer;
function Probe() { ctx = useRoutines(); return null; }
function App() {
  return <RoutineProvider><Probe /><RoutineReminderScheduler />
    <RoutineListScreen navigation={{} as never} route={{} as never} />
  </RoutineProvider>;
}
const mount = () => act(async () => { tree = TestRenderer.create(<App />); });
const retry = async (label = 'Retry') => {
  const button = tree.root.findAllByType(RoutineButton).find(b => b.props.label === label);
  expect(button).toBeDefined();
  await act(async () => { button!.props.onPress(); });
};

beforeEach(() => {
  jest.useFakeTimers().setSystemTime(new Date(2026, 11, 7, 6));
  mockListRead = undefined; mockLang = 'en'; mockPermission = 'granted';
  mockRejected.clear(); mockStore.clear(); mockPending.clear(); mockReads.length = 0;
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

it.each<[Lang, string]>([['en','Retry'], ['hi','फिर प्रयास करें'], ['gu','ફરી પ્રયાસ કરો'], ['kn','ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ']])('allows genuine first creation after Retry in %s', async (lang, label) => {
  mockLang = lang; mockRejected.add(list); mockStore.delete(list);
  await mount();
  mockRejected.clear(); await retry(label);
  expect(ctx.listStatus).toBe('ready');
  expect(ctx.routines).toEqual([]);
  act(() => { ctx.createRoutine('नई', 'First', 'daily'); });
  expect(JSON.parse(mockStore.get(list)!)).toMatchObject([{ nameEn: 'First' }]);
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
