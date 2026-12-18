import * as readingContent from '@/panchang/grahaReadingContent';
import * as engine from '@/panchang/gochar';
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { AppState, Modal, Text, View as mockView } from 'react-native';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { computeKundali, type KundaliChart } from '@/panchang/kundali';
import { birthProfileToInput } from '@/panchang/birthProfiles';
import { computeWeeklyOutlook } from '@/panchang/weeklyOutlook';
import { regionalTransitLabels } from '@/utils/regionalRashifal';
import { computePersonalGuidance } from '@/panchang/gochar';
import { KundaliGochar, TransitDetails, GocharTeaser } from '../KundaliGochar';
import { gocharDate, gocharDegrees } from '../gocharFormat';

let mockFocused = true;
jest.mock('@react-navigation/native', () => ({
  useIsFocused: () => mockFocused,
  useFocusEffect: (cb: () => void) => mockReact.useEffect(cb, [cb]),
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: mockView }));
jest.mock('@/utils/runWhenIdle', () => ({
  runWhenIdle: (cb: () => void) => { cb(); return { cancel() {} }; },
}));

const chart = computeKundali(birthProfileToInput({ cityId: 'chennai', date: '1966-11-03', time: '11:45' }));
const child = computeKundali({ ...chart.input, date: new Date('2025-10-21T04:06Z') });
const at = new Date('2026-12-17T12:00:00+05:30');
const actions = { onChart: jest.fn(), onPractice: jest.fn(), onTransit: jest.fn(), onDasha: jest.fn() };
const gochar = (profile: KundaliChart = chart, date: Date = at) => <KundaliGochar chart={profile} at={date} {...actions} />;
let tree: TestRenderer.ReactTestRenderer;
function show(node: React.ReactElement, lang: Lang = 'en') {
  const el = <GitaLanguageProvider initialLang={lang}>{node}</GitaLanguageProvider>;
  act(() => { if (tree) tree.update(el); else tree = TestRenderer.create(el); });
}
function text() {
  return tree.root.findAllByType(Text).flatMap(t => t.props.children).join(' ');
}
function press(id: string) {
  act(() => tree.root.findByProps({ testID: id }).props.onPress());
}
beforeEach(() => {
  mockFocused = true;
  jest.useFakeTimers({ now: at });
  jest.clearAllMocks();
});
afterEach(() => {
  if (tree) act(() => tree.unmount());
  tree = undefined!;
  jest.useRealTimers();
});

test('IST day and degree labels use the day anchor and truncate to minutes', () => {
  expect(gocharDate(new Date('2026-12-16T18:30Z'), 'en')).toBe('17 Dec 2026 · 06:00 IST');
  expect(gocharDegrees(29.99999)).toBe('29°59′');
});

test('Moon-based prompts have inspectable transit evidence and use the practice from the calculated source', () => {
  show(gochar());
  expect(text()).toContain('Speak clearly, give it time');
  press('gochar-practice');
  expect(actions.onPractice).toHaveBeenCalledWith('sun');
  press('gochar-why');
  expect(text()).toContain('House 3 · courage and effort');
  expect(text()).toContain('House 7 · marriage and partnerships');
  expect(text()).toContain(computePersonalGuidance(chart, at).favourEn);
  press('gochar-compare');
  expect(actions.onChart).toHaveBeenCalledWith(true);
  press('gochar-chart');
  expect(actions.onChart).toHaveBeenLastCalledWith(false);
  press('gochar-dasha');
  expect(actions.onDasha).toHaveBeenCalledTimes(1);
  press('gochar-sati');
  act(() => jest.runAllTimers());
  expect(text()).toContain('3 Jun 2027');
  show(gochar(child));
  expect(text()).not.toMatch(/Sade Sati|Speak clearly|practice|Current Dasha|Supportive|Favourable/);
  expect(text()).toContain('Explore the positions with a parent.');
});

test.each(['gu', 'kn', 'mr', 'te'] as const)('teaser and Today keep both parts of the conversation prompt in %s', lang => {
  const [headline, response] = {
    gu: ['સ્પષ્ટ રીતે કહો, થોડો સમય આપો', 'જવાબ આપવા માટે સમય આપો'],
    kn: ['ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ, ಸ್ವಲ್ಪ ಸಮಯ ಕೊಡಿ', 'ಉತ್ತರಿಸಲು ಸಮಯ ಕೊಡಿ'],
    mr: ['स्पष्ट बोला, थोडा वेळ द्या', 'उत्तर देण्यासाठी वेळ द्या'],
    te: ['స్పష్టంగా మాట్లాడండి, కాస్త సమయం ఇవ్వండి', 'స్పందించడానికి సమయం ఇవ్వండి'],
  }[lang];
  show(<GocharTeaser chart={chart} at={at} onPress={actions.onDasha} />, lang);
  expect(text()).toContain(headline);
  show(gochar(), lang);
  expect(text()).toContain(headline);
  expect(text()).toContain(response);
});

