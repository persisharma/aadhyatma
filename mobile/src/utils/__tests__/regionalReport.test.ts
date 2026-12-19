import { syntheticLearningChart } from '@/panchang/__tests__/fixtures/learningChart';
import { buildKundaliReport } from '@/panchang/kundaliReport';
import { getCurrentDasha } from '@/panchang/kundali';
import { formatIstDateEn } from '@/panchang/reportFormat';
import { kannadaTextKitSafe } from '../kannadaTextKitSafe';
import { dateLabel } from '../regionalDashaGuide';
import { regionalLabel, regionalLabels } from '../regionalLabels';
import { regionalReport } from '../regionalReport';

const now = new Date('2026-10-03T11:30:00Z');
const scripts = {
  gu: /[\u0a80-\u0aff]/u,
  kn: /[\u0c80-\u0cff]/u,
  mr: /[\u0900-\u097f]/u,
  te: /[\u0c00-\u0c7f]/u,
};

test.each(['gu', 'kn', 'mr', 'te'] as const)('report reads the original facts, dates and age-specific houses in %s', lang => {
  for (const [year, name] of [[1970, '@0'], [2012, '@1'], [2026, null], [2026, '@2']] as const) {
    const chart = syntheticLearningChart(false, new Date(Date.UTC(year, 0, 1)));
    const report = buildKundaliReport(chart, {
      name, birthDateLabelHi: '1', birthDateLabelEn: '1', birthTimeLabel: '13:01', cityNameHi: '2', cityNameEn: '2',
    }, now, { includeGrahaReadings: true, sadeSatiBoundaryScanDays: 0 });
    const before = JSON.stringify(report);
    const view = regionalReport(lang, chart, report, '01/01/' + year, now);
    expect(view.date).toContain('2026');
    const areas = report.sections.filter(s => s.eyebrowEn === 'Life area');
    expect(areas).toHaveLength(6);
    for (const section of report.sections) {
      if (section.id === 'grahas') continue;
      const text = view.section(section);
      expect(text.facts).toHaveLength(section.facts.length);
      expect(text.body).toHaveLength(section.bodyEn.length);
      expect(text.spoken).toMatch(scripts[lang]);
      expect(text.spoken).not.toMatch(/[a-z]|undefined|NaN/i);
      expect(text.body.join(' ')).not.toMatch(/\)(?:માં|ದಲ್ಲಿ|లో)/u);
      if (section.id === 'lagna') {
        const seat = { gu: 'ભાવમાં (', kn: 'ಭಾವದಲ್ಲಿ (', mr: 'भावात (', te: 'భావంలో (' }[lang];
        expect(text.body[1]).toContain(seat);
      }
      if (lang !== 'mr') expect(text.spoken).not.toMatch(/[\u0900-\u097f]/u);
      if (lang === 'kn') expect(kannadaTextKitSafe(text.spoken)).toBe(text.spoken);
      if (section.id === 'summary') {
        if (name) expect(text.facts[0].value).toBe(name);
        expect(text.spoken).toContain('01/01/' + year);
        expect(text.spoken).toContain('13:01');
      }
      if (section.id === 'combinations') {
        text.body.forEach((line, n) => {
          expect(line).toContain(text.facts[n].value);
          expect(line).not.toBe(section.bodyHi[n]);
          for (const gap of section.bodyEn[n].match(/\d+°\d+′/g) ?? []) expect(line).toContain(gap);
        });
      }
      if (section.id === 'vimshottari') {
        const active = getCurrentDasha(chart, now)!;
        expect(text.body[0]).toContain(dateLabel(lang, formatIstDateEn(active.maha.start)));
        expect(text.body[0]).toContain(dateLabel(lang, formatIstDateEn(active.antar!.end)));
        expect(text.body[1]).not.toBe(section.bodyHi[1]);
        if (name && year === 2026) expect(text.body[0]).toContain(name);
      }
      if (section.id === 'moon') expect(text.body).toHaveLength(year === 2026 ? 3 : 2);
      if (section.id === 'observations') expect(text.body[0]).toContain(view.date);
      if (section.id === 'snapshot') {
        const active = getCurrentDasha(chart, now)!;
        expect(text.spoken).toContain(dateLabel(lang, formatIstDateEn((active.antar ?? active.maha).end)));
        if (year !== 1970 && name) expect(text.title).toContain(name);
      }
      if (areas.includes(section)) {
        text.facts.forEach((f, n) => expect(text.body[n]).toContain(f.label));
        expect(text.body[text.body.length - 1]).not.toBe(section.bodyHi[section.bodyHi.length - 1]);
      }
    }
    expect(JSON.stringify(report)).toBe(before);
  }
});

test('even the longest authored transit paragraph can be looked up, and both sources must match', () => {
  const row = regionalLabels.find(r => r[1].startsWith('Tradition reads Saturn transiting the twelfth house'))!;
  expect(regionalLabel('gu', row[0], row[1])).toBe(row[2]);
  expect(regionalLabel('kn', row[0], row[1])).toBe(row[3]);
  expect(regionalLabel('mr', row[0], row[1])).toBe(row[4]);
  expect(regionalLabel('te', row[0], row[1])).toBe(row[5]);
  expect(regionalLabel('te', row[0] + '!', row[1])).toBeUndefined();
  expect(regionalLabel('te', row[0], row[1] + '!')).toBeUndefined();
});
