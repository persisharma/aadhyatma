import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { toDateKey } from '@/contexts/UserActivityContext';
import { useTodayKey } from '@/utils/useTodayKey';
import type { Routine, RoutineItem, RoutineReminder, RoutineScheduleMode } from '@/data/routine/types';

import { findPractice } from '@/data/routine/types';

const ROUTINES_KEY = '@vedansh/routines';
const DONE_KEY = '@vedansh/routine-done';
const CELEBRATED_KEY = '@vedansh/routine-celebrated';

function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}

/** Persisted shape. `marks` maps an item key → epoch-ms of when it was offered
 * today. Legacy builds stored `keys: string[]` (no time); those migrate to
 * `marks` with timestamp 0 (= "offered, time unknown"). */
type DoneState = { date: string; marks: Record<string, number> };
type LegacyDoneState = { date: string; keys: string[] };

type LoadStatus = 'loading' | 'ready' | 'error';

type RoutineContextValue = {
  listStatus: LoadStatus;
  invalidRoutineList: boolean;
  recoveredCelebration: boolean;
  doneStatus: LoadStatus;
  celebrationStatus: LoadStatus;
  retryLoad: () => void;
  /** The newest write of the routine list or today's marks failed; memory is ahead of disk. */
  saveFailed: boolean;
  retrySave: () => void;
  routines: Routine[];
  isLoading: boolean;
  createRoutine: (nameHi: string, nameEn: string, mode: RoutineScheduleMode) => string;
  deleteRoutine: (routineId: string) => void;
  /** Rename a routine. Blank names are ignored; a blank side falls back to the other. */
  renameRoutine: (routineId: string, nameHi: string, nameEn: string) => void;
  /** Move an item one place up (-1) or down (1) in its routine; a no-op at either end. */
  moveItem: (routineId: string, itemId: string, direction: -1 | 1) => void;
  /** Set a japam item's mala target, clamped to 1…MAX_ROUTINE_ROUNDS. */
  setItemRounds: (routineId: string, itemId: string, rounds: number) => void;
  addItem: (routineId: string, item: Omit<RoutineItem, 'id'>) => void;
  togglePractice: (routineId: string, unit: Omit<RoutineItem, 'id'>, day: number) => (() => void) | undefined;
  removeItem: (routineId: string, itemId: string) => void;
  /** Set or clear the routine's reminder time (PRD-07 P3). Presence of the
   * field is the on/off switch — pass `undefined` to turn the reminder off. */
  setReminder: (routineId: string, reminder: RoutineReminder | undefined) => void;
  /** Manually mark an item done for today (offline-recitation fallback). */
  markManualDone: (key: string) => void;
  unmarkManualDone: (key: string) => void;
  isManualDone: (key: string) => boolean;
  /** Epoch-ms when the item was manually marked offered today, or undefined. */
  manualDoneAt: (key: string) => number | undefined;
  /** Signature of the routine-item set whose completion was celebrated today,
   * or null if today's completion hasn't played its pushpa-varsha yet. */
  celebratedSignatureToday: string | null;
  /** Record that the given completed set has played its pushpa-varsha today, so
   * it replays only when the set changes (e.g. a new section is added). */
  markCelebrated: (signature: string) => void;
};

const RoutineContext = createContext<RoutineContextValue | null>(null);

const NO_MARKS: Record<string, number> = {};

/** Upper bound for a japam item's daily mala target (108 malas). */
export const MAX_ROUTINE_ROUNDS = 108;

function inRange(value: number, max: number) {
  return Number.isInteger(value) && value >= 0 && value <= max;
}

function validItem(item: RoutineItem) {
  return item && typeof item.id === 'string' && typeof item.sourceId === 'string'
    && ['chapter', 'section', 'vidhi', 'japam'].includes(item.kind)
    && (item.weekdays === undefined || (Array.isArray(item.weekdays) && item.weekdays.every(d => inRange(d, 6))));
}

function readRoutines(raw: string): Routine[] {
  const value = JSON.parse(raw);
  if (!Array.isArray(value) || !value.every((r: Routine) => r && typeof r.id === 'string'
    && (r.mode === 'weekday' || r.mode === 'daily') && Array.isArray(r.items) && r.items.every(validItem)
    && (r.reminder === undefined || (r.reminder && inRange(r.reminder.hour, 23) && inRange(r.reminder.minute, 59))))) {
    throw new Error('Invalid routines');
  }
  return value;
}

