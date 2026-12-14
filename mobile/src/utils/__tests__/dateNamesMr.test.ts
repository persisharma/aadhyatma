import { MONTHS_MR, MONTHS_SHORT_MR, VARA_NAMES_MR, WEEKDAYS_SHORT_MR } from '../dateNamesMr';
import { formatShortDate } from '@/panchang/muhuratFormat';
import { formatSpan } from '@/panchang/muhuratSpan';
import { panchangDateLabel } from '@/panchang/panchangShareText';
import { lessonArtLang } from '@/data/sanatan-parichay/lessonArt';

// Marathi shares Hindi's script, so a date that falls through to the Hindi tables is the
// visible sign that "the language did not change".
describe('Marathi date and time names', () => {
  const march3 = new Date(2026, 2, 3); // a Tuesday
  const jan = new Date(2026, 0, 15);

  it('has a full table for every month and weekday', () => {
    expect(MONTHS_MR).toHaveLength(12);
    expect(MONTHS_SHORT_MR).toHaveLength(12);
    expect(VARA_NAMES_MR).toHaveLength(7);
    expect(WEEKDAYS_SHORT_MR).toHaveLength(7);
    expect(VARA_NAMES_MR[march3.getDay()]).toBe('मंगळवार');
  });

  it('formats Marathi dates with Marathi month names', () => {
    expect(panchangDateLabel(jan, 'mr')).toBe('15 जानेवारी 2026');
    expect(panchangDateLabel(jan, 'hi')).toBe('15 जनवरी 2026');
    expect(formatShortDate(jan, 'mr')).toBe('15 जाने');
    expect(formatShortDate(jan, 'hi')).toBe('15 जन');
  });

  it('reads time spans in Marathi units', () => {
    expect(formatSpan(41 * 60000, 'mr')).toBe('41 मिनिटे');
    expect(formatSpan(60000, 'mr')).toBe('1 मिनिट');
    expect(formatSpan(120 * 60000, 'mr')).toBe('2 ता');
    expect(formatSpan(71 * 60000, 'mr')).toBe('1 ता 11 मि');
    expect(formatSpan(71 * 60000, 'hi')).toBe('1 घं 11 मि');
  });

  it('gives Marathi the Devanagari lesson-art plate', () => {
    expect(lessonArtLang('mr')).toBe('hi');
    expect(lessonArtLang('te')).toBe('en');
  });
});
