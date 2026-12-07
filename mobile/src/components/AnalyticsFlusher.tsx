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
const FLUSH_INTERVAL_MS = 60_000;

export default function AnalyticsFlusher() {
  const appStateRef = useRef<AppStateStatus>(AppState.currentState);

  useEffect(() => {
    const task = runWhenIdle(() => {
      installReliabilityHandlers();
      void emitEvent('app_start', { params: { type: 'cold' } });
      void emitEvent('app_open');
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
