import React from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

// One lazy store per key. Serialize read-modify-write across mounted readers
// and publish only durable changes to the shelf beneath the reader.
export function localStore<T>(key: string, valid: (value: Partial<T>) => boolean) {
  type Data = Readonly<Record<string, T>>;
  let data: Data | null = null;
  const listeners = new Set<() => void>();
  const publish = (next: Data) => {
    data = next;
    listeners.forEach((fn) => fn());
  };
  let pending = Promise.resolve();
  function enqueue(task: () => Promise<void>) {
    const result = pending.then(task);
    pending = result.catch(() => {});
    return result;
  }
  async function read() {
    if (data) return;
    const raw = await AsyncStorage.getItem(key);
    const parsed = raw ? JSON.parse(raw) : {};
    if (
      !parsed ||
      typeof parsed !== 'object' ||
      Array.isArray(parsed) ||
      Object.values(parsed).some((v) => !v || !valid(v))
    )
      throw new Error('Invalid reading data');
    publish(parsed);
  }
  function subscribe(fn: () => void) {
    listeners.add(fn);
    return () => {
      listeners.delete(fn);
    };
  }
  const snapshot = () => data;
  return {
    useData() {
      const value = React.useSyncExternalStore(subscribe, snapshot, snapshot);
      const [failed, setFailed] = React.useState(false);
      React.useEffect(() => {
        let active = true;
        enqueue(read).catch(() => {
          if (active) setFailed(true);
        });
        return () => {
          active = false;
        };
      }, []);
      return { value, failed: !value && failed };
    },
    change(id: string, update: (before?: T) => T | undefined) {
      return enqueue(async () => {
        await read();
        const before = data?.[id];
        const entry = update(before);
        if (entry === before) return;
        const next = { ...data };
        if (entry) next[id] = entry;
        else delete next[id];
        await AsyncStorage.setItem(key, JSON.stringify(next));
        publish(next);
      });
    },
  };
}
type Place = { page: string; visited: string[] };
export const places = localStore<Place>(
  '@vedansh/passage-resume-v1',
  (v) =>
    typeof v.page === 'string' && Array.isArray(v.visited) && v.visited.every((p) => typeof p === 'string'),
);
export function rememberPage(id: string, page: string) {
  return places
    .change(id, (old) =>
      old?.page === page ? old : { page, visited: [...new Set([...(old?.visited ?? []), page])] },
    )
    .catch(() => {});
}
export function nextUnread(pages: readonly { id: string }[], position?: Place) {
  if (!position) return;
  const at = pages.findIndex((p) => p.id === position.page);
  const seen = new Set(position.visited);
  return [...pages.slice(at + 1), ...pages.slice(0, at)].find((p) => !seen.has(p.id));
}
