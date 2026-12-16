import { getGitaSaarChapter, resolveGitaSaarRef } from '../../data/gita-saar';
import { commentaryByLang, verseMeaningByLang } from '../localize';
import { regionalBody } from '../regionalMeanings';
import { toReadableVerse } from '../../readAloud/verseAdapter';
import { buildVerseScript } from '../../readAloud/verseScript';
import { prepareForSpeech } from '../../readAloud/pronounce';

it('keeps the Gita Saar summary distinct from the source verse and speaks the summary', () => {
  for (const chapter of [2, 12]) {
    const summaries = getGitaSaarChapter(chapter).verses;
    expect(summaries).toHaveLength(8);
    for (const row of summaries) {
      const original = resolveGitaSaarRef({ chapter: row.gitaChapter, verse: row.gitaVerse });
      expect(row.sanskrit).toEqual(original.sanskrit);
      expect(row.transliteration).toEqual(original.transliteration);
      for (const [lang, field] of [
        ['gu', 'meaningGu'], ['kn', 'meaningKn'], ['mr', 'meaningMr'], ['te', 'meaningTe'],
      ] as const) {
        const text = row[field]!;
        expect(text).toBeTruthy();
        expect(verseMeaningByLang(lang, row)).toBe(text);
        expect(text).not.toBe(verseMeaningByLang(lang, original));
        const parts = buildVerseScript(toReadableVerse(row)!, lang, { readMeaning: true, readCommentary: false, maxChars: 3000 });
        expect(parts.find(p => p.part === 'meaning')?.text).toBe(prepareForSpeech(text, lang));
      }
    }
  }
});

it('only uses a prose translation whose source and paragraphs match the displayed body', () => {
  const bodyHi = ['पहला', 'दूसरा'];
  const bodyEn = ['First', 'Second'];
  const row = { bodyHi, bodyEn, meaningHi: bodyHi.join('\n\n'), meaningEn: bodyEn.join('\n\n'),
    meaningMr: 'पहिला\n\nदुसरा', meaningGu: 'માત્ર એક' };
  const native = regionalBody(row, bodyHi, bodyEn);
  expect(native).toEqual({ mr: ['पहिला', 'दुसरा'] });
  expect(commentaryByLang('mr', bodyHi, bodyEn, native)).toEqual(native.mr);
  expect(regionalBody(row, bodyHi, ['Different'])).toEqual({});
  const spoken = buildVerseScript(toReadableVerse(row)!, 'mr', { readMeaning: false, readCommentary: false, maxChars: 3000 });
  expect(spoken.map(p => p.text)).toEqual(native.mr);
});
