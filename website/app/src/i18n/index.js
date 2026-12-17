// Page strings, one dictionary per language (./en.js … ./te.js), keyed alike.
// English is bundled; each other page loads only its own dictionary before hydrating
// (main.jsx), so a visitor downloads one language, not six. Pre-rendering registers all
// six (./all.js). tests/i18n.test.mjs fails if any key is missing from any language.
import en from "./en.js";

const loaded = { en };
const loaders = {
  hi: () => import("./hi.js"),
  gu: () => import("./gu.js"),
  kn: () => import("./kn.js"),
  mr: () => import("./mr.js"),
  te: () => import("./te.js"),
};

export function registerLanguage(lang, dictionary) {
  loaded[lang] = dictionary;
}

export async function loadLanguage(lang) {
  if (!loaded[lang] && loaders[lang]) loaded[lang] = (await loaders[lang]()).default;
  return loaded[lang] || en;
}

// t("key") → this page's string (or array of strings); English only as a code-level
// fallback. An unknown key is a programming error, so it throws instead of rendering blank.
export function translator(lang) {
  const dictionary = loaded[lang] || en;
  return (key, vars) => {
    const value = dictionary[key] ?? en[key];
    if (value === undefined) throw new Error(`Missing page string: ${key}`);
    return vars ? fill(value, vars) : value;
  };
}

export const fill = (text, vars) => text.replace(/\{(\w+)\}/g, (_, name) => String(vars[name] ?? ""));
