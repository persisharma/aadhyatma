import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { gocharIngressSteps, type GocharIngresses } from '@/panchang/gochar';
import { indiaDayAnchor, type Graha, type KundaliChart } from '@/panchang/kundali';
import { runWhenIdle } from '@/utils/runWhenIdle';

type FullScan = GocharIngresses & { anchor: number; extended: boolean };
type Result = FullScan & { chart: KundaliChart; only?: Graha };

// A transit sheet can reuse the week's completed solve. Retain just one day
// per live chart, never a person ID, and never publish a partial scan.
const completed = new WeakMap<KundaliChart, FullScan>();

/** The day walk runs only while visible. Each step evaluates one longitude,
 * so even a slow device can yield within a graha or bisection. */
export function useGocharIngresses(
  chart: KundaliChart | null, at: Date, enabled = true, extended = true, only?: Graha,
): GocharIngresses | null {
  const focused = useIsFocused();
  const anchor = indiaDayAnchor(at).getTime();
  const [result, setResult] = useState<Result | null>(null);
  const week = chart && only ? completed.get(chart) : undefined;
  const cached = week && week.anchor === anchor && (week.extended || !extended) ? week : null;
  const current = result && result.chart === chart && result.anchor === anchor && result.only === only &&
    (result.extended || !extended) ? result : cached;

  useEffect(() => {
    if (!chart || !enabled || !focused || current) return;
    const scan = gocharIngressSteps(new Date(anchor), extended, only);
    let timer: ReturnType<typeof setTimeout> | undefined;
    let idle: ReturnType<typeof runWhenIdle> | undefined;
    let cancelled = false;
    let running = false;
    const chunk = () => {
      if (cancelled || !running) return;
      const deadline = performance.now() + 3;
      for (let n = 0; n < 16; n++) {
        const step = scan.next();
        if (step.done) {
          running = false;
          if (!only) completed.set(chart, { anchor, extended, ...step.value });
          setResult({ chart, anchor, extended, only, ...step.value });
          return;
        }
        if (performance.now() >= deadline) break;
      }
      timer = setTimeout(chunk, 0);
    };
    const stop = () => {
      running = false;
      idle?.cancel();
      clearTimeout(timer);
    };
    const onState = (state: AppStateStatus | null) => {
      if (state === 'background' || state === 'inactive') return stop();
      if (running || cancelled) return;
      running = true;
      idle = runWhenIdle(() => {
        if (running && !cancelled) timer = setTimeout(chunk, 0);
      });
    };
    const subscription = AppState.addEventListener('change', onState);
    onState(AppState.currentState);
    return () => {
      cancelled = true;
      subscription.remove();
      stop();
    };
  }, [anchor, chart, current, enabled, extended, focused, only]);
  return current;
}
