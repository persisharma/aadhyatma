/**
 * Regression guard (Batch B): a storage READ FAILURE at load time must never let
 * a later mutation overwrite the real stored data with the empty in-memory state.
 *
 * Each provider hand-rolls its own load effect. The fix mirrors DaanLedgerContext's
 * `hasLoaded`: a per-context/per-key flag set true only when the read RESOLVES
 * (null/empty/corrupt all count — the bytes were read); a read REJECTION leaves it
 * false, and every persist early-returns while it is false.
 *
 * These tests reject the read, perform a valid mutation, and assert `setItem` is
 * NOT called for that key (so stored data is preserved). A positive control proves
 * a normal (empty) load still allows writes.
 */
import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import AsyncStorage from '@react-native-async-storage/async-storage';

import { PitruSmaranProvider, usePitruSmaran } from '../PitruSmaranContext';
import { MuhuratFollowProvider, useMuhuratFollows } from '../MuhuratFollowContext';
import { SadhanaProvider, useSadhana } from '../SadhanaContext';
import { VratFollowProvider, useVratFollows } from '../VratFollowContext';
import { UserActivityProvider, useUserActivity } from '../UserActivityContext';
import { JapamCounterProvider, useJapamCounter } from '../JapamCounterContext';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
  removeItem: jest.fn(() => Promise.resolve()),
}));

const getItem = AsyncStorage.getItem as jest.Mock;
const setItem = AsyncStorage.setItem as jest.Mock;

async function flush() {
  await act(async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  });
}

beforeEach(() => {
  jest.clearAllMocks();
  getItem.mockImplementation(() => Promise.resolve(null));
  setItem.mockImplementation(() => Promise.resolve());
});

type Case = {
  name: string;
  key: string;
  Provider: React.ComponentType<{ children: React.ReactNode }>;
  useHook: () => unknown;
  mutate: (api: any) => void;
  // Japam needs a UserActivity ancestor.
  wrap?: React.ComponentType<{ children: React.ReactNode }>;
};

const CASES: Case[] = [
  {
    name: 'PitruSmaran',
    key: '@vedansh/pitru-smaran',
    Provider: PitruSmaranProvider,
    useHook: usePitruSmaran,
    mutate: (api) => api.addEntry({ id: 'p1', relation: 'pitaji', createdAtMs: 1, tithiRule: 'sarvapitri' }),
  },
  {
    name: 'MuhuratFollow',
    key: '@vedansh/muhurat-follows',
    Provider: MuhuratFollowProvider,
    useHook: useMuhuratFollows,
    mutate: (api) => api.follow('some-occasion', '2026-12-10'),
  },
  {
    name: 'Sadhana',
    key: '@vedansh/sadhana',
    Provider: SadhanaProvider,
    useHook: useSadhana,
    mutate: (api) => api.enroll('hanuman-41'),
  },
  {
    name: 'VratFollow',
    key: '@vedansh/vrat-follows',
    Provider: VratFollowProvider,
    useHook: useVratFollows,
    mutate: (api) => api.follow('nirjala-ekadashi'),
  },
  {
    name: 'JapamCounter (recitation)',
    key: '@vedansh/stotram-recitations',
    Provider: JapamCounterProvider,
    useHook: useJapamCounter,
    mutate: (api) => api.countRecitation('sloka.gita.2.47'),
    wrap: UserActivityProvider,
  },
];

async function mount(c: Case): Promise<{ tree: TestRenderer.ReactTestRenderer; api: () => any }> {
  let api: any;
  function Probe() {
    api = c.useHook();
    return null;
  }
  const inner = (
    <c.Provider>
      <Probe />
    </c.Provider>
  );
  const node = c.wrap ? <c.wrap>{inner}</c.wrap> : inner;
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(node);
  });
  await flush();
  return { tree, api: () => api };
}

describe('storage read-failure must not clobber stored data', () => {
  for (const c of CASES) {
    test(`${c.name}: read failure → mutation does NOT write ${c.key}`, async () => {
      getItem.mockImplementation(() => Promise.reject(new Error('boom')));
      const { api } = await mount(c);
      setItem.mockClear();
      await act(async () => {
        c.mutate(api());
        await Promise.resolve();
      });
      await flush();
      expect(setItem).not.toHaveBeenCalledWith(c.key, expect.anything());
    });

    test(`${c.name}: successful (empty) load → mutation DOES write ${c.key}`, async () => {
      // default getItem resolves null (empty but successful)
      const { api } = await mount(c);
      setItem.mockClear();
      await act(async () => {
        c.mutate(api());
        await Promise.resolve();
      });
      await flush();
      expect(setItem).toHaveBeenCalledWith(c.key, expect.any(String));
    });
  }
});

describe('UserActivity (debounced flush) read-failure guard', () => {
  const KEY = '@vedansh/user-activity';

  test('read failure → flush on unmount does NOT write activity', async () => {
    getItem.mockImplementation(() => Promise.reject(new Error('boom')));
    let api: any;
    function Probe() {
      api = useUserActivity();
      return null;
    }
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(
        <UserActivityProvider>
          <Probe />
        </UserActivityProvider>
      );
    });
    await flush();
    setItem.mockClear();
    await act(async () => {
      api.logJapaBead('om-namah-shivaya', 1);
      await Promise.resolve();
    });
    // Unmount triggers flush(); the guard must keep it from writing.
    await act(async () => {
      tree.unmount();
    });
    await flush();
    expect(setItem).not.toHaveBeenCalledWith(KEY, expect.anything());
  });

  test('successful (empty) load → flush on unmount writes activity', async () => {
    let api: any;
    function Probe() {
      api = useUserActivity();
      return null;
    }
    let tree!: TestRenderer.ReactTestRenderer;
    await act(async () => {
      tree = TestRenderer.create(
        <UserActivityProvider>
          <Probe />
        </UserActivityProvider>
      );
    });
    await flush();
    setItem.mockClear();
    await act(async () => {
      api.logJapaBead('om-namah-shivaya', 1);
      await Promise.resolve();
    });
    await act(async () => {
      tree.unmount();
    });
    await flush();
    expect(setItem).toHaveBeenCalledWith(KEY, expect.any(String));
  });
});
