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

/** Counts and vows are written only after both were read and decoded. A failed read
 *  or an undecodable record keeps the stored bytes and blocks every counter write
 *  until Retry reads them (design.md §35.3, the routine list's 'block' policy). */
export type JapamStorageStatus = 'loading' | 'ready' | 'error';

type ReadResult<T> = { ok: true; value: T } | { ok: false; unreadable: boolean };

async function readRecord<T>(key: string, empty: T, decode: (raw: string) => T): Promise<ReadResult<T>> {
  let raw: string | null;
  try {
    raw = await AsyncStorage.getItem(key);
  } catch {
    return { ok: false, unreadable: false };
  }
  if (raw === null) return { ok: true, value: empty };
  try {
    return { ok: true, value: decode(raw) };
  } catch {
    return { ok: false, unreadable: true };
  }
}

function isPlainMap(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === 'object' && !Array.isArray(value);
}

function decodeCounts(raw: string): EntryMap {
  const value: unknown = JSON.parse(raw);
  if (!isPlainMap(value)) throw new Error('Invalid japam counts');
  return value as EntryMap;
}

function decodeSankalps(raw: string): SankalpMap {
  const value: unknown = JSON.parse(raw);
  if (!isPlainMap(value)) throw new Error('Invalid japa sankalps');
  return parseJapaSankalps(value);
}

