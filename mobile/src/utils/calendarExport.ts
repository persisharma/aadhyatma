/**
 * Calendar hand-off (design.md §33/§60, W20): a followed muhurat or a festival date
 * leaves the app as a one-event `.ics` file through the OS share sheet, so it can be
 * added to whatever calendar the person uses. No calendar permission, no new native
 * module — `expo-file-system` and `expo-sharing` are already in the binary, and both
 * are required only when the button is pressed.
 *
 * Two event shapes, deliberately different (build checklist C5):
 *  - **All-day** — a festival or vrat date. Written as a floating civil date
 *    (`DTSTART;VALUE=DATE:YYYYMMDD`, exclusive `DTEND` the next day). It carries no
 *    time zone on purpose: the 14th is the 14th on any device.
 *  - **Timed** — a muhurat window. Its start and end are absolute instants, written
 *    in UTC (`…T…Z`), so the calendar shows the same moment wherever the device is.
 *    The window's local clock time is repeated in the description by the caller.
 */

export type CalendarEvent = {
  /** Stable per event, so re-exporting updates the same calendar entry instead of duplicating it. */
  uid: string;
  title: string;
  description?: string;
  location?: string;
  when:
    | { kind: 'all-day'; year: number; month: number; day: number }
    | { kind: 'timed'; start: Date; end: Date };
};

const pad = (n: number, width = 2) => `${Math.trunc(Math.abs(n))}`.padStart(width, '0');

/** RFC 5545 §3.3.11 TEXT escaping. */
export function escapeIcsText(text: string): string {
  return text
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\;')
    .replace(/,/g, '\\,');
}

function utf8Length(ch: string): number {
  const code = ch.codePointAt(0) ?? 0;
  return code < 0x80 ? 1 : code < 0x800 ? 2 : code < 0x10000 ? 3 : 4;
}

/** RFC 5545 §3.1: lines are at most 75 octets; continuation lines begin with one space.
 *  Folds on code-point boundaries, so a Devanagari title is never cut mid-character. */
export function foldIcsLine(line: string): string {
  const out: string[] = [];
  let current = '';
  let octets = 0;
  for (const ch of line) {
    const size = utf8Length(ch);
    // A continuation line spends one octet on its leading space.
    if (octets + size > 75) {
      out.push(current);
      current = ` ${ch}`;
      octets = 1 + size;
    } else {
      current += ch;
      octets += size;
    }
  }
  out.push(current);
  return out.join('\r\n');
}

const utcStamp = (d: Date) =>
  `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(d.getUTCMinutes())}${pad(d.getUTCSeconds())}Z`;

const validDate = (d: Date) => d instanceof Date && Number.isFinite(d.getTime());

/** The civil date of a local-midnight `Date`, as the screen shows it. */
export function civilDateOf(date: Date): { year: number; month: number; day: number } {
  return { year: date.getFullYear(), month: date.getMonth() + 1, day: date.getDate() };
}

/**
 * A single-event iCalendar document, or null when the event cannot be written
 * honestly (an invalid date, or a window that does not end after it starts).
 */
export function buildIcs(event: CalendarEvent, now: Date = new Date()): string | null {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Vedansh//Panchang//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${escapeIcsText(event.uid)}`,
    `DTSTAMP:${utcStamp(validDate(now) ? now : new Date(0))}`,
  ];
  if (event.when.kind === 'all-day') {
    const { year, month, day } = event.when;
    // Round-trip through UTC to reject 31 February and to roll month/year ends.
    const start = new Date(Date.UTC(year, month - 1, day));
    if (!Number.isInteger(year) || !Number.isInteger(month) || !Number.isInteger(day)
      || start.getUTCFullYear() !== year || start.getUTCMonth() !== month - 1 || start.getUTCDate() !== day) return null;
    const end = new Date(Date.UTC(year, month - 1, day + 1));
    const stamp = (d: Date) => `${pad(d.getUTCFullYear(), 4)}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
    lines.push(`DTSTART;VALUE=DATE:${stamp(start)}`, `DTEND;VALUE=DATE:${stamp(end)}`, 'TRANSP:TRANSPARENT');
  } else {
    const { start, end } = event.when;
    if (!validDate(start) || !validDate(end) || end.getTime() <= start.getTime()) return null;
    lines.push(`DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(end)}`);
  }
  lines.push(`SUMMARY:${escapeIcsText(event.title)}`);
  if (event.description) lines.push(`DESCRIPTION:${escapeIcsText(event.description)}`);
  if (event.location) lines.push(`LOCATION:${escapeIcsText(event.location)}`);
  lines.push('END:VEVENT', 'END:VCALENDAR');
  return `${lines.map(foldIcsLine).join('\r\n')}\r\n`;
}

/** `vedansh-griha-pravesh-2026-12-14.ics` — ASCII only, safe on every file system. */
export function icsFilename(slug: string, when: { year: number; month: number; day: number }): string {
  const safe = slug.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 48) || 'event';
  return `vedansh-${safe}-${pad(when.year, 4)}-${pad(when.month)}-${pad(when.day)}.ics`;
}

export type CalendarShareResult = 'shared' | 'unavailable' | 'failed';

/**
 * Write the document to the cache directory and open the OS share sheet. Never
 * throws: a device with no share sheet reports `unavailable`, anything else `failed`.
 */
export async function shareIcsFile(ics: string, filename: string): Promise<CalendarShareResult> {
  try {
    /* eslint-disable @typescript-eslint/no-require-imports */
    const Sharing = require('expo-sharing') as typeof import('expo-sharing');
    const { File, Paths } = require('expo-file-system') as typeof import('expo-file-system');
    /* eslint-enable @typescript-eslint/no-require-imports */
    if (!(await Sharing.isAvailableAsync())) return 'unavailable';
    const file = new File(Paths.cache, filename);
    file.write(ics);
    await Sharing.shareAsync(file.uri, {
      mimeType: 'text/calendar',
      UTI: 'com.apple.ical.ics',
      dialogTitle: 'Add to calendar',
    });
    return 'shared';
  } catch {
    return 'failed';
  }
}
