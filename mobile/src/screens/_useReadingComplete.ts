import { useEffect, useRef } from 'react';
import { reportRatingAsk } from '@/contexts/ratingAsk';

/**
 * Whether paging to `verseIndex` now counts as finishing this reading: the
 * reader opened before its last content page and has since paged to it.
 *
 *  - Transition cards pass a negative content index (as useReadDwell does), so
 *    they never qualify.
 *  - A single-page or empty reading (`total <= 1`) has no "finish" moment.
 *  - A reading opened at or past its last page (deep link, resume-at-end) was
 *    not earned by reading here, so it never fires.
 */
export function readingReachedEnd(verseIndex: number, total: number, initialIndex: number): boolean {
  if (total <= 1) return false;
  if (initialIndex >= total - 1) return false;
  return verseIndex >= total - 1;
}

/**
 * Fires the `reading-complete` rating moment once when a paged reader reaches its
 * last content verse (design.md §54, RULEBOOK §6.2). Mirrors useReadDwell: every
 * paged reader calls it next to the dwell hook, passing the same effective
 * content index (transition cards are a negative index), the reading's page
 * total, and the index it opened at. Uses the no-provider `reportRatingAsk` seam
 * so no native imports reach the reader; the gate, cooldown and cap in
 * `data/ratingPrompt` decide whether the sheet actually opens.
 */
export function useReadingComplete(verseIndex: number, total: number, initialIndex: number): void {
  const fired = useRef(false);
  useEffect(() => {
    if (fired.current) return;
    if (!readingReachedEnd(verseIndex, total, initialIndex)) return;
    fired.current = true;
    reportRatingAsk('reading-complete');
  }, [verseIndex, total, initialIndex]);
}
