/**
 * Pure navigation-depth helpers. `screen_view` is already emitted on every
 * route change (App.tsx). This adds the DEPTH signals the funnels need:
 *
 *  - `screen_dwell{ms_bucket}` — how long the screen just LEFT was on screen
 *    (coarse buckets only, so "reached" can be told apart from "actually read").
 *  - `tab_switch{from,to}` — when the active bottom tab changed.
 *
 * Pure + allocation-cheap + no-throw, so the caller (an `onStateChange`
 * handler) can stay a plain map-and-emit. Buckets are bounded enum-ish strings
 * that satisfy the server param allowlist (printable ≤64).
 */

import type { AnalyticsEventName, EventFields } from './eventsPure';

export type NavDepthEmit = { name: AnalyticsEventName; fields: EventFields };

/** Coarse, privacy-safe dwell buckets. Never a raw millisecond value. */
export function dwellBucket(ms: number): string {
  if (!Number.isFinite(ms) || ms < 0) return 'unknown';
  if (ms < 2000) return '0-2s';
  if (ms < 5000) return '2-5s';
  if (ms < 15000) return '5-15s';
  if (ms < 60000) return '15-60s';
  if (ms < 300000) return '1-5m';
  return '5m+';
}

/**
 * The depth events to emit when navigation moves off `prevScreen` (on
 * `prevTab`) onto `nextTab`, after `dwellMs` on the previous screen. Returns
 * `[]` on the very first route change (no previous screen) or when inputs are
 * missing — the caller still emits `screen_view` separately.
 */
export function deriveNavDepthEvents(
  prevScreen: string | undefined,
  prevTab: string | undefined,
  nextTab: string | undefined,
  dwellMs: number
): NavDepthEmit[] {
  const out: NavDepthEmit[] = [];
  if (prevScreen) {
    out.push({
      name: 'screen_dwell',
      fields: { screen: prevScreen, params: { ms_bucket: dwellBucket(dwellMs) } },
    });
  }
  if (prevTab && nextTab && prevTab !== nextTab) {
    out.push({ name: 'tab_switch', fields: { params: { from: prevTab, to: nextTab } } });
  }
  return out;
}
