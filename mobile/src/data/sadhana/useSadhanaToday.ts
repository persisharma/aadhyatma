import { useObservanceScope } from '@/panchang/useObservanceScope';
/**
 * Composes SadhanaContext + ReadingProgress + UserActivity (+ the panchang
 * engine, for calendar-anchored cadences) into "today's sankalp": for each
 * active enrollment, the current day's status and — when the day is open — its
 * items each with a live auto-complete flag. Mirrors useRoutineToday; reuses the
 * same completion resolver (units.isItemAutoComplete) so a program day and a
 * routine item complete by the exact same rules.
 */
import { useMemo } from 'react';
import { useTodayKey } from '@/utils/useTodayKey';
import { useSadhana } from '@/contexts/SadhanaContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { useUserActivity, toDateKey } from '@/contexts/UserActivityContext';
import { usePanchangCalendarSystem } from '@/panchang/usePanchang';
import { getNextOccurrences } from '@/panchang/vratCatalog';
import type { CalendarSystem, PanchangLocation } from '@/panchang/types';
import { isItemAutoComplete, readingDoneAt, resolveRoutineItem, type RoutineItemDisplay } from '@/data/routine/units';
import type { RoutineItem } from '@/data/routine/types';
import { getProgram } from './programs';
import { orderSadhanaCards, resolveSadhanaToday, type SadhanaSchedule, type SadhanaTodayStatus } from './progress';
import type { SadhanaEnrollment, SadhanaProgram } from './types';

export type SadhanaTodayItem = {
  item: RoutineItem;
  key: string;
  display: RoutineItemDisplay;
  done: boolean;
  doneAt?: number;
};

export type SadhanaTodayCard = {
  enrollment: SadhanaEnrollment;
  program: SadhanaProgram;
  status: SadhanaTodayStatus;
  /** Retain a final day in today's total until the local day rolls over. */
  finishedToday?: boolean;
  /** Populated when the day is active, or as the selected upcoming unit while waiting. */
  items: SadhanaTodayItem[];
  /** True when the active day has items and every one is complete today. */
  allItemsDoneToday: boolean;
  /** How the day auto-completed, for commitDay's `via`. */
  autoVia: 'read-to-end' | 'japam-target';
};

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}
function addDays(d: Date, n: number): Date {
  const x = new Date(d);
  x.setDate(x.getDate() + n);
  return x;
}
function daysBetween(a: Date, b: Date): number {
  return Math.round((b.getTime() - a.getTime()) / 86_400_000);
}

/** Resolve the calendar eligibility facts a gated cadence needs. */
function scheduleFor(
  program: SadhanaProgram,
  todayStart: Date,
  todayKey: string,
  calendarSystem: CalendarSystem,
  city: PanchangLocation | null
): SadhanaSchedule | undefined {
  const c = program.cadence;
  if (c.kind === 'weekday') {
    const occ = getNextOccurrences(c.anchorRuleId, todayStart, 1, calendarSystem, city)[0];
    const nextKey = occ ? toDateKey(occ.date) : undefined;
    return { todayEligible: nextKey === todayKey, nextEligibleKey: nextKey };
  }
  if (c.kind === 'festival-window') {
    const from = addDays(todayStart, -(c.days - 1));
    const occs = getNextOccurrences(c.anchorRuleId, from, 3, calendarSystem, city);
    for (const o of occs) {
      const start = startOfLocalDay(o.date);
      const offset = daysBetween(start, todayStart);
      if (offset >= 0 && offset < c.days) {
        return { windowDayIndex: offset + 1, windowStartKey: toDateKey(start) };
      }
    }
    const future = occs.find((o) => startOfLocalDay(o.date).getTime() > todayStart.getTime());
    return { windowStartKey: future ? toDateKey(future.date) : undefined };
  }
  return undefined;
}

export function useSadhanaToday(): SadhanaTodayCard[] {
  const { activeEnrollments } = useSadhana();
  const { getProgress, getChapterProgress } = useReadingProgress();
  const { activity, dayTotals } = useUserActivity();
  const [calendarSystem] = usePanchangCalendarSystem();
  // The memo reads `new Date()`: without a day key the cards stayed on yesterday
  // in a process that was still running after midnight.
  const { city, revision } = useObservanceScope();
  const dayKey = useTodayKey();

  return useMemo(() => {
    const now = new Date();
    const todayStart = startOfLocalDay(now);
    const todayKey = toDateKey(now);
    const totals = dayTotals(todayKey);
    const ctx = {
      getProgress, getChapterProgress, completedReadings: activity?.[todayKey]?.completedReadings,
      todayKey,
      toDateKey,
      japaRoundsToday: (mantraId: string) => totals.perMantra[mantraId]?.rounds ?? 0,
    };

    const cards: SadhanaTodayCard[] = [];
    for (const enrollment of activeEnrollments) {
      const program = getProgram(enrollment.programId);
      if (!program) continue;
      const schedule = scheduleFor(program, todayStart, todayKey, calendarSystem, city);
      const status = resolveSadhanaToday(enrollment, program, todayKey, schedule);

      let items: SadhanaTodayItem[] = [];
      if (status.kind === 'active' || status.kind === 'waiting') {
        items = status.items.map((item) => {
          const done = status.kind === 'active' && isItemAutoComplete(item, ctx);
          return {
            item,
            key: `${program.id}:${status.kind === 'active' ? status.dayIndex : `waiting-${item.id}`}:${item.id}`,
            display: resolveRoutineItem(item),
            done,
            doneAt: done && item.kind !== 'japam' ? readingDoneAt(item, ctx) : undefined,
          };
        });
      }

      const hasJapam = status.kind === 'active' && status.items.some((i) => i.kind === 'japam');
      cards.push({
        enrollment,
        program,
        status,
        finishedToday: status.kind === 'completed' && status.completedOn === todayKey,
        items,
        allItemsDoneToday: items.length > 0 && items.every((i) => i.done),
        autoVia: hasJapam ? 'japam-target' : 'read-to-end',
      });
    }
    return orderSadhanaCards(cards);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeEnrollments, getProgress, getChapterProgress, activity, dayTotals, calendarSystem, dayKey, city, revision]);
}
