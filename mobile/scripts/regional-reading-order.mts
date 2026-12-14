/**
 * Print the next size groups from the actual active catalog. Run from mobile:
 * node --import tsx scripts/regional-reading-order.mts [maximum-passage-count]
 * Loading the small editions is a development check, never a startup import.
 */
import assert from 'node:assert/strict';
import { library } from '../src/data/texts';
import { aartiIdByIndex, getAarti } from '../src/data/aarti';
import { getAshtakam, ashtakamIds } from '../src/data/ashtakam';
import { getStuti, stutiIds } from '../src/data/stuti';
import { getSaraswatiStotramChapter, saraswatiStotramChaptersManifest } from '../src/data/saraswati-stotram';
import { getBhajan } from '../src/data/bhajan';
import { getSanskar, sanskarIds } from '../src/data/sanskar';
import { getDoha, isDohaId } from '../src/data/doha';
import { getChalisa } from '../src/data/chalisaRegistry';
import { regionalMeanings } from '../src/utils/regionalMeanings';
import { transliterateDevanagari } from '../src/utils/transliterate';

const limit = Number(process.argv[2] ?? Infinity);
assert.ok(limit > 0, 'Expected a positive maximum size');
const readings = library
  .filter(r => r.status === 'active' && r.verseCount > 0)
  .sort((a, b) => a.verseCount - b.verseCount || a.id.localeCompare(b.id, 'en'));

function completedEdition(id: string) {
  if (id === 'hanuman-chalisa') return getChalisa(id);
  if (id === 'saraswati-stotram') {
    return { verses: saraswatiStotramChaptersManifest.flatMap(c => getSaraswatiStotramChapter(c.chapter).verses) };
  }
  if (ashtakamIds.some(s => s === id)) return getAshtakam(id);
  if (stutiIds.some(s => s === id)) return getStuti(id);
  if (isDohaId(id)) return getDoha(id);
  if (sanskarIds.some(s => s === id)) return getSanskar(id);
  const aartiIndex = aartiIdByIndex.findIndex(aarti => aarti === id);
  if (aartiIndex >= 0) return getAarti(aartiIndex);
  return getBhajan(id);
}

let complete = 0;
let pages = 0;
for (const { id, verseCount } of readings) {
  const edition = verseCount <= 8 || id === 'hanuman-chalisa' ? completedEdition(id) : undefined;
  const started = edition?.verses.some(v => {
    const fields = regionalMeanings(v);
    return fields.meaningMr || fields.meaningTe;
  });
  if (verseCount <= 7 || id === 'hanuman-chalisa' || started) {
    assert.ok(edition, 'No reader registered for ' + id);
    assert.equal(edition.verses.length, verseCount, id);
    for (const row of edition.verses) {
      const native = regionalMeanings(row);
      for (const [language, key, script] of [
        ['gu', 'meaningGu', /[઀-૿]/], ['kn', 'meaningKn', /[ಀ-೿]/],
        ['mr', 'meaningMr', /[ऀ-ॿ]/], ['te', 'meaningTe', /[ఀ-౿]/],
      ] as const) {
        const field = native[key] ?? '';
        assert.match(field, script, id + '/' + row.id + ' ' + language);
        assert.notEqual(field, transliterateDevanagari(row.meaningHi, language), id + '/' + row.id);
      }
    }
    complete++;
    pages += verseCount;
  } else if (verseCount <= limit) {
    console.log(verseCount + '\t' + id);
  }
}
console.error('Checked ' + complete + ' editions, ' + pages + ' passages, four regional meanings each.');
