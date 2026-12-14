/**
 * Reading positions for the illustrated stories (design.md §76.1): Kids
 * Stories, the Ramayan comic's episodes and Vrat Kathas.
 *
 * They live in the existing reading-progress map (`@vedansh/reading-progress`)
 * under namespaced source ids, so there is no new storage key and no new
 * stored shape: one `{ sourceId, verseIndex, updatedAt }` entry per story,
 * where `verseIndex` is the 0-based page. The namespaces cannot collide with a
 * library id (none contains a colon), and they are built from stable content
 * ids — a story id, a comic id + episode id, a katha id — never a position.
 *
 * Pure: no React, no storage. Everything here is bounded by one book's episode
 * and page count.
 */
import type { ComicBook } from '@/data/comicBooks';

export const kidsStoryProgressId = (storyId: string) => `kids-story:${storyId}`;
export const comicEpisodeProgressId = (comicId: string, episodeId: string) => `comic:${comicId}:${episodeId}`;
export const kathaProgressId = (kathaId: string) => `katha:${kathaId}`;

/**
 * A saved page that can really be reopened, or `undefined`. A page from an
 * older, longer edition (beyond the story's current length), a negative or a
 * non-integer value is treated as "nothing saved" — never as an index.
 */
export function savedStoryPage(saved: { verseIndex: number } | undefined, pageCount: number): number | undefined {
  const page = saved?.verseIndex;
  if (typeof page !== 'number' || !Number.isInteger(page) || page < 0 || page >= pageCount) return undefined;
  return page;
}

/** Read fraction 0–1 for a card's progress bar, or `undefined` when nothing usable is saved. */
export function storyProgressFraction(saved: { verseIndex: number } | undefined, pageCount: number): number | undefined {
  const page = savedStoryPage(saved, pageCount);
  return page === undefined ? undefined : (page + 1) / pageCount;
}

export type ComicEpisodeSpan = { episodeId: string; start: number; count: number };

/**
 * Which reading pages belong to which episode: an episode starts on the page
 * that shows its first panel and runs to the next episode's start. Episodes
 * with no page of their own are omitted. Spans are in page order.
 */
export function comicEpisodeSpans(book: ComicBook): ComicEpisodeSpan[] {
  const pageOfPanel = new Map<string, number>();
  book.pages.forEach((page, index) => {
    for (const row of page.rows) for (const id of row) if (!pageOfPanel.has(id)) pageOfPanel.set(id, index);
  });
  const starts: { episodeId: string; start: number }[] = [];
  for (const episode of book.episodes) {
    const start = pageOfPanel.get(episode.panels[0]?.id ?? '');
    if (start !== undefined && !starts.some((s) => s.start === start)) starts.push({ episodeId: episode.id, start });
  }
  starts.sort((a, b) => a.start - b.start);
  return starts.map((s, i) => ({ ...s, count: (starts[i + 1]?.start ?? book.pages.length) - s.start }));
}

/** The episode span holding reading page `index`, or `undefined` for an empty book. */
export function comicSpanAt(spans: readonly ComicEpisodeSpan[], index: number): ComicEpisodeSpan | undefined {
  let found: ComicEpisodeSpan | undefined;
  for (const span of spans) {
    if (span.start <= index) found = span;
    else break;
  }
  return found ?? spans[0];
}
