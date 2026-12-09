import { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { emitEvent, flushEvents } from '@/analytics/eventBus';
import { installReliabilityHandlers } from '@/analytics/reliability';
import { runWhenIdle } from '@/utils/runWhenIdle';

/**
 * Headless analytics driver. Renders nothing.
 *
 * - Emits `app_start` + `app_open` once the first interactions are done (behind
 *   `runWhenIdle`, so a cold start's first frames are never charged for it —
 *   the same courtesy `<PushTokenRegistrar>` / `<DeviceHeartbeat>` pay).
 * - Flushes the queued events on mount, on every foreground, and on an interval.
 * - Emits `app_foreground` on each return to the foreground.
 *
 * Everything it calls (`emitEvent` / `flushEvents`) is no-throw / no-block and a
 * no-op until an endpoint + key are configured — so this can never crash, ANR,
 * or delay startup. Removing this one line from `App.tsx` restores the previous
 * behaviour exactly.
 */
// Delivery is lifecycle-driven first: flush on mount (open), on foreground, and on
// background (leave) — the last one catches a short visit as the user exits. This
// interval covers the force-quit / crash case (no background event is delivered
// then). It is cheap: fires only while foregrounded, batched, a no-op when the
// queue is empty, and the in-flight guard prevents overlapping flushes.
const FLUSH_INTERVAL_MS = 10_000;

export default function AnalyticsFlusher() {
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    // Capture the open IMMEDIATELY — these are cheap queue appends (no network).
    // Gating them behind runWhenIdle (InteractionManager) let a busy startup, where
    // the UI never went idle, drop app_open/app_start — the DAU signal (observed in
    // live 1.5.8 data: screen_view/app_foreground arrived but app_open did not).
    // Install the error handler now too so early crashes are caught. Only the
    // network flush stays deferred so a cold start's first frames aren't charged.
    installReliabilityHandlers();
    void emitEvent('app_start', { params: { type: 'cold' } });
    void emitEvent('app_open');
    const task = runWhenIdle(() => {
      void flushEvents();
    });
    return () => task.cancel();
  }, []);

  useEffect(() => {
    const sub = AppState.addEventListener('change', (next) => {
      const prev = appStateRef.current;
      appStateRef.current = next;
      if (prev !== 'active' && next === 'active') {
        void emitEvent('app_foreground');
        void flushEvents();
      } else if (prev === 'active' && next !== 'active') {
        // Leaving the foreground: flush the current session's events now, so a
        // short visit (or a user who never returns) still delivers. Best-effort —
        // the OS grants a short window; anything unsent stays queued for next open.
        void flushEvents();
      }
    });
    return () => sub.remove();
  }, []);

  useEffect(() => {
    const id = setInterval(() => {
      void flushEvents();
    }, FLUSH_INTERVAL_MS);
    return () => clearInterval(id);
  }, []);

  return null;
}
