import { regionalLabel } from '@/utils/regionalLabels';
import { toReadableVerse } from '@/readAloud/verseAdapter';
import { kathaBody, kathaReference, kathaChapters, kathaCount, getKathaChapter, KATHA_VACHAN } from '../katha-vachan';
import { buildBookmarkTarget, buildEntryStartTarget, buildProgressTarget } from '@/navigation/entryRoutes';
import { formatLocation } from '@/utils/formatLocation';
import { kathaReading } from '../katha-vachan/readings';
import { getBhagavatamVerseReference } from '../bhagavatam';
import { library } from '../texts';

test('the Granth index, all 93 saved locations and all 22 recitations match the manuscript', () => {
  const entry = library.find(row => row.id === KATHA_VACHAN)!;
  expect(buildEntryStartTarget(entry)).toEqual({ screen: 'KathaVachanChapters', params: {} });
  expect(entry.addedInVersion).toBe('1.5.8');
  expect(entry.verseCount).toBe(kathaCount);
  const ids: string[] = [];
  let recitations = 0;
  for (const summary of kathaChapters) {
    const group = getKathaChapter(summary.chapter);
    const manuscript = require(`../katha-vachan/chapter-${String(summary.chapter).padStart(2, '0')}.json`);
    expect(group.stories).toHaveLength(summary.verseCount);
    expect(summary.firstStory).toBe(ids.length + 1);
    group.stories.forEach((story, verseIndex) => {
      ids.push(story.id);
      expect(story.titleHi).toBeTruthy();
      expect(story).not.toHaveProperty('sourceUrl');
      expect(manuscript.stories[verseIndex].sourceUrl).toMatch(/^https:\/\//);
      expect(story.reference.length).toBeGreaterThan(8);
      expect(story.bodyHi).toHaveLength(story.verseRef ? 4 : 3);
      if (story.verseIndex !== undefined) {
        recitations++;
        expect(story.verseRef).toBeTruthy();
        expect(story.bodyHi[story.verseIndex]).toBeTruthy();
      }
      const location = { sourceId: KATHA_VACHAN, chapter: group.chapter, verseIndex };
      const expected = { screen: 'KathaVachanReader', params: { chapter: group.chapter, initialIndex: verseIndex } };
      expect(formatLocation({ ...location, updatedAt: 0 })).toEqual({
        hi: `खंड ${group.chapter} · कथा ${ids.length}`,
        en: `Chapter ${group.chapter} · Katha ${ids.length}`,
      });
      expect(buildProgressTarget(location)).toEqual(expected);
      expect(buildBookmarkTarget({ ...location, id: story.id, savedAt: 1, previewHi: story.titleHi, previewEn: '' })).toEqual(expected);
    });
  }
  expect(ids).toEqual(Array.from({ length: 93 }, (_, i) => `katha-${String(i + 1).padStart(2, '0')}`));
  expect(recitations).toBe(22);
});


test('mapped stories open real Vedansh passages and remaining references stay as text', () => {
  const stories = kathaChapters.flatMap(({ chapter }) => getKathaChapter(chapter).stories);
  const mapped = stories.flatMap(story => kathaReading(story.id) ?? []);
  expect(mapped).toHaveLength(51);
  for (const { label, destination: { screen, params } } of mapped) {
    const ref = label.match(/\d+\.\d+(?:\.\d+)?/)?.[0];
    if (screen === 'BhagavatamReader') {
      expect(getBhagavatamVerseReference(params.chapter, params.initialIndex!)).toBe(ref);
    }
    if (screen === 'ValmikiRamayanReader') {
      const { verses } = require(`../valmiki-ramayan/chapter-0${params.chapter}.json`);
      expect(verses[params.initialIndex!].id).toBe(`valmiki-${ref!.replace(/\./g, '-')}`);
    }
    if (screen === 'SundarkandReader') {
      const { verses } = require(`../sundarkand/chapter-${String(params.chapter).padStart(2, '0')}.json`);
      expect(verses[params.initialIndex!].labelHi.replace(' · ', ' ')).toBe(label.split(' · ').at(-1));
    }
    if (screen === 'GitaReader') {
      const { verses } = require(`../gita/chapter-${String(params.chapter).padStart(2, '0')}.json`);
      expect(verses[params.initialIndex!].id).toBe(`bg-${ref!.replace('.', '-')}`);
    }
  }
  expect(kathaReading('katha-88')?.destination).toEqual({ screen: 'VishnuSahasranamaReader', params: { chapter: 1, initialIndex: 8 } });
  expect(kathaReading('katha-25')).toBeUndefined();
  expect(kathaReading('katha-59')).toBeUndefined();
  expect(stories.every(story => !/https?:|vedabase|लिंक किए गए पाठ|वेङ्कटेश्वर पाठ|आलोचनात्मक पाठ/i.test(story.reference))).toBe(true);
});

test.each(['gu', 'kn', 'mr', 'te'] as const)('all Katha Vachan pages retain quotations and passage locators in %s', lang => {
  const script = { gu: /[અ-હ]/, kn: /[ಅ-ಹ]/, mr: /[अ-ह]/, te: /[అ-హ]/ }[lang];
  const locators = (s: string) => s.match(/\d+(?:[.–]\d+)*/g);
  let paragraphs = 0;
  let quotes = 0;
  for (const { chapter } of kathaChapters) {
    for (const story of getKathaChapter(chapter).stories) {
      const body = kathaBody(story, lang);
      const voice = toReadableVerse(story);
      expect(voice?.kind === 'prose' && voice.nativeBody?.[lang]).toEqual(body);
      expect(regionalLabel(lang, story.titleHi, story.titleHi)).toMatch(script);
      expect(body).toHaveLength(story.bodyHi.length);
      for (const [index, text] of body.entries()) {
        if (index === story.verseIndex) {
          quotes++;
          expect(text).toBe(story.bodyHi[index]);
        } else {
          paragraphs++;
          expect(text).toMatch(script);
          expect(text).not.toEqual(story.bodyHi[index]);
          expect(text).not.toMatch(/https?:|<unk>|[_�]|(.{6,30})\1\1/u);
        }
      }
      const reference = kathaReference(story, lang);
      expect(reference).toMatch(script);
      expect(locators(reference)).toEqual(locators(story.reference));
    }
  }
  expect(paragraphs).toBe(279);
  expect(quotes).toBe(22);
});

test.each(['gu', 'kn', 'mr', 'te'] as const)('the regional reader retains key distinctions in the final chapters in %s', lang => {
  const markers = {
    gu: ['પ્રેય', 'તણખલું', 'પૂરેપૂરાં વાકેફ', 'ગાય દોહવામાં', 'કલ્પેલા'],
    kn: ['ಶ್ರೇಯಸ್ಸು ಮತ್ತು ಪ್ರೇಯಸ್ಸಿನ', 'ಹುಲ್ಲುಕಡ್ಡಿ', 'ಚೆನ್ನಾಗಿ ತಿಳಿದಿತ್ತು', 'ಹಸುವಿನ ಹಾಲು ಕರೆಯುವಷ್ಟು', 'ಕಲ್ಪಿಸಿಕೊಂಡ'],
    mr: ['प्रेय', 'गवताची एक काडी', 'पूर्ण जाणीव होती', 'गायीचं दूध काढायला', 'कल्पिलेल्या'],
    te: ['శ్రేయస్సుకీ ప్రేయస్సుకీ', 'గడ్డిపోచ', 'స్పష్టంగా తెలుసు', 'ఆవు పాలు పితకడానికి', 'ఊహించిన'],
  }[lang];
  const upanishads = getKathaChapter(18).stories;
  const closing = getKathaChapter(19).stories;
  expect(kathaBody(upanishads[0], lang)[2]).toContain(markers[0]);
  expect(kathaBody(upanishads[3], lang)[0]).toContain(markers[1]);
  expect(kathaBody(closing[3], lang)[2]).toContain(markers[2]);
  expect(kathaBody(closing[2], lang)[1]).toContain(markers[3]);
  expect(kathaReference(closing[5], lang)).toContain(markers[4]);
});

test.each(['gu', 'kn', 'mr', 'te'] as const)('all Katha passage captions use authored %s text and preserve the locator', lang => {
  let links = 0;
  const numbers = (s: string) => s.replace(/[०-९૦-૯೦-೯౦-౯]/g, digit => {
    const zero = ['०', '૦', '೦', '౦'].find(base => digit >= base && digit.charCodeAt(0) - base.charCodeAt(0) <= 9)!;
    return String(digit.charCodeAt(0) - zero.charCodeAt(0));
  }).match(/\d+(?:[.]\d+)*/g);
  for (const { chapter } of kathaChapters) {
    for (const story of getKathaChapter(chapter).stories) {
      const label = story.verseRef ?? kathaReading(story.id)?.label;
      if (!label) continue;
      const caption = regionalLabel(lang, label, label);
      expect({ id: story.id, caption }).toEqual({ id: story.id, caption: expect.any(String) });
      expect(numbers(caption!)).toEqual(numbers(label));
      links++;
    }
  }
  expect(links).toBe(51);
  expect(regionalLabel(lang, '— गीता 2.7', '— गीता 2.8')).toBeUndefined();
});

test.each(['gu', 'kn', 'mr', 'te'] as const)('the same work is cited consistently across chapters in %s', lang => {
  const names = new Map<string, string>();
  const work = (reference: string) => reference.split(/[,0-9]/u)[0].trim();
  for (const { chapter } of kathaChapters) {
    for (const story of getKathaChapter(chapter).stories) {
      const source = work(story.reference);
      const name = work(kathaReference(story, lang));
      if (!names.has(source)) names.set(source, name);
      expect({ id: story.id, name }).toEqual({ id: story.id, name: names.get(source) });
    }
  }
});

test.each([
  ['gu', 'katha-56', 'નોળિય'],
  ['kn', 'katha-60', 'ಕಾಳಿಂಗ'],
  ['mr', 'katha-52', 'नळ'],
  ['mr', 'katha-66', 'प्रल्हाद'],
  ['te', 'katha-47', 'ద్యూతసభ'],
] as const)('keeps the %s subject of %s consistent between the title and narration', (lang, id, subject) => {
  const story = kathaChapters.flatMap(({ chapter }) => getKathaChapter(chapter).stories).find(s => s.id === id)!;
  expect(regionalLabel(lang, story.titleHi, story.titleHi)).toContain(subject);
  expect(kathaBody(story, lang).join(' ')).toContain(subject);
});
