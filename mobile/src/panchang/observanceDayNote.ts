// The one line an observance card adds under its description to say what THIS
// day is for. Pure, and derived only from the day's already-solved panchang —
// no engine entry point is reachable from here, because the card renders on the
// Panchang tab's scroll path.
//
// It exists because a vrat is not a calendar box. Three rules need it:
//   • a chandrodaya vrat is kept through a night whose tithi ends the next
//     morning, so the card names the moonrise that actually breaks the fast;
//   • दर्श अमावस्या is fixed by the afternoon, and when the amavasya opens
//     mid-morning that afternoon belongs to the day BEFORE the one the calendar
//     heads अमावस्या;
//   • the udaya अमावस्या व्रत row is then the snan-daan morning, and without a
//     line saying so the two amavasya cards are indistinguishable — which is
//     exactly what a reader asked about (10 vs 11 Sep 2026).
import type { Lang } from '@/data/gita/language';
import type { ObservanceRule } from './types';

export type ObservanceDayNote = Record<Lang, string>;

/** The day's solved panchang, narrowed to the fields a note can read. */
export type ObservanceDaySolve = {
  sunrise: Date;
  sunset: Date;
  moonrise: Date | null;
  /** Sunrise tithi index, 0-based (14 = purnima, 28 = chaturdashi, 29 = amavasya). */
  tithiIndex: number;
  /** When the sunrise tithi ends; null when this day's solve does not know. */
  tithiEnd: Date | null;
};

const CHATURDASHI = 28;
const AMAVASYA = 29;

/**
 * Aparahna — the fourth of the day's five equal parts. `tithiAtAparahna`
 * (`engine.ts`) samples its MIDPOINT to pick the observance day; this returns the
 * whole part, because what a reader needs is the span the tarpan is performed in.
 */
export function aparahnaSpan(sunrise: Date, sunset: Date): { start: Date; end: Date; mid: Date } {
  const day = sunset.getTime() - sunrise.getTime();
  return {
    start: new Date(sunrise.getTime() + 0.6 * day),
    end: new Date(sunrise.getTime() + 0.8 * day),
    mid: new Date(sunrise.getTime() + 0.7 * day),
  };
}

/**
 * Is the amavasya running at `instant`, judged from the sunrise tithi alone? A
 * tithi runs ~20–26 h, so at most one changeover falls between sunrise and
 * sunset: the amavasya is either already running (and may end), or it is the
 * chaturdashi's successor (and starts when that ends). Anything else is a day
 * the amavasya does not touch in daylight.
 */
function amavasyaCovers(solve: ObservanceDaySolve, instant: Date): boolean {
  const { tithiIndex, tithiEnd } = solve;
  if (tithiIndex === AMAVASYA) return tithiEnd === null || tithiEnd.getTime() > instant.getTime();
  if (tithiIndex === CHATURDASHI) return tithiEnd !== null && tithiEnd.getTime() <= instant.getTime();
  return false;
}

export function observanceDayNote(
  rule: Pick<ObservanceRule, 'id' | 'dayRule'>,
  solve: ObservanceDaySolve | null,
  formatTime: (d: Date) => string
): ObservanceDayNote | null {
  if (!solve) return null;

  if (rule.dayRule === 'chandrodaya') {
    if (!solve.moonrise) return null;
    const t = formatTime(solve.moonrise);
    return {
      hi: `व्रत इसी रात्रि — चंद्रोदय ${t}, दर्शन व अर्घ्य के बाद पारण`,
      en: `Kept this night — moonrise ${t}, parana after darshan and arghya`,
      gu: `આ જ રાત્રે વ્રત — ચંદ્રોદય ${t} વાગ્યે. ચંદ્રદર્શન કરી અર્ઘ્ય આપ્યા પછી પારણાં કરો.`,
      kn: `ಇದೇ ರಾತ್ರಿ ವ್ರತ — ಚಂದ್ರೋದಯ ${t}ಕ್ಕೆ. ಚಂದ್ರದರ್ಶನ ಮಾಡಿ ಅರ್ಘ್ಯ ಸಲ್ಲಿಸಿದ ನಂತರ ಪಾರಣೆ ಮಾಡಿ.`,
      mr: `याच रात्री व्रत — चंद्रोदय ${t} वाजता. चंद्रदर्शन घेऊन अर्घ्य दिल्यानंतर पारणे सोडा.`,
      te: `ఈ రాత్రే వ్రతం — చంద్రోదయం ${t}కు. చంద్రదర్శనం చేసుకుని అర్ఘ్యం ఇచ్చాక పారణ చేయండి.`,
    };
  }

  if (rule.id === 'darsha-amavasya') {
    const { start, end, mid } = aparahnaSpan(solve.sunrise, solve.sunset);
    // The rare lunation where the amavasya covers no day's aparahna at all and
    // the rule fell back to the sunrise day (Ashadha 2026 — RULEBOOK §23.8).
    // The day is still the vrat's; naming an aparahna window it does not fill
    // would not be true, so the card simply says nothing.
    if (!amavasyaCovers(solve, mid)) return null;
    const span = `${formatTime(start)}–${formatTime(end)}`;
    return {
      hi: `व्रत व पितृ तर्पण इसी दिन — अपराह्न ${span}`,
      en: `Kept this day — vrat and pitru tarpan in the aparahna, ${span}`,
      gu: `આ જ દિવસે વ્રત અને પિતૃતર્પણ — અપરાહ્ન ${span}`,
      kn: `ಇದೇ ದಿನ ವ್ರತ ಮತ್ತು ಪಿತೃತರ್ಪಣ — ಅಪರಾಹ್ನ ${span}`,
      mr: `याच दिवशी व्रत आणि पितृतर्पण — अपराह्णकाळ ${span}`,
      te: `ఇదే రోజు వ్రతం, పితృతర్పణం — అపరాహ్ణం ${span}`,
    };
  }

  if (rule.id === 'amavasya-vrat') {
    // Only on a genuine udaya amavasya. The matcher's kshaya fallback can seat
    // this rule on a day whose sunrise tithi is the chaturdashi, and there
    // `tithiEnd` is not the amavasya's end — printing it would misstate the day.
    if (solve.tithiIndex !== AMAVASYA || !solve.tithiEnd) return null;
    const t = formatTime(solve.tithiEnd);
    return {
      hi: `स्नान व दान प्रातः — अमावस्या तिथि ${t} तक`,
      en: `Snan and daan at dawn — Amavasya tithi until ${t}`,
      gu: `વહેલી સવારે સ્નાન અને દાન — અમાસની તિથિ ${t} વાગ્યા સુધી`,
      kn: `ಮುಂಜಾನೆ ಸ್ನಾನ ಮತ್ತು ದಾನ — ಅಮಾವಾಸ್ಯೆ ತಿಥಿ ${t}ರವರೆಗೆ`,
      mr: `पहाटे स्नान आणि दान — अमावास्या तिथी ${t} वाजेपर्यंत`,
      te: `తెల్లవారుజామున స్నానం, దానం — అమావాస్య తిథి ${t} వరకు`,
    };
  }

  return null;
}
