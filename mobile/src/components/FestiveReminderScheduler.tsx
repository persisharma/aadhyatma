import {onScheduleRefresh} from '@/notifications/scheduleAudit';
import { civilToday } from "@/panchang/civilTime";
import { useEffect, useRef, useState, useSyncExternalStore } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useNotificationPreferences } from '@/contexts/NotificationPreferencesContext';
import { useVratFollows } from '@/contexts/VratFollowContext';
import { followedVratReminderInputs } from '@/notifications/followedVratInputs';
import { toDateKey } from '@/notifications/seed';
import { useGitaLanguage } from '@/data/gita/language';
import { usePanchangCalendarSystem } from '@/panchang/usePanchang';
import { getNextOccurrences, getRuleById } from '@/panchang/vratCatalog';
import { FESTIVE_REMINDERS } from '@/notifications/festiveReminders';
import type { FestiveReminderInput } from '@/notifications/festiveReminderPure';
import type { PitruPakshaWindow } from '@/panchang/pitruSmaran';
import { ensurePakshaWindowAsync, hydrateSmaranSolves, persistSmaranSolves } from '@/panchang/pitruSmaranSolves';
import {
  scheduleFestiveReminders,
  cancelAllFestiveReminders,
} from '@/notifications/festiveScheduler';
import {
  cancelAllPitruPakshaReminders,
  schedulePitruPakshaReminders,
} from '@/notifications/pitruPakshaScheduler';
import { getReminderScope, subscribeReminderScope } from '@/notifications/observanceReminderScope';
import { runWhenIdle } from '@/utils/runWhenIdle';

/** Occurrences resolved per rule. Annual festivals need one; the second covers an
 *  adhik-month year that can place the same rule twice inside the window. */
const OCCURRENCES_PER_RULE = 2;
let festiveTail = Promise.resolve();


/**
 * Headless: keeps the default-on festive reminders armed. Re-arms when the pref or
 * OS permission changes, when the reading language changes (copy is baked at
 * schedule time, up to four months ahead), when the calendar system changes (it
 * moves a krishna-paksha festival's date), and on every app foreground so the
 * rolling window advances with the calendar. Mirrors `<VratReminderScheduler>`.
 * Renders nothing.
 *
 * Permission is shared with the daily-verse scheduler — we only schedule when it
 * is already granted, and never prompt from here.
 *
 * Use the calculation city of the armed Vrat plan. Until `<VratReminderScheduler>`
 * publishes that scope (cold start, city or calendar switch) this does nothing:
 * arming without a city would plan zero dates and cancel the queued family.
 */
export default function FestiveReminderScheduler() {
  const { prefs, permissionStatus, isLoading } = useNotificationPreferences();
  const { lang } = useGitaLanguage();
  const { follows, reminderDefault } = useVratFollows();
  const [calendarSystem] = usePanchangCalendarSystem();
  const snapshot = useSyncExternalStore(subscribeReminderScope, getReminderScope);
  const scope = snapshot?.system === calendarSystem ? snapshot : null;
  const [foregroundTick, setForegroundTick] = useState(0);
  useEffect(()=>onScheduleRefresh(()=>setForegroundTick(n=>n+1)),[]);
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const prev = appStateRef.current;
      appStateRef.current = next;
      if (prev !== 'active' && next === 'active') setForegroundTick((t) => t + 1);
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    if (isLoading) return undefined;

    let cancelled = false;

    if (!prefs.festiveRemindersEnabled || permissionStatus !== 'granted') {
      festiveTail = festiveTail.then(cancelAllFestiveReminders).catch(() => undefined);
      return () => {
        cancelled = true;
      };
    }
    // Neither arm nor cancel: keep what the previous session queued.
    if (!scope) return undefined;
    const { city } = scope;

    const task = runWhenIdle(() => {
      if (cancelled) return;
      const now = new Date();
      const today = civilToday(now);

      const inputs: FestiveReminderInput[] = [];
      for (const entry of FESTIVE_REMINDERS) {
        // A catalog id that has left `festivals.ts` is skipped rather than
        // crashing the whole re-arm; the integrity test is what keeps this
        // branch unreachable in a shipped build.
        const rule = getRuleById(entry.ruleId);
        if (!rule) continue;
        const occurrences = getNextOccurrences(
          entry.ruleId,
          today,
          OCCURRENCES_PER_RULE,
          calendarSystem, city
        ).map((o) => o.date);
        if (occurrences.length === 0) continue;
        inputs.push({
          ruleId: rule.id,
          nameHi: rule.nameHi,
          nameEn: rule.nameEn,
          occurrences,
          entry,
        });
      }

      if (cancelled) return;
      // A followed vrat with a day-of notice already announces that festival; skip
      // the festive duplicate for the dates the vrat plan actually holds.
      const followed = followedVratReminderInputs(follows, reminderDefault, today, calendarSystem, city);
      const covered = new Set(followed.flatMap(v => v.nextDate && v.pref.dayOf ? [`${v.ruleId}:${toDateKey(v.nextDate)}`] : []));
      festiveTail = festiveTail.then(async () => {
        if (!cancelled) await scheduleFestiveReminders(inputs, now, lang, covered, scope);
      }).catch(() => undefined);
    });

    return () => {
      cancelled = true;
      task.cancel();
    };
  }, [
    isLoading,
    prefs.festiveRemindersEnabled,
    permissionStatus,
    lang,
    calendarSystem,
    follows,
    reminderDefault,
    foregroundTick,
    scope,
  ]);

  useEffect(() => {
    if (isLoading) return;
    let cancelled = false;
    if (!prefs.festiveRemindersEnabled || permissionStatus !== 'granted') {
      cancelAllPitruPakshaReminders().catch(() => undefined);
      return;
    }
    const task = runWhenIdle(() => {
      const now = new Date();
      const today = civilToday(now);
      // The Home chip uses this persisted, cooperative path too. A bare
      // pitruPakshaWindow() here used to block taps for two annual scans.
      void (async () => {
        await hydrateSmaranSolves([], today);
        const windows: { year: number; window: PitruPakshaWindow }[] = [];
        for (const year of [today.getFullYear(), today.getFullYear() + 1]) {
          if (cancelled) return;
          const window = await ensurePakshaWindowAsync(year, () => cancelled);
          if (window) windows.push({ year, window });
        }
        if (cancelled) return;
        await persistSmaranSolves();
        if (!cancelled) await schedulePitruPakshaReminders(windows, now, lang);
      })().catch(() => undefined);
    });
    return () => { cancelled = true; task.cancel(); };
  }, [isLoading, prefs.festiveRemindersEnabled, permissionStatus, lang, calendarSystem, follows, reminderDefault, foregroundTick]);

  return null;
}
