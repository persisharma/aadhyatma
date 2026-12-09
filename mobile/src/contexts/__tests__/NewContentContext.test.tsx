import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { NewContentProvider, useNewContent, templeNewKey } from '../NewContentContext';
import { temples } from '@/data/theerth/temples';

// Stateful in-memory AsyncStorage mock (jest requires the `mock` prefix to
// reference the closure variable from the hoisted factory; jest.mock is hoisted
// above these imports by babel-jest, so the mock still applies).
let mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((k: string) => Promise.resolve(mockStore[k] ?? null)),
  setItem: jest.fn((k: string, v: string) => {
    mockStore[k] = v;
    return Promise.resolve();
  }),
  getAllKeys: jest.fn(() => Promise.resolve(Object.keys(mockStore))),
  removeItem: jest.fn((k: string) => {
    delete mockStore[k];
    return Promise.resolve();
  }),
}));

const STORAGE_KEY = '@vedansh/new-content-state';

type Ctx = ReturnType<typeof useNewContent>;
let captured!: Ctx;
function Probe() {
  captured = useNewContent();
  return null;
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  });
}

async function mountAndHydrate(): Promise<TestRenderer.ReactTestRenderer> {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <NewContentProvider>
        <Probe />
      </NewContentProvider>
    );
  });
  await flush();
  return tree;
}

beforeEach(() => {
  mockStore = {};
  jest.clearAllMocks();
});

