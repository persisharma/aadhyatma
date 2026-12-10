import type { CalendarSystem, PanchangLocation } from '@/panchang/types';

/** The active Vrat plan supplies the global family with its calculation scope
 * and the day-of requests actually held under the platform budget. */
type Scope = { city: PanchangLocation; system: CalendarSystem; covered: ReadonlySet<string> };
let scope: Scope | null = null;
const listeners = new Set<() => void>();
export const getReminderScope = () => scope;
export function subscribeReminderScope(fn: () => void) {
  listeners.add(fn);
  return () => { listeners.delete(fn); };
}
export function publishReminderScope(next: Scope | null) {
  if (scope === next) return;
  scope = next;
  listeners.forEach(fn => fn());
}
