import AsyncStorage from '@react-native-async-storage/async-storage';
import { MAX_BATCH, type QueuedEvent } from './eventsPure';

// The original array stays readable across updates. Each overflow page has its
// own key so a crash never leaves a second, out-of-sync index to reconstruct.
const ROOT = '@vedansh/analytics-queue';
const PREFIX = ROOT + '/';
export const PAGE_SIZE = 500;
const key = (page: number) => page === 0 ? ROOT : PREFIX + page;

async function read(page: number): Promise<QueuedEvent[]> {
  const raw = await AsyncStorage.getItem(key(page));
  if (!raw) return [];
  try {
    const events = JSON.parse(raw);
    return Array.isArray(events) ? events : [];
  } catch {
    return []; // An unreadable page cannot be replayed.
  }
}

/**
 * FIFO with one writable tail and a single uploader. Serialize disk changes,
 * never network waits. Only the tail and the page being sent need decoding.
 */
export class EventQueue {
  private pages: number[] = [];
  private tail: QueuedEvent[] = [];
  private pending: QueuedEvent[] = [];
  private writes = Promise.resolve();

  private run<T>(operation: () => Promise<T>): Promise<T> {
    const result = this.writes.then(operation);
    this.writes = result.then(() => undefined, () => undefined);
    return result;
  }

  private async load(): Promise<void> {
    if (this.pages.length) return;
    const pages = (await AsyncStorage.getAllKeys())
      .filter(k => k.startsWith(PREFIX) && /^[1-9]\d*$/.test(k.slice(PREFIX.length)))
      .map(k => Number(k.slice(PREFIX.length)))
      .filter(Number.isSafeInteger)
      .sort((a, b) => a - b);
    // Always check the legacy key, including after an older app version ran.
    this.tail = await read(pages[pages.length - 1] ?? 0);
    this.pages = [0, ...pages];
  }

  private async persist(): Promise<void> {
    await this.load();
    while (this.pending.length) {
      const last = this.pages[this.pages.length - 1];
      const full = this.tail.length >= PAGE_SIZE;
      const page = full ? last + 1 : last;
      const previous = full ? [] : this.tail;
      const entries = this.pending.slice(0, PAGE_SIZE - previous.length);
      const updated = previous.concat(entries);
      await AsyncStorage.setItem(key(page), JSON.stringify(updated));
      if (full) this.pages.push(page);
      this.tail = updated;
      this.pending.splice(0, entries.length);
    }
  }

  append(event: QueuedEvent): Promise<void> {
    return this.run(async () => {
      // Keep a bounded in-memory fallback if device storage itself is failing.
      if (this.pending.length >= PAGE_SIZE) await this.persist();
      this.pending.push(event);
      await this.persist();
    });
  }

  peek(): Promise<QueuedEvent[]> {
    return this.run(async () => {
      await this.load();
      // A full disk must not prevent draining already durable events.
      if (this.pending.length) {
        try { await this.persist(); } catch { /* retry after freeing a page */ }
      }
      while (this.pages.length > 1) {
        const events = await read(this.pages[0]);
        if (events.length) return events.slice(0, MAX_BATCH);
        await AsyncStorage.removeItem(key(this.pages[0]));
        this.pages.shift();
      }
      return this.tail.slice(0, MAX_BATCH);
    });
  }

  acknowledge(count: number): Promise<void> {
    return this.run(async () => {
      // Appends during the POST only extend the tail. The head prefix cannot
      // move until this single uploader acknowledges it.
      const page = this.pages[0];
      const last = this.pages.length === 1;
      const events = last ? this.tail : await read(page);
      const remaining = events.slice(count);
      if (remaining.length) {
        await AsyncStorage.setItem(key(page), JSON.stringify(remaining));
      } else {
        await AsyncStorage.removeItem(key(page));
        if (last) this.pages = [0];
        else this.pages.shift();
      }
      if (last) this.tail = remaining;
    });
  }
}