function readDone(raw: string): DoneState {
  const value = JSON.parse(raw) as Partial<DoneState & LegacyDoneState>;
  if (typeof value?.date === 'string') {
    if (value.marks && typeof value.marks === 'object' && !Array.isArray(value.marks)
      && Object.values(value.marks).every(n => typeof n === 'number')) {
      return { date: value.date, marks: value.marks };
    }
    if (Array.isArray(value.keys) && value.keys.every(k => typeof k === 'string')) {
      return { date: value.date, marks: Object.fromEntries(value.keys.map(k => [k, 0])) };
    }
  }
  throw new Error('Invalid routine marks');
}

function readCelebration(raw: string): { date: string; sig: string } | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null; // Legacy bare date.
  const value = JSON.parse(raw);
  if (typeof value?.date !== 'string' || typeof value.sig !== 'string') throw new Error('Invalid celebration');
  return value;
}

/** Each record hydrates and retries independently. A successful read is required before writing. */
function useRoutineRecord<T>(key: string, empty: T, decode: (raw: string) => T, invalid: 'block' | 'use-empty') {
  const [value, setValue] = useState(empty);
  const latest = useRef(empty);
  const [status, setStatus] = useState<LoadStatus>('loading');
  const [invalidRecord, setInvalidRecord] = useState(false);
  const ready = useRef(false);
  const [attempt, setAttempt] = useState(0);
  const retry = useCallback(() => {
    if (!ready.current && status === 'error') setAttempt(n => n + 1);
  }, [status]);
  useEffect(() => {
    let active = true;
    setStatus('loading');
    async function load() {
      let raw: string | null;
      try {
        raw = await AsyncStorage.getItem(key);
      } catch {
        if (active) {
          setInvalidRecord(false);
          setStatus('error');
        }
        return;
      }
      if (!active) return;
      let next = empty;
      let malformed = false;
      try {
        if (raw !== null) next = decode(raw);
      } catch {
        malformed = true;
      }
      setInvalidRecord(malformed);
      if (malformed && invalid === 'block') {
        setStatus('error');
        return;
      }
      latest.current = next;
      ready.current = true;
      setValue(next);
      setStatus('ready');
    }
    void load();
    return () => { active = false; ready.current = false; };
  }, [key, empty, decode, invalid, attempt]);
  // Every write stores the whole record, so only the newest write's outcome
  // decides whether disk matches memory.
  const [saveFailed, setSaveFailed] = useState(false);
  const writeSeq = useRef(0);
  const write = useCallback((next: T) => {
    const id = ++writeSeq.current;
    AsyncStorage.setItem(key, JSON.stringify(next)).then(
      () => { if (id === writeSeq.current) setSaveFailed(false); },
      () => { if (id === writeSeq.current) setSaveFailed(true); },
    );
  }, [key]);
  const save = useCallback((next: T) => {
    if (!ready.current) return;
    latest.current = next;
    setValue(next);
    setInvalidRecord(false);
    write(next);
  }, [write]);
  const retrySave = useCallback(() => {
    if (ready.current && saveFailed) write(latest.current);
  }, [saveFailed, write]);
  return { value, latest, ready, save, status, retry, invalidRecord, saveFailed, retrySave };
}

const EMPTY_ROUTINES: Routine[] = [];
const EMPTY_DONE: DoneState = { date: '', marks: NO_MARKS };

