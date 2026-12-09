import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { JAPAM_BEADS_PER_ROUND } from '@/data/japam';
import {
  addSankalpJapa,
  parseJapaSankalps,
  takeJapaSankalp,
  type JapaSankalp,
  type JapaSankalpUnit,
} from '@/data/japam/sankalp';
import { useUserActivity } from '@/contexts/UserActivityContext';
import { setItemWithRetry } from '@/utils/persistWithRetry';

const STORAGE_KEY = '@vedansh/japam-counter';
/** Per-mantra japa sankalps (design.md §35.2), kept apart from the counter map so
 *  the widget's last-used ordering and the upgrader signal stay unchanged. */
export const SANKALP_STORAGE_KEY = '@vedansh/japam-sankalp';

export type JapamCounterEntry = {
  count: number;
  rounds: number;
  updatedAt: number;
};

type EntryMap = Record<string, JapamCounterEntry>;
export type RecitationMap = Record<string, { count: number; updatedAt: number }>;
const RECITATION_KEY = "@vedansh/stotram-recitations";

type SankalpMap = Record<string, JapaSankalp>;

type JapamCounterContextValue = {
  isLoading: boolean;
  entries: Readonly<EntryMap>;
  recitations: Readonly<RecitationMap>;
  countRecitation: (sourceId: string) => void;
  getEntry: (mantraId: string) => JapamCounterEntry;
  /** Adds `beads` (default 1) to the count, rolling over to new rounds at
   *  JAPAM_BEADS_PER_ROUND. Safe to call several times in one synchronous tick
   *  (each call composes on the latest value) and to add many beads at once. */
  increment: (mantraId: string, beads?: number) => JapamCounterEntry;
  /** Resets only the current bead count (not round count). */
  resetBeads: (mantraId: string) => void;
  /** Clears the entire entry — beads and rounds. A sankalp is kept. */
  clear: (mantraId: string) => void;
  sankalps: Readonly<SankalpMap>;
  getSankalp: (mantraId: string) => JapaSankalp | null;
  /** Takes a sankalp, or retargets the active one (keeping its progress). Null for an invalid amount. */
  takeSankalp: (mantraId: string, unit: JapaSankalpUnit, amount: number) => JapaSankalp | null;
  /** Sets the sankalp aside (or clears a completed one). The bead counter is untouched. */
  releaseSankalp: (mantraId: string) => void;
};

const EMPTY: JapamCounterEntry = { count: 0, rounds: 0, updatedAt: 0 };

const JapamCounterContext = createContext<JapamCounterContextValue>({
  isLoading: true,
  entries: {},
  recitations: {},
  countRecitation: () => {},
  getEntry: () => EMPTY,
  increment: () => EMPTY,
  resetBeads: () => {},
  clear: () => {},
  sankalps: {},
  getSankalp: () => null,
  takeSankalp: () => null,
  releaseSankalp: () => {},
});

