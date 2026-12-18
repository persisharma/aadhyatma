import { syntheticLearningChart } from '@/panchang/__tests__/fixtures/learningChart';
import { buildPrashnaAnswer } from '@/panchang/prashna';
import { composePrashnaGuidance } from '@/panchang/prashnaGuidance';
import { PRASHNA_PURPOSES } from '@/panchang/prashnaPurposes';
import { questionsForPurpose } from '@/panchang/prashnaQuestions';
import { kannadaTextKitSafe } from '../kannadaTextKitSafe';
import { contentByLang, meaningByLang } from '../localize';
import { purposeSpoken, regionalPrashna } from '../regionalPrashna';

const date = new Date('2026-09-07T10:00:00Z');
const scripts = { gu: /[\u0a80-\u0aff]/u, kn: /[\u0c80-\u0cff]/u, mr: /[\u0900-\u097f]/u, te: /[\u0c00-\u0c7f]/u };
const answers = PRASHNA_PURPOSES.flatMap(p => [true, false].map(adult => ({
  p, answer: buildPrashnaAnswer(syntheticLearningChart(adult, date), p.id, date, { gocharScanDays: 0 }),
})));

test.each(['gu', 'kn', 'mr', 'te'] as const)('Prashna uses the computed count for factors and practice notes in %s', lang => {
  const [one, more, factor] = {
    gu: ['કારક ગ્રહનું', 'કારક ગ્રહોનું', '1 સ્વતંત્ર પરિબળ '],
    kn: ['ಕಾರಕ ಗ್ರಹವನ್ನು', 'ಕಾರಕ ಗ್ರಹಗಳನ್ನು', '1 ಸ್ವತಂತ್ರ ಅಂಶ.'],
    mr: ['कारक ग्रहाचे', 'कारक ग्रहांचे', '1 स्वतंत्र घटक '],
    te: ['కారక గ్రహాన్ని', 'కారక గ్రహాలను', '1 స్వతంత్ర అంశం.'],
  }[lang];
  for (const { p, answer } of answers.filter(x => !x.answer.gated)) {
    const practice = regionalPrashna(lang, answer)!(answer.practiceNoteHi, answer.practiceNoteEn);
    expect(practice).toContain(p.karakas.length === 1 ? one : more);
  }
  const sample = answers.find(x => !x.answer.gated)!.answer;
  const g = composePrashnaGuidance(sample);
  const render = regionalPrashna(lang, { ...sample, supportGroups: 1, resistGroups: 0 }, g)!;
  expect(render(sample.aadhaarIntroHi, sample.aadhaarIntroEn)).toContain(factor);
});

test.each(['gu', 'kn', 'mr', 'te'] as const)('Prashna keeps the selected advice and age restrictions in %s', lang => {
  const check = (value?: string) => {
    expect(value).toMatch(scripts[lang]);
    expect(value).not.toMatch(/[a-z]/i);
    if (lang !== 'mr') expect(value).not.toMatch(/[\u0900-\u097f]/u);
    if (lang === 'kn') expect(kannadaTextKitSafe(value!)).toBe(value);
  };
  const questions = new Set<string>();
  for (const { p, answer } of answers) {
    check(contentByLang(lang, p.askHi, p.askEn));
    const label = purposeSpoken(lang, p, !answer.gated);
    check(label);
    expect(label).toContain(contentByLang(lang, p.nameHi, p.nameEn));
    if (answer.gated) expect(label).toContain(String(p.minAge));
    for (const q of questionsForPurpose(p.id)) {
      for (const pair of [q.label, ...q.actions, q.caution]) {
        questions.add(pair.en);
        check(meaningByLang(lang, pair.hi, pair.en));
      }
      const g = composePrashnaGuidance(answer, q.id);
      const before = JSON.stringify([answer, g]);
      const render = regionalPrashna(lang, answer, g)!;
      check(render(answer.footerHi, answer.footerEn));
      if (answer.gated) {
        expect(g).toBeNull();
        expect(render(answer.gateReasonHi!, answer.gateReasonEn!)).toContain(String(p.minAge));
        continue;
      }
      expect(g?.questionId).toBe(q.id);
      check(render(answer.practiceNoteHi, answer.practiceNoteEn));
      check(render(answer.aadhaarIntroHi, answer.aadhaarIntroEn));
      for (const f of [...answer.supports, ...answer.resists, ...answer.qualifies]) check(render(f.textHi, f.textEn));
      for (const w of answer.windows) {
        check(render(w.labelHi, w.labelEn));
        const detail = render(w.labelHi + ' · ' + w.textHi, w.labelEn + ' · ' + w.textEn);
        check(detail);
        expect(detail).toContain(render(w.labelHi, w.labelEn)!);
        expect(detail).not.toMatch(/\)(?:ಕ್ಕೆ|తో)/u);
      }
      for (const pair of [g!.title, g!.summary, g!.parentNote, g!.caution, g!.timing.text,
        ...g!.actions.map(a => a.text), ...g!.insights.flatMap(x => [x.title, x.meaning])]) {
        if (pair) check(render(pair.hi, pair.en));
      }
      if (['santan', 'swasthya', 'man'].includes(p.id)) {
        expect(render(g!.summary.hi, g!.summary.en)).toBe(meaningByLang(lang, q.caution.hi, q.caution.en));
        expect(g!.timing.windowIds).toEqual([]);
      }
      expect(JSON.stringify([answer, g])).toBe(before);
    }
  }
  expect(questions.size).toBe(61);
});
