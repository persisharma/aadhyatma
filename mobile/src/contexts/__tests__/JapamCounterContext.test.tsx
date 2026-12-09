// Japam bead-counter logic (PR #40 / #93) — unit coverage for the paths the
// Maestro flow can't reach. japam-smoke.yaml drives the bead increment 0 → 3 on
// the simulator, but the Reset/Clear actions go through a confirm <Modal> whose
// accessible backdrop collapses its buttons out of Maestro's a11y tree (see the
// japam-smoke header). So the round rollover + resetBeads + clear semantics are
// pinned down here instead.
//
// `increment` reads from a ref that `persist` updates synchronously, so several
// calls in ONE act() — and a single batched `increment(id, n)` — compose on the
// latest value rather than a stale render snapshot (see the batching tests).

import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn(() => Promise.resolve(null)),
  setItem: jest.fn(() => Promise.resolve()),
}));

// JapamCounterProvider logs to UserActivity on each bead/round — stub it out.
jest.mock('@/contexts/UserActivityContext', () => ({
  useUserActivity: () => ({ logJapaBead: jest.fn(), logJapaRound: jest.fn() }),
}));

const { JapamCounterProvider, useJapamCounter } = jest.requireActual<
  typeof import('@/contexts/JapamCounterContext')
>('@/contexts/JapamCounterContext');
const { JAPAM_BEADS_PER_ROUND } = jest.requireActual<typeof import('@/data/japam')>(
  '@/data/japam'
);

const MANTRA = 'gayatri-mantra';

let api: ReturnType<typeof useJapamCounter>;
function Capture() {
  api = useJapamCounter();
  return null;
}

async function mount() {
  await act(async () => {
    TestRenderer.create(
      <JapamCounterProvider>
        <Capture />
      </JapamCounterProvider>
    );
  });
  // Let the async load settle so the load-success flags are set before mutating —
  // the real UI disables the counter (`disabled={counterLoading}`) until then.
  await act(async () => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  });
}

/** Tap N beads, each in its own act() so the closure sees fresh state. */
function inc(times: number) {
  for (let i = 0; i < times; i++) {
    act(() => {
      api.increment(MANTRA);
    });
  }
}

describe('JapamCounterContext (PR #40/#93 bead-count logic)', () => {
  test('persists completed stotrams independently from mala beads', async () => {
    const storage = jest.requireMock('@react-native-async-storage/async-storage');
    const saved = new Map<string, string>();
    storage.getItem.mockImplementation((key: string) => Promise.resolve(saved.get(key) ?? null));
    storage.setItem.mockImplementation((key: string, value: string) => {
      saved.set(key, value);
      return Promise.resolve();
    });
    try {
      await mount();
      await act(async () => {
        api.increment(MANTRA);
        api.countRecitation('shiva-stotram');
        api.countRecitation('shiva-stotram');
      });
      await mount();
      expect(api.recitations['shiva-stotram'].count).toBe(2);
      expect(api.getEntry(MANTRA).count).toBe(1);
      expect(api.getEntry('shiva-stotram').count).toBe(0);
    } finally {
      storage.getItem.mockImplementation(() => Promise.resolve(null));
      storage.setItem.mockImplementation(() => Promise.resolve());
    }
  });

  test('increment raises the bead count', async () => {
    await mount();
    inc(3);
    expect(api.getEntry(MANTRA).count).toBe(3);
    expect(api.getEntry(MANTRA).rounds).toBe(0);
  });

  test('reaching JAPAM_BEADS_PER_ROUND rolls over into a completed round', async () => {
    await mount();
    inc(JAPAM_BEADS_PER_ROUND);
    const e = api.getEntry(MANTRA);
    expect(e.rounds).toBe(1);
    expect(e.count).toBe(0);
  });

  test('resetBeads zeroes the current count but keeps completed rounds', async () => {
    await mount();
    inc(JAPAM_BEADS_PER_ROUND + 5); // 1 completed round + 5 beads
    expect(api.getEntry(MANTRA).rounds).toBe(1);
    expect(api.getEntry(MANTRA).count).toBe(5);

    act(() => {
      api.resetBeads(MANTRA);
    });
    expect(api.getEntry(MANTRA).count).toBe(0);
    expect(api.getEntry(MANTRA).rounds).toBe(1); // rounds preserved
  });

  test('clear wipes both beads and rounds', async () => {
    await mount();
    inc(JAPAM_BEADS_PER_ROUND + 3);
    act(() => {
      api.clear(MANTRA);
    });
    expect(api.getEntry(MANTRA)).toEqual({ count: 0, rounds: 0, updatedAt: 0 });
  });

  test('a single call can add many beads at once (batched delta)', async () => {
    await mount();
    act(() => {
      api.increment(MANTRA, 5);
    });
    expect(api.getEntry(MANTRA).count).toBe(5);
  });

  test('several increments in ONE tick compose instead of clobbering', async () => {
    await mount();
    act(() => {
      api.increment(MANTRA); // +1
      api.increment(MANTRA, 2); // +2
      api.increment(MANTRA); // +1
    });
    // Without synchronous composition these would collapse to the last write.
    expect(api.getEntry(MANTRA).count).toBe(4);
  });

  test('a batch that crosses the round boundary rolls over correctly', async () => {
    await mount();
    act(() => {
      api.increment(MANTRA, JAPAM_BEADS_PER_ROUND + 2);
    });
    const e = api.getEntry(MANTRA);
    expect(e.rounds).toBe(1);
    expect(e.count).toBe(2);
  });
});
