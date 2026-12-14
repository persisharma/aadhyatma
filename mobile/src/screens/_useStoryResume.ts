import { useCallback, useEffect, useRef, useState } from 'react';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { savedStoryPage } from '@/data/storyProgress';

/**
 * "Remember my place" for the illustrated story readers (design.md §76.1).
 *
 * - **Saving.** Once the visit's resume question is settled, every page the
 *   reader moves to is saved under `sourceId` in the shared reading-progress
 *   map. Nothing is written before the map has been read (the context drops
 *   writes while loading or after a failed read), and nothing is written just
 *   for opening a story — only for turning a page.
 * - **Resuming.** When a story opens at its start and a page further in is
 *   saved, the hook raises `ask` so the screen can show `ResumeReadingSheet`:
 *   Resume jumps there, Start over clears the saved page, dismissing leaves
 *   both alone. A story opened on an explicit page (`skip`), one already
 *   finished, one the reader has started paging, or one whose saved page no
 *   longer exists is never asked about.
 *
 * `openKey` identifies the visit (the route's own params). `sourceId`, `index`
 * and `pageCount` describe the unit on screen now, which for the comic changes
 * as the reader swipes from one episode into the next.
 */
export function useStoryResume({ openKey, sourceId, index, pageCount, skip = false, onResume }: {
  openKey: string;
  sourceId: string | undefined;
  /** 0-based page within the unit `sourceId` names. */
  index: number;
  pageCount: number;
  /** The visit asked for a specific page (deep link, shared card). */
  skip?: boolean;
  /** Move the reader to this 0-based page of the unit. */
  onResume: (page: number) => void;
}) {
  const { getChapterProgress, setProgress, clearChapterProgress, isLoading } = useReadingProgress();
  const [phase, setPhase] = useState<'pending' | 'asking' | 'settled'>('pending');
  const [askPage, setAskPage] = useState<number | null>(null);
  const visit = useRef({ key: openKey, sourceId, index, moved: false });
  const askedSource = useRef<string | undefined>(undefined);

  // A route re-targeted in place is a new visit.
  useEffect(() => {
    if (visit.current.key === openKey) return;
    visit.current = { key: openKey, sourceId, index, moved: false };
    setAskPage(null);
    setPhase('pending');
  }, [openKey, sourceId, index]);

  useEffect(() => {
    const v = visit.current;
    if (v.key === openKey && (v.sourceId !== sourceId || v.index !== index)) v.moved = true;
  }, [openKey, sourceId, index]);

  // Decide once per visit, after the saved map has been read.
  useEffect(() => {
    if (phase !== 'pending' || isLoading || !sourceId || pageCount <= 0 || visit.current.key !== openKey) return;
    const saved = savedStoryPage(getChapterProgress(sourceId), pageCount);
    const resumable = !skip && !visit.current.moved && saved !== undefined
      && saved > 0 && saved < pageCount - 1 && saved !== index;
    if (resumable) {
      askedSource.current = sourceId;
      setAskPage(saved);
      setPhase('asking');
    } else {
      setPhase('settled');
    }
  }, [phase, isLoading, sourceId, pageCount, openKey, skip, index, getChapterProgress]);

  // Save the page the reader turned to. `setProgress` is a no-op for the same
  // page on the same day, so a re-render never rewrites storage.
  useEffect(() => {
    if (phase !== 'settled' || isLoading || !sourceId || !visit.current.moved) return;
    if (!Number.isInteger(index) || index < 0 || index >= pageCount) return;
    setProgress({ sourceId, verseIndex: index, updatedAt: Date.now() }, { log: false });
  }, [phase, isLoading, sourceId, index, pageCount, setProgress]);

  const resume = useCallback(() => {
    const page = askPage;
    setAskPage(null);
    setPhase('settled');
    if (page !== null) onResume(page);
  }, [askPage, onResume]);
  const startOver = useCallback(() => {
    if (askedSource.current) clearChapterProgress(askedSource.current);
    setAskPage(null);
    setPhase('settled');
  }, [clearChapterProgress]);
  const dismiss = useCallback(() => {
    setAskPage(null);
    setPhase('settled');
  }, []);

  return {
    /** The saved 0-based page to offer, while the question is open. */
    ask: phase === 'asking' ? askPage : null,
    resume,
    startOver,
    dismiss,
  };
}
