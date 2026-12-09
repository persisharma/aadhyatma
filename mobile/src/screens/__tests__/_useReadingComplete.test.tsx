import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { readingReachedEnd, useReadingComplete } from '../_useReadingComplete';
import { subscribeRatingAsks } from '@/contexts/ratingAsk';
import type { RatingAskTrigger } from '@/data/ratingPrompt';

/**
 * The reading-complete rating moment (design.md §54, RULEBOOK §6.2): finishing a
 * reading — paging to the last content verse of a reader you opened earlier —
 * earns one rating ask. Pure decision in `readingReachedEnd`; the hook adds the
 * once-per-mount guard and the reportRatingAsk hand-off.
 */

describe('readingReachedEnd', () => {
  it('fires only once the reader has paged to the last content page', () => {
    // Opened at verse 0 of a 5-page reading; nothing until the last page.
    expect(readingReachedEnd(0, 5, 0)).toBe(false);
    expect(readingReachedEnd(3, 5, 0)).toBe(false);
    expect(readingReachedEnd(4, 5, 0)).toBe(true);
  });

  it('never fires when the reading was opened at (or past) its last page', () => {
    // Deep link / resume straight onto the last page is not "finished by reading".
    expect(readingReachedEnd(4, 5, 4)).toBe(false);
    expect(readingReachedEnd(4, 5, 5)).toBe(false);
  });

  it('has no finish moment for a single-page or empty reading', () => {
    expect(readingReachedEnd(0, 1, 0)).toBe(false);
    expect(readingReachedEnd(0, 0, 0)).toBe(false);
  });

  it('ignores transition cards, which pass a negative content index', () => {
    expect(readingReachedEnd(-1, 5, 0)).toBe(false);
  });
});

function Probe({ index, total, initial }: { index: number; total: number; initial: number }) {
  useReadingComplete(index, total, initial);
  return null;
}

describe('useReadingComplete', () => {
  let asks: RatingAskTrigger[];
  let unsub: () => void;
  beforeEach(() => {
    asks = [];
    unsub = subscribeRatingAsks((t) => asks.push(t));
  });
  afterEach(() => unsub());

  it('reports reading-complete once when the reader reaches the last page', () => {
    let tree!: TestRenderer.ReactTestRenderer;
    act(() => { tree = TestRenderer.create(<Probe index={0} total={3} initial={0} />); });
    expect(asks).toEqual([]);
    act(() => { tree.update(<Probe index={1} total={3} initial={0} />); });
    expect(asks).toEqual([]);
    act(() => { tree.update(<Probe index={2} total={3} initial={0} />); });
    expect(asks).toEqual(['reading-complete']);
    // Staying on / revisiting the last page must not ask again.
    act(() => { tree.update(<Probe index={1} total={3} initial={0} />); });
    act(() => { tree.update(<Probe index={2} total={3} initial={0} />); });
    expect(asks).toEqual(['reading-complete']);
  });

  it('does not report when the reader opened on its last page', () => {
    act(() => { TestRenderer.create(<Probe index={2} total={3} initial={2} />); });
    expect(asks).toEqual([]);
  });
});
