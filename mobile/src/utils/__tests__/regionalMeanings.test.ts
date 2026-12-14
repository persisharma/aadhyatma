import { aartiIdByIndex, getAarti } from '@/data/aarti';
import { getBhajan } from '@/data/bhajan';
import { getSanskar } from '@/data/sanskar';
import { getChalisa } from '@/data/chalisaRegistry';
import { toReadableVerse } from '@/readAloud/verseAdapter';
import { buildVerseScript } from '@/readAloud/verseScript';
import { prepareForSpeech } from '@/readAloud/pronounce';
import { regionalMeanings } from '../regionalMeanings';
import { verseMeaningByLang } from '../localize';
import { devotionalVerseShareable } from '../dailyBhaktiShare';
import { buildVerseShareText } from '../shareText';
import { transliterateDevanagari } from '../transliterate';

const rows = getChalisa('hanuman-chalisa').verses;
const scripts = { gu: /[઀-૿]/, kn: /[ಀ-೿]/, mr: /[ऀ-ॿ]/, te: /[ఀ-౿]/ };
const languages = { gu: 'meaningGu', kn: 'meaningKn', mr: 'meaningMr', te: 'meaningTe' } as const;

test('all 43 Hanuman Chalisa pages use the same authored meaning on screen, in speech and in both share formats', () => {
  expect(rows).toHaveLength(43);
  rows.forEach((row, verseIndex) => {
    const share = {
      sourceId: 'hanuman-chalisa', verseIndex, sectionNameHi: 'हनुमान चालीसा', sectionNameEn: 'Hanuman Chalisa',
      verseLabelHi: row.labelHi, verseLabelEn: row.labelEn, linesHi: row.lines, linesEn: row.linesEn,
      meaningHi: row.meaningHi, meaningEn: row.meaningEn, ...regionalMeanings(row),
    };
    const prepared = devotionalVerseShareable(share).scopes[0].prepared!;
    expect(verseMeaningByLang('hi', row)).toBe(row.meaningHi);
    expect(verseMeaningByLang('en', row)).toBe(row.meaningEn);
    for (const lang of Object.keys(languages) as (keyof typeof languages)[]) {
      const meaning = regionalMeanings(row)[languages[lang]]!;
      expect(meaning).toMatch(scripts[lang]);
      expect(meaning).not.toBe(transliterateDevanagari(row.meaningHi, lang));
      expect(verseMeaningByLang(lang, row)).toBe(meaning);
      expect(buildVerseShareText(share, lang)).toContain(meaning);
      expect(prepared[lang].pages.map(page => page.devotional!.meaning).join('')).toBe(meaning);
      const chunks = buildVerseScript(toReadableVerse(row), lang, {
        readMeaning: true, readCommentary: false, maxChars: 3000,
      });
      expect(chunks.filter(c => c.part === 'meaning').map(c => c.text).join(' ')).toBe(prepareForSpeech(meaning, lang));
    }
  });
});

test('missing fields stay absent and do not borrow another language', () => {
  expect(regionalMeanings({ meaningMr: ' ', meaningKn: 5, meaningTe: 'తెలుగు' })).toEqual({ meaningTe: 'తెలుగు' });
  expect(verseMeaningByLang('mr', { meaningHi: 'अर्थ', meaningTe: 'తెలుగు' })).toBe('अर्थ');
});

describe('short Sanskar readings', () => {
  it.each(['gau-seva', 'prabhati-shloka', 'bhojan-mantra', 'ratri-shloka', 'sandhya-deepam', 'matribhumi-vandana', 'tulsi-puja', 'vidyarambha-prarthana'])(
    '%s carries all meanings and method steps into speech', id => {
      const verses = getSanskar(id).verses;
      const counts: Record<string, number> = { 'matribhumi-vandana': 5, 'tulsi-puja': 5, 'vidyarambha-prarthana': 6 };
      expect(verses).toHaveLength(counts[id] ?? 4);
      for (const verse of verses) {
        const instructions = { gu: verse.vidhiGu, kn: verse.vidhiKn, mr: verse.vidhiMr, te: verse.vidhiTe };
        for (const lang of Object.keys(languages) as (keyof typeof languages)[]) {
          const meaning = verse[languages[lang]]!;
          expect(meaning).toMatch(scripts[lang]);
          expect(verseMeaningByLang(lang, verse)).toBe(meaning);
          const expected = [meaning];
          if (verse.vidhiHi) {
            expect(instructions[lang]).toMatch(scripts[lang]);
            expected.push(instructions[lang]!);
          }
          const speech = buildVerseScript(toReadableVerse(verse), lang, {
            readMeaning: true, readCommentary: false, maxChars: 3000,
          }).filter(c => c.part === 'meaning').map(c => c.text);
          expect(speech).toEqual(expected.map(text => prepareForSpeech(text, lang)));
        }
      }
    }
  );
});

it('keeps every five-passage aarti and bhajan in the selected language', () => {
  const aartis = aartiIdByIndex.map((_, index) => getAarti(index)).filter(a => a.verses.length === 5);
  expect(aartis).toHaveLength(5);
  const bhajans = [
    'jag-mein-sundar-hain-do-naam', 'jai-bhola-bhandari', 'jai-durge-durgati-pariharini',
    'mere-to-girdhar-gopal', 'pag-ghungroo-bandh-meera-nachi', 'payo-ji-maine-ram-ratan-dhan',
    'thumak-chalat-ramchandra', 'vaishnav-jan-to',
  ].map(id => getBhajan(id)!);
  for (const reading of [...aartis, ...bhajans]) {
    expect(reading.verses).toHaveLength(5);
    for (const verse of reading.verses) {
      expect(verseMeaningByLang('hi', verse)).toBe(verse.meaningHi);
      expect(verseMeaningByLang('en', verse)).toBe(verse.meaningEn);
      for (const lang of Object.keys(languages) as (keyof typeof languages)[]) {
        const meaning = verse[languages[lang]];
        expect(meaning).toMatch(scripts[lang]);
        expect(meaning).not.toBe(transliterateDevanagari(verse.meaningHi, lang));
        expect(verseMeaningByLang(lang, verse)).toBe(meaning);
      }
    }
  }
});
