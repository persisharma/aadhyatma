/**
 * Pure view-model tests for the Today's Practice screen (PRD-10). No providers.
 */
import {
  practiceSummary,
  formatOfferedTime,
  offeredTail,
  malaBeads,
  malaLabel,
} from '@/data/routine/practiceView';

describe('practiceSummary', () => {
  it('partial day → "{done} of {total}" + remaining count (plural)', () => {
    const s = practiceSummary(4, 6, 'en');
    expect(s.allDone).toBe(false);
    expect(s.big).toBe('4 of 6');
    expect(s.sub).toBe('2 readings remaining');
  });

  it('one remaining is singular', () => {
    expect(practiceSummary(5, 6, 'en').sub).toBe('1 reading remaining');
  });

  it('all done → "offered" headline + complete sub', () => {
    const s = practiceSummary(6, 6, 'en');
    expect(s.allDone).toBe(true);
    expect(s.big).toBe('6 of 6 offered');
    expect(s.sub).toBe("Today's practice is complete");
  });

  it('zero scheduled is never "all done"', () => {
    expect(practiceSummary(0, 0, 'en').allDone).toBe(false);
  });

  it('renders Hindi register', () => {
    const partial = practiceSummary(3, 6, 'hi');
    expect(partial.big).toBe('6 में से 3');
    expect(partial.sub).toBe('3 पाठ शेष');
    expect(practiceSummary(6, 6, 'hi').sub).toBe('आज की साधना पूर्ण');
  });
});

describe('formatOfferedTime', () => {
  it('formats a 24-hour clock', () => {
    expect(formatOfferedTime(new Date(2024, 0, 1, 7, 12).getTime())).toBe('07:12');
    expect(formatOfferedTime(new Date(2024, 0, 1, 19, 5).getTime())).toBe('19:05');
  });

  it('handles midnight and noon', () => {
    expect(formatOfferedTime(new Date(2024, 0, 1, 0, 0).getTime())).toBe('00:00');
    expect(formatOfferedTime(new Date(2024, 0, 1, 12, 0).getTime())).toBe('12:00');
  });

  it('returns null for missing/sentinel times', () => {
    expect(formatOfferedTime(0)).toBeNull();
    expect(formatOfferedTime(undefined)).toBeNull();
    expect(formatOfferedTime(-1)).toBeNull();
  });
});

describe('offeredTail', () => {
  const t = new Date(2024, 0, 1, 7, 12).getTime();

  it('pending → tap-to-read', () => {
    expect(offeredTail(false, undefined, 'en')).toBe('Tap to read');
    expect(offeredTail(false, undefined, 'hi')).toBe('पढ़ने के लिए टैप करें');
  });

  it('offered with a known time', () => {
    expect(offeredTail(true, t, 'en')).toBe('offered 07:12');
    expect(offeredTail(true, t, 'hi')).toBe('07:12 · अर्पित');
  });

  it('offered without a time (auto-japam / migrated legacy)', () => {
    expect(offeredTail(true, 0, 'en')).toBe('offered');
    expect(offeredTail(true, undefined, 'hi')).toBe('अर्पित');
  });
});

describe('malaBeads', () => {
  it('lights beads up to the streak', () => {
    expect(malaBeads(3, 7)).toEqual({ lit: 3, capacity: 7, todayIndex: 2, empty: false });
  });

  it('caps at capacity for long streaks', () => {
    expect(malaBeads(12, 7)).toEqual({ lit: 7, capacity: 7, todayIndex: 6, empty: false });
  });

  it('streak 0 → empty mala, no today bead', () => {
    expect(malaBeads(0, 7)).toEqual({ lit: 0, capacity: 7, todayIndex: -1, empty: true });
  });
});

describe('malaLabel', () => {
  it('labels a live streak', () => {
    expect(malaLabel(7, 'en')).toBe('7 day mala');
    expect(malaLabel(7, 'hi')).toBe('7 दिन की माला');
  });

  it('nudges an empty streak', () => {
    expect(malaLabel(0, 'en')).toBe('Start your mala today');
    expect(malaLabel(0, 'hi')).toBe('आज से माला आरम्भ करें');
  });
});

describe('regional practice text', () => {
  for (const [lang, done, action, streak, remaining] of [
    ['gu', 'આજની સાધના પૂરી થઈ', 'વાંચવા ટૅપ કરો', '7 દિવસની માળા', '2 પાઠ બાકી'],
    ['kn', 'ಇಂದಿನ ಸಾಧನೆ ಪೂರ್ಣಗೊಂಡಿದೆ', 'ಓದಲು ಟ್ಯಾಪ್ ಮಾಡಿ', '7 ದಿನಗಳ ಮಾಲೆ', 'ಇನ್ನೂ 2 ಪಾಠ ಬಾಕಿ'],
    ['mr', 'आजची साधना पूर्ण झाली', 'वाचण्यासाठी टॅप करा', '7 दिवसांची माळ', '2 पाठ बाकी'],
    ['te', 'నేటి సాధన పూర్తయింది', 'చదవడానికి నొక్కండి', '7 రోజుల మాల', 'ఇంకా 2 పాఠాలు'],
  ] as const) {
    it(`uses native ${lang} for completed and incomplete practice`, () => {
      expect(practiceSummary(6, 6, lang).sub).toBe(done);
      expect(practiceSummary(4, 6, lang).sub).toBe(remaining);
      expect(offeredTail(false, undefined, lang)).toBe(action);
      expect(malaLabel(7, lang)).toBe(streak);
    });
  }
});
