import content from '../sanatan-parichay/content.json';
import { paginateProse } from '@/utils/shareCardPages';
import { regionalLabel } from '@/utils/regionalLabels';
import { regionalText } from '@/utils/regionalProse';
import { contentByLang } from '@/utils/localize';
import { experiences } from '../sanatan-parichay/experience';
import { getSanatanLegend } from '../sanatan-parichay/knowledge';
import {
  getSanatanPageTitles, getSanatanTopic, getSanatanTopics, readingMinutes,
  sanatanNarration, searchSanatanMatches, type Pair,
} from '../sanatan-parichay';

// These are known leaked authoring instructions, not a word-count quality score.
// Editorial/factual acceptance is a separate gate (RULEBOOK §11.18).
const editorialScaffolding = /(?:\b(?:todo|tbd|lorem ipsum|placeholder)\b|explain the plant|needs its own specific source|illustration is an artistic presentation created|use (?:a|the) (?:banner|icon)|add (?:an? )?(?:image|source link)|मूल पाठ यहाँ जोड़ें|यहाँ चित्र जोड़ें|स्रोत जोड़ना है)/i;

describe('Sanatan reader copy acceptance boundary', () => {
  it('catches the prototype instructions which previously reached the reader', () => {
    for (const leaked of [
      'Explain the plant through leaves, beads and marriage.',
      'A mapping to a graha needs its own specific source.',
      'This illustration is an artistic presentation created for the prototype.',
      'मूल पाठ यहाँ जोड़ें',
    ]) expect(leaked).toMatch(editorialScaffolding);
  });

  it.each(content.topics.map(topic => [topic.id, topic] as const))(
    '%s has subject-specific, source-linked reading pages without authoring notes',
    (_id, topic) => {
      expect(topic.reviewStatus).toBe('source-checked-candidate');
      expect(topic.pageTitles).toHaveLength(topic.pages.length);
      expect(new Set(topic.pageTitles.map(title => title[1])).size).toBe(topic.pages.length);
      for (const title of topic.pageTitles) {
        expect(title.every(part => part.trim().length > 0)).toBe(true);
        expect(title[1]).not.toMatch(/^(Introduction|Explore visually|Context & variations)$/);
      }
      for (const page of topic.pages) for (const text of page) {
        expect(text).not.toMatch(editorialScaffolding);
        expect(text).not.toMatch(/https?:\/\//i);
        const paragraphs = text.split(/\n\s*\n/);
        expect(paragraphs.length).toBeGreaterThan(1);
        expect(paragraphs.every(paragraph => /[।.!?][”"')\]]?$/.test(paragraph.trim()))).toBe(true);
      }
      for (const ref of topic.refs) expect(content.sources).toHaveProperty(ref);
    },
  );

  it('exposes subject headings to the actual reader without changing stable page IDs', () => {
    expect(getSanatanTopics().map(topic => topic.id)).toEqual([
      'basics', 'deity', 'thirty', 'dikpal', 'graha', 'symbols', 'forms',
      'plants', 'elements', 'time', 'texts', 'temples', 'rishis',
    ]);
    for (const topic of getSanatanTopics()) expect(getSanatanPageTitles(topic)).toEqual(topic.pageTitles);
    expect(content.source.approvalScope).toContain('requires separate acceptance');
  });
});

it('teaches the four aims and a complete drawing sequence without inventing mandatory stroke rules', () => {
  const topic = getSanatanTopics().find(item => item.id === 'symbols')!;
  for (const term of ['धर्म', 'अर्थ', 'काम', 'मोक्ष']) expect(topic.pages[1][0]).toContain(term);
  for (const term of ['Dharma:', 'Artha:', 'Kama:', 'Moksha:']) expect(topic.pages[1][1]).toContain(term);
  expect(topic.pages[2][0]).toContain('ऊपर का सिरा दाईं ओर, दायाँ नीचे, नीचे वाला बाईं ओर और बायाँ ऊपर');
  expect(topic.pages[2][1]).toContain('top to the right, right downwards, bottom to the left, and left upwards');
  expect(topic.pages[2][1]).toContain('not the only scripturally required stroke order');
  expect(topic.pages[2][1]).toContain('A form without dots is not automatically incorrect');
  expect(topic.pages[2][1]).toContain('Do not label all reverse-facing religious forms inauspicious');
  expect(topic.refs).toEqual(expect.arrayContaining(['HAF-SWASTIKA', 'HA-SWASTIKA', 'AWGP-SWASTIKA']));
});

it('opens the thirty-three lesson with koti as "kinds, not crore" and a recorded dictionary source', () => {
  const topic = getSanatanTopics().find(item => item.id === 'thirty')!;
  const [hindi, english] = topic.pages[0].map(text => text.split(/\n\s*\n/)[0]);
  // Owner's direction, 19 Nov 2026: the meaning of koti leads; it must not wait for the last page.
  expect(hindi).toContain('‘कोटि’ का अर्थ ‘प्रकार’ या ‘श्रेणी’ है, ‘करोड़’ नहीं।');
  expect(english).toContain('koti means “kind” or “class”, not “crore”.');
  expect(getSanatanPageTitles(topic)[0]).toEqual(['कोटि यानी प्रकार, करोड़ नहीं', 'Koti means kinds, not crore']);
  // Apte lists both senses (6: crore, 9: class); the count itself is the Upanishad's.
  expect(topic.refs).toEqual(['BU-MADH', 'BU-MULLER', 'KOTI-APTE']);
  expect(content.sources['KOTI-APTE'].location).toContain('senses 6 and 9');
  // The honest limit stays in the lesson: the passage itself does not use the word.
  expect(topic.pages[2][1]).toContain('does not use the word koti');
});

it.each(['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const)('%s keeps every lesson and individual page within the share limit', lang => {
  const flat = (s: string) => s.trim().replace(/\s+/g, ' ');
  for (const topic of getSanatanTopics()) {
    const title = contentByLang(lang, ...topic.question);
    const whole = sanatanNarration(topic, lang);
    for (const texts of [whole, ...whole.map(page => [page])]) {
      const blocks = texts.map(text => ({ kind: 'para' as const, text }));
      const { pages, truncated, budgetDp } = paginateProse({ title, blocks, lang });
      expect(truncated).toBe(false);
      expect(pages.every(page => page.usedDp <= budgetDp)).toBe(true);
      expect(flat(pages.flatMap(page => page.blocks.map(block => block.text)).join(' '))).toBe(flat(texts.join(' ')));
    }
  }
});

const scripts = { gu: /[અ-હ]/, kn: /[ಅ-ಹ]/, mr: /[अ-ह]/, te: /[అ-హ]/ };
for (const lang of ['gu', 'kn', 'mr', 'te'] as const) {
  it(`every ${lang} lesson, caption, definition, legend and link has an exact source pair`, () => {
    const check = (pair: Pair) => {
      const [hi, en] = pair;
      const native = regionalLabel(lang, hi, en) ?? regionalText(lang, hi, en);
      expect(native).toMatch(scripts[lang]);
      expect(native).not.toMatch(editorialScaffolding);
      expect(native).not.toMatch(/[a-zA-Z\uFFFD]/);
      const numbers = (text: string) => text.match(/\d+(?:[.:]\d+)*/g)?.sort() ?? [];
      expect(numbers(native!)).toEqual(numbers(hi));
      expect(contentByLang(lang, hi, en)).toBe(native);
      return native!;
    };
    for (const topic of getSanatanTopics()) {
      const lesson = experiences[topic.id];
      for (const pair of [topic.question, lesson.answer, lesson.takeaway]) check(pair);
      for (const term of lesson.terms) {
        check(term.name);
        check(term.meaning);
      }
      for (const link of lesson.related) check(link.label);
      for (const section of getSanatanLegend(topic.id)) {
        if (section.heading) check(section.heading);
        for (const row of section.rows) {
          check(row.name);
          if (row.detail) check(row.detail);
        }
      }
      for (const pair of topic.pages) {
        const native = check(pair);
        expect(regionalText(lang, pair[0], pair[1] + ' revised')).toBeUndefined();
        const paragraphs = native.split(/\n\s*\n/);
        expect(paragraphs).toHaveLength(pair[0].split(/\n\s*\n/).length);
        for (const paragraph of paragraphs) {
          expect(paragraph).toMatch(scripts[lang]);
          expect(paragraph).toMatch(/[।.!?][”"')\]]?$/);
        }
        const steps = (text: string) => text.match(/^\d+\. /gm) ?? [];
        expect(steps(native)).toEqual(steps(pair[0]));
      }
    }
  });

  it(`${lang} search, page time and narration use the same complete texts`, () => {
    const t = (pair: Pair) => contentByLang(lang, ...pair);
    for (const topic of getSanatanTopics()) {
      const lesson = experiences[topic.id];
      const narration = sanatanNarration(topic, lang);
      for (const field of [topic.question, ...lesson.terms.map(term => term.name)]) {
        expect(searchSanatanMatches(t(field), t)).toContainEqual({ topic, page: 0 });
      }
      for (const [index, page] of topic.pages.entries()) {
        expect(narration[index]).toContain(t(page));
        const words = narration.slice(index).join(' ').trim().split(/\s+/).length;
        expect(readingMinutes(topic, lang, index)).toBe(Math.ceil(words / 150));
      }
      expect(narration[0].startsWith(t(lesson.answer))).toBe(true);
      for (const term of lesson.terms) expect(narration[0]).toContain(t(term.name) + ': ' + t(term.meaning));
      expect(narration[2].endsWith(t(lesson.takeaway))).toBe(true);
      for (const section of getSanatanLegend(topic.id)) {
        if (section.heading) expect(narration[1]).toContain(t(section.heading));
        if (topic.id === 'elements') continue; // Already taught in the prose.
        for (const { name, detail } of section.rows) {
          expect(narration[1]).toContain(t(name));
          if (detail) expect(narration[1]).toContain(t(detail));
        }
      }
    }
  });
}

it.each([
  ['gu', '‘પ્રકાર’ કે ‘વર્ગ’', '‘કોટિ’ શબ્દ આવતો નથી', 'ચૌદશ 14:15 સુધી', '108 મુક્તિકાની યાદી', 'ઉપરનો છેડો જમણી તરફ, જમણો નીચે, નીચેનો ડાબી તરફ અને ડાબો ઉપર', 'બિંદુ ન હોય એટલા માટે સ્વસ્તિક ખોટું બની જતું નથી'],
  ['kn', '‘ಬಗೆ’ ಅಥವಾ ‘ವರ್ಗ’', '‘ಕೋಟಿ’ ಎಂಬ ಪದ ಬರುವುದಿಲ್ಲ', 'ಚತುರ್ದಶಿ 14:15 ರವರೆಗೆ', '108 ಎಂಬ ಸಂಖ್ಯೆ ಮುಕ್ತಿಕಾದ ಪಟ್ಟಿಗೆ', 'ಮೇಲಿನ ತುದಿಯನ್ನು ಬಲಕ್ಕೆ, ಬಲದ ತುದಿಯನ್ನು ಕೆಳಗೆ, ಕೆಳಗಿನ ತುದಿಯನ್ನು ಎಡಕ್ಕೆ ಮತ್ತು ಎಡದ ತುದಿಯನ್ನು ಮೇಲಕ್ಕೆ', 'ಚುಕ್ಕೆಗಳಿಲ್ಲ ಎಂಬ ಕಾರಣಕ್ಕೆ ಸ್ವಸ್ತಿಕ ತಪ್ಪಾಗುವುದಿಲ್ಲ'],
  ['mr', '‘प्रकार’ किंवा ‘वर्ग’', '‘कोटी’ हा शब्द येत नाही', 'चतुर्दशी 14:15 पर्यंत', '108 ही मुक्तिकेच्या यादीशी', 'वरचं टोक उजवीकडे, उजवं खाली, खालचं डावीकडे आणि डावं वर', 'ठिपके नाहीत एवढ्यावरून स्वस्तिक चुकीचं ठरत नाही'],
  ['te', '‘రకం’ లేదా ‘వర్గం’', '‘కోటి’ అనే పదం రాదు', 'చతుర్దశి 14:15 వరకు', '108 అనేది ముక్తికా జాబితాకు', 'పై చివరను కుడివైపుకు, కుడి చివరను కిందికి, కింది చివరను ఎడమవైపుకు, ఎడమ చివరను పైకి', 'చుక్కలు లేనంత మాత్రాన స్వస్తికం తప్పు కాదు'],
] as const)('%s retains distinctions about koti, end time, the Muktika list and optional dots',
  (lang, kinds, limit, until, muktika, bends, dots) => {
    const page = (id: string, i: number) => contentByLang(lang, ...getSanatanTopic(id)!.pages[i]);
    expect(page('thirty', 0).split('\n')[0]).toContain(kinds);
    expect(page('thirty', 2)).toContain(limit);
    expect(page('time', 2)).toContain(until);
    expect(page('texts', 2)).toContain(muktika);
    expect(page('symbols', 2)).toContain(bends);
    expect(page('symbols', 2)).toContain(dots);
  },
);
