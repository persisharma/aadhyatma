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
