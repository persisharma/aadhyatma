import type { VratReminderPref } from '../contexts/VratFollowContext';

// Validate a stored reminder preference; returns null if malformed so callers
// fall back to the global default.
export function normalizeReminderPref(raw: unknown): VratReminderPref | null {
  if (!raw || typeof raw !== 'object') return null;
  const r = raw as { advanceDays?: unknown; dayOf?: unknown; dayOfTime?: unknown };
  const adv = r.advanceDays;
  if (adv !== 0 && adv !== 1 && adv !== 2 && adv !== 3) return null;
  if (typeof r.dayOf !== 'boolean') return null;
  let dayOfTime: { hour: number; minute: number } | undefined;
  const t = r.dayOfTime as { hour?: unknown; minute?: unknown } | undefined;
  if (r.dayOfTime !== undefined) {
    if (
      !t ||
      typeof t.hour !== 'number' ||
      typeof t.minute !== 'number' ||
      !Number.isInteger(t.hour) ||
      !Number.isInteger(t.minute) ||
      t.hour < 0 ||
      t.hour > 23 ||
      t.minute < 0 ||
      t.minute > 59
    )
      return null;
    dayOfTime = { hour: t.hour, minute: t.minute };
  }
  return { advanceDays: adv, dayOf: r.dayOf, ...(dayOfTime ? { dayOfTime } : {}) };
}
