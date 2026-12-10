/**
 * The UI's door to जिज्ञासा. Loads the engine through a dynamic `import()` so
 * nothing under `src/ask/` (registries, panchang engine) reaches the launch
 * graph — PRD-41 §13.7 — and warms the lexicon the moment the search surface
 * mounts, so the first keystroke is free.
 *
 * Context is assembled here from the same hooks every daily surface already
 * uses: the Panchang location, the calendar system, the reading language, and
 * the active sankalps (for `sadhana.progress`).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import { usePanchangLocation } from '@/contexts/PanchangLocationContext';
import { usePanchangCalendarSystem } from '@/panchang/usePanchang';
import { useGitaLanguage } from '@/data/gita/language';
import { useSadhanaToday } from '@/data/sadhana/useSadhanaToday';
import { activePerson, birthProfileToInput, hasBirthTime } from '@/panchang/birthProfiles';
import { getRosterSnapshot, loadRoster, subscribeRoster, type RosterState } from '@/panchang/birthProfileStore';
import { useHomeRoster } from '@/vastu/homeRecordStore';
import type { AskEngine } from './engine';
import type { AskContext, AskResolution, Localized, SadhanaSummary, VastuHomeSummary } from './types';

export type UseAskResult = {
  /** False until the engine module has loaded (one dynamic import, once). */
  ready: boolean;
  /** Resolve a question now, or null while the engine is still loading. */
  ask: (question: string) => AskResolution | null;
  /** Cheap syntactic check — safe to call before `ready`. */
  looksLikeQuestion: (question: string) => boolean;
  /** Example questions for chips / the rotating placeholder. */
  examples: readonly Localized[];
};

let enginePromise: Promise<AskEngine> | null = null;
function loadEngine(): Promise<AskEngine> {
  if (!enginePromise) {
    enginePromise = import('./engine').then((m) => {
      m.warmAsk();
      return m.engine;
    });
  }
  return enginePromise;
}

/** Test seam: forget the cached engine module. */
export function __resetAskEngineForTests(): void {
  enginePromise = null;
}

/** Conservative fallback while the engine has not loaded: a trailing "?" only. */
function cheapLooksLikeQuestion(q: string): boolean {
  return q.trim().endsWith('?');
}

/**
 * The AskContext every ask surface shares — location, calendar system, reading
 * language, active sankalps — as a builder so `now` is read at ask time.
 */
export function useAskContextBuilder(): (seed?: AskContext['seed']) => AskContext {
  const { location } = usePanchangLocation();
  const [calendarSystem] = usePanchangCalendarSystem();
  const { lang } = useGitaLanguage();
  const sadhanaCards = useSadhanaToday();
  // The active person's birth INPUT for prashna.purpose (PRD-43). Read from
  // the roster store directly, NOT through `useKundali`: that hook computes
  // the chart and would pull `kundali.ts` → astronomy-engine onto Home's
  // launch path via this hook (the launchGraph budget test caught it). The
  // lazily-loaded intent computes the chart itself.
  const [birthRoster, setBirthRoster] = useState<RosterState>(() => getRosterSnapshot());
  useEffect(() => {
    const unsubscribe = subscribeRoster(setBirthRoster);
    void loadRoster().then(setBirthRoster);
    return unsubscribe;
  }, []);
  const active = birthRoster.error ? null : activePerson(birthRoster.roster);
  const kundali = useMemo(() => {
    // W22: a person saved without a birth time has no chart input to offer.
    if (!active || !hasBirthTime(active)) return null;
    try {
      return { input: birthProfileToInput(active), name: active.name || null };
    } catch {
      return null; // an invalid stored profile is a guest to the ask engine
    }
  }, [active]);

  const sadhana = useMemo<SadhanaSummary[]>(
    () =>
      sadhanaCards.map((c) => {
        const s = c.status;
        const total = s.totalDays;
        const dayIndex =
          s.kind === 'active' || s.kind === 'done-today' ? s.dayIndex : s.kind === 'waiting' ? Math.min(s.doneCount + 1, total) : total;
        return {
          programId: c.program.id,
          titleHi: c.program.titleHi,
          titleEn: c.program.titleEn,
          dayIndex,
          total,
          doneToday: s.kind === 'done-today' || c.allItemsDoneToday,
        };
      }),
    [sadhanaCards]
  );

  // The LIVING home only — the one sanctioned roster read outside the vastu
  // screens (US-18); considering homes never enter the ask context.
  const { roster } = useHomeRoster();
  const vastuHome = useMemo<VastuHomeSummary | null>(() => {
    const living = roster.livingId ? roster.homes.find((h) => h.id === roster.livingId) : undefined;
    if (!living) return null;
    return {
      homeId: living.id,
      label: living.label,
      facing: living.facing,
      rooms: living.rooms.map((room) => ({ roomId: room.roomId, ordinal: room.ordinal, zone: room.zone })),
    };
  }, [roster]);

  return useCallback(
    (seed?: AskContext['seed']): AskContext => ({
      now: new Date(),
      location,
      calendarSystem,
      lang,
      sadhana,
      vastuHome,
      kundali,
      ...(seed ? { seed } : {}),
    }),
    [location, calendarSystem, lang, sadhana, vastuHome, kundali]
  );
}

export function useAsk(seed?: AskContext['seed']): UseAskResult {
  const [engine, setEngine] = useState<AskEngine | null>(null);
  const buildContext = useAskContextBuilder();

  useEffect(() => {
    let cancelled = false;
    loadEngine().then((e) => {
      if (!cancelled) setEngine(e);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  const seedType = seed?.type;
  const seedId = seed?.id;

  const ask = useCallback(
    (question: string): AskResolution | null => {
      if (!engine) return null;
      return engine.askQuestion(question, buildContext(seedType && seedId ? { type: seedType, id: seedId } : undefined));
    },
    [engine, buildContext, seedType, seedId]
  );

  const examples = useMemo(() => (engine ? engine.askExamples() : []), [engine]);

  return {
    ready: engine != null,
    ask,
    looksLikeQuestion: engine ? engine.looksLikeQuestion : cheapLooksLikeQuestion,
    examples,
  };
}
