/**
 * Local notification scheduler for daily-verse reminders (PRD-01).
 *
 * Bundle-only: every notification is scheduled on-device via `expo-notifications`.
 * No server push, no network. Rolling 30-day window so we stay well under iOS's
 * 64 pending-notification cap. Pure helpers live in `./pure` so they can be
 * unit-tested without bootstrapping React Native.
 */

import { Platform } from 'react-native';
import * as Notifications from 'expo-notifications';
import { familyCap } from './notificationBudget';
import { ensureFamilyChannel, settleAfter } from './notificationChannels';
import type { Lang } from '@/data/gita/language';
import { getVerseAtPoolIndex, getVersePoolSize } from '@/data/versePool';
import { assignSlotVerseIndices, toDateKey, type ReminderSlot } from './seed';
import type { DayAngaMap } from './dayAnga';
import {
  computeFireDatesMulti,
  formatNotificationContent,
  NOTIF_IDENTIFIER_PREFIX,
  type DailyReminderConfig,
  type NotificationPayload,
} from './pure';

export {
  computeFireDates,
  computeFireDatesMulti,
  formatNotificationContent,
  IOS_PENDING_CAP,
  MAX_REMINDER_TIMES,
  NOTIF_IDENTIFIER_PREFIX,
  ROLLING_WINDOW_DAYS,
} from './pure';
import { armNotificationFamily, cancelNotificationFamily, type FamilySlot } from './familyArm';
export type { DailyReminderConfig, NotificationPayload, TimeOfDay } from './pure';
export type { DayAnga, DayAngaMap } from './dayAnga';

/**
 * Cancel every notification we own. Leaves any third-party scheduled
 * notifications (today: none, but JapamAudioPlayer could grow some) alone.
 */
export class IncompleteVerseSchedule extends Error {}

export async function cancelAllDailyVerseNotifications(): Promise<void> {
  await settleAfter('dailyVerse', cancelNotificationFamily(NOTIF_IDENTIFIER_PREFIX));
}

/**
 * Schedule the rolling 30-day window. Replaces whatever daily-verse
 * notifications are pending with exactly the planned set, so this function is
 * idempotent and safe to call on every app foreground (an unchanged plan is not
 * re-armed within a process — see `familyArm`).
 *
 * `angas` supplies each fire day's panchang context (tithi / vrat) for the title;
 * it is optional and partial by design — any day missing from it gets the plain
 * `दैनिक भक्ति` title, so a pending or failed panchang resolve degrades to the
 * pre-panchang behaviour rather than blocking the schedule.
 *
 * Returns the count actually scheduled (always ≤ ROLLING_WINDOW_DAYS, always
 * ≤ IOS_PENDING_CAP).
 */
export async function scheduleDailyVerseRollingWindow(
  config: DailyReminderConfig,
  now: Date = new Date(),
  lang: Lang = 'hi',
  angas: DayAngaMap = {},
  requireComplete = false
): Promise<number> {
  // Nothing to schedule still means "hold nothing": an empty plan cancels ours.
  if (!config.enabled || config.times.length === 0) {
    return settleAfter('dailyVerse', armNotificationFamily(NOTIF_IDENTIFIER_PREFIX, []));
  }

  const poolSize = getVersePoolSize();
  if (requireComplete && !poolSize) throw new Error('No verses available');
  if (poolSize === 0) return settleAfter('dailyVerse', armNotificationFamily(NOTIF_IDENTIFIER_PREFIX, []));

  // iOS shares its 64 pending slots with every other family (see `notificationBudget`).
  const cap = familyCap(Platform.OS, 'dailyVerse');
  const dates = computeFireDatesMulti(config.times, now, cap);

  // Hard cap: never exceed iOS's pending-notification budget. When the user
  // has multiple reminder times, this caps total notifications across all of
  // them — the nearest fire instants win.
  const limit = Math.min(dates.length, cap);
  const fires = dates.slice(0, limit);

  // One verse per slot (day + time). Same-day reminders get distinct verses so
  // multiple daily reminders deliver different content, not the same verse.
  const slots: ReminderSlot[] = fires.map((fire) => ({
    dateKey: toDateKey(fire),
    hhmm: `${`${fire.getHours()}`.padStart(2, '0')}${`${fire.getMinutes()}`.padStart(2, '0')}`,
  }));
  const verseIndices = assignSlotVerseIndices(slots, poolSize);

  const channelId = fires.length > 0 ? await ensureFamilyChannel('dailyVerse', lang) : undefined;
  const requests: FamilySlot[] = [];
  for (let i = 0; i < fires.length; i += 1) {
    const fire = fires[i];
    const { dateKey, hhmm } = slots[i];
    const verse = getVerseAtPoolIndex(verseIndices[i]);
    if (!verse) continue;

    const { title, body } = formatNotificationContent(verse, lang, angas[dateKey]);
    const payload: NotificationPayload = {
      type: 'daily-verse',
      dateKey,
      sourceId: verse.sourceId,
      verseIndex: verse.verseIndex,
      ...(verse.chapter != null ? { chapter: verse.chapter } : {}),
    };

    requests.push({
      identifier: `${NOTIF_IDENTIFIER_PREFIX}:${dateKey}:${hhmm}`,
      content: {
        title,
        body,
        data: payload as unknown as Record<string, unknown>,
        sound: 'default',
      },
      trigger: {
        type: Notifications.SchedulableTriggerInputTypes.DATE,
        date: fire,
        ...(channelId !== undefined ? { channelId } : {}),
      } as Notifications.NotificationTriggerInput,
    });
  }

  // Per-slot scheduling failure is non-fatal (see `armNotificationFamily`) — a
  // future PRD-06 diagnostics pass can ingest these via a local crash log.
  const count = await settleAfter('dailyVerse', armNotificationFamily(NOTIF_IDENTIFIER_PREFIX, requests));
  if (requireComplete && (count === 0 || count !== fires.length)) throw new IncompleteVerseSchedule('Incomplete verse schedule');
  return count;
}
