// Japam counts and vows must never be overwritten from a state that was not read
// (design.md §35.3). A failed read or an undecodable record keeps the stored bytes,
// blocks every counter write and reports the problem; Retry re-reads.

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

const COUNTER_KEY = '@vedansh/japam-counter';
const SANKALP_KEY = '@vedansh/japam-sankalp';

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
jest.mock('@/contexts/UserActivityContext', () => ({
  useUserActivity: () => ({ logJapaBead: jest.fn(), logJapaRound: jest.fn(), unlogJapa: jest.fn() }),
}));

const { JapamCounterProvider, useJapamCounter } = jest.requireActual<
  typeof import('@/contexts/JapamCounterContext')
>('@/contexts/JapamCounterContext');

const MANTRA = 'om-namah-shivaya';
const OTHER = 'gayatri-mantra';
const SAVED_COUNTS = JSON.stringify({ [OTHER]: { count: 40, rounds: 12, updatedAt: 5 } });
const SAVED_VOWS = JSON.stringify({ [MANTRA]: { unit: 'mala', amount: 3, done: 200, startedAt: 1, updatedAt: 2 } });

let api: ReturnType<typeof useJapamCounter>;
function Capture() {
  api = useJapamCounter();
  return null;
}
let tree: TestRenderer.ReactTestRenderer | null = null;
async function mount() {
  await act(async () => {
    tree = TestRenderer.create(
      <JapamCounterProvider>
        <Capture />
      </JapamCounterProvider>
    );
  });
}

/** Every write path the counter screen can reach. */
async function attemptEveryWrite() {
  await act(async () => {
    api.increment(MANTRA);
    api.increment(OTHER, 5);
    api.undoLastBead(OTHER);
    api.resetBeads(OTHER);
    api.clear(OTHER);
    api.takeSankalp(MANTRA, 'mala', 1);
    api.releaseSankalp(MANTRA);
  });
}

const japamWrites = () => mockSetItem.mock.calls.filter(([key]) => key === COUNTER_KEY || key === SANKALP_KEY);

beforeEach(() => {
  mockStore.clear();
  mockFailing.clear();
  mockSetItem.mockClear();
  mockStore.set(COUNTER_KEY, SAVED_COUNTS);
  mockStore.set(SANKALP_KEY, SAVED_VOWS);
});
afterEach(() => {
  act(() => tree?.unmount());
  tree = null;
});

describe('Japam storage guard', () => {
  test.each([COUNTER_KEY, SANKALP_KEY])('a failed read of %s blocks every write and keeps the stored bytes', async (key) => {
    mockFailing.add(key);
    await mount();
    await attemptEveryWrite();
    expect(japamWrites()).toEqual([]);
    expect(mockStore.get(COUNTER_KEY)).toBe(SAVED_COUNTS);
    expect(mockStore.get(SANKALP_KEY)).toBe(SAVED_VOWS);
    expect(api.storageStatus).toBe('error');
    expect(api.storageUnreadable).toBe(false);
  });

  test.each([
    ['counts, bad JSON', COUNTER_KEY, '{not json'],
    ['counts, not a map', COUNTER_KEY, '[1,2]'],
    ['vows, bad JSON', SANKALP_KEY, '{not json'],
    ['vows, not a map', SANKALP_KEY, '"text"'],
  ])('undecodable %s is preserved and blocks every write', async (_label, key, bytes) => {
    mockStore.set(key, bytes);
    await mount();
    await attemptEveryWrite();
    expect(japamWrites()).toEqual([]);
    expect(mockStore.get(key)).toBe(bytes);
    expect(api.storageStatus).toBe('error');
    expect(api.storageUnreadable).toBe(true);
  });

  test('a tap before the stored counts arrive never writes a partial map', async () => {
    let release: ((v: string | null) => void) | null = null;
    const storage = jest.requireMock('@react-native-async-storage/async-storage');
    storage.getItem.mockImplementationOnce(() => new Promise((resolve) => { release = resolve; }));
    await mount();
    await attemptEveryWrite();
    expect(japamWrites()).toEqual([]);
    expect(api.storageStatus).toBe('loading');
    await act(async () => { release!(SAVED_COUNTS); });
    expect(api.storageStatus).toBe('ready');
    expect(api.getEntry(OTHER)).toMatchObject({ count: 40, rounds: 12 });
  });

  test('Retry re-reads; once the read succeeds counting keeps every other mantra', async () => {
    mockFailing.add(COUNTER_KEY);
    await mount();
    expect(api.storageStatus).toBe('error');
    await act(async () => { api.retryLoad(); });
    expect(api.storageStatus).toBe('error');
    mockFailing.clear();
    await act(async () => { api.retryLoad(); });
    expect(api.storageStatus).toBe('ready');
    expect(api.storageUnreadable).toBe(false);
    await act(async () => { api.increment(MANTRA); });
    const saved = JSON.parse(mockStore.get(COUNTER_KEY)!);
    expect(saved[OTHER]).toMatchObject({ count: 40, rounds: 12 });
    expect(saved[MANTRA]).toMatchObject({ count: 1, rounds: 0 });
    expect(JSON.parse(mockStore.get(SANKALP_KEY)!)[MANTRA]).toMatchObject({ done: 201 });
  });

  test('Retry recovers repaired vows too', async () => {
    mockStore.set(SANKALP_KEY, '{not json');
    await mount();
    expect(api.storageUnreadable).toBe(true);
    mockStore.set(SANKALP_KEY, SAVED_VOWS);
    await act(async () => { api.retryLoad(); });
    expect(api.storageStatus).toBe('ready');
    expect(api.getSankalp(MANTRA)).toMatchObject({ amount: 3, done: 200 });
  });
});
