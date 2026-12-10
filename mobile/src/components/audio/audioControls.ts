import type { Lang } from '@/data/gita/language';
import { pick } from '@/utils/localize';

/** Speeds the Now Playing chip steps through; the context's `setRate` accepts any value in range. */
export const RATE_STEPS: readonly number[] = [0.75, 1, 1.25, 1.5];
/** Sleep-timer choices in minutes, in the order the chip cycles (then off). */
export const SLEEP_TIMER_MINUTES: readonly number[] = [15, 30, 45, 60];

/** The next speed the chip steps to: the first step above `rate`, wrapping to the slowest. */
export function nextRate(rate: number): number {
  return RATE_STEPS.find((step) => step > rate + 0.001) ?? RATE_STEPS[0];
}

/** `1×`, `1.25×` — trailing zeros dropped. */
export function rateLabel(rate: number): string {
  return `${+rate.toFixed(2)}×`;
}

/** Whole minutes left on a sleep timer (rounded up), or null when none is set or it has passed. */
export function sleepMinutesLeft(endsAt: number | null, now: number): number | null {
  if (endsAt === null || endsAt <= now) return null;
  return Math.ceil((endsAt - now) / 60_000);
}

/**
 * What a tap on the sleep chip sets: off → 15 → 30 → 45 → 60 → off. A running timer
 * steps to the first choice longer than what is left.
 */
export function nextSleepMinutes(minutesLeft: number | null): number | null {
  if (minutesLeft === null) return SLEEP_TIMER_MINUTES[0];
  return SLEEP_TIMER_MINUTES.find((m) => m > minutesLeft) ?? null;
}

/** Position in seconds for a touch at `x` on a bar `width` wide; clamped to the track. */
export function seekSeconds(x: number, width: number, durationSec: number): number {
  if (!(width > 0) || !(durationSec > 0) || !Number.isFinite(x)) return 0;
  return Math.min(1, Math.max(0, x / width)) * durationSec;
}

export function audioControlLabels(lang: Lang, rate: number, minutesLeft: number | null) {
  return {
    speed: pick(lang, {
      hi: `गति ${rateLabel(rate)} — बदलने के लिए स्पर्श करें`, en: `Speed ${rateLabel(rate)}, tap to change`,
      gu: `ગતિ ${rateLabel(rate)} — બદલવા સ્પર્શ કરો`, kn: `ವೇಗ ${rateLabel(rate)} — ಬದಲಿಸಲು ಸ್ಪರ್ಶಿಸಿ`,
      mr: `गती ${rateLabel(rate)} — बदलण्यासाठी स्पर्श करा`, te: `వేగం ${rateLabel(rate)} — మార్చడానికి తాకండి`,
    }),
    sleep: minutesLeft === null
      ? pick(lang, { hi: 'स्लीप टाइमर बंद — लगाने के लिए स्पर्श करें', en: 'Sleep timer off, tap to set', gu: 'સ્લીપ ટાઇમર બંધ — સેટ કરવા સ્પર્શ કરો', kn: 'ಸ್ಲೀಪ್ ಟೈಮರ್ ಆಫ್ — ಹೊಂದಿಸಲು ಸ್ಪರ್ಶಿಸಿ', mr: 'स्लीप टायमर बंद — लावण्यासाठी स्पर्श करा', te: 'స్లీప్ టైమర్ ఆఫ్ — సెట్ చేయడానికి తాకండి' })
      : pick(lang, {
          hi: `${minutesLeft} मिनट में रुकेगा — बदलने के लिए स्पर्श करें`, en: `Stops in ${minutesLeft} minutes, tap to change`,
          gu: `${minutesLeft} મિનિટમાં અટકશે — બદલવા સ્પર્શ કરો`, kn: `${minutesLeft} ನಿಮಿಷದಲ್ಲಿ ನಿಲ್ಲುತ್ತದೆ — ಬದಲಿಸಲು ಸ್ಪರ್ಶಿಸಿ`,
          mr: `${minutesLeft} मिनिटांत थांबेल — बदलण्यासाठी स्पर्श करा`, te: `${minutesLeft} నిమిషాల్లో ఆగుతుంది — మార్చడానికి తాకండి`,
        }),
    sleepText: minutesLeft === null
      ? pick(lang, { hi: 'टाइमर', en: 'Timer', gu: 'ટાઇમર', kn: 'ಟೈಮರ್', mr: 'टायमर', te: 'టైమర్' })
      : pick(lang, { hi: `${minutesLeft} मि`, en: `${minutesLeft} min`, gu: `${minutesLeft} મિ`, kn: `${minutesLeft} ನಿ`, mr: `${minutesLeft} मि`, te: `${minutesLeft} ని` }),
  };
}