export function JapamCounterProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<EntryMap>({});
  const [sankalps, setSankalps] = useState<SankalpMap>({});
  const [recitations, setRecitations] = useState<RecitationMap>({});
  const recitationRef = useRef<RecitationMap>({});
  const writeQueue = useRef(Promise.resolve());
  const [isLoading, setIsLoading] = useState(true);
  const { logJapaBead, logJapaRound } = useUserActivity();

  // Mirror of `entries` that is updated synchronously by `persist`, so that
  // several mutations in a single tick (e.g. a bead-count delta plus its round
  // rollover) each compose on the latest value instead of a stale render
  // snapshot. Kept in sync on render too, for the async-load path.
  const entriesRef = useRef<EntryMap>({});
  entriesRef.current = entries;
  const sankalpsRef = useRef<SankalpMap>({});
  sankalpsRef.current = sankalps;
  // Sankalp progress is only credited once the stored vows are known; a bead
  // arriving earlier must never be applied to an empty map and then overwritten.
  const sankalpsHydratedRef = useRef(false);
  // Per-key load-success flags. Each is set true only when ITS read resolves
  // (null/empty/corrupt all count — the bytes were read). A read REJECTION keeps
  // the flag false so a later write for that key never overwrites stored data
  // with the empty in-memory state. One flag per key avoids over-blocking when
  // only one of the three reads fails. Mirrors DaanLedgerContext `hasLoaded`.
  const countsLoadedRef = useRef(false);
  const sankalpsLoadedRef = useRef(false);
  const recitationLoadedRef = useRef(false);

  useEffect(() => {
    const counts = AsyncStorage.getItem(STORAGE_KEY)
      .then((raw) => {
        countsLoadedRef.current = true;
        if (raw) {
          try {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') setEntries(parsed as EntryMap);
          } catch {
            /* corrupted JSON — leave empty */
          }
        }
      })
      .catch(() => undefined);
    const vows = AsyncStorage.getItem(SANKALP_STORAGE_KEY)
      .then((raw) => {
        sankalpsLoadedRef.current = true;
        if (!raw) return;
        try {
          const parsed = parseJapaSankalps(JSON.parse(raw));
          sankalpsRef.current = parsed;
          setSankalps(parsed);
        } catch {
          /* corrupted JSON — no sankalps */
        }
      })
      .catch(() => undefined)
      .finally(() => {
        sankalpsHydratedRef.current = true;
      });
    const hymns = AsyncStorage.getItem(RECITATION_KEY).then(raw => {
      recitationLoadedRef.current = true;
      if (!raw) return;
      const saved: RecitationMap = {};
      for (const [id, value] of Object.entries(JSON.parse(raw) ?? {})) {
        const row = value as RecitationMap[string] | null;
        if (row && Number.isSafeInteger(row.count) && row.count > 0 && Number.isFinite(row.updatedAt)) saved[id] = row;
      }
      recitationRef.current = saved;
      setRecitations(saved);
    }).catch(() => undefined);
    Promise.all([counts, vows, hymns]).finally(() => setIsLoading(false));
  }, []);

  const countRecitation = useCallback((sourceId: string) => {
    if (isLoading) return;
    if (!recitationLoadedRef.current) return; // read failed — do not clobber stored recitation counts
    const current = recitationRef.current;
    const next = {...current, [sourceId]: {count: (current[sourceId]?.count ?? 0) + 1, updatedAt: Date.now()}};
    recitationRef.current = next;
    setRecitations(next);
    writeQueue.current = writeQueue.current.then(() => AsyncStorage.setItem(RECITATION_KEY, JSON.stringify(next))).catch(() => undefined);
  }, [isLoading]);

  const persist = useCallback((next: EntryMap) => {
    if (!countsLoadedRef.current) return; // read failed — do not clobber stored counts
    entriesRef.current = next;
    setEntries(next);
    void setItemWithRetry(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const persistSankalps = useCallback((next: SankalpMap) => {
    if (!sankalpsLoadedRef.current) return; // read failed — do not clobber stored vows
    sankalpsRef.current = next;
    setSankalps(next);
    void setItemWithRetry(SANKALP_STORAGE_KEY, JSON.stringify(next));
  }, []);

  const getEntry = useCallback(
    (mantraId: string) => entries[mantraId] ?? EMPTY,
    [entries]
  );

  const increment = useCallback(
    (mantraId: string, beads: number = 1): JapamCounterEntry => {
      // Read failed — the stored counts are unknown. Drop the tap (no persist, no
      // activity/round logging) rather than count beads that cannot be saved. The
      // UI disables the counter while isLoading, so this only triggers after a
      // genuine read rejection.
      if (!countsLoadedRef.current) return entriesRef.current[mantraId] ?? EMPTY;
      const n = beads > 0 ? Math.floor(beads) : 1;
      const current = entriesRef.current[mantraId] ?? EMPTY;
      const total = current.count + n;
      const completedRounds = Math.floor(total / JAPAM_BEADS_PER_ROUND);
      const updated: JapamCounterEntry = {
        count: total % JAPAM_BEADS_PER_ROUND,
        rounds: current.rounds + completedRounds,
        updatedAt: Date.now(),
      };
      persist({ ...entriesRef.current, [mantraId]: updated });
      const vow = sankalpsHydratedRef.current ? sankalpsRef.current[mantraId] : undefined;
      if (vow && vow.completedAt === undefined) {
        persistSankalps({ ...sankalpsRef.current, [mantraId]: addSankalpJapa(vow, n, updated.updatedAt) });
      }
      logJapaBead(mantraId, n);
      if (completedRounds > 0) logJapaRound(mantraId, completedRounds);
      return updated;
    },
    [persist, persistSankalps, logJapaBead, logJapaRound]
  );

  const resetBeads = useCallback(
    (mantraId: string) => {
      const current = entriesRef.current[mantraId];
      if (!current || current.count === 0) return;
      persist({
        ...entriesRef.current,
        [mantraId]: { ...current, count: 0, updatedAt: Date.now() },
      });
    },
    [persist]
  );

  const clear = useCallback(
    (mantraId: string) => {
      if (!(mantraId in entriesRef.current)) return;
      const next = { ...entriesRef.current };
      delete next[mantraId];
      persist(next);
    },
    [persist]
  );

  const getSankalp = useCallback(
    (mantraId: string) => sankalps[mantraId] ?? null,
    [sankalps]
  );

  const takeSankalp = useCallback(
    (mantraId: string, unit: JapaSankalpUnit, amount: number): JapaSankalp | null => {
      // `sankalpsHydratedRef` is set even on a read rejection (it only gates
      // progress crediting), so also require a successful vows read before
      // reporting a vow as taken — else persistSankalps silently drops it.
      if (!sankalpsHydratedRef.current || !sankalpsLoadedRef.current) return null;
      const next = takeJapaSankalp(sankalpsRef.current[mantraId], unit, amount, Date.now());
      if (next) persistSankalps({ ...sankalpsRef.current, [mantraId]: next });
      return next;
    },
    [persistSankalps]
  );

  const releaseSankalp = useCallback(
    (mantraId: string) => {
      if (!(mantraId in sankalpsRef.current)) return;
      const next = { ...sankalpsRef.current };
      delete next[mantraId];
      persistSankalps(next);
    },
    [persistSankalps]
  );

  return (
    <JapamCounterContext.Provider
      value={{
        isLoading,
        entries,
        recitations,
        countRecitation,
        getEntry,
        increment,
        resetBeads,
        clear,
        sankalps,
        getSankalp,
        takeSankalp,
        releaseSankalp,
      }}
    >
      {children}
    </JapamCounterContext.Provider>
  );
}

export function useJapamCounter() {
  return useContext(JapamCounterContext);
}
