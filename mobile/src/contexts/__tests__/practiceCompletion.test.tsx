import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { UserActivityProvider, toDateKey, useUserActivity } from '../UserActivityContext';
import { ReadingProgressProvider, useReadingProgress } from '../ReadingProgressContext';
import { getVersePoolLastPositions } from '@/data/versePool';
import { readingDoneAt } from '@/data/routine/units';
import { library } from '@/data/texts';

const mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(async (k: string) => mockStore[k] ?? null),
  setItem: jest.fn(async (k: string, v: string) => { mockStore[k] = v; }),
}));
let activity!: ReturnType<typeof useUserActivity>;
let reader!: ReturnType<typeof useReadingProgress>;
let tree: TestRenderer.ReactTestRenderer;
function Probe() {
  reader = useReadingProgress();
  activity = useUserActivity();
  return null;
}
async function mount() {
  await act(async () => {
    tree = TestRenderer.create(<UserActivityProvider><ReadingProgressProvider>
      <Probe />
    </ReadingProgressProvider></UserActivityProvider>);
  });
}
beforeEach(() => {
  jest.useFakeTimers();
  jest.setSystemTime(new Date(2026, 11, 15, 10));
  for (const key of Object.keys(mockStore)) delete mockStore[key];
});
afterEach(() => {
  act(() => tree.unmount());
  jest.useRealTimers();
});

function finishTime(sourceId: string, chapter?: number) {
  const todayKey = toDateKey(new Date());
  return readingDoneAt({ id: 'one', sourceId, kind: chapter == null ? 'section' : 'chapter', chapter }, {
    todayKey, toDateKey, getProgress: reader.getProgress, getChapterProgress: reader.getChapterProgress,
    completedReadings: activity.activity[todayKey]?.completedReadings, japaRoundsToday: () => 0,
  });
}

test('first finish survives rereading, restart, unrelated japa, and relaunch without crediting tomorrow', async () => {
  await mount();
  const sourceId = 'hanuman-chalisa';
  const first = Date.now();
  const verseIndex = library.find(e => e.id === sourceId)!.verseCount! - 1;
  act(() => reader.setProgress({ sourceId, verseIndex: 0, updatedAt: first - 1 }));
  expect(finishTime(sourceId)).toBeUndefined();
  act(() => reader.setProgress({ sourceId, verseIndex, updatedAt: first }));
  act(() => reader.setProgress({ sourceId, verseIndex: 0, updatedAt: first + 1 }));
  expect(finishTime(sourceId)).toBe(first);
  act(() => {
    reader.setProgress({ sourceId, verseIndex, updatedAt: first + 2 });
    reader.clearProgress(sourceId);
    activity.logJapaRound('gayatri');
  });
  act(() => tree.unmount());
  await mount();
  expect(reader.getProgress(sourceId)).toBeUndefined();
  expect(finishTime(sourceId)).toBe(first);
  expect(activity.dayTotals(toDateKey(new Date())).totalRounds).toBe(1);
  jest.setSystemTime(new Date(2026, 11, 16, 0, 1));
  expect(finishTime(sourceId)).toBeUndefined();
  expect(activity.activity['2026-12-15'].completedReadings?.['section:' + sourceId]).toBe(first);
});

test('legacy chapter remains done after a sibling opens and its bookmark is cleared', async () => {
  const sourceId = 'shiva-strotam';
  const pos = getVersePoolLastPositions()[sourceId];
  const first = Date.now();
  mockStore['@vedansh/reading-progress'] = JSON.stringify({
    [sourceId + '::1']: { sourceId, chapter: 1, verseIndex: pos.chapters[1], updatedAt: first },
    [sourceId + '::2']: { sourceId, chapter: 2, verseIndex: 0, updatedAt: first + 1 },
  });
  await mount();
  expect(finishTime(sourceId, 1)).toBe(first);
  expect(finishTime(sourceId)).toBeUndefined();
  act(() => reader.clearChapterProgress(sourceId, 1));
  expect(finishTime(sourceId, 1)).toBe(first);
  const chapter = pos.lastChapter;
  act(() => reader.setProgress({ sourceId, chapter, verseIndex: pos.chapters[chapter], updatedAt: first + 2 }));
  act(() => reader.clearProgress(sourceId));
  expect(finishTime(sourceId, chapter)).toBe(first + 2);
  expect(finishTime(sourceId)).toBe(first + 2);
  expect(finishTime(sourceId, 1)).toBe(first);
});

test('a damaged activity file is never replaced by a finish', async () => {
  mockStore['@vedansh/user-activity'] = '{bad data';
  await mount();
  const sourceId = 'hanuman-chalisa';
  const verseIndex = library.find(e => e.id === sourceId)!.verseCount! - 1;
  act(() => reader.setProgress({ sourceId, verseIndex, updatedAt: Date.now() }));
  act(() => reader.clearProgress(sourceId));
  expect(finishTime(sourceId)).toBe(Date.now());
  expect(mockStore['@vedansh/user-activity']).toBe('{bad data');
});
