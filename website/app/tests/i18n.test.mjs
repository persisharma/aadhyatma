import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { dictionaries } from "../src/i18n/all.js";
import { translator, fill } from "../src/i18n/index.js";
import { LANGUAGES, LANG_CODES, SITE, langFromPath, languageOf } from "../src/i18n/languages.js";
import { faqIds } from "../src/catalog.js";
import { meaningOf } from "../src/preview.js";

// The home page ships in the app's six reading languages. Every string the page shows must exist in
// every language: English is only a code-level fallback, never what a reader of another page sees.
const en = dictionaries.en;
const OTHERS = LANG_CODES.filter((l) => l !== "en");
const MENU = ["hi", "en", "gu", "kn", "mr", "te"]; // the static pages' menu order
const pageFile = (lang) => new URL(`../dist/client/${lang === "en" ? "" : lang + "/"}index.html`, import.meta.url);
const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const graphOf = (html) => JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"];

test("the six dictionaries are the app's six languages, in the static pages' menu order", () => {
  assert.deepEqual(Object.keys(dictionaries).sort(), [...LANG_CODES].sort());
  assert.deepEqual(LANG_CODES, MENU);
  assert.deepEqual(LANGUAGES.map((l) => l.label), ["हिन्दी", "English", "ગુજરાતી", "ಕನ್ನಡ", "मराठी", "తెలుగు"]);
});

for (const lang of OTHERS) {
  test(`${lang}: every page string exists, with English's shape, and none is left in English`, () => {
    const dict = dictionaries[lang];
    assert.deepEqual(Object.keys(dict).filter((k) => !(k in en)), [], "keys English does not have");
    assert.deepEqual(Object.keys(en).filter((k) => !(k in dict)), [], "keys missing from this language");
    for (const [key, value] of Object.entries(en)) {
      const own = dict[key];
      assert.equal(Array.isArray(own), Array.isArray(value), `${key}: string vs list`);
      const parts = Array.isArray(own) ? own : [own];
      if (Array.isArray(value)) assert.equal(own.length, value.length, `${key}: list length`);
      for (const part of parts) assert.ok(typeof part === "string" && part.trim(), `${key}: empty`);
      // Placeholders survive translation.
      assert.deepEqual(JSON.stringify(own).match(/\{\w+\}/g) || [], JSON.stringify(value).match(/\{\w+\}/g) || [], `${key}: placeholders`);
      assert.notDeepEqual(own, value, `${key} is still the English text`);
    }
  });
}

test("translator: the page's language, English only as the code fallback, and an unknown key fails loudly", () => {
  assert.equal(translator("gu")("brand"), "વેદાંશ");
  assert.equal(translator("xx")("brand"), en.brand);
  assert.throws(() => translator("hi")("no.such.key"), /Missing page string: no\.such\.key/);
  assert.equal(translator("te")("visits", { n: "1,234" }), "1,234 దర్శనాలు");
  assert.equal(fill("{a} and {b}", { a: 1 }), "1 and ");
});

test("paths map to languages, and anything unknown is English", () => {
  assert.equal(langFromPath("/"), "en");
  assert.equal(langFromPath("/kn/"), "kn");
  assert.equal(langFromPath("/mr"), "mr");
  assert.equal(langFromPath("/xx/"), "en");
  assert.equal(langFromPath("/en/"), "en");
  assert.equal(languageOf("zz").code, "en");
});

test("the page's verse meanings come from the app in every language; the one English line is declared", async () => {
  const d = JSON.parse(await readFile(new URL("../src/preview-content.json", import.meta.url), "utf8"));
  const field = (l) => `meaning${l[0].toUpperCase()}${l.slice(1)}`;
  for (const row of [...d.gita, d.chalisa]) {
    for (const l of LANG_CODES) assert.ok(row[field(l)]?.trim(), `${row.number ?? "chalisa"} has a ${l} meaning`);
  }
  for (const row of d.share) {
    for (const l of ["gu", "kn", "mr", "te"]) {
      if (row[field(l)]) continue;
      assert.equal(row.id, "manas", `${row.id} lacks ${l}`);
      assert.match(d.sources.share, /manas: English only/);
      assert.equal(meaningOf(row, l), row.meaningEn);
    }
  }
});

