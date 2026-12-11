import type { LibraryEntry } from '@/data/texts';
import type { ReadingProgress } from '@/contexts/ReadingProgressContext';
import { getCoverageShape } from '@/data/readCoverage';
import { navigateToEntryStart, navigateToProgress } from '@/navigation/entryRoutes';
import { formatLocation } from '@/utils/formatLocation';
import { useReadCoverage } from '@/utils/readCoverageStore';

type Nav = Parameters<typeof navigateToProgress>[0];

/** The optional ResumeReadingSheet props this hook fills in. */
export type ResumeSheetCoverage = {
  coverageHi?: string;
  coverageEn?: string;
  coverageMr?: string;
  coveragePct?: number;
  nextUnreadHi?: string;
  nextUnreadEn?: string;
  nextUnreadMr?: string;
  onNextUnread?: () => void;
  onAllChapters?: () => void;
  /** Set only when the saved place is the end of the text: start again from its first page. */
  onReadAgain?: () => void;
};

/**
 * True when the saved place is the last page of the text's last subsection —
 * "Resume" would only reopen the final verse, so the sheet leads with reading
 * again instead (design.md §40). Unknown or uncountable sources are never
 * finished.
 */
export function isFinishedPosition(progress: ReadingProgress): boolean {
  const shape = getCoverageShape(progress.sourceId);
  const last = shape?.[shape.length - 1];
  if (!last || last.verseCount <= 1) return false;
  if (progress.chapter != null && progress.chapter !== last.chapter) return false;
  return progress.verseIndex >= last.verseCount - 1;
}

/**
 * The read-coverage additions to ResumeReadingSheet (design.md §84), shared by
 * every listing that opens the sheet: how much of the resumed subsection and
 * of the whole text is read, a jump to the first unread verse, and a way into
 * the subsection list. `close` runs before any navigation (mark seen + hide).
 */
export function useResumeSheetCoverage(
  entry: LibraryEntry | null,
  progress: ReadingProgress | undefined,
  navigation: Nav,
  close: () => void
): ResumeSheetCoverage {
  const { getSourceCoverage, getChapterCoverage, firstUnread } = useReadCoverage();
  if (!entry || !progress) return {};
  // A finished text starts again from page 1 of its first subsection. Nothing
  // is cleared: the reader saves the new place itself once it opens, and the
  // other subsections keep theirs (routine/sankalp completion reads them).
  const onReadAgain = isFinishedPosition(progress)
    ? () => {
        close();
        const first = getCoverageShape(progress.sourceId)?.[0];
        const opened =
          progress.chapter != null && first != null &&
          navigateToProgress(navigation, { ...progress, chapter: first.chapter, verseIndex: 0 });
        if (!opened) navigateToEntryStart(navigation, entry);
      }
    : undefined;
  const source = getSourceCoverage(entry.id);
  if (!source) return { onReadAgain };

  const onAllChapters = source.hasChapters
    ? () => {
        close();
        navigateToEntryStart(navigation, entry);
      }
    : undefined;
  if (source.read === 0 && source.paath === 0) return { onAllChapters, onReadAgain };

  const paathHi = source.paath > 0 ? ` · ${source.paath} पाठ` : '';
  const paathEn = source.paath > 0 ? ` · ${source.paath} ${source.paath === 1 ? 'reading' : 'readings'}` : '';
  const chapter = source.hasChapters ? getChapterCoverage(entry.id, progress.chapter) : null;
  const coverage = chapter
    ? {
        coverageHi: `इस भाग में ${chapter.read} / ${chapter.total} पठित · कुल ${source.pct}%${paathHi}`,
        coverageEn: `${chapter.read} / ${chapter.total} read here · ${source.pct}% overall${paathEn}`,
        coverageMr: `या भागात ${chapter.read} / ${chapter.total} वाचलेले · एकूण ${source.pct}%${paathHi}`,
        coveragePct: (chapter.read / chapter.total) * 100,
      }
    : {
        coverageHi: `${source.read} / ${source.total} पठित${paathHi}`,
        coverageEn: `${source.read} / ${source.total} read${paathEn}`,
        coverageMr: `${source.read} / ${source.total} वाचलेले${paathHi}`,
        coveragePct: source.pct,
      };

  // Offer the jump only when it goes somewhere Resume does not.
  const unread = source.read > 0 ? firstUnread(entry.id, progress.chapter) : null;
  const target: ReadingProgress | null = unread
    ? {
        sourceId: progress.sourceId,
        chapter: progress.chapter != null ? unread.chapter : undefined,
        verseIndex: unread.verseIndex,
        updatedAt: Date.now(),
      }
    : null;
  const sameAsResume =
    !target || ((target.chapter ?? 1) === (progress.chapter ?? 1) && target.verseIndex === progress.verseIndex);
  const next =
    target && !sameAsResume
      ? (() => {
          const where = formatLocation(target);
          return {
            nextUnreadHi: where.hi,
            nextUnreadEn: where.en,
            nextUnreadMr: where.mr,
            onNextUnread: () => {
              close();
              navigateToProgress(navigation, target);
            },
          };
        })()
      : {};

  return { ...coverage, ...next, onAllChapters, onReadAgain };
}
