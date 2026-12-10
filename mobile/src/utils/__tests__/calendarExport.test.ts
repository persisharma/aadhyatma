import { buildIcs, civilDateOf, escapeIcsText, foldIcsLine, icsFilename } from '@/utils/calendarExport';

/**
 * `.ics` export (W20, build checklist C5): an all-day festival is a floating civil
 * date; a muhurat window is two absolute instants in UTC. Getting either wrong puts
 * the event on the wrong day or at the wrong hour in the person's calendar.
 */
const NOW = new Date(Date.UTC(2026, 11, 10, 6, 0, 0));
const unfold = (ics: string) => ics.replace(/\r\n /g, '');
const field = (ics: string, name: string) => unfold(ics).split('\r\n').find((l) => l.startsWith(name));

describe('all-day events (festival and vrat dates)', () => {
  test('are written as a date with no time and no zone, ending the next day', () => {
    const ics = buildIcs({ uid: 'observance-ekadashi-2026-12-20@vedansh.app', title: 'Ekadashi', when: { kind: 'all-day', year: 2026, month: 12, day: 20 } }, NOW)!;
    expect(field(ics, 'DTSTART')).toBe('DTSTART;VALUE=DATE:20261220');
    expect(field(ics, 'DTEND')).toBe('DTEND;VALUE=DATE:20261221');
    expect(ics).not.toMatch(/DTSTART[^\r]*T\d{6}/);
    expect(ics).not.toContain('TZID');
    expect(field(ics, 'TRANSP')).toBe('TRANSP:TRANSPARENT');
  });

  test('roll over month and year ends, and leap days', () => {
    const end = (year: number, month: number, day: number) =>
      field(buildIcs({ uid: 'u', title: 't', when: { kind: 'all-day', year, month, day } }, NOW)!, 'DTEND');
    expect(end(2026, 12, 31)).toBe('DTEND;VALUE=DATE:20270101');
    expect(end(2027, 1, 31)).toBe('DTEND;VALUE=DATE:20270201');
    expect(end(2028, 2, 28)).toBe('DTEND;VALUE=DATE:20280229');
    expect(end(2028, 2, 29)).toBe('DTEND;VALUE=DATE:20280301');
  });

  test('the civil date is the one the screen shows, whatever the device zone offset', () => {
    // A local-midnight Date, as the panchang engine produces: its local Y/M/D is the date.
    expect(civilDateOf(new Date(2026, 11, 14))).toEqual({ year: 2026, month: 12, day: 14 });
    expect(civilDateOf(new Date(2027, 0, 1, 0, 0, 0))).toEqual({ year: 2027, month: 1, day: 1 });
  });

  test('an impossible date is refused rather than silently moved', () => {
    expect(buildIcs({ uid: 'u', title: 't', when: { kind: 'all-day', year: 2026, month: 2, day: 31 } }, NOW)).toBeNull();
    expect(buildIcs({ uid: 'u', title: 't', when: { kind: 'all-day', year: 2026, month: 13, day: 1 } }, NOW)).toBeNull();
    expect(buildIcs({ uid: 'u', title: 't', when: { kind: 'all-day', year: Number.NaN, month: 1, day: 1 } }, NOW)).toBeNull();
  });
});

