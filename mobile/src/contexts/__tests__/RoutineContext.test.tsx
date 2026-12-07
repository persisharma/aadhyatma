import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { RoutineProvider, useRoutines } from '@/contexts/RoutineContext';
import { toDateKey } from '@/contexts/UserActivityContext';

const CELEBRATED_KEY = '@vedansh/routine-celebrated';
const DONE_KEY = '@vedansh/routine-done';
const ROUTINES_KEY = '@vedansh/routines';
const store: Record<string, string | null> = {};

jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((k: string) => Promise.resolve(store[k] ?? null)),
  setItem: jest.fn((k: string, v: string) => {
    store[k] = v;
    return Promise.resolve();
  }),
}));

const today = toDateKey(new Date());

function mountProbe() {
  let value!: ReturnType<typeof useRoutines>;
  function Probe() {
    value = useRoutines();
    return null;
  }
  act(() => {
    TestRenderer.create(
      <RoutineProvider>
        <Probe />
      </RoutineProvider>
    );
  });
  return () => value;
}

beforeEach(() => {
  for (const k of Object.keys(store)) delete store[k];
  jest.clearAllMocks();
});

describe('RoutineContext — celebration gate (signature-based)', () => {
  it('has no celebrated signature by default, then marks + persists today', async () => {
    const get = mountProbe();
    await act(async () => undefined); // flush async hydration
    expect(get().celebratedSignatureToday).toBeNull();

    act(() => get().markCelebrated('r1:a|r1:b'));
    expect(get().celebratedSignatureToday).toBe('r1:a|r1:b');
    expect(store[CELEBRATED_KEY]).toBe(JSON.stringify({ date: today, sig: 'r1:a|r1:b' }));
  });

  it('hydrates the signature from a record dated today', async () => {
    store[CELEBRATED_KEY] = JSON.stringify({ date: today, sig: 'r1:a' });
    const get = mountProbe();
    await act(async () => undefined);
    expect(get().celebratedSignatureToday).toBe('r1:a');
  });

  it('treats a stale (previous-day) record as nothing celebrated today', async () => {
    store[CELEBRATED_KEY] = JSON.stringify({ date: '2000-01-01', sig: 'r1:a' });
    const get = mountProbe();
    await act(async () => undefined);
    expect(get().celebratedSignatureToday).toBeNull();
  });

  it('treats a legacy bare-date value (old format) as nothing celebrated today', async () => {
    store[CELEBRATED_KEY] = today; // pre-signature builds stored a bare date string
    const get = mountProbe();
    await act(async () => undefined);
    expect(get().celebratedSignatureToday).toBeNull();
  });
});

describe('RoutineContext — per-routine reminder (PRD-07 P3)', () => {
  it('setReminder persists the time on the routine record', async () => {
    const get = mountProbe();
    await act(async () => undefined);

    let id!: string;
    act(() => {
      id = get().createRoutine('प्रातः', 'Morning', 'daily');
    });
    act(() => get().setReminder(id, { hour: 6, minute: 30 }));

    expect(get().routines[0].reminder).toEqual({ hour: 6, minute: 30 });
    const persisted = JSON.parse(store[ROUTINES_KEY] as string);
    expect(persisted[0].reminder).toEqual({ hour: 6, minute: 30 });
  });

  it('setReminder(undefined) removes the field entirely — presence is the switch', async () => {
    const get = mountProbe();
    await act(async () => undefined);

    let id!: string;
    act(() => {
      id = get().createRoutine('प्रातः', 'Morning', 'daily');
    });
    act(() => get().setReminder(id, { hour: 7, minute: 0 }));
    act(() => get().setReminder(id, undefined));

    expect(get().routines[0].reminder).toBeUndefined();
    const persisted = JSON.parse(store[ROUTINES_KEY] as string);
    expect('reminder' in persisted[0]).toBe(false);
  });

  it('legacy records without a reminder field load unchanged (migration-free)', async () => {
    // A record written by a build that predates PRD-07 P3.
    store[ROUTINES_KEY] = JSON.stringify([
      { id: 'legacy', nameHi: 'साधना', nameEn: 'Sadhana', mode: 'daily', items: [], createdAt: 1 },
    ]);
    const get = mountProbe();
    await act(async () => undefined);

    expect(get().routines).toHaveLength(1);
    expect(get().routines[0].id).toBe('legacy');
    expect(get().routines[0].reminder).toBeUndefined();
  });
});