export function RoutineProvider({ children }: { children: React.ReactNode }) {
  const { value: routines, latest, ready: listReady, save: persistRoutines, status: listStatus, retry: retryList, invalidRecord: invalidRoutineList,
    saveFailed: listSaveFailed, retrySave: retryListSave } =
    useRoutineRecord(ROUTINES_KEY, EMPTY_ROUTINES, readRoutines, 'block');
  const { value: doneState, latest: latestDone, save: saveDone, status: doneStatus, retry: retryDone,
    saveFailed: doneSaveFailed, retrySave: retryDoneSave } =
    useRoutineRecord(DONE_KEY, EMPTY_DONE, readDone, 'use-empty');
  const { value: celebrated, save: saveCelebration, status: celebrationStatus, retry: retryCelebration, invalidRecord: recoveredCelebration,
    retrySave: retryCelebrationSave } =
    useRoutineRecord(CELEBRATED_KEY, null, readCelebration, 'use-empty');
  const retryLoad = useCallback(() => { retryList(); retryDone(); retryCelebration(); }, [retryList, retryDone, retryCelebration]);
  // A lost celebration write can only replay one celebration, so it is retried
  // alongside the others but does not raise the user-facing save warning.
  const saveFailed = listSaveFailed || doneSaveFailed;
  const retrySave = useCallback(() => { retryListSave(); retryDoneSave(); retryCelebrationSave(); },
    [retryListSave, retryDoneSave, retryCelebrationSave]);
  const isLoading = [listStatus, doneStatus, celebrationStatus].includes('loading');
  useTodayKey();
  const doneMarks = doneState.date === toDateKey(new Date()) ? doneState.marks : NO_MARKS;

  const createRoutine = useCallback(
    (nameHi: string, nameEn: string, mode: RoutineScheduleMode) => {
      if (!listReady.current) return '';
      const id = newId();
      const routine: Routine = {
        id,
        nameHi: nameHi.trim(),
        nameEn: nameEn.trim(),
        mode,
        items: [],
        createdAt: Date.now(),
      };
      persistRoutines([...latest.current, routine]);
      return id;
    },
    [latest, listReady, persistRoutines]
  );

  const deleteRoutine = useCallback(
    (routineId: string) => persistRoutines(latest.current.filter((r) => r.id !== routineId)),
    [latest, persistRoutines]
  );

  const renameRoutine = useCallback(
    (routineId: string, nameHi: string, nameEn: string) => {
      const hi = nameHi.trim();
      const en = nameEn.trim();
      if (!hi && !en) return;
      if (!latest.current.some((r) => r.id === routineId)) return;
      persistRoutines(latest.current.map((r) =>
        r.id === routineId ? { ...r, nameHi: hi || en, nameEn: en || hi } : r));
    },
    [latest, persistRoutines]
  );

  const moveItem = useCallback(
    (routineId: string, itemId: string, direction: -1 | 1) => {
      const routine = latest.current.find((r) => r.id === routineId);
      if (!routine) return;
      const from = routine.items.findIndex((i) => i.id === itemId);
      const to = from + direction;
      if (from < 0 || to < 0 || to >= routine.items.length) return;
      const items = [...routine.items];
      [items[from], items[to]] = [items[to], items[from]];
      persistRoutines(latest.current.map((r) => (r.id === routineId ? { ...r, items } : r)));
    },
    [latest, persistRoutines]
  );

  const setItemRounds = useCallback(
    (routineId: string, itemId: string, rounds: number) => {
      if (!Number.isFinite(rounds)) return;
      const target = Math.max(1, Math.min(MAX_ROUTINE_ROUNDS, Math.floor(rounds)));
      const routine = latest.current.find((r) => r.id === routineId);
      const item = routine?.items.find((i) => i.id === itemId);
      if (!routine || !item || item.kind !== 'japam' || (item.targetRounds ?? 1) === target) return;
      persistRoutines(latest.current.map((r) => (r.id === routineId
        ? { ...r, items: r.items.map((i) => (i.id === itemId ? { ...i, targetRounds: target } : i)) }
        : r)));
    },
    [latest, persistRoutines]
  );

  const addItem = useCallback(
    (routineId: string, item: Omit<RoutineItem, 'id'>) => {
      persistRoutines(
        latest.current.map((r) =>
          r.id === routineId ? { ...r, items: [...r.items, { ...item, id: newId() }] } : r
        )
      );
    },
    [latest, persistRoutines]
  );

  const removeItem = useCallback(
    (routineId: string, itemId: string) => {
      persistRoutines(
        latest.current.map((r) =>
          r.id === routineId ? { ...r, items: r.items.filter((i) => i.id !== itemId) } : r
        )
      );
    },
    [latest, persistRoutines]
  );

  const togglePractice = useCallback((routineId: string, unit: Omit<RoutineItem, 'id'>, day: number) => {
    const routine = latest.current.find(r => r.id === routineId);
    if (!routine) return;
    const save = (items: RoutineItem[]) => persistRoutines(latest.current.map(r =>
      r.id === routineId ? { ...r, items } : r));
    const item = findPractice(routine, unit);
    if (!item) {
      save([...routine.items, { ...unit, id: newId(), ...(routine.mode === 'weekday' ? { weekdays: [day] } : {}) }]);
      return;
    }
    if (routine.mode === 'daily') {
      save(routine.items.filter(i => i.id !== item.id));
      return;
    }
    const days = new Set(item.weekdays);
    if (days.delete(day)) {
      if (!days.size) {
        // Recheck on confirmation: a different day may have been added meanwhile.
        return () => {
          const current = latest.current.find(r => r.id === routineId);
          const target = current?.items.find(i => i.id === item.id);
          if (current?.mode === 'weekday' && target?.weekdays?.includes(day)
            && target.weekdays.every(d => d === day)) {
            save(current.items.filter(i => i.id !== item.id));
          }
        };
      }
    } else {
      days.add(day);
    }
    save(routine.items.map(i => i.id === item.id ? { ...i, weekdays: [...days].sort() } : i));
  }, [latest, persistRoutines]);

  const setReminder = useCallback(
    (routineId: string, reminder: RoutineReminder | undefined) => {
      // Delete the key entirely when clearing (rather than storing `undefined`)
      // so persisted JSON stays free of the field — presence is the switch.
      persistRoutines(
        latest.current.map((r) => {
          if (r.id !== routineId) return r;
          if (!reminder) {
            const { reminder: _off, ...rest } = r;
            return rest;
          }
          return { ...r, reminder };
        })
      );
    },
    [latest, persistRoutines]
  );

  const updateMark = useCallback((key: string, remove: boolean) => {
    if (!listReady.current) return;
    const date = toDateKey(new Date());
    const marks = latestDone.current.date === date ? { ...latestDone.current.marks } : {};
    if (remove) delete marks[key];
    else marks[key] = Date.now();
    saveDone({ date, marks });
  }, [listReady, latestDone, saveDone]);
  const markManualDone = useCallback((key: string) => updateMark(key, false), [updateMark]);
  const unmarkManualDone = useCallback((key: string) => updateMark(key, true), [updateMark]);

  const isManualDone = useCallback(
    (key: string) => Object.prototype.hasOwnProperty.call(doneMarks, key),
    [doneMarks]
  );

  const manualDoneAt = useCallback((key: string) => doneMarks[key], [doneMarks]);

  const markCelebrated = useCallback((signature: string) => {
    if (!listReady.current) return;
    const record = { date: toDateKey(new Date()), sig: signature };
    saveCelebration(record);
  }, [listReady, saveCelebration]);

  const celebratedSignatureToday =
    celebrated && celebrated.date === toDateKey(new Date()) ? celebrated.sig : null;

  const value = useMemo<RoutineContextValue>(
    () => ({
      routines,
      isLoading,
      listStatus, doneStatus, celebrationStatus, invalidRoutineList, recoveredCelebration, retryLoad, saveFailed, retrySave,
      createRoutine,
      deleteRoutine,
      renameRoutine,
      moveItem,
      setItemRounds,
      addItem,
      removeItem,
      togglePractice,
      setReminder,
      markManualDone,
      unmarkManualDone,
      isManualDone,
      manualDoneAt,
      celebratedSignatureToday,
      markCelebrated,
    }),
    [
      routines,
      isLoading,
      listStatus, doneStatus, celebrationStatus, invalidRoutineList, recoveredCelebration, retryLoad, saveFailed, retrySave,
      createRoutine,
      deleteRoutine,
      renameRoutine,
      moveItem,
      setItemRounds,
      addItem,
      removeItem,
      togglePractice,
      setReminder,
      markManualDone,
      unmarkManualDone,
      isManualDone,
      manualDoneAt,
      celebratedSignatureToday,
      markCelebrated,
    ]
  );

  return <RoutineContext.Provider value={value}>{children}</RoutineContext.Provider>;
}

export function useRoutines(): RoutineContextValue {
  const ctx = useContext(RoutineContext);
  if (!ctx) {
    throw new Error('useRoutines must be used inside <RoutineProvider>. Check App.tsx wiring.');
  }
  return ctx;
}
