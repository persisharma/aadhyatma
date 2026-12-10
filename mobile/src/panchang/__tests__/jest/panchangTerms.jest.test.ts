/**
 * W23 — the Panchang explainer carries only copy this repo already ships.
 *
 * The rule (RULEBOOK §9, §11; plan Q8): no newly written devotional or
 * astrological explanation. These tests make that mechanical — every paragraph a
 * sheet can show must be a verbatim part of the Sanatan Parichay "time" lesson,
 * and a term without shipped copy must have no sheet.
 */
import content from '@/data/sanatan-parichay/content.json';
import { experiences } from '@/data/sanatan-parichay/experience';
import { EXPLAINED_PANCHANG_TERMS, PANCHANG_TERMS_AWAITING_COPY } from '../../panchangTermIds';
import { getPanchangTerm, PANCHANG_TERM_LESSON_ID } from '../../panchangTerms';

const lesson = content.topics.find((topic) => topic.id === PANCHANG_TERM_LESSON_ID)!;
const experience = experiences[PANCHANG_TERM_LESSON_ID];

/** Everything the lesson ships, per language. */
const shipped = [0, 1].map((langIndex) =>
  [
    ...lesson.pages.map((page) => page[langIndex]),
    experience.answer[langIndex],
    experience.takeaway[langIndex],
    ...experience.terms.map((term) => `${term.name[langIndex]}: ${term.meaning[langIndex]}`),
  ].join('\n\n')
);

test('the source lesson is published', () => {
  expect(lesson.status).toBe('published');
});

test.each(EXPLAINED_PANCHANG_TERMS)('%s: every paragraph is verbatim lesson text, in both languages', (id) => {
  const entry = getPanchangTerm(id);
  expect(entry).not.toBeNull();
  expect(entry!.paragraphs.length).toBeGreaterThan(0);
  for (const [hi, en] of entry!.paragraphs) {
    expect(hi.trim().length).toBeGreaterThan(20);
    expect(en.trim().length).toBeGreaterThan(20);
    expect(shipped[0]).toContain(hi);
    expect(shipped[1]).toContain(en);
  }
});

test('each explained term is actually named in the passage it shows', () => {
  expect(getPanchangTerm('tithi')!.paragraphs.map((pair) => pair[1]).join(' ')).toMatch(/tithi/i);
  expect(getPanchangTerm('nakshatra')!.paragraphs.map((pair) => pair[1]).join(' ')).toMatch(/nakshatra uses/i);
  expect(getPanchangTerm('yoga')!.paragraphs.map((pair) => pair[1]).join(' ')).toMatch(/yoga uses/i);
  expect(getPanchangTerm('karana')!.paragraphs.map((pair) => pair[1]).join(' ')).toMatch(/Karana is half a tithi|Half a tithi/);
  expect(getPanchangTerm('nakshatra')!.paragraphs.map((pair) => pair[0]).join(' ')).toMatch(/नक्षत्र/);
});

test('a term without shipped copy has no sheet', () => {
  const explained: readonly string[] = EXPLAINED_PANCHANG_TERMS;
  for (const id of PANCHANG_TERMS_AWAITING_COPY) {
    expect(explained).not.toContain(id);
    expect(getPanchangTerm(id as never)?.paragraphs.join('') ?? '').not.toMatch(/Rahu|Choghadiya|Abhijit|amanta/i);
  }
  // The awaiting list is the editorial to-do; it must name the surfaces the
  // audit asked about so they cannot be silently forgotten.
  expect(PANCHANG_TERMS_AWAITING_COPY).toEqual(expect.arrayContaining(['choghadiya', 'rahu-kaal', 'calendar-system']));
});
