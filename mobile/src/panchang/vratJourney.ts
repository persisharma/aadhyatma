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

// Keep the existing summary and detail rows. A festival never inherits
// Ekadashi's next-day Parana. Its own window/arc supplies ritual specifics.
const journeyRules = new Set([
  'chaitra-navratri-start', 'navratri-start', 'maha-shivaratri',
  'janmashtami', 'janmashtami-vaishnava', 'karwa-chauth',
  'ganesh-chaturthi', 'diwali', 'sawan-somwar-vrat', 'mangala-gauri-vrat',
]);
export function hasFestivalJourney(id: string) { return journeyRules.has(id); }
export function festivalStage(id: string, date: Date, today: Date) {
  if (!journeyRules.has(id)) return;
  const civil = (d: Date) => Date.UTC(d.getFullYear(), d.getMonth(), d.getDate());
  const elapsed = (civil(today) - civil(date)) / 86400000;
  if (elapsed === -1) return 'prepare';
  if (elapsed === 0) return 'today';
  if (elapsed === 1) return 'yesterday';
}