test.each(['gu', 'kn', 'mr', 'te'] as const)('the seven-day view matches the regional transit narration in %s', lang => {
  const { days } = computeWeeklyOutlook(chart, at);
  const labels = regionalTransitLabels(lang);
  show(gochar(), lang);
  press('gochar-week');
  days.forEach((day, i) => {
    press('gochar-day-' + i);
    const copy = labels.day(day);
    expect(copy).not.toMatch(/undefined|[A-Za-z]/);
    expect(text()).toContain(copy);
  });
  show(gochar(child), lang);
  press('gochar-week');
  expect(text()).not.toContain(labels.day(days[0]));
});

test('different Moon sign yields different guidance in both Overview and Today', () => {
  const other = computeKundali({ ...chart.input, date: new Date('1990-03-23T01:00Z') });
  show(<GocharTeaser chart={other} at={at} onPress={actions.onDasha} />);
  expect(text()).not.toContain('Speak clearly, give it time');
  press('gochar-teaser');
  expect(actions.onDasha).toHaveBeenCalledTimes(1);
  show(gochar(other));
  expect(text()).not.toContain('Speak clearly, give it time');
  press('gochar-why');
  expect(text()).toContain(computePersonalGuidance(other, at).pauseEn);
});

test('nine rows lead to the correct transit, week selection and pending scan reset on edited chart or new IST day', () => {
  show(gochar());
  press('gochar-grahas');
  for (const { graha } of chart.grahas) {
    press('gochar-transit-' + graha);
    expect(actions.onTransit).toHaveBeenLastCalledWith(graha);
  }
  press('gochar-week');
  press('gochar-day-5');
  expect(text()).toContain('Vadha tara');
  act(() => jest.runOnlyPendingTimers());
  expect(text()).toContain('Calculating');
  const edited = computeKundali({ ...chart.input, latitude: 21 });
  show(gochar(edited));
  expect(text()).not.toContain('Vadha tara');
  press('gochar-week');
  act(() => jest.runAllTimers());
  expect(text()).toContain('22 Dec 2026');
  show(gochar({ ...edited }));
  expect(text()).not.toContain('22 Dec 2026');
  show(gochar(edited, new Date('2026-12-17T18:30Z')));
  expect(text()).toContain('18 Dec 2026 · 06:00 IST');
  expect(text()).not.toContain('22 Dec 2026');
});

test('a detail compares both origins and hides while practice is focused, and child sees only positions', () => {
  const detail = (person: KundaliChart) => <TransitDetails chart={person} at={at} graha="mars" onClose={actions.onDasha} onPractice={actions.onPractice} />;
  show(detail(chart));
  expect(text()).toContain('19°21′');
  expect(text()).toContain('12°47′');
  expect(text()).toContain('House 8 · sudden changes and hidden matters');
  press('transit-practice');
  expect(actions.onPractice).toHaveBeenCalledWith('mars');
  mockFocused = false;
  show(detail(chart));
  expect(text()).not.toContain('Mars · Gochar');
  mockFocused = true;
  show(detail(chart));
  expect(text()).toContain('Mars · Gochar');
  show(detail(child));
  expect(text()).toContain('12°47′');
  expect(text()).not.toContain('Explore practices');
  press('transit-close');
  expect(actions.onDasha).toHaveBeenCalledTimes(1);
});

test.each<Lang>(['en', 'hi', 'gu', 'kn', 'mr', 'te'])('the week and nine grahas are navigable in %s', lang => {
  show(gochar(), lang);
  press('gochar-grahas');
  expect(text()).toContain('℞');
  press('gochar-week');
  press('gochar-day-6');
  expect(text()).toContain('23');
  if (lang !== 'en') expect(text()).not.toMatch(/Today’s Gochar|Moon in the|Upcoming sign changes/);
});

