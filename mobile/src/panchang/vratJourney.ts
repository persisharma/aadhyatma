import type { ObservanceRule } from './types';

// These dates are calendar labels, never timestamps. DST cannot change the step.
export function stageFor(rule: Pick<ObservanceRule, 'dayRule' | 'category'>, date: Date, today: Date) {
  if (rule.dayRule !== 'ekadashi' || rule.category !== 'vrat') return;
  const day = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const diff = (day(today) - day(date)) / 86400000;
  return diff === -1 ? 'prepare' : diff === 0 ? 'vrat' : diff === 1 ? 'parana' : undefined;
}
export function adjacent(date: Date, by: number) {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + by);
}
