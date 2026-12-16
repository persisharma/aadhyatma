import {onScheduleRefresh} from '@/notifications/scheduleAudit';
import { civilToday } from "@/panchang/civilTime";
import { useEffect, useRef, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useVratFollows } from '@/contexts/VratFollowContext';
import { useNotificationPreferences } from '@/contexts/NotificationPreferencesContext';
import { useGitaLanguage } from '@/data/gita/language';
import { usePanchangCalendarSystem, usePanchangCalendarHydrated } from '@/panchang/usePanchang';
import { scheduleVratReminders, cancelAllVratReminders } from '@/notifications/vratScheduler';
import { followedVratReminderInputs } from '@/notifications/followedVratInputs';
import { visarjanReminderInputs } from '@/panchang/arcs';
import { useArcChoices } from '@/panchang/useArcChoices';

import { usePanchangLocation } from '@/contexts/PanchangLocationContext';
import { subscribeObservanceStore } from '@/panchang/observanceStore';
import { warmObservanceCache } from '@/panchang/observanceCache';
import { publishReminderScope } from '@/notifications/observanceReminderScope';
import { exactObservanceYears, isObservanceDataReady } from '@/panchang/festivalEngine';
import { runWhenIdle } from '@/utils/runWhenIdle';

let vratTail = Promise.resolve();


/**
 * Headless: keeps vrat reminders (PRD-09 P3) armed. Re-arms whenever follows or
 * their reminder prefs change, the OS permission changes, or the app returns to
 * the foreground (so "next occurrence" and the rolling window advance with the
 * calendar). Mirrors the daily-verse reconcile loop. Renders nothing.
 *
 * Permission is shared with the daily-verse scheduler — we only schedule when it
 * is already granted, and never prompt from here.
 *
 * PRD-28: a family's chosen visarjan (`arcChoiceStore`) rides this same
 * family as extra inputs — the solved date gets the evening-before and 07:00
 * day-of notices vrat followers already know. No choice ⇒ no input.
 *
 * Nothing is armed (so nothing is cancelled) until the selected city's current
 * and next observance years are loaded; the store's revision re-runs this once
 * they land. Publishing the scope is what lets `<FestiveReminderScheduler>` arm,
 * so it is published even when the Vrat arm itself fails.
 */
export default function VratReminderScheduler() {
  const { follows, reminderDefault, isLoading } = useVratFollows();
  const { permissionStatus } = useNotificationPreferences();
  const { lang } = useGitaLanguage();
  const [calendarSystem] = usePanchangCalendarSystem();
  const { location, isLoading: locationLoading } = usePanchangLocation();
  const hydrated = usePanchangCalendarHydrated();
  const [foregroundTick, setForegroundTick] = useState(0);
  useEffect(()=>onScheduleRefresh(()=>setForegroundTick(n=>n+1)),[]);
  const [revision, setRevision] = useState(0);
  useEffect(() => subscribeObservanceStore(() => setRevision(n => n + 1)), []);
  useEffect(() => {
    if (locationLoading || !hydrated) return;
    const task = runWhenIdle(() => { void warmObservanceCache(location, calendarSystem).catch(() => undefined); });
    return () => task.cancel();
  }, [locationLoading, hydrated, location, calendarSystem, foregroundTick]);
  useEffect(() => () => publishReminderScope(null), [location, calendarSystem, permissionStatus]);
  const { choices: arcChoices, hydrated: arcHydrated } = useArcChoices();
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
    if (isLoading || !arcHydrated || locationLoading || !hydrated) return undefined;
    let cancelled = false;
    const task = runWhenIdle(() => {
      vratTail = vratTail.then(async () => {
        if (cancelled) return;
        if (permissionStatus !== 'granted') {
          await cancelAllVratReminders().catch(() => undefined);
          return;
        }
        const now = new Date();
        const today = civilToday(now);
        const inputs = followedVratReminderInputs(follows, reminderDefault, today, calendarSystem, location);
        const year = today.getFullYear();
        // The read starts an uncovered Ujjain year's scan, even with no follows.
        exactObservanceYears(year, calendarSystem, location);
        if (![year, year + 1].every(y => isObservanceDataReady(y, calendarSystem, location))) return;
        const covered = new Set<string>();
        inputs.push(...visarjanReminderInputs(arcChoices, today, calendarSystem));
        if (cancelled) return;
        try {
          await scheduleVratReminders(inputs, now, lang, covered);
        } catch (error) {
          console.warn('[VratReminderScheduler] arm failed; publishing the scope anyway', error);
        }
        if (!cancelled) publishReminderScope({ city: location, system: calendarSystem, covered });
      }).catch(() => undefined);
    });
    return () => {
      cancelled = true;
      task.cancel();
    };
  }, [revision, locationLoading, hydrated, location, isLoading, follows, reminderDefault, permissionStatus, calendarSystem, foregroundTick, arcChoices, arcHydrated, lang]);

  return null;
}
