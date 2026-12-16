import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, type FlatList } from 'react-native';
import * as Speech from 'expo-speech';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { useGitaLanguage, type Lang, type ReadingOptions } from '@/data/gita/language';
import { useReadAloud, type ReadAloudSession } from '@/contexts/ReadAloudContext';
import { useReadAloudPrefs } from '@/contexts/ReadAloudPrefsContext';
import { useVoiceRecovery } from '@/readAloud/useVoiceRecovery';
import { readerScript } from '@/readAloud/readerScript';

/**
 * Wires a reader's paged FlatList to the read-aloud controller.
 *
 * Reader screens are near-identical copies of one paging pattern, so this hook exists
 * to keep the wiring out of them: they pass the state they already have and render the
 * returned control in `ReaderHeader`'s `right` slot. RULEBOOK §3 — never call
 * `Speech.speak` from a screen.
 */

/** Utterances never exceed this, well under Android's ~4000-char `speak()` throw. */
const MAX_UTTERANCE_CHARS = 1000;
/** A flick across several pages should start one session, not one per page. */
const SWIPE_DEBOUNCE_MS = 250;
/**
 * `onScrollToIndexFailed` is a no-op in every reader, so a failed auto-advance would
 * leave the controller speaking a page the user cannot see. If `currentIndex` has not
 * caught up by now, end the session instead.
 */
const SCROLL_SETTLE_MS = 600;
/**
 * How long after a reader mounts before it asks for the voice probe, so the probe's
 * native work never overlaps the screen's own mount and push transition. A plain,
 * cleared timer, not `InteractionManager`: native-stack transitions are not JS
 * interactions, and an InteractionManager immediate scheduled under Jest fake timers
 * outlived `useRealTimers()` and hung the CI reader shard.
 */
export const VOICE_PROBE_DELAY_MS = 500;

export type ReadAloudControl = {
  /**
   * Whether to render the control at all. False without a provider (the lenient
   * default) and false under a screen reader — TalkBack/VoiceOver already read each
   * page's `accessibilityLabel`, and two voices at once is a defect, not a feature.
   * Note this stays TRUE when no voice is installed: the control renders muted so
   * the user can find out why, rather than silently vanishing.
   */
  visible: boolean;
  /** True when the probe found no usable voice; the control shows a muted state. */
  unavailable: boolean;
  isSpeaking: boolean;
  isPaused: boolean;
  /** Play / pause / resume, depending on current state. */
  toggle: () => void;
  stop: () => void;
};

/** The paging state every reader already has — shared by read-aloud and auto-slide. */
export type ReaderPagerArgs<T> = {
  sourceId: string;
  contentLanguage?: Lang;
  reading?: ReadingOptions;
  /** FlatList data, sentinels included. */
  data: readonly T[];
  /** List-index offset for a prepended prev-chapter card: the reader's own `offset`. */
  offset: number;
  /** Number of real verses (list length minus any transition cards). */
  verseCount: number;
  /** Current page in verse-space. */
  currentIndex: number;
  listRef: React.RefObject<FlatList<T> | null>;
};