describe('NewContentContext', () => {
  test('fresh install: nothing new; all discoverable ids seeded as known', async () => {
    await mountAndHydrate();
    expect(captured.isLoading).toBe(false);
    expect(captured.isNew('krishna-stotram')).toBe(false);
    expect(captured.isNew('bajrang-baan')).toBe(false);
    expect(captured.hasNewInCategory('stotram')).toBe(false);
    const persisted = JSON.parse(mockStore[STORAGE_KEY]);
    expect(persisted.knownIds).toContain('krishna-stotram');
    expect(persisted.knownIds).toContain('hanuman-chalisa');
  });

  test('upgrader (user-action key present): debut-tagged entries are new', async () => {
    mockStore['@vedansh/reading-progress'] = JSON.stringify({});
    await mountAndHydrate();
    expect(captured.isNew('krishna-stotram')).toBe(true);
    expect(captured.isNew('bajrang-baan')).toBe(true);
    expect(captured.isNew('ram-stuti')).toBe(true);
    expect(captured.isNew('hanuman-chalisa')).toBe(false);
    expect(captured.hasNewInCategory('stotram')).toBe(true);
    expect(captured.hasNewInCategory('sanskar')).toBe(true);
    expect(captured.isNew('prabhati-shloka')).toBe(true);
    // valmiki-ramayan (granth) ships tagged addedInVersion 1.4.5, so it debuts as
    // NEW for upgraders — review finding #2 (previously untagged → silently seeded known).
    expect(captured.isNew('valmiki-ramayan')).toBe(true);
    expect(captured.isNew('katha-vachan')).toBe(true);
    expect(captured.hasNewInCategory('granth')).toBe(true);
    expect(captured.hasNewInCategory('deity')).toBe(false);
  });

  test('race-proof: a mount-written key alone does NOT mark an upgrader', async () => {
    mockStore['@vedansh/notif-meta'] = JSON.stringify({ any: true });
    await mountAndHydrate();
    expect(captured.isNew('krishna-stotram')).toBe(false);
    expect(captured.hasNewInCategory('stotram')).toBe(false);
  });

  test.each(['krishna-stotram', 'katha-vachan'])('markSeen clears NEW for %s, persists, and leaves others new', async id => {
    mockStore['@vedansh/bookmarks'] = '[]';
    const tree1 = await mountAndHydrate();
    expect(captured.isNew(id)).toBe(true);

    await act(async () => {
      captured.markSeen(id);
      await Promise.resolve();
    });
    expect(captured.isNew(id)).toBe(false);
    expect(captured.isNew('bajrang-baan')).toBe(true);
    expect(JSON.parse(mockStore[STORAGE_KEY]).knownIds).toContain(id);

    await act(async () => {
      tree1.unmount();
    });
    // Remount from persisted state.
    await mountAndHydrate();
    expect(captured.isNew(id)).toBe(false);
    expect(captured.isNew('bajrang-baan')).toBe(true);
  });

  test('OTA-style: an id absent from stored knownIds is new, version-agnostic', async () => {
    mockStore[STORAGE_KEY] = JSON.stringify({
      knownIds: ['hanuman-chalisa', 'bhagavad-gita'], // krishna-stotram NOT known
    });
    await mountAndHydrate();
    expect(captured.isNew('krishna-stotram')).toBe(true);
    expect(captured.isNew('hanuman-chalisa')).toBe(false);
  });

  test('corrupt stored blob is treated as debut without throwing', async () => {
    mockStore[STORAGE_KEY] = '{not valid json';
    await mountAndHydrate(); // no user-action keys → fresh
    expect(captured.isLoading).toBe(false);
    expect(captured.isNew('krishna-stotram')).toBe(false);
  });

  test('isNew is false for an unknown / non-discoverable id', async () => {
    mockStore['@vedansh/bookmarks'] = '[]';
    await mountAndHydrate();
    expect(captured.isNew('does-not-exist')).toBe(false);
  });

  test('storage read failure marks nothing new (safe fallback, not everything new)', async () => {
    (AsyncStorage.getItem as jest.Mock).mockRejectedValueOnce(new Error('boom'));
    await mountAndHydrate();
    expect(captured.isLoading).toBe(false);
    expect(captured.isNew('krishna-stotram')).toBe(false);
    expect(captured.isNew('hanuman-chalisa')).toBe(false);
    expect(captured.hasNewInCategory('stotram')).toBe(false);
  });

  test('devSimulateUpgrade forces the upgrader state (dev test hook)', async () => {
    await mountAndHydrate(); // fresh → nothing new
    expect(captured.isNew('krishna-stotram')).toBe(false);
    await act(async () => {
      captured.devSimulateUpgrade();
      await Promise.resolve();
    });
    expect(captured.isNew('krishna-stotram')).toBe(true);
    expect(captured.hasNewInCategory('stotram')).toBe(true);
  });

  test('temples participate in NEW tracking (upgrader sees them new, fresh install does not)', async () => {
    const sampleTemple = temples[0];
    const key = templeNewKey(sampleTemple.id);

    mockStore['@vedansh/reading-progress'] = JSON.stringify({}); // upgrader
    const tree = await mountAndHydrate();
    // Temples shipped at 1.3.2 (> baseline) → new for upgraders, and the
    // Theerth category therefore reports new content.
    expect(captured.isNew(key)).toBe(true);
    expect(captured.hasNewInCategory('theerth')).toBe(true);

    // Acknowledging a temple clears just that temple's NEW.
    await act(async () => {
      captured.markSeen(key);
      await Promise.resolve();
    });
    expect(captured.isNew(key)).toBe(false);
    expect(JSON.parse(mockStore[STORAGE_KEY]).knownIds).toContain(key);

    await act(async () => {
      tree.unmount();
    });

    // Fresh install: temples seeded as known → not new.
    mockStore = {};
    await mountAndHydrate();
    expect(captured.isNew(templeNewKey(temples[1].id))).toBe(false);
    expect(captured.hasNewInCategory('theerth')).toBe(false);
  });

  test('devResetNewState clears NEW back to the nothing-new state (and persists)', async () => {
    mockStore['@vedansh/reading-progress'] = JSON.stringify({}); // upgrader
    await mountAndHydrate();
    expect(captured.isNew('krishna-stotram')).toBe(true);
    await act(async () => {
      captured.devResetNewState();
      await Promise.resolve();
    });
    expect(captured.isNew('krishna-stotram')).toBe(false);
    expect(captured.hasNewInCategory('stotram')).toBe(false);
    expect(JSON.parse(mockStore[STORAGE_KEY]).knownIds).toContain('krishna-stotram');
  });
});