test('the basis and transit reuse one modal, returning to the previous explanation after practice', () => {
  show(gochar());
  press('gochar-why');
  const sheet = tree.root.findByType(Modal);
  press('gochar-basis-0');
  expect(tree.root.findByType(Modal) === sheet).toBe(true);
  press('transit-practice');
  expect(actions.onPractice).toHaveBeenCalledWith('mars');
  mockFocused = false;
  show(gochar());
  expect(tree.root.findAllByType(Modal)).toHaveLength(0);
  mockFocused = true;
  show(gochar());
  expect(text()).toContain('Mars · Gochar');
  press('transit-close');
  expect(text()).toContain('Start with your birth Moon');
  press('gochar-close');
  expect(tree.root.findAllByType(Modal)).toHaveLength(0);
});

test('week pauses and resumes across background, cancels on blur and cannot publish an old scan', () => {
  const listener = jest.mocked(AppState.addEventListener);
  show(gochar());
  press('gochar-week');
  const callback = listener.mock.calls.find(([event]) => event === 'change')![1];
  act(() => { jest.runOnlyPendingTimers(); callback('background'); jest.runAllTimers(); });
  expect(text()).toContain('Calculating');
  act(() => { callback('active'); jest.runOnlyPendingTimers(); });
  mockFocused = false;
  show(gochar());
  act(() => jest.runAllTimers());
  expect(text()).toContain('Calculating');
  mockFocused = true;
  show(gochar());
  act(() => jest.runAllTimers());
  expect(text()).toContain('22 Dec 2026');
  show(gochar({ ...chart }));
  expect(text()).toContain('Calculating');
  act(() => jest.runAllTimers());
  expect(text()).toContain('22 Dec 2026');

});

test('unapproved practice source suppresses both practice buttons while the transit facts stay available', () => {
  const gate = jest.spyOn(readingContent, 'grahaReadingsApproved').mockReturnValue(false);
  try {
    show(gochar());
    expect(text()).toContain('Speak clearly, give it time');
    expect(tree.root.findAllByProps({ testID: 'gochar-practice' })).toHaveLength(0);
    press('gochar-why');
    press('gochar-basis-0');
    expect(text()).toContain('Mars · Gochar');
    expect(tree.root.findAllByProps({ testID: 'transit-practice' })).toHaveLength(0);
  } finally {
    gate.mockRestore();
  }
});

test('reopening a calculated weekly ingress performs no additional searches, including after returning from practice', () => {
  const profile = { ...chart };
  const scan = jest.spyOn(engine, 'gocharIngressSteps');
  try {
    const week = (open: boolean) => <>
      {gochar(profile)}
      {open && <TransitDetails chart={profile} at={at} graha="mercury" onPractice={actions.onPractice} onClose={actions.onDasha} />}
    </>;
    show(week(false));
    press('gochar-week');
    act(() => jest.runAllTimers());
    press('gochar-ingress-mercury');
    expect(actions.onTransit).toHaveBeenCalledWith('mercury');
    show(week(true));
    expect(text()).toContain('Next change');
    show(week(false));
    show(week(true));
    press('gochar-today');
    press('gochar-week');
    act(() => jest.runAllTimers());
    expect(scan).toHaveBeenCalledTimes(1);
    show(<TransitDetails chart={profile} at={new Date('2026-12-18T06:00Z')} graha="mercury" onPractice={actions.onPractice} onClose={actions.onDasha} />);
    expect(scan).toHaveBeenCalledTimes(2);
  } finally {
    scan.mockRestore();
  }
});

test('opening Saturn from Sade Sati shares the extended search even while it is pending', () => {
  const scan = jest.spyOn(engine, 'gocharIngressSteps');
  try {
    show(gochar({ ...chart }));
    press('gochar-sati');
    press('gochar-sati-transit');
    act(() => jest.runAllTimers());
    expect(text()).toContain('3 Jun 2027');
    press('transit-close');
    press('gochar-sati-transit');
    act(() => jest.runAllTimers());
    expect(scan).toHaveBeenCalledTimes(1);
  } finally {
    scan.mockRestore();
  }
});

test('a cold week yields after at most sixteen evaluations and leaving the tab cancels its next chunk', () => {
  const profile = { ...chart };
  const original = engine.gocharIngressSteps;
  const steps = original(at, false);
  const next = jest.spyOn(steps, 'next');
  const scan = jest.spyOn(engine, 'gocharIngressSteps').mockReturnValue(steps);
  try {
    show(gochar(profile));
    expect(scan).not.toHaveBeenCalled();
    press('gochar-week');
    act(() => jest.runOnlyPendingTimers());
    const count = next.mock.calls.length;
    expect(count).toBeGreaterThan(0);
    expect(count).toBeLessThanOrEqual(16);
    press('gochar-today');
    act(() => jest.runAllTimers());
    expect(next).toHaveBeenCalledTimes(count);
  } finally {
    scan.mockRestore();
  }
});
