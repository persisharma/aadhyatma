/**
 * Marathi Gregorian-month and weekday names.
 *
 * Marathi shares Hindi's script but not these words (जनवरी → जानेवारी, मंगलवार → मंगळवार),
 * so a date formatter that falls through to its Hindi table shows a Marathi reader a Hindi
 * date. Index these for `mr` instead. Index = `Date#getMonth()` / `Date#getDay()`.
 */
export const MONTHS_MR = [
  'जानेवारी', 'फेब्रुवारी', 'मार्च', 'एप्रिल', 'मे', 'जून',
  'जुलै', 'ऑगस्ट', 'सप्टेंबर', 'ऑक्टोबर', 'नोव्हेंबर', 'डिसेंबर',
];

export const MONTHS_SHORT_MR = [
  'जाने', 'फेब्रु', 'मार्च', 'एप्रि', 'मे', 'जून', 'जुलै', 'ऑग', 'सप्टें', 'ऑक्टो', 'नोव्हें', 'डिसें',
];

export const VARA_NAMES_MR = [
  'रविवार', 'सोमवार', 'मंगळवार', 'बुधवार', 'गुरुवार', 'शुक्रवार', 'शनिवार',
];

export const WEEKDAYS_SHORT_MR = ['रवि', 'सोम', 'मंगळ', 'बुध', 'गुरु', 'शुक्र', 'शनि'];
