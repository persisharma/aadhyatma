import { syntheticLearningChart } from '@/panchang/__tests__/fixtures/learningChart';
import { buildDashaGuide } from '@/panchang/dashaGuide';
import { DASHA_GUIDE_COPY } from '@/panchang/dashaGuideContent';
import { computeVimshottariDasha } from '@/panchang/kundali';
import { kannadaTextKitSafe } from '../kannadaTextKitSafe';
import { regionalDashaGuide } from '../regionalDashaGuide';
import { regionalLabel } from '../regionalLabels';

const scripts = {
  gu: /[\u0a80-\u0aff]/u,
  kn: /[\u0c80-\u0cff]/u,
  mr: /[\u0900-\u097f]/u,
  te: /[\u0c00-\u0c7f]/u,
};

test.each(['gu', 'kn', 'mr', 'te'] as const)('all nine guide lessons and practices have paired copy in %s', lang => {
  const check = ({ hi, en }: { hi: string; en: string }) => {
    const value = regionalLabel(lang, hi, en);
    if (!value || !scripts[lang].test(value) || /[a-z]/i.test(value)) throw new Error(`${lang} ${en}: ${value}`);
    if (lang === 'kn') expect(kannadaTextKitSafe(value)).toBe(value);
    return value;
  };
  Object.values(DASHA_GUIDE_COPY).forEach(check);
  const at = new Date(30 * 365.25 * 86400000);
  const base = syntheticLearningChart(true, at);
  const seen = new Set<string>();
  for (let i = 0; i < 9; i++) {
    const chart = { ...base, vimshottari: computeVimshottariDasha(i * 360 / 27 + 3, base.input.date) };
    for (const { lord } of chart.vimshottari) {
      const g = buildDashaGuide(chart, lord, at);
      if (!g) continue;
      seen.add(lord);
      const copy = regionalDashaGuide(lang, g)!;
      const native = (value?: string) => {
        if (!value || !scripts[lang].test(value) || /[a-z]|undefined/i.test(value)) throw new Error(`${lang} ${lord}: ${value}`);
        if (lang === 'kn') expect(kannadaTextKitSafe(value)).toBe(value);
      };
      Object.values(copy.accessibility).forEach(native);
      for (const pair of [
        g.title, g.turn, g.lessonsTitle, g.houseHelp, g.houseTile.value, g.signTile.value, g.signTile.sub,
        g.dayHelp, g.malaHelp, ...g.why.flatMap(item => [item.q, item.a]), g.chartQuestion.q, g.chartQuestion.a,
        ...g.facts.flatMap(item => [item.value, item.sub]),
      ]) native(copy.get(pair) ?? regionalLabel(lang, pair.hi, pair.en));
      expect(copy.get(g.malaHelp)).toContain('108');
      expect(copy.get(g.turn)).toContain(String(g.displayFacts.endAge));
      if (g.begins) native(copy.get(g.begins));
      if (g.progress) {
        native(copy.span(g.progress.elapsedEn));
        native(copy.span(g.progress.leftEn));
      }
      for (const date of [g.datesEn, ...g.antars.map(antar => antar.datesEn)]) {
        native(copy.dates(date));
        expect(copy.dates(date).match(/\d+/g)?.join()).toBe(date.match(/\d+/g)?.join());
      }
      for (const text of [g.meaning, g.nature, g.theme, g.note, g.houseTile.sub]) check(text);
      g.lessons.forEach(lesson => { check(lesson.word); check(lesson.plain); });
      expect(check({ hi: g.signifies.hi.join(' · '), en: g.signifies.en.join(' · ') }).split(' · ')).toHaveLength(g.signifies.hi.length);
      for (const list of [g.rules, g.daanItems, g.sevaItems]) {
        expect(list.hi).toHaveLength(list.en.length);
        list.hi.forEach((hi, n) => check({ hi, en: list.en[n] }));
      }
      if (g.daanNote) check(g.daanNote);
      g.daanCauses.forEach(cause => check(cause.name));
      g.facts.forEach(fact => check(fact.label));
    }
  }
  expect(seen.size).toBe(9);
});
