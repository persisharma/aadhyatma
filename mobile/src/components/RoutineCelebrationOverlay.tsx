import React, { useEffect, useRef, useState } from 'react';
import { Modal } from 'react-native';
import * as Haptics from 'expo-haptics';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import { useRoutineToday } from '@/data/routine/useRoutineToday';
import { useRoutines } from '@/contexts/RoutineContext';
import { bannerStatus } from './routineBannerView';
import { completionSignature, shouldCelebrateCompletion } from './routineCelebrationView';
import RoutineCelebration from './RoutineCelebration';
import { useRatingAsk } from '@/contexts/ratingAsk';

/**
 * App-level watcher for the routine-completion pushpa-varsha. Mounted once at the
 * navigation root so the shower plays on whatever screen the user is on the
 * moment today's routine becomes complete — whether by reading to the last page,
 * finishing the last section, or marking the final item done.
 *
 * Completion is derived live (reading progress / japa / manual marks) via
 * `useRoutineToday`, so this single watcher covers every completion path. The
 * once-per-completed-set gate lives in RoutineContext (persisted); a session ref
 * guards against a double-trigger in the render before that persist round-trips.
 *
 * The gate is held until RoutineContext finishes loading (`!isLoading`): until
 * then `celebratedSignatureToday` is null even for an already-celebrated day, so
 * firing on that transient null would replay the shower on every launch.
 */
export default function RoutineCelebrationOverlay() {
  const { lang } = useGitaLanguage();
  const { entries, doneCount, total, hasRoutine, completionLoading } = useRoutineToday();
  const { celebratedSignatureToday, markCelebrated, isLoading, listStatus, doneStatus, celebrationStatus, recoveredCelebration } = useRoutines();
  const requestRatingAsk = useRatingAsk();

  const status = bannerStatus({ hasRoutine, doneCount, total });
  const sig = completionSignature(entries.map((e) => e.key));
  const fire = shouldCelebrateCompletion(status, sig, celebratedSignatureToday, !isLoading && ![listStatus, doneStatus, celebrationStatus].includes('error'));

  const [shower, setShower] = useState<{ caption: string; sig: string } | null>(null);
  const firedSig = useRef<string | null>(null);

  // A damaged celebration record cannot tell us whether a completed set
  // already played. Establish the initial state without replaying or saving it.
  const initialCompleteSet = useRef<string | null | undefined>(undefined);
  useEffect(() => {
    if (recoveredCelebration) {
      if (isLoading || completionLoading || listStatus !== 'ready' || doneStatus !== 'ready') return;
      if (initialCompleteSet.current === undefined) initialCompleteSet.current = fire ? sig : null;
      if (fire && initialCompleteSet.current === sig) return;
      initialCompleteSet.current = null;
    }
    if (!fire || firedSig.current === sig) return;
    firedSig.current = sig;
    const caption = contentByLang(lang, 'साधना पूर्ण · आज', 'Complete for today');
    setShower({ caption, sig });
    Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success).catch(() => undefined);
    markCelebrated(sig);
  }, [fire, sig, lang, markCelebrated, recoveredCelebration, isLoading, completionLoading, listStatus, doneStatus]);

  if (!shower) return null;
  return (
    <Modal visible transparent animationType="none" presentationStyle="overFullScreen" onRequestClose={() => setShower(null)}>
      <RoutineCelebration
        key={shower.sig}
        caption={shower.caption}
        onDone={() => {
          setShower(null);
          // The best moment in the app to ask for a rating (design.md §54): today's
          // practice is done and the petals have settled. The gate decides whether
          // the card actually opens; this only reports the moment.
          requestRatingAsk('routine-complete');
        }}
      />
    </Modal>
  );
}
