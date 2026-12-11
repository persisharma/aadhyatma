import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ComicBook } from './index';

type Position = { comicId: string; episodeId: string; panelId: string };
const key = (comicId: string) => 'ramayana:reading-position:' + comicId;
let pending = Promise.resolve();

export function saveComicPosition(position: Position) {
  pending = pending.then(() => AsyncStorage.setItem(key(position.comicId), JSON.stringify(position))).catch(() => {});
}

export async function readComicPosition(comicId: string, book: ComicBook): Promise<Position | null> {
  try {
    await pending;
    const raw = await AsyncStorage.getItem(key(comicId));
    if (!raw) return null;
    const saved = JSON.parse(raw);
    const episode = book.episodes.find(item => item.id === saved?.episodeId);
    if (saved?.comicId !== comicId || !episode?.panels.some(panel => panel.id === saved.panelId)) return null;
    if (!book.pages.some(page => page.rows.some(row => row.includes(saved.panelId)))) return null;
    return { comicId, episodeId: episode.id, panelId: saved.panelId };
  } catch {
    return null;
  }
}
