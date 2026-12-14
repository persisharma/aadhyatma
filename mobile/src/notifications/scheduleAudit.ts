import type { NotificationRequest } from 'expo-notifications';

const listeners = new Set<() => void>();
const refreshers = new Set<() => void>();
const failed = new Set<string>();
export function observeSchedule(fn: () => void) {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}
export function onScheduleRefresh(fn: () => void) {
  refreshers.add(fn);
  return () => {
    refreshers.delete(fn);
  };
}
export function refreshSchedules() {
  refreshers.forEach((fn) => fn());
}
export function recordSchedule(prefix: string, success: boolean) {
  if (success) failed.delete(prefix);
  else failed.add(prefix);
  listeners.forEach((fn) => fn());
}
export function failedSchedule(prefix: string) {
  return failed.has(prefix);
}
// iOS converts DATE requests into interval triggers when reading back. Keep the
// intended absolute time on the scheduled request instead of adding "now".
export function queuedTimes(requests: NotificationRequest[], prefix: string, now: number) {
  const rows = requests.filter((r) => r.identifier.startsWith(prefix + ':') || r.identifier === prefix);
  const times = rows
    .map((r) => {
      const trigger = r.trigger as unknown as { value?: number; date?: number; timestamp?: number } | null;
      const fire = r.content.data?.fireAt ?? trigger?.timestamp ?? trigger?.date ?? trigger?.value;
      return typeof fire === 'number' ? fire : NaN;
    })
    .filter((n) => Number.isFinite(n) && n > now)
    .sort((a, b) => a - b);
  return {
    count: rows.length,
    first: times[0],
    last: times[times.length - 1],
    unknown: times.length !== rows.length,
  };
}
