import { formatLocation } from '../formatLocation';
import { dynamicLabel } from '../dynamicLabel';
import { saptahDays } from '../../data/bhagavat-saptah';
import { syntheticLearningChart } from '@/panchang/__tests__/fixtures/learningChart';
import { computeDetailedRashifal } from '@/panchang/rashifalReading';
import { BACKUP_GROUP_LABELS, BACKUP_KEYS } from '../../backup/registry';
import { LENS_REGISTRY, LENS_GROUP_LABELS } from '../../panchang/lensRegistry';
import { regionalLabel, regionalLabels } from '../regionalLabels';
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

it('uses authored names and examples for all calendar filters and group headings', () => {
  const pairs = [
    ...LENS_REGISTRY.flatMap(lens => [[lens.nameHi, lens.nameEn], [lens.exampleHi, lens.exampleEn]]),
    ...Object.values(LENS_GROUP_LABELS).map(group => [group.hi, group.en]),
  ];
  for (const [hi, en] of pairs) {
    for (const lang of ['gu', 'kn', 'mr', 'te'] as const) {
      expect(regionalLabel(lang, hi, en)).toBeDefined();
      expect(contentByLang(lang, hi, en)).toBe(regionalLabel(lang, hi, en));
    }
  }
});

it.each(['gu', 'kn', 'mr', 'te'] as const)('counts distinct grahas across both periods in a personal Rashifal note in %s', lang => {
  const chart = syntheticLearningChart(true, new Date(0));
  const moon = chart.grahas.find(g => g.graha === 'moon')!;
  const [one, two] = { gu: ['આ ગ્રહનો', 'આ બંને ગ્રહોનો'], kn: ['ಈ ಗ್ರಹದ', 'ಈ ಎರಡೂ ಗ್ರಹಗಳ'],
    mr: ['या ग्रहाचा', 'या दोन्ही ग्रहांचा'], te: ['ఈ గ్రహం', 'ఈ రెండు గ్రహాలు'] }[lang];
  for (const [year, id, word] of [[1970, 'work', one], [1971, 'work', two], [1971, 'money', one]] as const) {
    const reading = computeDetailedRashifal(new Date(Date.UTC(year, 0, 7, 10)), moon.rashiIndex, chart);
    const { hi, en } = reading.areas.find(a => a.id === id)!.personalNote!;
    const copy = meaningByLang(lang, hi, en);
    expect(copy).toContain(word);
    expect(copy.split(' · ')).toHaveLength(en.split(' · ').length);
  }
});

it('names the opening phase of Sade Sati consistently in both Telugu headings', () => {
  const phase = contentByLang('te', 'प्रथम चरण (उदय)', 'first phase (rising)');
  expect(phase).toBe('మొదటి దశ (ఆరంభం)');
  expect(contentByLang('te', 'साढ़े साती · प्रथम चरण (उदय)', 'Sade Sati · first phase (rising)'))
    .toBe('ఏలినాటి శని · ' + phase);
});

it('uses the same Gujarati sign names in Vashya guidance as in the chart', () => {
  const guidance = contentByLang('gu',
    'चन्द्र राशि और धनु-मकर के ठीक १५° विभाजन से वश्य वर्ग।',
    'Uses Moon sign and the exact 15° Sagittarius/Capricorn Vashya splits.');
  expect(guidance).toContain(contentByLang('gu', 'धनु', 'Dhanu'));
  expect(guidance).toContain(contentByLang('gu', 'मकर', 'Makara'));
  expect(guidance).toContain('૧૫°');
});

it.each(['gu', 'kn', 'mr', 'te'] as const)('translates every backup group and conflict label in %s', lang => {
  const pairs = [
    ...Object.values(BACKUP_GROUP_LABELS),
    ...BACKUP_KEYS.map(entry => ({ hi: entry.labelHi, en: entry.labelEn })),
  ];
  const missing = pairs.filter(({ hi, en }) => !regionalLabel(lang, hi, en));
  expect(missing).toEqual([]);
  const settings = BACKUP_KEYS.filter(entry => entry.labelHi === 'साधना');
  const names = settings.map(entry => contentByLang(lang, entry.labelHi, entry.labelEn));
  expect(new Set(names).size).toBe(settings.length);
});