for (const { code: lang, path, hreflang, locale, font } of LANGUAGES) {
  test(`${path}: <html lang>, canonical to itself, six-way reciprocal hreflang, inLanguage, locale and font`, async () => {
    const html = await readFile(pageFile(lang), "utf8");
    assert.match(html, new RegExp(`<html lang="${lang}">`));
    assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)"\/>/g)].map((m) => m[1]), [SITE + path]);
    const alt = Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)"\/>/g)].map((m) => [m[1], m[2]]));
    assert.deepEqual(alt, {
      ...Object.fromEntries(LANGUAGES.map((l) => [l.hreflang, SITE + l.path])),
      "x-default": `${SITE}/`,
    });
    assert.ok(alt[hreflang] === SITE + path, "lists itself");
    assert.match(html, new RegExp(`<meta property="og:url" content="${SITE}${path}"/>`));
    assert.match(html, new RegExp(`<meta property="og:locale" content="${locale}"/>`));
    assert.equal((html.match(/og:locale:alternate/g) || []).length, 5);
    const t = translator(lang);
    assert.equal(unescape(html.match(/<title>([^<]+)<\/title>/)[1]), t("seo.title"));
    assert.equal(unescape(html.match(/<meta name="description" content="([^"]+)"\/>/)[1]), t("seo.description"));
    const graph = graphOf(html);
    for (const type of ["MobileApplication", "WebSite"]) {
      assert.deepEqual([...graph.find((x) => x["@type"] === type).inLanguage].sort(), [...LANG_CODES].sort(), type);
    }
    assert.equal(graph.find((x) => x["@type"] === "WebPage").inLanguage, lang);
    const features = graph.find((x) => x["@type"] === "MobileApplication").featureList;
    assert.ok(features.includes(t("o.gita")[0]), "featureList is in the page's language");
    // The page's own script loads as a web font on that page only.
    const subset = [...html.matchAll(/<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]*&text=[^"]+)" media="print" onload="this\.media='all'"\/>/g)];
    const fonts = [...html.replace(subset[0]?.[0] ?? "", "").matchAll(/family=(Noto\+Serif\+(?:Gujarati|Kannada|Telugu))/g)].map((m) => m[1]);
    assert.deepEqual(fonts, font ? [font] : []);
    // The language menu's other labels: one non-blocking, text-only subset of every regional
    // script this page does not load in full (Devanagari comes from styles.css everywhere).
    assert.equal(subset.length, 1);
    const others = LANGUAGES.filter((l) => l.font && l.code !== lang);
    assert.deepEqual([...subset[0][1].matchAll(/family=([^&]+)/g)].map((m) => m[1]), ["EB+Garamond:wght@400;500", ...others.map((l) => l.font)]);
    const text = decodeURIComponent(subset[0][1].match(/&text=([^&]+)/)[1]);
    for (const ch of [...others.map((l) => l.label).join(""), ..."LanguageLANGUAGEEnglishENGLISH"]) assert.ok(text.includes(ch), ch);
    // The page's dictionary is fetched with the page script, not after it.
    const preload = html.match(/<link rel="modulepreload" crossorigin href="\/assets\/([\w-]+)\.js"\/>/);
    if (lang === "en") assert.equal(preload, null);
    else assert.ok(preload && preload[1].startsWith(lang + "-"), `preloads the ${lang} dictionary`);
  });

  test(`${path}: the FAQ structured data is the visible FAQ, word for word`, async () => {
    const html = await readFile(pageFile(lang), "utf8");
    const faq = graphOf(html).find((x) => x["@type"] === "FAQPage").mainEntity;
    const visible = [...html.matchAll(/<summary data-track="faq-\d+">([\s\S]*?)<svg[\s\S]*?<\/summary><p>([\s\S]*?)<\/p>/g)]
      .map((m) => [unescape(m[1].replace(/<!-- -->/g, "")), unescape(m[2])]);
    assert.equal(visible.length, faqIds.length);
    assert.deepEqual(faq.map((q) => [q.name, q.acceptedAnswer.text]), visible);
  });

  test(`${path}: the language menu links every language's home page, in the static pages' order`, async () => {
    const html = await readFile(pageFile(lang), "utf8");
    const menus = [...html.matchAll(/<details class="lang-menu[^"]*">([\s\S]*?)<\/details>/g)].map((m) => m[1]);
    assert.equal(menus.length, 2, "sidebar and phone top bar");
    for (const menu of menus) {
      assert.match(menu, new RegExp(`<summary data-track="language-menu" aria-label="${translator(lang)("lang.label")}: ${languageOf(lang).label}">`));
      // Design C (owner, 17 Dec 2026): अ/A button with this page's language, then a card of six tiles.
      assert.match(menu, new RegExp(`<span class="lang-glyph" aria-hidden="true">अ<i>A</i></span><span lang="${lang}">${languageOf(lang).label}</span></summary><div class="lang-card">`));
      assert.doesNotMatch(menu, /<svg/, "no globe or chevron");
      const links = [...menu.matchAll(/<a href="([^"]+)" hrefLang="(\w+)" lang="(\w+)" data-track="language-(\w+)"( aria-current="page")?>([^<]+)<small lang="en" aria-hidden="true">(\w+)<\/small><\/a>/g)];
      assert.deepEqual(links.map((m) => m[1]), MENU.map((l) => languageOf(l).path));
      assert.deepEqual(links.map((m) => m[6]), MENU.map((l) => languageOf(l).label));
      assert.deepEqual(links.map((m) => m[7]), MENU.map((l) => languageOf(l).name));
      assert.deepEqual(links.filter((m) => m[5]).map((m) => m[2]), [lang], "marks this page as current");
    }
  });
}
