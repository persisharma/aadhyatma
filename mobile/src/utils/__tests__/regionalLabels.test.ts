import { getSanatanTopics, searchSanatanTopics } from '../../data/sanatan-parichay';
import { regionalLabels } from '../regionalLabels';
import { contentByLang, meaningByLang, verseLinesByLang, verseMeaningByLang } from '../localize';
import { orderTitlesByLanguage } from '../titleByLanguage';

it('resolves every exact pair on menus and cards in all six languages', () => {
  const keys = new Set<string>();
  for (const row of regionalLabels) {
    const [hi, en] = row;
    keys.add(JSON.stringify([hi, en]));
    expect(row[2]).toMatch(/[઀-૿]/);
    expect(row[3]).toMatch(/[ಀ-೿]/);
    expect(row[4]).toMatch(/[ऀ-ॿ]/);
    expect(row[5]).toMatch(/[ఀ-౿]/);
    (['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const).forEach((lang, i) => {
      expect(contentByLang(lang, hi, en)).toBe(row[i]);
      expect(meaningByLang(lang, hi, en)).toBe(row[i]);
      const titles = orderTitlesByLanguage(lang, hi, en, { devPrimary: 18, devSecondary: 14, latPrimary: 18, latSecondary: 14 });
      expect(titles.primary.text).toBe(row[i]);
    });
  }
  expect(keys.size).toBe(regionalLabels.length);
});

it('distinguishes civil dates from lunar birthdays and never rewrites recitation lines', () => {
  expect(contentByLang('mr', 'जन्म तिथि', 'Birth date')).toBe('जन्मतारीख');
  expect(contentByLang('mr', 'जन्म तिथि', 'Janma Tithi')).toBe('जन्मतिथी');
  expect(contentByLang('te', 'खोजें', 'Search')).toBe('వెతకండి');
  expect(contentByLang('mr', 'खोजें', 'Other')).toBe('खोजें');
  expect(verseLinesByLang('mr', ['खोजें'], ['Search'])).toEqual(['खोजें']);
});

it('uses authored prose for legacy messages without treating a verse meaning as UI', () => {
  const meaningHi = 'खोजें';
  const meaningEn = 'Search';
  expect(meaningByLang('te', meaningHi, meaningEn)).toBe('వెతకండి');
  expect(verseMeaningByLang('mr', { meaningHi, meaningEn })).toBe(meaningHi);
  expect(verseMeaningByLang('mr', { meaningHi, meaningEn, meaningMr: 'शोध घ्या' })).toBe('शोध घ्या');
});

it('uses matching reference numbers for regional captions without touching verse text', () => {
  expect(contentByLang('te', 'श्लोक · 2.1.1', 'Shloka · 2.1.1')).toBe('శ్లోకం · 2.1.1');
  expect(contentByLang('gu', 'दोहा · 7ख', 'Doha · 7b')).toBe('દોહો · 7ખ');
  expect(contentByLang('mr', 'पद 4', 'Stanza 4')).toBe('कडवे 4');
  expect(contentByLang('kn', 'अध्याय 18', 'Chapter 18')).toBe('ಅಧ್ಯಾಯ 18');
  expect(contentByLang('mr', 'पद · ३', 'Stanza · 3')).toBe('कडवे · ३');
  expect(contentByLang('te', 'पद · ३', 'Stanza · 3')).toBe('చరణం · ౩');
  expect(contentByLang('mr', 'पद 4', 'Stanza 3')).toBe('पद 4');
  expect(verseLinesByLang('mr', ['पद 4'], ['Stanza 4'])).toEqual(['पद 4']);
});

it('uses the regional lesson titles in Sanatan search and opens their own stable topic', () => {
  const example = {
    gu: 'સ્વસ્તિકનો અર્થ અને તેને દોરવાની રીત',
    kn: 'ಸ್ವಸ್ತಿಕದ ಅರ್ಥ ಮತ್ತು ಅದನ್ನು ಬಿಡಿಸುವ ವಿಧಾನ',
    mr: 'स्वस्तिकाचा अर्थ आणि ते काढण्याची पद्धत',
    te: 'స్వస్తికం అర్థం, గీసే విధానం',
  };
  for (const topic of getSanatanTopics()) {
    for (const lang of ['gu', 'kn', 'mr', 'te'] as const) {
      const title = contentByLang(lang, ...topic.title);
      if (topic.id === 'symbols') expect(title.normalize()).toBe(example[lang].normalize());
      expect(searchSanatanTopics(title)[0]?.id).toBe(topic.id);
      for (const [hi, en] of [topic.title, topic.name, topic.group]) {
        expect(regionalLabels.some(row => row[0] === hi && row[1] === en)).toBe(true);
      }
    }
  }
});