export function useReaderReadAloud<T>(args: ReaderPagerArgs<T>): ReadAloudControl {
  const { sourceId, data, offset, verseCount, currentIndex, listRef } = args;
  const { lang: interfaceLanguage } = useGitaLanguage();
  const speechTarget = args.contentLanguage ?? args.reading?.script;
  const lang = speechTarget ?? interfaceLanguage;
  const { prefs } = useReadAloudPrefs();
  const readAloud = useReadAloud();

  const maxChars = useMemo(
    () => Math.min(Speech.maxSpeechInputLength || MAX_UTTERANCE_CHARS, MAX_UTTERANCE_CHARS),
    []
  );

  // Everything the session closure reads is mirrored, so the session object stays
  // stable while the reader re-renders on every page change.
  const dataRef = useRef(data);
  dataRef.current = data;
  const offsetRef = useRef(offset);
  offsetRef.current = offset;
  const verseCountRef = useRef(verseCount);
  verseCountRef.current = verseCount;
  const langRef = useRef(lang);
  langRef.current = lang;
  const prefsRef = useRef(prefs);
  prefsRef.current = prefs;

  /** Page the controller asked for, cleared once `currentIndex` arrives there. */
  const pendingAutoPageRef = useRef<number | null>(null);
  const settleTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const swipeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // A screen reader is already speaking the page; suppress our control entirely.
  const [screenReaderOn, setScreenReaderOn] = useState(false);
  useEffect(() => {
    let cancelled = false;
    AccessibilityInfo.isScreenReaderEnabled()
      .then((on) => {
        if (!cancelled) setScreenReaderOn(on);
      })
      .catch(() => undefined);
    const sub = AccessibilityInfo.addEventListener('screenReaderChanged', (on) =>
      setScreenReaderOn(Boolean(on))
    );
    return () => {
      cancelled = true;
      sub.remove();
    };
  }, []);

  // Probe installed voices when a read-aloud reader opens, never at app start (the
  // provider explains why). Deferred past the screen transition so the probe's
  // native work does not overlap the reader's own mount. A no-op once any reader
  // or the voice sheet has probed.
  const { ensureVoices } = readAloud;
  useEffect(() => {
    const timer = setTimeout(() => ensureVoices(lang), VOICE_PROBE_DELAY_MS);
    return () => clearTimeout(timer);
  }, [ensureVoices, lang]);

  const isActive = readAloud.activeSourceId === sourceId;
  const isSpeaking = isActive && readAloud.status === 'speaking';
  const isPaused = isActive && readAloud.status === 'paused';

  // Hold the screen awake only while this reader's speech is actually playing.
  // The controller stops speech when the app leaves the foreground, so a display
  // timeout mid-recitation would otherwise cut it off (design.md §56). `isSpeaking`
  // falls on pause, stop, the end of the text, a failed utterance and background,
  // and the cleanup also runs on unmount — each releases the tag. Same per-owner
  // tag pattern as `_useAutoSlide`; the tag is distinct, so a hand-over between
  // the two hands-free modes never releases the other's hold.
  useEffect(() => {
    if (!isSpeaking) return undefined;
    const tag = `read-aloud-${sourceId}`;
    try {
      activateKeepAwakeAsync(tag).catch(() => undefined);
    } catch {
      // Keep-awake is a comfort, never a reason for speech to fail.
    }
    return () => {
      try {
        deactivateKeepAwake(tag).catch(() => undefined);
      } catch {
        // See above.
      }
    };
  }, [isSpeaking, sourceId]);

  const clearTimers = useCallback(() => {
    if (settleTimerRef.current) {
      clearTimeout(settleTimerRef.current);
      settleTimerRef.current = null;
    }
    if (swipeTimerRef.current) {
      clearTimeout(swipeTimerRef.current);
      swipeTimerRef.current = null;
    }
  }, []);

  const stopRef = useRef(readAloud.stop);
  stopRef.current = readAloud.stop;
  const activeSourceRef = useRef(readAloud.activeSourceId);
  activeSourceRef.current = readAloud.activeSourceId;

  const session = useMemo<ReadAloudSession>(
    () => ({
      sourceId,
      speechTarget,
      totalPages: verseCountRef.current,
      chunksFor: (pageIndex: number) => {
        const item = dataRef.current[pageIndex + offsetRef.current];
        return readerScript(item, langRef.current, {
          readMeaning: prefsRef.current.readMeaning,
          readCommentary: prefsRef.current.readCommentary,
          maxChars,
        }, args.reading);
      },
      scrollToPage: (pageIndex: number) => {
        pendingAutoPageRef.current = pageIndex;
        listRef.current?.scrollToIndex({
          index: pageIndex + offsetRef.current,
          animated: true,
        });
        if (settleTimerRef.current) clearTimeout(settleTimerRef.current);
        settleTimerRef.current = setTimeout(() => {
          settleTimerRef.current = null;
          // The scroll never landed (onScrollToIndexFailed is a no-op everywhere).
          if (pendingAutoPageRef.current === pageIndex) {
            pendingAutoPageRef.current = null;
            stopRef.current();
          }
        }, SCROLL_SETTLE_MS);
      },
    }),
    [sourceId, maxChars, listRef, speechTarget, args.reading]
  );

  // `totalPages` is read once when the session is built, so refresh it if the reader's
  // verse count changes (a chaptered reader replacing its chapter in place).
  session.totalPages = verseCount;

  // A manual swipe RE-TARGETS the session rather than stopping it: the user wants to
  // hear the page they just moved to. The pending-page latch is what distinguishes a
  // user swipe from the controller's own auto-advance, whose scroll also fires
  // onViewableItemsChanged/handleScroll and would otherwise look identical.
  useEffect(() => {
    if (!isSpeaking) return undefined;

    if (pendingAutoPageRef.current !== null) {
      if (pendingAutoPageRef.current === currentIndex) {
        pendingAutoPageRef.current = null;
        if (settleTimerRef.current) {
          clearTimeout(settleTimerRef.current);
          settleTimerRef.current = null;
        }
      }
      return undefined;
    }

    if (readAloud.activePage === currentIndex) return undefined;

    if (swipeTimerRef.current) clearTimeout(swipeTimerRef.current);
    swipeTimerRef.current = setTimeout(() => {
      swipeTimerRef.current = null;
      readAloud.start(session, currentIndex);
    }, SWIPE_DEBOUNCE_MS);

    return () => {
      if (swipeTimerRef.current) {
        clearTimeout(swipeTimerRef.current);
        swipeTimerRef.current = null;
      }
    };
  }, [currentIndex, isSpeaking, readAloud, session]);

  // Leaving the reader, or switching which text it shows, ends the session.
  useEffect(() => {
    return () => {
      clearTimers();
      if (activeSourceRef.current === sourceId) stopRef.current();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sourceId]);

  const toggle = useCallback(() => {
    if (isSpeaking) {
      readAloud.pause();
      return;
    }
    if (isPaused) {
      readAloud.resume();
      return;
    }
    clearTimers();
    pendingAutoPageRef.current = null;
    readAloud.start(session, currentIndex);
  }, [isSpeaking, isPaused, readAloud, session, currentIndex, clearTimers]);

  const stop = useCallback(() => {
    clearTimers();
    readAloud.stop();
  }, [readAloud, clearTimers]);

  // Surface the existing missing-voice state for the actual fallback language
  // as well, but only when this page will speak that part.
  const item = data[currentIndex + offset];
  const proseTarget = useMemo(() => {
    if (!args.reading || (!prefs.readMeaning && !prefs.readCommentary)) return;
    return readerScript(item, lang, {
      readMeaning: prefs.readMeaning, readCommentary: prefs.readCommentary, maxChars,
    }, args.reading)?.find(chunk => chunk.language && chunk.language !== lang)?.language;
  }, [item, lang, args.reading, prefs.readMeaning, prefs.readCommentary, maxChars]);
  const availability = (speechTarget && readAloud.availabilityFor?.(speechTarget)) || readAloud.availability;
  const missingProse = proseTarget && readAloud.availabilityFor?.(proseTarget) === 'unavailable';
  const unavailable = availability === 'unavailable' || Boolean(missingProse);
  useVoiceRecovery(missingProse ? proseTarget : lang, unavailable, readAloud.refreshVoices);
  const hasVoiceState = readAloud.available || availability !== 'unknown';

  return {
    visible: hasVoiceState && !screenReaderOn,
    unavailable,
    isSpeaking,
    isPaused,
    toggle,
    stop,
  };
}

export { MAX_UTTERANCE_CHARS, SWIPE_DEBOUNCE_MS, SCROLL_SETTLE_MS };
