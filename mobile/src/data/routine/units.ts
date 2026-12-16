/**
 * Resolves a RoutineItem to its display metadata and computes completion.
 *
 * For readings, prefer the first recorded finish today. For legacy saves the
 * reader's persisted progress shows the user reached the last verse-page of the
 * unit *today*, or — for japam — when today's round count meets the target.
 * A separate manual fallback lives in RoutineContext.
 */
import { library, type LibraryEntry } from '@/data/texts';
import { findJapamMantra } from '@/data/japam';
import { getVidhiById } from '@/data/vidhi';
import { getVersePoolLastPositions, type VersePoolLastPositions } from '@/data/versePool';
import type { ReadingProgress } from '@/contexts/ReadingProgressContext';
import type { RoutineItem } from './types';

export type RoutineItemDisplay = {
  titleHi: string;
  titleEn: string;
  /** Short bilingual descriptor of the unit, e.g. "अध्याय 1" / "Chapter 1". */
  subHi: string;
  subEn: string;
  entry?: LibraryEntry;
};

let counts: Map<string, number | undefined> | undefined;
let cache: Record<string, VersePoolLastPositions> | null = null;

/** Build completion boundaries from manifests without loading reader payloads. */
function lastPositionsBySource(): Record<string, VersePoolLastPositions> {
  if (cache) return cache;
  cache = getVersePoolLastPositions();
  return cache;
}

export function resolveRoutineItem(item: RoutineItem): RoutineItemDisplay {
  if (item.kind === 'vidhi') {
    const vidhi = getVidhiById(item.sourceId);
    return {
      titleHi: vidhi?.titleHi ?? item.sourceId,
      titleEn: vidhi?.titleEn ?? item.sourceId,
      subHi: 'पूजा विधि',
      subEn: 'Puja vidhi',
    };
  }
  if (item.kind === 'japam') {
    const m = findJapamMantra(item.sourceId);
    const target = item.targetRounds ?? 1;
    return {
      titleHi: m?.nameHi ?? item.sourceId,
      titleEn: m?.nameEn ?? item.sourceId,
      subHi: `${target} माला`,
      subEn: `${target} mala`,
    };
  }
  const entry = library.find((e) => e.id === item.sourceId);
  const titleHi = entry?.nameHi ?? item.sourceId;
  const titleEn = entry?.nameEn ?? item.sourceId;
  if (item.kind === 'chapter' && item.chapter != null) {
    return {
      titleHi,
      titleEn,
      subHi: `अध्याय ${item.chapter}`,
      subEn: `Chapter ${item.chapter}`,
      entry,
    };
  }
  return { titleHi, titleEn, subHi: 'पूरा पाठ', subEn: 'Whole text', entry };
}

export type CompletionCtx = {
  getProgress: (sourceId: string) => ReadingProgress | undefined;
  getChapterProgress?: (sourceId: string, chapter?: number) => ReadingProgress | undefined;
  completedReadings?: Record<string, number>;
  /** Today's completed japa rounds for a mantra (from UserActivity day totals). */
  japaRoundsToday: (mantraId: string) => number;
  /** 'YYYY-MM-DD' for today, to scope reading completion to the current day. */
  todayKey: string;
  /** Maps an epoch-ms timestamp to a 'YYYY-MM-DD' key. */
  toDateKey: (d: Date) => string;
};

/** Whether the item counts as completed today via genuine reading / japa. */
export function isItemAutoComplete(item: RoutineItem, ctx: CompletionCtx): boolean {
  if (item.kind === 'vidhi') {
    // Vidhi conduct state lives in AsyncStorage (checklistStore), outside the
    // synchronous reading-progress/activity contexts — manual mark only.
    return false;
  }
  if (item.kind === 'japam') {
    return ctx.japaRoundsToday(item.sourceId) >= (item.targetRounds ?? 1);
  }
  return readingDoneAt(item, ctx) !== undefined;
}

const unitKey = (source: string, chapter?: number) =>
  chapter == null ? 'section:' + source : 'chapter:' + source + ':' + chapter;

// A final chapter may finish both that chapter and the whole work. The two
// claims are distinct, and neither depends on the next page the user visits.
export function completedReadingKeys(p: ReadingProgress): string[] {
  const pos = lastPositionsBySource()[p.sourceId];
  if (!pos) {
    counts ??= new Map(library.map(e => [e.id, e.verseCount]));
    const count = counts.get(p.sourceId);
    return count && p.verseIndex + 1 >= count ? [unitKey(p.sourceId)] : [];
  }
  const chapter = p.chapter ?? 1;
  const last = pos.chapters[chapter];
  if (last == null || p.verseIndex < last) return [];
  const keys = p.chapter == null ? [] : [unitKey(p.sourceId, chapter)];
  if (chapter === pos.lastChapter) keys.push(unitKey(p.sourceId));
  return keys;
}

export function readingDoneAt(item: RoutineItem, ctx: CompletionCtx): number | undefined {
  if (item.kind !== 'section' && item.kind !== 'chapter') return;
  const chapter = item.kind === 'chapter' ? item.chapter : undefined;
  const key = unitKey(item.sourceId, chapter);
  const recorded = ctx.completedReadings?.[key];
  if (recorded != null && Number.isFinite(recorded)) return recorded;
  // Older installations only have bookmarks. Look up the exact chapter
  // before falling back to the latest position for a linear or pooled text.
  const final = chapter ?? lastPositionsBySource()[item.sourceId]?.lastChapter;
  const p = ctx.getChapterProgress?.(item.sourceId, final) ?? ctx.getProgress(item.sourceId);
  if (p && ctx.toDateKey(new Date(p.updatedAt)) === ctx.todayKey &&
      completedReadingKeys(p).includes(key)) return p.updatedAt;
}

/** Test seam: reset the memoised position cache. */
export function __resetUnitsCache(): void {
  counts = undefined;
  cache = null;
}
