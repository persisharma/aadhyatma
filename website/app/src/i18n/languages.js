// The six languages the Vedansh app reads in (mobile/src/data/gita/language.tsx on main),
// in the switcher order the static pages use (हिन्दी first, as in the app's language list).
// Labels are the app's own native labels.
// `font` is the Google Fonts family a page loads for its own script (Devanagari is
// loaded on every page by styles.css, for the Sanskrit verses).
export const LANGUAGES = [
  { code: "hi", label: "हिन्दी", name: "Hindi", short: "हिं", path: "/hi/", hreflang: "hi-IN", locale: "hi_IN", meaning: "हिन्दी अर्थ", font: null },
  { code: "en", label: "English", name: "English", short: "En", path: "/", hreflang: "en-IN", locale: "en_IN", meaning: "English meaning", font: null },
  { code: "gu", label: "ગુજરાતી", name: "Gujarati", short: "ગુ", path: "/gu/", hreflang: "gu-IN", locale: "gu_IN", meaning: "ગુજરાતી અર્થ", font: "Noto+Serif+Gujarati" },
  { code: "kn", label: "ಕನ್ನಡ", name: "Kannada", short: "ಕನ", path: "/kn/", hreflang: "kn-IN", locale: "kn_IN", meaning: "ಕನ್ನಡ ಅರ್ಥ", font: "Noto+Serif+Kannada" },
  { code: "mr", label: "मराठी", name: "Marathi", short: "मरा", path: "/mr/", hreflang: "mr-IN", locale: "mr_IN", meaning: "मराठी अर्थ", font: null },
  { code: "te", label: "తెలుగు", name: "Telugu", short: "తె", path: "/te/", hreflang: "te-IN", locale: "te_IN", meaning: "తెలుగు అర్థం", font: "Noto+Serif+Telugu" },
];
export const LANG_CODES = LANGUAGES.map((l) => l.code);
export const SITE = "https://vedansh.app";
export const languageOf = (code) =>
  LANGUAGES.find((l) => l.code === code) || LANGUAGES.find((l) => l.code === "en");
export const isLang = (code) => LANG_CODES.includes(code);
// Pages written in Devanagari (Hindi, Marathi) use the Devanagari wordmark and digits.
export const isDevanagari = (code) => code === "hi" || code === "mr";
// "/gu/" → "gu"; anything else → "en".
export function langFromPath(pathname = "/") {
  const code = /^\/([a-z]{2})(\/|$)/.exec(pathname)?.[1];
  return code && code !== "en" && isLang(code) ? code : "en";
}