describe('timed events (muhurat windows)', () => {
  test('are absolute instants in UTC: 09:15–10:40 IST is 03:45–05:10Z', () => {
    const start = new Date('2026-12-14T09:15:00+05:30');
    const end = new Date('2026-12-14T10:40:00+05:30');
    const ics = buildIcs({ uid: 'muhurat-griha-pravesh-1@vedansh.app', title: 'Griha Pravesh muhurat', when: { kind: 'timed', start, end } }, NOW)!;
    expect(field(ics, 'DTSTART')).toBe('DTSTART:20261214T034500Z');
    expect(field(ics, 'DTEND')).toBe('DTEND:20261214T051000Z');
    expect(ics).not.toContain('VALUE=DATE');
  });

  test('a window in the small hours IST stays on the previous UTC day, not the wrong civil day', () => {
    const start = new Date('2026-12-15T00:20:00+05:30');
    const end = new Date('2026-12-15T01:05:00+05:30');
    const ics = buildIcs({ uid: 'u', title: 't', when: { kind: 'timed', start, end } }, NOW)!;
    expect(field(ics, 'DTSTART')).toBe('DTSTART:20261214T185000Z');
    expect(field(ics, 'DTEND')).toBe('DTEND:20261214T193500Z');
  });

  test('a window across midnight keeps both instants', () => {
    const ics = buildIcs({ uid: 'u', title: 't', when: { kind: 'timed', start: new Date('2026-12-31T23:30:00+05:30'), end: new Date('2027-01-01T00:45:00+05:30') } }, NOW)!;
    expect(field(ics, 'DTSTART')).toBe('DTSTART:20261231T180000Z');
    expect(field(ics, 'DTEND')).toBe('DTEND:20261231T191500Z');
  });

  test('an empty, reversed or invalid window is refused', () => {
    const at = new Date('2026-12-14T09:15:00+05:30');
    expect(buildIcs({ uid: 'u', title: 't', when: { kind: 'timed', start: at, end: at } }, NOW)).toBeNull();
    expect(buildIcs({ uid: 'u', title: 't', when: { kind: 'timed', start: at, end: new Date(at.getTime() - 1) } }, NOW)).toBeNull();
    expect(buildIcs({ uid: 'u', title: 't', when: { kind: 'timed', start: new Date(Number.NaN), end: at } }, NOW)).toBeNull();
  });
});

describe('document format (RFC 5545)', () => {
  const ics = buildIcs({
    uid: 'observance-x@vedansh.app',
    title: 'गृह प्रवेश मुहूर्त; शुभ, उत्तम',
    description: 'अभिजित मुहूर्त · 11:48–12:32\nउज्जैन, मध्य प्रदेश — यह समय स्थान के अनुसार बदलता है और केवल इसी नगर के लिए है।',
    location: 'Ujjain, Madhya Pradesh',
    when: { kind: 'all-day', year: 2026, month: 12, day: 14 },
  }, NOW)!;

  test('one VEVENT with the required properties, CRLF line ends and a stable UID', () => {
    const lines = unfold(ics).split('\r\n');
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines).toContain('VERSION:2.0');
    expect(lines).toContain('PRODID:-//Vedansh//Panchang//EN');
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(1);
    expect(lines).toContain('UID:observance-x@vedansh.app');
    expect(lines).toContain('DTSTAMP:20261210T060000Z');
    expect(lines.slice(-3)).toEqual(['END:VEVENT', 'END:VCALENDAR', '']);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/[\r\n]/);
  });

  test('text is escaped, and Indic text survives intact', () => {
    expect(field(ics, 'SUMMARY')).toBe('SUMMARY:गृह प्रवेश मुहूर्त\; शुभ\\, उत्तम');
    expect(field(ics, 'DESCRIPTION')).toContain('11:48–12:32\\nउज्जैन\\, मध्य प्रदेश');
    expect(field(ics, 'LOCATION')).toBe('LOCATION:Ujjain\\, Madhya Pradesh');
    expect(escapeIcsText('a\\b;c,d\r\ne')).toBe('a\\\\b\;c\\,d\\ne');
  });

  test('no physical line exceeds 75 octets, and folding never splits a character', () => {
    const encoder = new TextEncoder();
    for (const line of ics.split('\r\n')) expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
    const long = `SUMMARY:${'श्री'.repeat(60)}`;
    const folded = foldIcsLine(long);
    expect(folded.split('\r\n').length).toBeGreaterThan(1);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
    for (const line of folded.split('\r\n')) expect(encoder.encode(line).length).toBeLessThanOrEqual(75);
  });

  test('file names are ASCII, dated and bounded', () => {
    expect(icsFilename('griha-pravesh', { year: 2026, month: 12, day: 4 })).toBe('vedansh-griha-pravesh-2026-12-04.ics');
    expect(icsFilename('गृह प्रवेश / Griha_Pravesh!!', { year: 2026, month: 1, day: 9 })).toBe('vedansh-griha-pravesh-2026-01-09.ics');
    expect(icsFilename('', { year: 2026, month: 1, day: 9 })).toBe('vedansh-event-2026-01-09.ics');
    expect(icsFilename('x'.repeat(200), { year: 2026, month: 1, day: 9 }).length).toBeLessThan(80);
  });
});
