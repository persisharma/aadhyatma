/**
 * Local notification scheduler for vrat reminders (PRD-09 P3).
 *
 * Bundle-only, on-device via `expo-notifications`. The scheduling DECISIONS live
 * in the pure planner (`./vratReminderPure`, fully unit-tested); this module is
 * the thin expo-notifications glue around it — mirroring `scheduler.ts`.
 */

import { contentByLang } from '@/utils/localize';
import { confirmedObservanceIds } from './observanceArm';
import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { ensureFamilyChannel, settleAfter } from './notificationChannels';
import { familyCap } from './notificationBudget';
import type { Lang } from '@/data/gita/language';
import { armNotificationFamily, cancelNotificationFamily, type FamilySlot } from './familyArm';
import {
  planVratReminders,
  formatVratReminderContent,
  VRAT_NOTIF_PREFIX,
  type VratReminderInput,
} from './vratReminderPure';

export type VratNotificationPayload = {
  type: 'vrat-reminder';
  ruleId: string;
  occurrenceDateKey: string;
  kind: 'advance' | 'dayOf';
};

/** Cancel every vrat reminder we own, leaving other notifications untouched. */
export async function cancelAllVratReminders(): Promise<void> {
  await settleAfter('vrat', cancelNotificationFamily(VRAT_NOTIF_PREFIX));
}

/**
 * Re-arm vrat reminders: replace ours with the planned set (followed-
 * first, within the rolling window, under the dedicated iOS cap). Idempotent and
 * safe to call on every app foreground. Returns the count actually scheduled.
 */
export async function scheduleVratReminders(
  inputs: VratReminderInput[],
  now: Date = new Date(),
  lang: Lang = 'hi',
  confirmedCoverage?: Set<string>
): Promise<number> {
  const { planned } = planVratReminders(inputs, now, familyCap(Platform.OS, 'vrat'));

  const channelId = planned.length > 0 ? await ensureFamilyChannel('vrat', lang) : undefined;

  const slots: FamilySlot[] = planned.map((p) => {
    const { title, body } = formatVratReminderContent(p, lang);
    const payload: VratNotificationPayload = {
      type: 'vrat-reminder',
      ruleId: p.ruleId,
      occurrenceDateKey: p.occurrenceDateKey,
      kind: p.kind,
    };
    return {
      identifier: p.identifier,
      content: {
        title,
        body: p.city ? `${body} · ${contentByLang(lang, p.city.labelHi, p.city.labelEn)}` : body,
        data: { ...payload, ...(p.city ? { cityId: p.city.cityId, fireAt: p.fireDate.getTime() } : {}) },
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: p.fireDate,
        ...(channelId !== undefined ? { channelId } : {}),
      } as Notifications.NotificationTriggerInput,
    };
  });

  // Per-slot scheduling failure is non-fatal (see `armNotificationFamily`).
  const count = await settleAfter('vrat', armNotificationFamily(VRAT_NOTIF_PREFIX, slots));
  if (!confirmedCoverage) return count;
  const candidates = planned.filter(p => p.kind === 'dayOf' && p.city);
  const held = await confirmedObservanceIds(slots, count);
  for (const p of candidates) {
    if (held.has(p.identifier)) confirmedCoverage.add(`${p.ruleId}:${p.occurrenceDateKey}`);
  }
  return count;
}
