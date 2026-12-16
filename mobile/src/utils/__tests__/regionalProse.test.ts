import { getBhagavatamChapter } from '../../data/bhagavatam';
import { gitaChaptersManifest } from '../../data/gita';
import { storiesForDay } from '../../data/bhagavat-saptah';
import { toReadableVerse } from '../../readAloud/verseAdapter';
import { buildVerseScript } from '../../readAloud/verseScript';
import { prepareForSpeech } from '../../readAloud/pronounce';
import { commentaryByLang, contentByLang, verseLinesByLang } from '../localize';
import { regionalParagraphs, regionalText } from '../regionalProse';
import { kathaTitle, kathaParagraphs } from '../../panchang/kathaLanguage';

const scripts = { gu: /[અ-હ]/, kn: /[ಅ-ಹ]/, mr: /[अ-ह]/, te: /[అ-హ]/ };
for (const lang of Object.keys(scripts) as (keyof typeof scripts)[]) {
  it('resolves the 18 Gita chapter names and 18 selected Bhagavatam commentaries in ' + lang, () => {
    for (const { titleHi, titleEn } of gitaChaptersManifest) {
      const native = regionalText(lang, titleHi, titleEn);
      expect(native).toMatch(scripts[lang]);
      expect(contentByLang(lang, titleHi, titleEn)).toBe(native);
      expect(contentByLang('hi', titleHi, titleEn)).toBe(titleHi);
      expect(contentByLang('en', titleHi, titleEn)).toBe(titleEn);
    }
    let count = 0;
    for (let chapter = 1; chapter <= 6; chapter++) {
      for (const verse of getBhagavatamChapter(chapter).verses) {
        const { commentaryHi: hi, commentaryEn: en } = verse;
        const paragraphs = commentaryByLang(lang, hi, en);
        expect(paragraphs).toEqual(regionalParagraphs(lang, hi, en));
        expect(paragraphs[0]).toMatch(scripts[lang]);
        expect(regionalParagraphs(lang, hi, [...en, 'Changed'])).toBeUndefined();
        expect(commentaryByLang('hi', hi, en)).toBe(hi);
        expect(commentaryByLang('en', hi, en)).toBe(en);
        const speech = buildVerseScript(toReadableVerse(verse), lang, {
          readMeaning: false, readCommentary: true, maxChars: 4000,
        });
        expect(speech.filter(c => c.part === 'commentary').map(c => c.text)).toEqual(
          paragraphs.map(p => prepareForSpeech(p, lang)));
        count++;
      }
    }
    expect(count).toBe(18);
  });

  it('keeps Saptah narration separate from the recitation in ' + lang, () => {
    for (let day = 1; day <= 7; day++) {
      for (const story of storiesForDay(day)) {
        const item = toReadableVerse(story);
        if (item?.kind !== 'prose') throw new Error(story.id);
        expect(item.nativeBody?.[lang]).toEqual(story.blocks.flatMap(b => b.kind === 'shloka'
          ? verseLinesByLang(lang, b.hi, b.en) : commentaryByLang(lang, b.hi, b.en)));
      }
    }
  });
}

it('retains regional prose already present on katha pages and in speech', () => {
  const section = { id: 's', titleHi: 'शीर्षक', titleEn: 'Title', bodyHi: ['कथा'], bodyEn: ['Story'],
    titleGu: 'મથાળું', bodyGu: ['વાર્તા'], titleKn: 'ಶೀರ್ಷಿಕೆ', bodyKn: ['ಕಥೆ'] };
  const item = toReadableVerse(section);
  if (item?.kind !== 'prose') throw new Error();
  for (const l of ['gu', 'kn'] as const) {
    expect(kathaTitle(l, section)).toBe(l === 'gu' ? section.titleGu : section.titleKn);
    expect(kathaParagraphs(l, section)).toEqual(item.nativeBody?.[l]);
  }
});