type JapamCounterContextValue = {
  isLoading: boolean;
  storageStatus: JapamStorageStatus;
  /** True when stored counts or vows exist but cannot be decoded. */
  storageUnreadable: boolean;
  /** Re-reads counts and vows after a failed or undecodable read. */
  retryLoad: () => void;
  entries: Readonly<EntryMap>;
  recitations: Readonly<RecitationMap>;
  countRecitation: (sourceId: string) => void;
  getEntry: (mantraId: string) => JapamCounterEntry;
  /** Adds `beads` (default 1) to the count, rolling over to new rounds at
   *  JAPAM_BEADS_PER_ROUND. Safe to call several times in one synchronous tick
   *  (each call composes on the latest value) and to add many beads at once. */
  increment: (mantraId: string, beads?: number) => JapamCounterEntry;
  /** True while the last counted bead of `mantraId` can still be taken back. Reads a ref:
   *  call it during render, it never causes one. */
  canUndoBead: (mantraId: string) => boolean;
  /** Takes back the last `increment` of `mantraId`: the counter entry, the sankalp
   *  progress it added and the activity (streak) it logged. Null when there is nothing
   *  to undo — no bead this session, or the count changed since (reset, clear, reload). */
  undoLastBead: (mantraId: string) => JapamCounterEntry | null;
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
  storageStatus: 'loading',
  storageUnreadable: false,
  retryLoad: () => {},
  entries: {},
  recitations: {},
  countRecitation: () => {},
  getEntry: () => EMPTY,
  increment: () => EMPTY,
  canUndoBead: () => false,
  undoLastBead: () => null,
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
  const [hymnsLoading, setHymnsLoading] = useState(true);
  const [storageStatus, setStorageStatus] = useState<JapamStorageStatus>('loading');
  const isLoading = hymnsLoading || storageStatus === 'loading';
  const [storageUnreadable, setStorageUnreadable] = useState(false);
  const [loadAttempt, setLoadAttempt] = useState(0);
  const { logJapaBead, logJapaRound, unlogJapa } = useUserActivity();

  // Mirror of `entries` that is updated synchronously by `persist`, so that
  // several mutations in a single tick (e.g. a bead-count delta plus its round
  // rollover) each compose on the latest value instead of a stale render
  // snapshot. Kept in sync on render too, for the async-load path.
  const entriesRef = useRef<EntryMap>({});
  entriesRef.current = entries;
  const sankalpsRef = useRef<SankalpMap>({});
  sankalpsRef.current = sankalps;
  // Counts and vows are only written once both stored records are known; a bead
  // arriving earlier must never be applied to an empty map and then overwritten.
  const writableRef = useRef(false);
  // Recitations load on their own key, independent of counts/vows. Set true only
  // when that read resolves, so a rejected read never lets countRecitation
  // overwrite the stored recitation counts with the empty map (#802 guard).
  const recitationLoadedRef = useRef(false);
  // The last counted increment, held in memory only (never stored): what it replaced and
  // what it produced. Undo applies only while the live entry is still that product.
  const lastBeadRef = useRef<{
    mantraId: string;
    hadEntry: boolean;
    before: JapamCounterEntry;
    after: JapamCounterEntry;
    vowBefore?: JapaSankalp;
    vowAfter?: JapaSankalp;
    beads: number;
    rounds: number;
    /** Whether the activity log took this bead; undo gives back only what was credited. */
    logged: boolean;
  } | null>(null);

  useEffect(() => {
    let active = true;
    setStorageStatus('loading');
    void Promise.all([
      readRecord<EntryMap>(STORAGE_KEY, {}, decodeCounts),
      readRecord<SankalpMap>(SANKALP_STORAGE_KEY, {}, decodeSankalps),
    ]).then(([counts, vows]) => {
      if (!active) return;
      // A record that did read is shown even while the other blocks writes.
      if (counts.ok) {
        entriesRef.current = counts.value;
        setEntries(counts.value);
      }
      if (vows.ok) {
        sankalpsRef.current = vows.value;
        setSankalps(vows.value);
      }
      if (counts.ok && vows.ok) {
        writableRef.current = true;
        setStorageUnreadable(false);
        setStorageStatus('ready');
      } else {
        setStorageUnreadable((!counts.ok && counts.unreadable) || (!vows.ok && vows.unreadable));
        setStorageStatus('error');
      }
    });
    return () => {
      active = false;
    };
  }, [loadAttempt]);

  const retryLoad = useCallback(() => {
    if (!writableRef.current && storageStatus === 'error') setLoadAttempt((n) => n + 1);
  }, [storageStatus]);

  useEffect(() => {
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
    void hymns.finally(() => setHymnsLoading(false));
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
    entriesRef.current = next;
    setEntries(next);
    void setItemWithRetry(STORAGE_KEY, JSON.stringify(next));
  }, []);

  const persistSankalps = useCallback((next: SankalpMap) => {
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
      const current = entriesRef.current[mantraId] ?? EMPTY;
      if (!writableRef.current) return current;
      const n = beads > 0 ? Math.floor(beads) : 1;
      const total = current.count + n;
      const completedRounds = Math.floor(total / JAPAM_BEADS_PER_ROUND);
      const updated: JapamCounterEntry = {
        count: total % JAPAM_BEADS_PER_ROUND,
        rounds: current.rounds + completedRounds,
        updatedAt: Date.now(),
      };
      const hadEntry = mantraId in entriesRef.current;
      persist({ ...entriesRef.current, [mantraId]: updated });
      const vow = sankalpsRef.current[mantraId];
      let vowAfter: JapaSankalp | undefined;
      if (vow && vow.completedAt === undefined) {
        vowAfter = addSankalpJapa(vow, n, updated.updatedAt);
        persistSankalps({ ...sankalpsRef.current, [mantraId]: vowAfter });
      }
      // The activity log drops a bead while it is still loading (first moments
      // after launch). Undoing such a bead must not take credit from an earlier one.
      const logged = logJapaBead(mantraId, n) !== false;
      if (completedRounds > 0) logJapaRound(mantraId, completedRounds);
      lastBeadRef.current = {
        mantraId, hadEntry, before: current, after: updated,
        vowBefore: vowAfter ? vow : undefined, vowAfter, beads: n, rounds: completedRounds, logged,
      };
      return updated;
    },
    [persist, persistSankalps, logJapaBead, logJapaRound]
  );

  const canUndoBead = useCallback((mantraId: string) => {
    const last = lastBeadRef.current;
    return writableRef.current && !!last && last.mantraId === mantraId && entriesRef.current[mantraId] === last.after;
  }, []);

  const undoLastBead = useCallback(
    (mantraId: string): JapamCounterEntry | null => {
      const last = lastBeadRef.current;
      // The same read-failure block as every other write (design.md §35.3).
      if (!writableRef.current || !last || last.mantraId !== mantraId) return null;
      if (entriesRef.current[mantraId] !== last.after) {
        lastBeadRef.current = null;
        return null;
      }
      lastBeadRef.current = null;
      const next = { ...entriesRef.current };
      if (last.hadEntry) next[mantraId] = last.before;
      else delete next[mantraId];
      persist(next);
      // Only the progress this bead added; a vow retargeted or released since is left alone.
      if (last.vowBefore && sankalpsRef.current[mantraId] === last.vowAfter) {
        persistSankalps({ ...sankalpsRef.current, [mantraId]: last.vowBefore });
      }
      if (last.logged) unlogJapa(mantraId, last.beads, last.rounds, last.after.updatedAt);
      return last.hadEntry ? last.before : EMPTY;
    },
    [persist, persistSankalps, unlogJapa]
  );

  const resetBeads = useCallback(
    (mantraId: string) => {
      const current = entriesRef.current[mantraId];
      if (!writableRef.current || !current || current.count === 0) return;
      persist({
        ...entriesRef.current,
        [mantraId]: { ...current, count: 0, updatedAt: Date.now() },
      });
    },
    [persist]
  );

  const clear = useCallback(
    (mantraId: string) => {
      if (!writableRef.current || !(mantraId in entriesRef.current)) return;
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
      if (!writableRef.current) return null;
      const next = takeJapaSankalp(sankalpsRef.current[mantraId], unit, amount, Date.now());
      if (next) persistSankalps({ ...sankalpsRef.current, [mantraId]: next });
      return next;
    },
    [persistSankalps]
  );

  const releaseSankalp = useCallback(
    (mantraId: string) => {
      if (!writableRef.current || !(mantraId in sankalpsRef.current)) return;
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
        storageStatus,
        storageUnreadable,
        retryLoad,
        entries,
        recitations,
        countRecitation,
        getEntry,
        increment,
        canUndoBead,
        undoLastBead,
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
