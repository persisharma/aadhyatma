// Undo of the last counted bead (design.md §35, W15): the counter entry, the sankalp
// progress and the day's activity (streak) credit all go back, exactly once, and never
// while saved counts are blocked by a failed read (§35.3).

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

const COUNTER_KEY = '@vedansh/japam-counter';
const SANKALP_KEY = '@vedansh/japam-sankalp';
const ACTIVITY_KEY = '@vedansh/user-activity';

const mockStore = new Map<string, string>();
const mockFailing = new Set<string>();
const mockSetItem = jest.fn((key: string, value: string) => {
  mockStore.set(key, value);
  return Promise.resolve();
});
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((key: string) =>
    mockFailing.has(key) ? Promise.reject(new Error('read failed')) : Promise.resolve(mockStore.get(key) ?? null)
  ),
  setItem: (key: string, value: string) => mockSetItem(key, value),
}));

const { JapamCounterProvider, useJapamCounter } = jest.requireActual<
  typeof import('@/contexts/JapamCounterContext')
>('@/contexts/JapamCounterContext');
const { UserActivityProvider, useUserActivity, toDateKey } = jest.requireActual<
  typeof import('@/contexts/UserActivityContext')
>('@/contexts/UserActivityContext');

const MANTRA = 'om-namah-shivaya';
const OTHER = 'gayatri-mantra';

let api: ReturnType<typeof useJapamCounter>;
let activity: ReturnType<typeof useUserActivity>;
let renders = 0;
function Capture() {
  api = useJapamCounter();
  activity = useUserActivity();
  renders += 1;
  return null;
}
let tree: TestRenderer.ReactTestRenderer | null = null;
async function mount() {
  await act(async () => {
    tree = TestRenderer.create(
      <UserActivityProvider>
        <JapamCounterProvider>
          <Capture />
        </JapamCounterProvider>
      </UserActivityProvider>
    );
  });
}
const today = () => toDateKey(new Date());
const stored = (key: string) => JSON.parse(mockStore.get(key) ?? 'null');

beforeEach(() => {
  mockStore.clear();
  mockFailing.clear();
  mockSetItem.mockClear();
});
afterEach(() => {
  act(() => tree?.unmount());
  tree = null;
});

test('undo takes back exactly the last bead, once', async () => {
  await mount();
  expect(api.canUndoBead(MANTRA)).toBe(false);
  expect(api.undoLastBead(MANTRA)).toBeNull();
  await act(async () => { api.increment(MANTRA); api.increment(MANTRA); api.increment(MANTRA); });
  expect(api.getEntry(MANTRA).count).toBe(3);
  expect(api.canUndoBead(MANTRA)).toBe(true);
  expect(api.canUndoBead(OTHER)).toBe(false);
  await act(async () => { expect(api.undoLastBead(MANTRA)?.count).toBe(2); });
  expect(api.getEntry(MANTRA).count).toBe(2);
  expect(stored(COUNTER_KEY)[MANTRA].count).toBe(2);
  expect(activity.dayTotals(today()).totalBeads).toBe(2);
  // Single level: a second undo has nothing to take back.
  expect(api.canUndoBead(MANTRA)).toBe(false);
  await act(async () => { expect(api.undoLastBead(MANTRA)).toBeNull(); });
  expect(api.getEntry(MANTRA).count).toBe(2);
});

test('a first-ever stray bead leaves no entry and no streak day behind', async () => {
  await mount();
  await act(async () => { api.increment(MANTRA); });
  expect(activity.currentStreak()).toBe(1);
  await act(async () => { api.undoLastBead(MANTRA); });
  expect(MANTRA in api.entries).toBe(false);
  expect(MANTRA in stored(COUNTER_KEY)).toBe(false);
  expect(today() in activity.activity).toBe(false);
  expect(activity.currentStreak()).toBe(0);
});

test('a day that also has a reading keeps its streak credit', async () => {
  await mount();
  await act(async () => { activity.logRead('gita'); api.increment(MANTRA); });
  await act(async () => { api.undoLastBead(MANTRA); });
  expect(activity.activity[today()]).toEqual({ reads: { gita: 1 }, japa: {} });
  expect(activity.currentStreak()).toBe(1);
});

test('undo across the 108th bead gives the mala back, in the counter and the ledger', async () => {
  mockStore.set(COUNTER_KEY, JSON.stringify({ [MANTRA]: { count: 107, rounds: 2, updatedAt: 5 } }));
  await mount();
  await act(async () => { api.increment(MANTRA); });
  expect(api.getEntry(MANTRA)).toMatchObject({ count: 0, rounds: 3 });
  expect(activity.dayTotals(today()).totalRounds).toBe(1);
  await act(async () => { api.undoLastBead(MANTRA); });
  expect(api.getEntry(MANTRA)).toEqual({ count: 107, rounds: 2, updatedAt: 5 });
  expect(stored(COUNTER_KEY)[MANTRA]).toEqual({ count: 107, rounds: 2, updatedAt: 5 });
  expect(activity.dayTotals(today()).totalRounds).toBe(0);
  expect(activity.dayTotals(today()).totalBeads).toBe(0);
});

