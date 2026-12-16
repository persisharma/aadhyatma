/**
 * Composes RoutineContext + ReadingProgress + UserActivity into "today's
 * practice": the items scheduled for today across all routines, each with a
 * live completion flag (manual mark OR genuine reading/japa today).
 */
import { useMemo } from 'react';
import { useTodayKey } from '@/utils/useTodayKey';
import { useRoutines } from '@/contexts/RoutineContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { useUserActivity, toDateKey } from '@/contexts/UserActivityContext';
import { itemRunsOn, routineItemKey, type Routine, type RoutineItem } from './types';
import { isItemAutoComplete, readingDoneAt, resolveRoutineItem, type RoutineItemDisplay } from './units';

export type TodayEntry = {
  routine: Routine;
  item: RoutineItem;
  key: string;
  display: RoutineItemDisplay;
  done: boolean;
  doneMode: 'auto' | 'manual' | null;
  /** Epoch-ms the item was offered today (manual mark time, or the reader's
   * first recorded finish time for an auto-complete). Undefined for auto-japam (no
   * per-round timestamp) and migrated legacy marks → row shows "offered" sans time. */
  doneAt?: number;
};

export type RoutineTodaySummary = {
  entries: TodayEntry[];
  completionLoading: boolean;
  doneCount: number;
  total: number;
  hasRoutine: boolean;
};

export function useRoutineToday(): RoutineTodaySummary {
  const { routines, isManualDone, manualDoneAt } = useRoutines();
  const { getProgress, getChapterProgress, isLoading: progressLoading } = useReadingProgress();
  const { activity, dayTotals, isLoading: activityLoading } = useUserActivity();
  // The memo reads `new Date()`: without a day key it kept yesterday's weekday
  // schedule in a process that stayed alive past midnight.
  const dayKey = useTodayKey();

  return useMemo(() => {
    const now = new Date();
    const weekday = now.getDay();
    const todayKey = toDateKey(now);
    const totals = dayTotals(todayKey);

    const ctx = {
      getProgress, getChapterProgress, completedReadings: activity?.[todayKey]?.completedReadings,
      todayKey,
      toDateKey,
      japaRoundsToday: (mantraId: string) => totals.perMantra[mantraId]?.rounds ?? 0,
    };

    const entries: TodayEntry[] = [];
    for (const routine of routines) {
      for (const item of routine.items) {
        if (!itemRunsOn(routine, item, weekday)) continue;
        const key = routineItemKey(routine.id, item.id);
        const manual = isManualDone(key);
        const auto = !manual && isItemAutoComplete(item, ctx);
        let doneAt: number | undefined;
        if (manual) doneAt = manualDoneAt(key);
        else if (auto && item.kind !== 'japam') doneAt = readingDoneAt(item, ctx);
        entries.push({
          routine,
          item,
          key,
          display: resolveRoutineItem(item),
          done: manual || auto,
          doneMode: manual ? 'manual' : auto ? 'auto' : null,
          doneAt,
        });
      }
    }

    return {
      entries,
      completionLoading: progressLoading || activityLoading,
      doneCount: entries.filter((e) => e.done).length,
      total: entries.length,
      hasRoutine: routines.length > 0,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routines, isManualDone, manualDoneAt, getProgress, getChapterProgress, activity, dayTotals, progressLoading, activityLoading, dayKey]);
}
