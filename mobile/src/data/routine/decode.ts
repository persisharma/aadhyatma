import type { Routine, RoutineItem } from './types';

/** Persisted shape. `marks` maps an item key → epoch-ms of when it was offered
 * today. Legacy builds stored `keys: string[]` (no time); those migrate to
 * `marks` with timestamp 0 (= "offered, time unknown"). */
export type DoneState = { date: string; marks: Record<string, number> };
type LegacyDoneState = { date: string; keys: string[] };

function inRange(value: number, max: number) {
  return Number.isInteger(value) && value >= 0 && value <= max;
}

function validItem(item: RoutineItem) {
  return (
    item &&
    typeof item.id === 'string' &&
    typeof item.sourceId === 'string' &&
    ['chapter', 'section', 'vidhi', 'japam'].includes(item.kind) &&
    (item.weekdays === undefined ||
      (Array.isArray(item.weekdays) && item.weekdays.every((d) => inRange(d, 6))))
  );
}

export function readRoutines(raw: string): Routine[] {
  const value = JSON.parse(raw);
  if (
    !Array.isArray(value) ||
    !value.every(
      (r: Routine) =>
        r &&
        typeof r.id === 'string' &&
        (r.mode === 'weekday' || r.mode === 'daily') &&
        Array.isArray(r.items) &&
        r.items.every(validItem) &&
        (r.reminder === undefined ||
          (r.reminder && inRange(r.reminder.hour, 23) && inRange(r.reminder.minute, 59))),
    )
  ) {
    throw new Error('Invalid routines');
  }
  return value;
}

export function readDone(raw: string): DoneState {
  const value = JSON.parse(raw) as Partial<DoneState & LegacyDoneState>;
  if (typeof value?.date === 'string') {
    if (
      value.marks &&
      typeof value.marks === 'object' &&
      !Array.isArray(value.marks) &&
      Object.values(value.marks).every((n) => typeof n === 'number')
    ) {
      return { date: value.date, marks: value.marks };
    }
    if (Array.isArray(value.keys) && value.keys.every((k) => typeof k === 'string')) {
      return { date: value.date, marks: Object.fromEntries(value.keys.map((k) => [k, 0])) };
    }
  }
  throw new Error('Invalid routine marks');
}

export function readCelebration(raw: string): { date: string; sig: string } | null {
  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) return null; // Legacy bare date.
  const value = JSON.parse(raw);
  if (typeof value?.date !== 'string' || typeof value.sig !== 'string')
    throw new Error('Invalid celebration');
  return value;
}
