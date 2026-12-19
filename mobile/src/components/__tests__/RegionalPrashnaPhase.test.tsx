import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { syntheticLearningChart } from '@/panchang/__tests__/fixtures/learningChart';
import { phaseDecisionCopy } from '@/panchang/prashnaDecisionCopy';
import { buildPrashnaPhase } from '@/panchang/prashnaPhase';
import { questionsForPurpose } from '@/panchang/prashnaQuestions';
import { kannadaTextKitSafe } from '@/utils/kannadaTextKitSafe';
import { regionalDecision, regionalPhase } from '@/utils/regionalPhase';
import PrashnaPhaseContent from '../PrashnaPhaseContent';

const langs = ['gu', 'kn', 'mr', 'te'] as const;
const scripts = { gu: /[\u0a80-\u0aff]/u, kn: /[\u0c80-\u0cff]/u, mr: /[\u0900-\u097f]/u, te: /[\u0c00-\u0c7f]/u };
const chart = syntheticLearningChart(true);
const date = new Date('2026-09-07T10:00:00Z');
const purposes = ['naukri', 'vyapar', 'vidya', 'dhan', 'vivah', 'yatra'] as const;
const phases = purposes.flatMap(id => questionsForPurpose(id).map(q => buildPrashnaPhase(chart, id, date, q.id)!));

test.each(langs)('every adult question and tone has a distinct source match in %s', lang => {
  expect(phases).toHaveLength(13);
  for (const ph of phases) {
    const before = JSON.stringify(ph);
    for (const tone of ['supportive', 'mixed', 'active', 'effort', 'limited'] as const) {
      const copy = phaseDecisionCopy(ph.purposeId, ph.questionId, tone);
      for (const p of Object.values(copy)) {
        expect(regionalDecision(lang, p)).toMatch(scripts[lang]);
        expect(regionalDecision(lang, { ...p, en: p.en + '!' })).toBeUndefined();
      }
    }
    const get = regionalPhase(lang, ph)!;
    const d = ph.decision!;
    const parts = [ph.title, ph.summary, ph.limitation, ph.currentPeriod?.label,
      ...ph.signals.flatMap(s => [s.title, s.meaning, s.text]), ...ph.directions.flatMap(s => [s.label, s.text]),
      ...[...d.inFavour, ...d.against].flatMap(r => [r.title, r.text, r.reference]),
      ph.next?.date, ph.next?.title, ph.next?.text];
    for (const part of parts) {
      if (!part) continue;
      const text = get(part);
      expect(text).toMatch(scripts[lang]);
      expect(text).not.toMatch(/[a-z]/i);
      if (lang !== 'mr') expect(text).not.toMatch(/[\u0900-\u097f]/u);
      if (lang === 'kn') expect(kannadaTextKitSafe(text)).toBe(text);
    }
    expect(JSON.stringify(ph)).toBe(before);
  }
});

test.each(langs)('job change shows the decision, then its expanded evidence in %s', lang => {
  const phase = phases.find(p => p.questionId === 'job-switch')!;
  const get = regionalPhase(lang, phase)!;
  let tree!: ReactTestRenderer;
  act(() => { tree = create(<PrashnaPhaseContent phase={phase} lang={lang} />); });
  try {
    const rendered = () => tree.root.findAllByType(Text).map(t => [t.props.children].flat().join('')).join('\n');
    const d = phase.decision!;
    for (const p of [d.prompt, d.headline, d.nextStep, phase.limitation]) expect(rendered()).toContain(get(p));
    const toggle = () => tree.root.findByProps({ testID: 'prashna-basis-toggle' });
    expect(toggle().props.accessibilityState.expanded).toBe(false);
    act(() => toggle().props.onPress());
    expect(toggle().props.accessibilityState.expanded).toBe(true);
    const expanded = rendered();
    expect(expanded).not.toMatch(/undefined|NaN/);
    if (lang !== 'mr') expect(expanded).not.toMatch(/[\u0900-\u097f]/u);
    if (lang === 'kn') expect(kannadaTextKitSafe(expanded)).toBe(expanded);
    phase.signals.forEach((signal, n) => {
      expect(expanded).toContain(get(signal.text));
      const chain = tree.root.findByProps({ testID: 'prashna-chain-' + n, accessible: true });
      expect(chain.props.accessibilityLabel).toContain(get(signal.title));
    });
    act(() => toggle().props.onPress());
    expect(toggle().props.accessibilityState.expanded).toBe(false);
  } finally {
    act(() => tree.unmount());
  }
});

