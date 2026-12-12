import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ComicBook } from './index';

type Position = { comicId: string; episodeId: string; panelId: string };
const key = (comicId: string) => 'ramayana:reading-position:' + comicId;
// A slow kanda must never delay another kanda's writes or its Resume action.
const unsaved = new Map<string, Position>();
const writes = new Map<string, Promise<void>>();

function queueSave(position: Position) {
  const { comicId } = position;
  const write = (writes.get(comicId) ?? Promise.resolve()).then(async () => {
    // A newer turn, or an earlier successful attempt, supersedes this request.
    if (unsaved.get(comicId) !== position) return;
    try {
      await AsyncStorage.setItem(key(comicId), JSON.stringify(position));
      if (unsaved.get(comicId) === position) unsaved.delete(comicId);
    } catch {
      // Keep the session position. A later list focus retries the newest turn.
    }
  });
  writes.set(comicId, write);
}

export function saveComicPosition(position: Position) {
  unsaved.set(position.comicId, position);
  queueSave(position);
}

export async function readComicPosition(comicId: string, book: ComicBook): Promise<Position | null> {
  try {
    let saved = unsaved.get(comicId);
    if (saved) {
      queueSave(saved);
    } else {
      const raw = await AsyncStorage.getItem(key(comicId));
      saved = unsaved.get(comicId) ?? (raw && JSON.parse(raw));
    }
    if (!saved) return null;
    const candidate = saved;
    const episode = book.episodes.find(item => item.id === candidate.episodeId);
    if (saved?.comicId !== comicId || !episode?.panels.some(panel => panel.id === candidate.panelId)) return null;
    if (!book.pages.some(page => page.rows.some(row => row.includes(candidate.panelId)))) return null;
    return { comicId, episodeId: episode.id, panelId: saved.panelId };
  } catch {
    return null;
  }
}
