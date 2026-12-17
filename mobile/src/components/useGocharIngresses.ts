import { useEffect, useState } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { gocharIngressSteps, type GocharIngresses } from '@/panchang/gochar';
import { indiaDayAnchor, type KundaliChart } from '@/panchang/kundali';
import { runWhenIdle } from '@/utils/runWhenIdle';

type Result = GocharIngresses & { chart: KundaliChart; anchor: number; extended: boolean };

/** The day walk runs only while visible. Each step evaluates one longitude,
 * so even a slow device can yield within a graha or bisection. */
export function useGocharIngresses(
  chart: KundaliChart | null, at: Date, enabled = true, extended = true,
): GocharIngresses | null {
  const focused = useIsFocused();
  const anchor = indiaDayAnchor(at).getTime();
  const [result, setResult] = useState<Result | null>(null);
  const current = result && result.chart === chart && result.anchor === anchor &&
    (result.extended || !extended) ? result : null;

  useEffect(() => {
    if (!chart || !enabled || !focused || current) return;
    const scan = gocharIngressSteps(new Date(anchor), extended);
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
          setResult({ chart, anchor, extended, ...step.value });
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
  }, [anchor, chart, current, enabled, extended, focused]);
  return current;
}
