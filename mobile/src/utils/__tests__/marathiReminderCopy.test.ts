import { FESTIVE_REMINDERS } from '@/notifications/festiveReminders';
import { RETURN_REMINDER_COPY } from '@/notifications/returnReminderPure';
import { formatVratReminderContent, type PlannedVratNotification } from '@/notifications/vratReminderPure';

// A reminder is read on the lock screen, outside the app — Hindi wording there is the
// most visible sign that the Marathi selection did not take.
const HINDI_ONLY = /(^|[^ऀ-ॿ])(है|हैं|का|की|के|को|में|से|और|करें|पढ़ें|कल)(?![ऀ-ॿ])/;

describe('Marathi reminder copy', () => {
  it('authors Marathi for every weekday return reminder', () => {
    for (let day = 0; day < 7; day += 1) {
      const copy = RETURN_REMINDER_COPY[day];
      expect(copy.titleMr).toBeTruthy();
      expect(copy.bodyMr).toBeTruthy();
      expect(copy.titleMr).not.toMatch(HINDI_ONLY);
      expect(copy.bodyMr).not.toMatch(HINDI_ONLY);
    }
    expect(RETURN_REMINDER_COPY[2].titleMr).toContain('मंगळवार');
  });

  it('authors a Marathi invitation wherever the Hindi one is prose', () => {
    for (const entry of FESTIVE_REMINDERS) {
      if (!HINDI_ONLY.test(entry.inviteHi)) continue;
      expect(entry.inviteMr).toBeTruthy();
      expect(entry.inviteMr).not.toMatch(HINDI_ONLY);
      expect(entry.inviteMr?.endsWith('.')).toBe(true);
    }
  });

  it('formats vrat reminders in Marathi, leaving Hindi unchanged', () => {
    const base: PlannedVratNotification = {
      identifier: 'x', ruleId: 'ekadashi', kind: 'dayOf', fireDate: new Date(2026, 0, 1),
      nameHi: 'एकादशी', nameEn: 'Ekadashi', occurrenceDateKey: '2026-01-01', advanceDays: 0,
    };
    expect(formatVratReminderContent(base, 'mr').body).toBe('आज एकादशी आहे · Ekadashi today');
    expect(formatVratReminderContent(base, 'hi').body).toBe('आज एकादशी है · Ekadashi today');
    const advance = { ...base, kind: 'advance' as const, advanceDays: 1 };
    expect(formatVratReminderContent(advance, 'mr').body).toBe('उद्या एकादशी · Ekadashi');
    expect(formatVratReminderContent(advance, 'hi').body).toBe('कल एकादशी · Ekadashi');
    expect(formatVratReminderContent({ ...advance, advanceDays: 3 }, 'mr').body).toBe('3 दिवसांत एकादशी · Ekadashi');
  });
});