test('undo reverses the sankalp credit, including a completion', async () => {
  const vow = { unit: 'japa', amount: 10, done: 9, startedAt: 1, updatedAt: 2 };
  mockStore.set(SANKALP_KEY, JSON.stringify({ [MANTRA]: vow }));
  await mount();
  await act(async () => { api.increment(MANTRA); });
  expect(api.getSankalp(MANTRA)?.completedAt).toBeDefined();
  await act(async () => { api.undoLastBead(MANTRA); });
  expect(api.getSankalp(MANTRA)).toEqual(vow);
  expect(stored(SANKALP_KEY)[MANTRA]).toEqual(vow);
});

test('a vow changed since the bead is left alone', async () => {
  mockStore.set(SANKALP_KEY, JSON.stringify({ [MANTRA]: { unit: 'japa', amount: 10, done: 4, startedAt: 1, updatedAt: 2 } }));
  await mount();
  await act(async () => { api.increment(MANTRA); });
  await act(async () => { api.takeSankalp(MANTRA, 'japa', 50); });
  await act(async () => { api.undoLastBead(MANTRA); });
  expect(api.getSankalp(MANTRA)).toMatchObject({ amount: 50, done: 5 });
  expect(api.getEntry(MANTRA).count).toBe(0);
});

test('a bead the activity log never took gives nothing back when undone', async () => {
  // First moments after launch: the counter is ready but the activity log is
  // still loading, so the log drops this bead. Undoing it must not take credit
  // from a bead recorded earlier today.
  const storage = jest.requireMock('@react-native-async-storage/async-storage') as { getItem: jest.Mock };
  const original = storage.getItem.getMockImplementation()!;
  mockStore.set(ACTIVITY_KEY, JSON.stringify({ [today()]: { reads: {}, japa: { [MANTRA]: { beads: 5, rounds: 0 } } } }));
  let release!: () => void;
  const gate = new Promise<void>((resolve) => { release = resolve; });
  storage.getItem.mockImplementation((key: string) =>
    key === ACTIVITY_KEY ? gate.then(() => mockStore.get(key) ?? null) : original(key));
  try {
    await mount();
    await act(async () => { api.increment(MANTRA); });
    expect(api.getEntry(MANTRA).count).toBe(1);
    await act(async () => { release(); await gate; });
    await act(async () => {});
    expect(activity.dayTotals(today()).totalBeads).toBe(5);
    await act(async () => { api.undoLastBead(MANTRA); });
    expect(api.getEntry(MANTRA).count).toBe(0);
    expect(activity.dayTotals(today()).totalBeads).toBe(5);
  } finally {
    storage.getItem.mockImplementation(original);
  }
});

test('reset and clear end the undo window', async () => {
  await mount();
  await act(async () => { api.increment(MANTRA); api.increment(MANTRA); });
  await act(async () => { api.resetBeads(MANTRA); });
  expect(api.canUndoBead(MANTRA)).toBe(false);
  await act(async () => { expect(api.undoLastBead(MANTRA)).toBeNull(); });
  expect(api.getEntry(MANTRA).count).toBe(0);
  await act(async () => { api.increment(MANTRA); api.clear(MANTRA); });
  await act(async () => { expect(api.undoLastBead(MANTRA)).toBeNull(); });
  expect(MANTRA in api.entries).toBe(false);
});

test('a bead on another mantra moves the undo to that mantra', async () => {
  await mount();
  await act(async () => { api.increment(MANTRA); api.increment(OTHER); });
  expect(api.canUndoBead(MANTRA)).toBe(false);
  await act(async () => { expect(api.undoLastBead(MANTRA)).toBeNull(); });
  await act(async () => { expect(api.undoLastBead(OTHER)).not.toBeNull(); });
  expect(api.getEntry(MANTRA).count).toBe(1);
  expect(OTHER in api.entries).toBe(false);
});

test('undo writes nothing while saved counts could not be read', async () => {
  mockStore.set(COUNTER_KEY, JSON.stringify({ [MANTRA]: { count: 40, rounds: 12, updatedAt: 5 } }));
  mockFailing.add(COUNTER_KEY);
  await mount();
  expect(api.storageStatus).toBe('error');
  await act(async () => { api.increment(MANTRA); });
  expect(api.canUndoBead(MANTRA)).toBe(false);
  await act(async () => { expect(api.undoLastBead(MANTRA)).toBeNull(); });
  expect(mockSetItem.mock.calls.filter(([key]) => key === COUNTER_KEY || key === SANKALP_KEY)).toEqual([]);
  expect(stored(COUNTER_KEY)[MANTRA]).toEqual({ count: 40, rounds: 12, updatedAt: 5 });
});

test('a counted bead costs no more renders than before undo existed', async () => {
  await mount();
  const before = renders;
  await act(async () => { api.increment(MANTRA); });
  // One commit for the bead: counts, vows and the activity ledger batch together.
  expect(renders - before).toBe(1);
});