describe('RoutineContext — timestamped done marks (PRD-10)', () => {
  it('records the offered time on a manual mark and persists a marks map', async () => {
    const get = mountProbe();
    await act(async () => undefined);

    const before = Date.now();
    act(() => get().markManualDone('r1:a'));
    const after = Date.now();

    expect(get().isManualDone('r1:a')).toBe(true);
    const at = get().manualDoneAt('r1:a');
    expect(at).toBeGreaterThanOrEqual(before);
    expect(at).toBeLessThanOrEqual(after);

    const persisted = JSON.parse(store[DONE_KEY] as string);
    expect(persisted.date).toBe(today);
    expect(typeof persisted.marks['r1:a']).toBe('number');
  });

  it('unmark removes the key and its timestamp', async () => {
    const get = mountProbe();
    await act(async () => undefined);
    act(() => get().markManualDone('r1:a'));
    act(() => get().unmarkManualDone('r1:a'));

    expect(get().isManualDone('r1:a')).toBe(false);
    expect(get().manualDoneAt('r1:a')).toBeUndefined();
    expect(JSON.parse(store[DONE_KEY] as string).marks).toEqual({});
  });

  it('migrates a legacy { date, keys } done-set to timestamp 0 (offered, time unknown)', async () => {
    store[DONE_KEY] = JSON.stringify({ date: today, keys: ['r1:a', 'r1:b'] });
    const get = mountProbe();
    await act(async () => undefined);

    expect(get().isManualDone('r1:a')).toBe(true);
    expect(get().isManualDone('r1:b')).toBe(true);
    expect(get().manualDoneAt('r1:a')).toBe(0);
  });

  it("drops yesterday's marks when the app stays alive past midnight", async () => {
    // The date filter used to run only when the provider loaded from storage, so
    // a process that survived the night kept showing yesterday's items as done —
    // and the first mark of the new day saved them again under today's date.
    jest.useFakeTimers();
    jest.setSystemTime(new Date(2026, 10, 17, 22, 0, 0));
    try {
      const get = mountProbe();
      await act(async () => undefined);
      act(() => get().markManualDone('r1:a'));
      expect(get().isManualDone('r1:a')).toBe(true);

      // 02:00 the next day; the process kept running.
      act(() => {
        jest.advanceTimersByTime(4 * 60 * 60 * 1000);
      });
      expect(get().isManualDone('r1:a')).toBe(false);
      expect(get().manualDoneAt('r1:a')).toBeUndefined();

      act(() => get().markManualDone('r1:b'));
      expect(get().isManualDone('r1:b')).toBe(true);
      const persisted = JSON.parse(store[DONE_KEY] as string);
      expect(persisted.date).toBe(toDateKey(new Date(2026, 10, 18)));
      expect(Object.keys(persisted.marks)).toEqual(['r1:b']);
    } finally {
      jest.useRealTimers();
    }
  });

  it('discards a previous-day done-set (daily reset)', async () => {
    store[DONE_KEY] = JSON.stringify({ date: '2000-01-01', marks: { 'r1:a': 123 } });
    const get = mountProbe();
    await act(async () => undefined);
    expect(get().isManualDone('r1:a')).toBe(false);
  });
});

describe('weekday practice membership', () => {
  const unit = { sourceId: 'hanuman', kind: 'japam' as const, targetRounds: 1 };
  const saved = { ...unit, id: 'old', weekdays: [2], targetRounds: 5 };
  const reminder = { hour: 7, minute: 15 };
  async function hydrate(mode = 'weekday') {
    store[ROUTINES_KEY] = JSON.stringify([{ id: 'r', mode, reminder, items: [saved] }]);
    const get = mountProbe();
    await act(async () => undefined);
    return get;
  }
  it('edits the same item across two immediate taps and a restart', async () => {
    const get = await hydrate();
    act(() => get().markManualDone('r:old'));
    const tap = () => get().togglePractice('r', unit, 6);
    act(() => { tap(); });
    expect(get().routines[0].items).toEqual([{ ...saved, weekdays: [2, 6] }]);
    act(() => { tap(); });
    expect(get().routines[0].items).toEqual([saved]);
    act(() => { tap(); tap(); });
    const restarted = mountProbe();
    await act(async () => undefined);
    expect(restarted().routines[0]).toMatchObject({ items: [saved], reminder });
    expect(restarted().isManualDone('r:old')).toBe(true);
  });
  it('requires explicit removal of the last day and invalidates stale confirmation', async () => {
    const get = await hydrate();
    const confirm = get().togglePractice('r', unit, 2);
    expect(get().routines[0].items).toEqual([saved]);
    act(() => { get().togglePractice('r', unit, 6); confirm?.(); });
    expect(get().routines[0].items[0].weekdays).toEqual([2, 6]);
    act(() => { get().togglePractice('r', unit, 6); get().togglePractice('r', unit, 2)?.(); });
    expect(get().routines[0].items).toEqual([]);
  });
  it('keeps chapters, whole text and mantra independent in daily mode', async () => {
    const get = await hydrate('daily');
    const chapter = { sourceId: unit.sourceId, kind: 'chapter' as const, chapter: 1 };
    act(() => {
      get().togglePractice('r', chapter, 6);
      get().togglePractice('r', { ...chapter, chapter: 2 }, 6);
      get().togglePractice('r', { sourceId: unit.sourceId, kind: 'section' }, 6);
      get().togglePractice('r', unit, 6);
    });
    expect(get().routines[0].items.map(i => [i.kind, i.chapter, i.weekdays])).toEqual([
      ['chapter', 1, undefined], ['chapter', 2, undefined], ['section', undefined, undefined],
    ]);
  });
});
