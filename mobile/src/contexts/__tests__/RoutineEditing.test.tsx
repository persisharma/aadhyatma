// Routine editing (W16): rename, reorder and the japam mala target. The stored
// `@vedansh/routines` shape is unchanged — a record written by an older build loads
// untouched and every new write is still that shape — and nothing is written while
// the list could not be read (the 'block' policy).

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { MAX_ROUTINE_ROUNDS, RoutineProvider, useRoutines } from '@/contexts/RoutineContext';
import { suggestRoutineName } from '@/data/routine/types';
import { weekdayShort } from '@/data/routine/vaar';

const ROUTINES_KEY = '@vedansh/routines';
const store: Record<string, string | null> = {};
let mockFail = false;
const mockSetItem = jest.fn((k: string, v: string) => { store[k] = v; return Promise.resolve(); });
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((k: string) => (mockFail ? Promise.reject(new Error('read')) : Promise.resolve(store[k] ?? null))),
  setItem: (k: string, v: string) => mockSetItem(k, v),
}));

// Exactly what earlier builds wrote: no createdAt on one, no targetRounds on a japam item.
const LEGACY = [
  { id: 'r1', nameHi: 'प्रातः साधना', nameEn: 'Morning Sadhana', mode: 'daily', createdAt: 5, reminder: { hour: 6, minute: 30 },
    items: [
      { id: 'a', kind: 'section', sourceId: 'hanuman-chalisa' },
      { id: 'b', kind: 'japam', sourceId: 'gayatri-mantra' },
      { id: 'c', kind: 'chapter', sourceId: 'gita', chapter: 2 },
    ] },
  { id: 'r2', nameHi: 'वार', nameEn: 'Weekly', mode: 'weekday',
    items: [{ id: 'd', kind: 'japam', sourceId: 'om-namah-shivaya', targetRounds: 1, weekdays: [1] }] },
];

async function mount() {
  let value!: ReturnType<typeof useRoutines>;
  function Probe() { value = useRoutines(); return null; }
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => { tree = TestRenderer.create(<RoutineProvider><Probe /></RoutineProvider>); });
  return { get: () => value, tree };
}
const saved = () => JSON.parse(store[ROUTINES_KEY]!);

beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  mockFail = false;
  mockSetItem.mockClear();
  store[ROUTINES_KEY] = JSON.stringify(LEGACY);
});

test('an existing list loads unchanged and is not rewritten on load', async () => {
  const { get } = await mount();
  expect(get().listStatus).toBe('ready');
  expect(get().routines).toEqual(LEGACY);
  expect(mockSetItem).not.toHaveBeenCalled();
});

test('rename changes only the names; a blank rename is ignored', async () => {
  const { get } = await mount();
  act(() => get().renameRoutine('r1', '  संध्या साधना ', ''));
  expect(saved()[0]).toEqual({ ...LEGACY[0], nameHi: 'संध्या साधना', nameEn: 'संध्या साधना' });
  expect(saved()[1]).toEqual(LEGACY[1]);
  mockSetItem.mockClear();
  act(() => { get().renameRoutine('r1', '  ', ''); get().renameRoutine('missing', 'x', 'y'); });
  expect(mockSetItem).not.toHaveBeenCalled();
});

test('reorder moves one place, keeps every item intact and stops at the ends', async () => {
  const { get } = await mount();
  act(() => get().moveItem('r1', 'c', -1));
  expect(saved()[0].items.map((i: { id: string }) => i.id)).toEqual(['a', 'c', 'b']);
  act(() => get().moveItem('r1', 'c', -1));
  expect(saved()[0].items).toEqual([LEGACY[0].items[2], LEGACY[0].items[0], LEGACY[0].items[1]]);
  mockSetItem.mockClear();
  act(() => { get().moveItem('r1', 'c', -1); get().moveItem('r1', 'b', 1); get().moveItem('r1', 'zz', 1); get().moveItem('nope', 'a', 1); });
  expect(mockSetItem).not.toHaveBeenCalled();
});

test('the mala target is clamped, japam-only, and stored in the existing targetRounds field', async () => {
  const { get } = await mount();
  act(() => get().setItemRounds('r1', 'b', 3));
  expect(saved()[0].items[1]).toEqual({ id: 'b', kind: 'japam', sourceId: 'gayatri-mantra', targetRounds: 3 });
  act(() => get().setItemRounds('r1', 'b', 9999));
  expect(saved()[0].items[1].targetRounds).toBe(MAX_ROUTINE_ROUNDS);
  act(() => get().setItemRounds('r1', 'b', -4));
  expect(saved()[0].items[1].targetRounds).toBe(1);
  mockSetItem.mockClear();
  act(() => { get().setItemRounds('r1', 'a', 5); get().setItemRounds('r1', 'b', 1); get().setItemRounds('r1', 'b', Number.NaN); });
  expect(mockSetItem).not.toHaveBeenCalled();
  expect(saved()[0].items[0]).toEqual(LEGACY[0].items[0]);
});

test('no edit is written while the saved list could not be read', async () => {
  mockFail = true;
  const { get } = await mount();
  expect(get().listStatus).toBe('error');
  act(() => { get().renameRoutine('r1', 'x', 'y'); get().moveItem('r1', 'a', 1); get().setItemRounds('r1', 'b', 4); });
  expect(mockSetItem).not.toHaveBeenCalled();
  expect(store[ROUTINES_KEY]).toBe(JSON.stringify(LEGACY));
});

test('a routine gets a name without typing one, never a duplicate', () => {
  expect(suggestRoutineName([])).toEqual({ hi: 'प्रातः साधना', en: 'Morning Sadhana' });
  expect(suggestRoutineName(LEGACY)).toEqual({ hi: 'साधना 2', en: 'Routine 2' });
  expect(suggestRoutineName([...LEGACY, { nameHi: 'साधना 2', nameEn: 'x' }, { nameHi: 'y', nameEn: 'routine 3' }]))
    .toEqual({ hi: 'साधना 4', en: 'Routine 4' });
});

test('weekday chips have a short name in every reading language', () => {
  for (const lang of ['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const) {
    const names = [0, 1, 2, 3, 4, 5, 6].map((d) => weekdayShort(d, lang));
    expect(new Set(names).size).toBe(7);
    expect(names.every((n) => n.length >= 2 && n.length <= 5)).toBe(true);
  }
  expect(weekdayShort(2, 'kn')).toBe('ಮಂಗಳ');
  expect(weekdayShort(0, 'te')).toBe('ఆది');
  expect(weekdayShort(9, 'hi')).toBe('');
});