test('the entire decision catalogue has unique bilingual keys, including the superseded fallback', () => {
  const { rows, source } = require('@/data/kundali/regional-decisions.json');
  expect(source.verified).toBe(false);
  expect(rows).toHaveLength(108);
  const seen = new Set<string>();
  for (const [hi, en, ...copy] of rows) {
    seen.add(JSON.stringify([hi, en]));
    expect(copy).toHaveLength(4);
    langs.forEach((lang, index) => {
      expect(copy[index]).toMatch(scripts[lang]);
      expect(regionalDecision(lang, { hi, en })).toBe(copy[index]);
      expect(regionalDecision(lang, { hi: hi + '!', en })).toBeUndefined();
      expect(regionalDecision(lang, { hi, en: en + '!' })).toBeUndefined();
    });
    expect(kannadaTextKitSafe(copy[1])).toBe(copy[1]);
  }
  expect(seen.size).toBe(rows.length);
  const selected = new Set(phases.flatMap(ph => (['supportive', 'mixed', 'active', 'effort', 'limited'] as const)
    .flatMap(tone => Object.values(phaseDecisionCopy(ph.purposeId, ph.questionId, tone))
      .map(({ hi, en }) => JSON.stringify([hi, en])))));
  expect(selected.size).toBe(107);
  expect([...seen].filter(key => !selected.has(key))).toEqual([expect.stringContaining('before leaving.')]);
});

test.each(langs)('the decision keeps uncertainty and consent explicit in %s', lang => {
  const i = langs.indexOf(lang);
  const job = phaseDecisionCopy('naukri', 'job-switch', 'effort');
  const course = phaseDecisionCopy('vidya', 'study-course', 'active');
  const marriage = phaseDecisionCopy('vivah', 'general', 'limited');
  expect(regionalDecision(lang, job.nextStep)).toContain(['રાજીનામું ન આપો', 'ರಾಜೀನಾಮೆ ನೀಡಬೇಡಿ', 'राजीनामा देऊ नका', 'రాజీనామా చేయకండి'][i]);
  expect(regionalDecision(lang, course.headline)).toContain(['નક્કી થતો નથી', 'ಆಯ್ಕೆ ಮಾಡಲಾಗದು', 'ठरत नाही', 'ఎంచుకోలేం'][i]);
  expect(regionalDecision(lang, marriage.nextStep)).toContain(['બંનેની સંમતિ', 'ಇಬ್ಬರ ಒಪ್ಪಿಗೆ', 'दोघांची संमती', 'ఇద్దరి సమ్మతి'][i]);
});

test.each(langs)('decision references distinguish one house from several without changing their order in %s', lang => {
  const i = langs.indexOf(lang);
  const counts = new Set<number>();
  for (const phase of phases) {
    const get = regionalPhase(lang, phase)!;
    for (const reason of [...phase.decision!.inFavour, ...phase.decision!.against]) {
      const signal = phase.signals.find(s => s.id === reason.signalId)!;
      const houses = signal.houses;
      if (signal.layer === 'natal' || !houses.length) continue;
      counts.add(houses.length);
      const label = signal.layer === 'dasha'
        ? (houses.length === 1 ? ['સંબંધિત ભાવ', 'ಸಂಬಂಧಿಸಿದ ಭಾವ', 'संबंधित भाव', 'సంబంధిత భావం']
          : ['સંબંધિત ભાવ', 'ಸಂಬಂಧಿಸಿದ ಭಾವಗಳು', 'संबंधित भाव', 'సంబంధిత భావాలు'])
        : (houses.length === 1 ? ['પ્રશ્નનો ભાવ', 'ಪ್ರಶ್ನೆಯ ಭಾವ', 'प्रश्नाचा भाव', 'ప్రశ్నకు సంబంధించిన భావం']
          : ['પ્રશ્નના ભાવ', 'ಪ್ರಶ್ನೆಯ ಭಾವಗಳು', 'प्रश्नाचे भाव', 'ప్రశ్నకు సంబంధించిన భావాలు']);
      expect(get(reason.reference)).toContain(label[i] + ' ' + houses.join(', '));
    }
  }
  expect([...counts].sort()).toEqual([1, 2, 3]);
});

test('phase text uses inflected names and separates multi-part topics', () => {
  const phase = phases.find(p => p.questionId === 'job-switch')!;
  const transit = phase.signals.find(s => s.id === 'transit-jupiter')!;
  const natal = phase.signals.find(s => s.layer === 'natal')!;
  const get = regionalPhase('mr', phase)!;
  expect(get(transit.text)).toContain('लग्नापासून भाव क्रमांक 11');
  expect(get(transit.text)).toContain('जन्मचंद्रापासून भाव क्रमांक 5');
  expect(get(transit.text)).toContain('स्थानामुळे');
  expect(regionalPhase('te', phase)!(natal.meaning)).toContain('బుధుడి స్థితి');
  expect(regionalPhase('kn', phase)!(natal.meaning)).toContain('ಮುತುವರ್ಜಿ ಮತ್ತು ಪ್ರಯತ್ನ');
  const study = phases.find(p => p.questionId === 'study-exam')!;
  const period = study.signals.find(s => s.id === 'dasha-maha')!;
  expect(regionalPhase('gu', study)!(period.meaning)).toContain('શિક્ષણ અને સર્જનાત્મક કામ · માર્ગદર્શન અને અભ્યાસ');
});
