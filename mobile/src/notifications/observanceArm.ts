import * as Notifications from 'expo-notifications';
import type { FamilySlot } from './familyArm';

/** A failed OS replacement may leave the old request under the same ID. City
 * and fire instant distinguish it even when the two cities share a civil date.
 * Only read back partial arms. The caller serializes changes to its family. */
export async function confirmedObservanceIds(slots: FamilySlot[], count: number): Promise<ReadonlySet<string>> {
  if (count === slots.length) return new Set(slots.map(slot => slot.identifier));
  const wanted = new Map(slots.map(slot => [slot.identifier, slot.content]));
  const confirmed = new Set<string>();
  for (const pending of await Notifications.getAllScheduledNotificationsAsync()) {
    const expected = wanted.get(pending.identifier);
    if (!expected?.data?.cityId) continue;
    if (pending.content.data?.cityId === expected.data.cityId &&
        pending.content.data?.fireAt === expected.data.fireAt &&
        pending.content.body === expected.body) {
      confirmed.add(pending.identifier);
    } else {
      await Notifications.cancelScheduledNotificationAsync(pending.identifier);
    }
  }
  return confirmed;
}
