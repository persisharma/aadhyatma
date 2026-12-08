// Node 22.18+ can load the app's erasable TypeScript without installing mobile dependencies.
import { readFileSync, writeFileSync } from 'node:fs';
import { transliterateDevanagari } from '../../../mobile/src/utils/transliterate.ts';

const chapter = JSON.parse(readFileSync(new URL('../../../mobile/src/data/gita/chapter-02.json', import.meta.url)));
const verse = chapter.verses.find(entry => entry.id === 'bg-2-47');
const localized = {};
for (const [lang, script] of [['hi', 'Deva'], ['gu', 'Gujr'], ['kn', 'Knda']]) {
  const convert = text => lang === 'hi' ? text : transliterateDevanagari(text, lang);
  localized[lang] = {
    verseLang: 'sa-' + script,
    lines: verse.sanskrit.map(convert),
    meaningLang: 'hi-' + script,
    meaning: convert(verse.meaningHi),
  };
}
writeFileSync(new URL('verse.js', import.meta.url),
  '// Generated from the app record by sync-verse.mjs.\nconst localizedVerse = ' + JSON.stringify(localized, null, 2) + ';\n');
