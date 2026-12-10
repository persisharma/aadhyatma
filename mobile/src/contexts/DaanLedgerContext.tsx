import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { setItemWithRetry } from '@/utils/persistWithRetry';
import {
  DAAN_LEDGER_PAYLOAD_VERSION,
  DAAN_LEDGER_STORAGE_KEY,
  isDaanLedgerEntry,
  readLedgerPayload,
  sanitizeLedgerEntry,
  type DaanLedgerEntry,
  type DaanLedgerPayload,
} from '@/data/daan/ledger';

// दान-पुण्य खाता (PRD-26). Private by construction: entries live ONLY in this
// device's AsyncStorage — nothing syncs, nothing totals, nothing reaches any
// share surface. Gupt entries are sanitized (note/amount/occasion stripped)
// BEFORE persistence, so the detail is never captured, not merely hidden.
// A stored register is written only after it was read and decoded. A failed read
// or an undecodable/newer payload keeps the bytes and refuses writes until a
// read succeeds (design.md §73.1, the routine list's 'block' policy).
export type DaanStorageStatus = 'loading' | 'ready' | 'error';

type DaanLedgerContextValue = {
  entries: DaanLedgerEntry[];
  isLoading: boolean;
  storageStatus: DaanStorageStatus;
  /** True when the stored register exists but cannot be decoded. */
  storageUnreadable: boolean;
  /** Re-reads the register (queued behind pending writes); resolves true once it loads. */
  retryLoad: () => Promise<boolean>;
  addEntry: (entry: DaanLedgerEntry) => Promise<boolean>;
  removeEntry: (id: string) => Promise<boolean>;
};

const DaanLedgerContext = createContext<DaanLedgerContextValue>({
  entries: [],
  isLoading: true,
  storageStatus: 'loading',
  storageUnreadable: false,
  retryLoad: async () => false,
  addEntry: async () => false,
  removeEntry: async () => false,
});

export function DaanLedgerProvider({ children }: { children: React.ReactNode }) {
  const [entries, setEntries] = useState<DaanLedgerEntry[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [storageStatus, setStorageStatus] = useState<DaanStorageStatus>('loading');
  const [storageUnreadable, setStorageUnreadable] = useState(false);

  const entriesRef = useRef<DaanLedgerEntry[]>([]);
  const writes = useRef<Promise<unknown>>(Promise.resolve());

  const hasLoaded = useRef(false);
  const loadEntries = useCallback(async () => {
    let raw: string | null;
    try {
      raw = await AsyncStorage.getItem(DAAN_LEDGER_STORAGE_KEY);
    } catch {
      setStorageUnreadable(false);
      setStorageStatus('error');
      return false;
    }
    const decoded = raw === null ? [] : readLedgerPayload(raw);
    if (decoded === null) {
      setStorageUnreadable(true);
      setStorageStatus('error');
      return false;
    }
    entriesRef.current = decoded;
    setEntries(decoded);
    hasLoaded.current = true;
    setStorageUnreadable(false);
    setStorageStatus('ready');
    return true;
  }, []);

  useEffect(() => {
    void loadEntries().finally(() => setIsLoading(false));
  }, [loadEntries]);

  // Serialize mutations against the last durable state. A failed add must not
  // appear saved, and a queued removal must not be undone by a stale add retry.
  const mutate = useCallback((change: (current: DaanLedgerEntry[]) => DaanLedgerEntry[]) => {
    const result = writes.current.then(async () => {
      if (!hasLoaded.current && !await loadEntries()) return false;
      const next = change(entriesRef.current);
      const payload: DaanLedgerPayload = { version: DAAN_LEDGER_PAYLOAD_VERSION, entries: next };
      if (!await setItemWithRetry(DAAN_LEDGER_STORAGE_KEY, JSON.stringify(payload))) return false;
      entriesRef.current = next;
      setEntries(next);
      return true;
    });
    writes.current = result.catch(() => undefined);
    return result;
  }, [loadEntries]);

  // Queued behind writes so a late read can never replace a newer durable state.
  const retryLoad = useCallback(() => {
    const result = writes.current.then(() => {
      if (hasLoaded.current) return true;
      setStorageStatus('loading');
      return loadEntries();
    });
    writes.current = result.catch(() => undefined);
    return result;
  }, [loadEntries]);

  const addEntry = useCallback(async (entry: DaanLedgerEntry) => {
    if (isLoading) return false;
    const sanitized = sanitizeLedgerEntry(entry);
    if (!isDaanLedgerEntry(sanitized)) return false;
    return mutate(current => [sanitized, ...current.filter(e => e.id !== sanitized.id)]);
  }, [isLoading, mutate]);

  const removeEntry = useCallback(async (id: string) => {
    if (isLoading) return false;
    return mutate(current => current.filter(e => e.id !== id));
  }, [isLoading, mutate]);

  return (
    <DaanLedgerContext.Provider value={{ entries, isLoading, storageStatus, storageUnreadable, retryLoad, addEntry, removeEntry }}>
      {children}
    </DaanLedgerContext.Provider>
  );
}

export function useDaanLedger() {
  return useContext(DaanLedgerContext);
}
