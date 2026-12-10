/**
 * What the Panchang explainer says (W23, design.md §33).
 *
 * NOTHING here is authored. Every paragraph is taken, by reference, from the
 * Sanatan Parichay lesson "time" (`data/sanatan-parichay`), which already ships
 * and carries its own source credits and review record: the lesson's one-line
 * answer, its three pages and its glossary terms. A correction to the lesson is
 * therefore a correction here, and `panchangTerms.jest.test.ts` fails if a
 * paragraph stops being a verbatim part of that lesson.
 *
 * Heavy by design (it pulls the lesson content): reach it only through the lazy
 * `PanchangTermSheet`. Tiles import `panchangTermIds.ts`.
 */
import { getSanatanTopic, type Pair } from '@/data/sanatan-parichay';
import { experiences } from '@/data/sanatan-parichay/experience';
import type { PanchangTermId } from './panchangTermIds';

export const PANCHANG_TERM_LESSON_ID = 'time';

export type PanchangTermEntry = {
  id: PanchangTermId;
  title: Pair;
  /** Verbatim lesson passages, in reading order. */
  paragraphs: readonly Pair[];
  /** The lesson the passages come from, for the sheet's attribution line. */
  lessonTitle: Pair;
};

const TITLES: Record<PanchangTermId, Pair> = {
  tithi: ['तिथि', 'Tithi'],
  nakshatra: ['नक्षत्र', 'Nakshatra'],
  yoga: ['नित्य योग', 'Nitya Yoga'],
  karana: ['करण', 'Karana'],
};

/** Split a lesson page into its paragraphs, keeping the Hindi/English pairing. */
function paragraphsOf(page: Pair): Pair[] {
  const hi = page[0].split('\n\n');
  const en = page[1].split('\n\n');
  if (hi.length !== en.length) return [page];
  return hi.map((text, index) => [text, en[index]] as Pair);
}

function glossary(name: string): Pair | null {
  const term = experiences[PANCHANG_TERM_LESSON_ID]?.terms.find((item) => item.name[1] === name);
  return term ? [`${term.name[0]}: ${term.meaning[0]}`, `${term.name[1]}: ${term.meaning[1]}`] : null;
}

/** Null when the lesson is missing or unpublished — the caller shows no sheet. */
export function getPanchangTerm(id: PanchangTermId): PanchangTermEntry | null {
  const topic = getSanatanTopic(PANCHANG_TERM_LESSON_ID);
  const experience = experiences[PANCHANG_TERM_LESSON_ID];
  if (!topic || !experience || topic.pages.length < 3) return null;
  const [whatIsTithi, fiveLimbs, readingUntil] = topic.pages;
  const paragraphs: Pair[] = [];
  if (id === 'tithi') {
    paragraphs.push(experience.answer, ...paragraphsOf(whatIsTithi), ...paragraphsOf(readingUntil).slice(0, 1));
  } else if (id === 'karana') {
    const karana = glossary('Karana');
    if (karana) paragraphs.push(karana);
    paragraphs.push(...paragraphsOf(fiveLimbs));
  } else if (id === 'yoga') {
    paragraphs.push(...paragraphsOf(fiveLimbs));
    const sidereal = glossary('Sidereal');
    if (sidereal) paragraphs.push(sidereal);
  } else {
    paragraphs.push(...paragraphsOf(fiveLimbs));
  }
  if (paragraphs.length === 0) return null;
  return { id, title: TITLES[id], paragraphs, lessonTitle: topic.name };
}
