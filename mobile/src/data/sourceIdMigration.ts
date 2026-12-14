import { aartiIdByIndex } from './aarti/ids';

/**
 * Normalize a stored sourceId to its canonical form.
 *
 * Legacy bookmarks/progress saved aartis as `aarti-N` (where N is the index).
 * The canonical form is the aarti's library id (e.g. `om-jai-jagdish`).
 *
 * Returns the input unchanged if it does not match a legacy pattern.
 */
export function canonicalSourceId(raw: string): string {
  const aartiMatch = /^aarti-(\d+)$/.exec(raw);
  if (aartiMatch) {
    const idx = Number(aartiMatch[1]);
    if (Number.isInteger(idx) && idx >= 0 && idx < aartiIdByIndex.length) {
      return aartiIdByIndex[idx];
    }
  }
  return raw;
}

/**
 * Normalize a legacy bookmark id to its canonical form. Aarti bookmarks were
 * stored as `aarti:<index>:<verse>`; the canonical form mirrors the new write
 * path used by `AartiReaderScreen` — `<canonicalSourceId>:<verse>`.
 *
 * Without this, a migrated bookmark's `sourceId` would point at the right
 * aarti but its `id` would still match the legacy `aarti:N:M` pattern, so
 * `isBookmarked('<canonical>:M')` from the new reader returns false and the
 * verse appears unbookmarked.
 */
export function canonicalBookmarkId(rawId: string, canonicalSource: string): string {
  const aartiMatch = /^aarti:(\d+):(\d+)$/.exec(rawId);
  if (aartiMatch) {
    return `${canonicalSource}:${aartiMatch[2]}`;
  }
  return rawId;
}

// The old excerpt jumped from Guru Vandana to “सिय राममय सब जग जानी”.
// Its first 18 pages keep their positions. Page 19 is now in canonical order
// in the next part. The old address is out of range, so this is idempotent.
export const manasLegacyLastPage = { chapter: 2, verseIndex: 44 } as const;
export function migrateManasPosition<T extends { sourceId: string; chapter?: number; verseIndex: number }>(item: T): T {
  return item.sourceId === 'ramcharitmanas' && (item.chapter ?? 1) === 1 && item.verseIndex === 18
    ? { ...item, ...manasLegacyLastPage } : item;
}
