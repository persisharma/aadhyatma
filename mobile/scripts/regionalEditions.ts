/** Development only. Keep the complete catalog out of the app launch path. */
import { aartiIdByIndex, getAarti } from '../src/data/aarti';
import { getAshtakam, ashtakamIds } from '../src/data/ashtakam';
import { getStuti, stutiIds } from '../src/data/stuti';
import { getSaraswatiStotramChapter, saraswatiStotramChaptersManifest } from '../src/data/saraswati-stotram';
import { getBhajan } from '../src/data/bhajan';
import { getSanskar, sanskarIds } from '../src/data/sanskar';
import { getDoha, isDohaId } from '../src/data/doha';
import { getChalisa } from '../src/data/chalisaRegistry';

export function hasRegionalEdition(id: string, verseCount: number) {
  return (verseCount > 0 && verseCount <= 8) || id === 'hanuman-chalisa';
}

export function completedEdition(id: string) {
  if (id === 'hanuman-chalisa') return getChalisa(id);
  if (id === 'saraswati-stotram') {
    return { verses: saraswatiStotramChaptersManifest.flatMap(c => getSaraswatiStotramChapter(c.chapter).verses) };
  }
  if (ashtakamIds.some(s => s === id)) return getAshtakam(id);
  if (isDohaId(id)) return getDoha(id);
  if (stutiIds.some(s => s === id)) return getStuti(id);
  if (sanskarIds.some(s => s === id)) return getSanskar(id);
  const aartiIndex = aartiIdByIndex.findIndex(aarti => aarti === id);
  if (aartiIndex >= 0) return getAarti(aartiIndex);
  return getBhajan(id);
}
