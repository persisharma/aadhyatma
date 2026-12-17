// Every dictionary, for pre-rendering, SEO and tests. Not imported by the browser bundle.
import en from "./en.js";
import hi from "./hi.js";
import gu from "./gu.js";
import kn from "./kn.js";
import mr from "./mr.js";
import te from "./te.js";
import { registerLanguage } from "./index.js";

export const dictionaries = { en, hi, gu, kn, mr, te };
for (const [lang, dictionary] of Object.entries(dictionaries)) registerLanguage(lang, dictionary);