it.each(['gu', 'kn', 'mr', 'te'] as const)('keeps transit markers and birth-tool terms consistent in %s', lang => {
  const retrograde = contentByLang(lang, 'वक्री', 'Retrograde');
  expect(contentByLang(lang, '℞ वक्री', '℞ retrograde')).toBe('℞ ' + retrograde);
  expect(contentByLang(lang, 'पद', 'Pada')).toBe({ gu: 'ચરણ', kn: 'ಪಾದ', mr: 'चरण', te: 'పాదం' }[lang]);
  for (const pair of [
    ['पहली ध्वनि', 'First sound'], ['हटाएँ', 'Clear'], ['मिनट', 'min'],
    ['बदलाव', 'Changes'], ['वही राशि', 'Same sign'], ['ग्रहों की स्थिति', 'Graha positions'],
    ['मनन', 'Reflective'], ['संतुलित', 'Steady'], ['नए घर की वास्तु दिशा', 'Vastu directions for the new home'],
    ['नया घर मापें', 'Measure the new home'],
  ]) expect(regionalLabel(lang, pair[0], pair[1])).toBeDefined();
});

it.each(['gu', 'kn', 'mr', 'te'] as const)('resolves both parts of each saved location without changing numbers in %s', lang => {
  const captured = (sourceId: string, chapter = 2, verseIndex = 2) => {
    const { hi, en } = formatLocation({ sourceId, chapter, verseIndex, updatedAt: 1 });
    const location = regionalLabel(lang, hi, en);
    expect(location).toBeDefined();
    expect(contentByLang(lang, hi, en)).toBe(location);
    expect(location?.match(/\d+/g)).toEqual(en.match(/\d+/g));
    expect(contentByLang('hi', hi, en)).toBe(hi);
    expect(contentByLang('en', hi, en)).toBe(en);
    return location;
  };
  for (const { day, count } of saptahDays) for (let i = 0; i < count; i++) {
    expect(captured('bhagavat-saptah', day, i)).toBe(dynamicLabel(lang, '', '', 'storyDay', day, i + 1));
  }
  for (const id of ['hanuman-chalisa', 'garud-puran', 'bhagavad-gita', 'sundarkand', 'srimad-bhagavatam', 'vishnu-sahasranama',
    'shiva-strotam', 'ramcharitmanas', 'valmiki-ramayan', 'katha-vachan']) captured(id);
  expect(captured('bhagavad-gita')).toBe({
    gu: 'અધ્યાય 2 · શ્લોક 3', kn: 'ಅಧ್ಯಾಯ 2 · ಶ್ಲೋಕ 3', mr: 'अध्याय 2 · श्लोक 3', te: 'అధ్యాయం 2 · శ్లోకం 3',
  }[lang]);
  expect(captured('garud-puran')).toBe({
    gu: 'પાઠ 2 · પાનું 3', kn: 'ಪಾಠ 2 · ಪುಟ 3', mr: 'पाठ 2 · पान 3', te: 'పాఠం 2 · పేజీ 3',
  }[lang]);
  expect(regionalLabel(lang, 'दिन 2 · प्रसंग 3', 'Day 2 · Story 4')).toBeUndefined();
  expect(regionalLabel(lang, 'दिन 2 · प्रसंग 3', 'Day 1 · Story 3')).toBeUndefined();
  expect(regionalLabel(lang, 'दिन 2 · प्रसंग 3', 'Day 2 · Verse 3')).toBeUndefined();
  expect(regionalLabel(lang, 'अध्याय 2 · श्लोक 3', 'Chapter 2 · Verse 3 · note')).toBeUndefined();
});
