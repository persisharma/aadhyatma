/**
 * "Next date" for a पितृ स्मरण rule that has NOT been saved yet (W24).
 *
 * The edit screen takes month / paksha / tithi chips in the purnimant
 * convention. Showing the date the engine will actually observe, before Save, is
 * what lets a family catch a month entered in the other reckoning.
 *
 * Rules of the road (the Pitru surfaces learned them the expensive way — see
 * `usePitruSmaranSolves.ts`):
 *  • never solve during render: an annual scan is hundreds of ms on a phone;
 *  • the solve is the EXISTING bounded scan (`nextObservanceForEntrySteps`,
 *    capped at `MAX_SCAN_DAYS`), run cooperatively through `runInBackground`;
 *  • chips change quickly, so the solve waits out a short debounce and every
 *    superseded or unmounted request is cancelled before it can publish;
 *  • a warm answer already in the shared occurrence memory paints at once;
 *  • nothing is recorded: a previewed-but-unsaved tithi must not reach the
 *    persisted solve cache, so this reads `knownOccurrences` and never writes.
 */
import { useEffect, useRef, useState } from 'react';

import { runInBackground } from './backgroundWork';
import { isValidTithiRule, nextObservanceForEntrySteps } from './pitruSmaran';
import { knownOccurrences, smaranRuleKey, type SmaranRule } from './pitruSmaranSolves';
import { startOfLocalDay } from './pitruSmaranDisplay';

export type SmaranRulePreview =
  | { status: 'idle' }
  | { status: 'pending' }
  | { status: 'ready'; date: Date }
  | { status: 'unavailable' };

export const SMARAN_PREVIEW_DEBOUNCE_MS = 250;

export function useSmaranRulePreview(rule: SmaranRule | null): SmaranRulePreview {
  const valid = rule !== null && (rule === 'sarvapitri' || isValidTithiRule(rule));
  const ruleKey = valid ? smaranRuleKey(rule) : null;
  const ruleRef = useRef(rule);
  ruleRef.current = rule;
  const [solved, setSolved] = useState<{ key: string; date: Date | null } | null>(null);

  useEffect(() => {
    const current = ruleRef.current;
    if (!ruleKey || current === null) return undefined;
    let cancelled = false;
    const today = startOfLocalDay(new Date());
    const known = knownOccurrences(current, today, 1);
    if (known) {
      setSolved({ key: ruleKey, date: known[0] });
      return undefined;
    }
    const timer = setTimeout(() => {
      runInBackground(nextObservanceForEntrySteps({ tithiRule: current }, today), () => cancelled, 'foreground')
        .then((date) => {
          if (!cancelled) setSolved({ key: ruleKey, date: date ?? null });
        })
        .catch(() => {
          if (!cancelled) setSolved({ key: ruleKey, date: null });
        });
    }, SMARAN_PREVIEW_DEBOUNCE_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [ruleKey]);

  if (!ruleKey) return { status: 'idle' };
  if (!solved || solved.key !== ruleKey) return { status: 'pending' };
  return solved.date ? { status: 'ready', date: solved.date } : { status: 'unavailable' };
}
