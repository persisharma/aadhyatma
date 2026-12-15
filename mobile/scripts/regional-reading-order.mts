/**
 * Print the next size groups from the actual active catalog. Run from mobile:
 * node --import tsx scripts/regional-reading-order.mts [maximum-passage-count]
 * Loading the small editions is a development check, never a startup import.
 */
import assert from 'node:assert/strict';
import { library } from '../src/data/texts';
import { completedEdition, hasRegionalEdition } from './regionalEditions';
import { regionalMeanings } from '../src/utils/regionalMeanings';
import { transliterateDevanagari } from '../src/utils/transliterate';

const limit = Number(process.argv[2] ?? Infinity);
assert.ok(limit > 0, 'Expected a positive maximum size');
const readings = library
  .filter((r): r is typeof r & { verseCount: number } => r.status === 'active' && (r.verseCount ?? 0) > 0)
  .sort((a, b) => a.verseCount - b.verseCount || a.id.localeCompare(b.id, 'en'));

let complete = 0;
let pages = 0;
for (const { id, verseCount } of readings) {
  if (hasRegionalEdition(id, verseCount)) {
    const edition = completedEdition(id);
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
