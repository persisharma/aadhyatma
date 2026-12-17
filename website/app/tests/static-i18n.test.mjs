import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

// The static pages (privacy, terms, support and the comparisons) exist in each of the app's six reading
// languages at the same path: English at the root, the others under /hi/, /gu/, /kn/, /mr/ and /te/. Every
// version names all six (and English as x-default) in hreflang and in its language menu, so a crawler and a
// reader each reach the same page in any language.
const site = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, site), "utf8");
const LANGS = ["en", "hi", "gu", "kn", "mr", "te"];
const MENU = ["hi", "en", "gu", "kn", "mr", "te"]; // the menu's order: the site's first two languages, then the rest
const NEW = ["gu", "kn", "mr", "te"];
const PATHS = ["privacy/", "terms/", "support/", "compare/", "compare/sri-mandir-alternative/", "compare/drik-panchang-alternative/"];
const href = (lang, path) => "/" + (lang === "en" ? "" : lang + "/") + path;
const url = (lang, path) => "https://vedansh.app" + href(lang, path);
const file = (lang, path) => href(lang, path).slice(1) + "index.html";
const FONT = { hi: "Devanagari", mr: "Devanagari", gu: "Gujarati", kn: "Kannada", te: "Telugu" };
const unescape = (s) => s.replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
const text = (s) => unescape(s.replace(/<!--[\s\S]*?-->/g, "").replace(/<[^>]+>/g, " ")).replace(/\s+/g, " ").replace(/\s+([,.;:!?।])/g, "$1").trim();
const meta = (html, re) => unescape((html.match(re) || [])[1] ?? "");

for (const lang of LANGS) {
  for (const path of PATHS) {
    test(`${href(lang, path)}: language, canonical, six-way hreflang, OG and title/description lengths`, () => {
      const html = read(file(lang, path));
      assert.match(html, new RegExp(`<html lang="${lang}">`));
      assert.deepEqual([...html.matchAll(/<link rel="canonical" href="([^"]+)">/g)].map((m) => m[1]), [url(lang, path)]);
      const alt = Object.fromEntries([...html.matchAll(/<link rel="alternate" hreflang="([^"]+)" href="([^"]+)">/g)].map((m) => [m[1], m[2]]));
      assert.deepEqual(alt, {
        ...Object.fromEntries(LANGS.map((l) => [`${l}-IN`, url(l, path)])),
        "x-default": url("en", path),
      });
      assert.equal(meta(html, /<meta property="og:url" content="([^"]+)">/), url(lang, path));
      assert.equal(meta(html, /<meta property="og:locale" content="([^"]+)">/), `${lang}_IN`);
      assert.match(html, /<meta property="og:image" content="https:\/\/vedansh\.app\/images\/og\.png">/);
      const title = meta(html, /<title>([^<]+)<\/title>/);
      const desc = meta(html, /<meta name="description" content="([^"]+)">/);
      assert.ok(meta(html, /<meta property="og:title" content="([^"]+)">/).length > 0);
      assert.ok(title.length > 0 && title.length <= 60, `title is ${title.length} characters: ${title}`);
      assert.ok(desc.length >= 140 && desc.length <= 160, `description is ${desc.length} characters: ${desc}`);
      assert.ok(meta(html, /<meta property="og:description" content="([^"]+)">/).length > 0);
    });

    test(`${href(lang, path)}: the language menu links this page in all six languages`, () => {
      const html = read(file(lang, path));
      assert.doesNotMatch(html, /lang-pill/, "the old two-language switch is gone");
      const menu = html.match(/<details class="lang-menu">[\s\S]*?<\/details>/g);
      assert.equal(menu?.length, 1);
      const links = [...menu[0].matchAll(/<a href="([^"]+)" hreflang="([^"]+)" lang="([^"]+)"( aria-current="page")?>/g)];
      assert.deepEqual(links.map((m) => m[2]), MENU);
      for (const [, h, l, , current] of links) {
        assert.equal(h, href(l, path));
        assert.equal(Boolean(current), l === lang, `${l} is marked current only on its own page`);
      }
      // Design C (owner, 17 Dec 2026): अ/A button with the page's language, a card of six tiles,
      // each native name with its English name (hidden from screen readers, which read the native).
      assert.match(menu[0], new RegExp(`<summary aria-label="[^"]+"><span class="lang-glyph" aria-hidden="true">अ<i>A</i></span><span lang="${lang}">`));
      assert.match(menu[0], /<div class="lang-card">\s*<p class="lang-card-title">/);
      assert.equal([...menu[0].matchAll(/<small lang="en" aria-hidden="true">(Hindi|English|Gujarati|Kannada|Marathi|Telugu)<\/small><\/a>/g)].length, 6);
      assert.doesNotMatch(menu[0], /<svg/, "no globe or chevron");
    });

    test(`${href(lang, path)}: the menu's other labels load as one text-only font subset that does not block render`, () => {
      // A <noscript> link is ignored whenever JavaScript runs (and its onload never fires without
      // it), so the subset must sit outside every <noscript>.
      const html = read(file(lang, path)).replace(/<noscript>[\s\S]*?<\/noscript>/g, "");
      const subsets = [...html.matchAll(/<link rel="stylesheet" href="(https:\/\/fonts\.googleapis\.com\/css2\?[^"]*&text=[^"]+)"([^>]*)>/g)];
      assert.equal(subsets.length, 1, "exactly one active label subset");
      assert.match(subsets[0][2], /media="print" onload="this\.media='all'"/);
      const full = [...html.replace(subsets[0][0], "").matchAll(/family=Noto\+Serif\+([A-Za-z]+)/g)].map((m) => m[1]);
      for (const fam of [...subsets[0][1].matchAll(/family=Noto\+Serif\+([A-Za-z]+)/g)].map((m) => m[1])) {
        assert.ok(!full.includes(fam), `${fam} is already loaded in full, so a subset of it would shadow it`);
      }
    });

    test(`${href(lang, path)}: structured data parses and agrees with the page`, () => {
      const html = read(file(lang, path));
      const blocks = [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
      const nodes = blocks.flatMap((b) => b["@graph"] || [b]);
      const page = nodes.find((n) => n["@type"] === "WebPage");
      assert.equal(page.url, url(lang, path));
      assert.equal(page.inLanguage, lang);
      const crumbs = nodes.find((n) => n["@type"] === "BreadcrumbList").itemListElement;
      assert.equal(crumbs[0].item, url(lang, ""));
      assert.equal(crumbs.at(-1).item, url(lang, path));
      const faq = nodes.find((n) => n["@type"] === "FAQPage");
      const visible = [...html.matchAll(/<div class="faq">\s*<h3>([\s\S]*?)<\/h3>([\s\S]*?)<\/div>/g)];
      if (!faq) return assert.equal(visible.length, 0);
      assert.equal(faq.mainEntity.length, visible.length);
      faq.mainEntity.forEach((q, i) => {
        assert.equal(q.name, text(visible[i][1]));
        assert.equal(text(q.acceptedAnswer.text), text(visible[i][2]));
      });
    });
  }
}

test("the support page in every language names all six reading languages and the app's real menu path", () => {
  const SIX = { en: /Gujarati, Kannada, Marathi and Telugu/, hi: /गुजराती, कन्नड़, मराठी और तेलुगु/, gu: /ગુજરાતી, કન્નડ, મરાઠી અને તેલુગુ/,
    kn: /ಗುಜರಾತಿ, ಕನ್ನಡ, ಮರಾಠಿ ಮತ್ತು ತೆಲುಗು/, mr: /गुजराती, कन्नड, मराठी आणि तेलुगू/, te: /గుజరాతీ, కన్నడ, మరాఠీ, తెలుగు/ };
  const REPORT = { en: "Settings → Report an Error", hi: "सेटिंग्स → त्रुटि सूचित करें", gu: "સેટિંગ્સ → ભૂલ જણાવો",
    kn: "ಸೆಟ್ಟಿಂಗ್‌ಗಳು → ದೋಷ ವರದಿ ಮಾಡಿ", mr: "सेटिंग्ज → त्रुटी कळवा", te: "సెట్టింగ్‌లు → లోపాన్ని నివేదించండి" };
  for (const lang of LANGS) {
    const html = read(file(lang, "support/"));
    assert.match(html, SIX[lang], lang);
    assert.ok(html.includes(REPORT[lang]), lang);
    assert.doesNotMatch(read(file(lang, "privacy/")), /<div class="callout">\s*<\/div>/, `${lang} privacy has no empty box`);
  }
});

for (const lang of NEW) {
  test(`${lang}: pages load only their own script's serif font, and translated legal pages say English governs`, () => {
    for (const path of PATHS) {
      const html = read(file(lang, path));
      // Full-weight faces only: the language menu's text-only label subset is tested above.
      const fonts = [...html.replace(/<link [^>]*&text=[^>]*>/g, "").matchAll(/family=Noto\+Serif\+([A-Za-z]+)/g)].map((m) => m[1]);
      assert.ok(fonts.length > 0 && fonts.every((f) => f === FONT[lang]), `${path}: ${fonts}`);
      assert.doesNotMatch(html, /TRANSLATE:/);
    }
    for (const path of ["privacy/", "terms/"]) {
      const html = read(file(lang, path));
      assert.match(html, new RegExp(`<div class="wrap doc-inner">\\s*<p class="tr-note">[^]*?<a href="/${path}" hreflang="en"`), path);
    }
  });

  test(`${lang}: a missing address under /${lang}/ gets a 404 page in ${lang}`, () => {
    const html = read(`${lang}/404.html`);
    assert.match(html, new RegExp(`<html lang="${lang}">`));
    assert.match(html, /<meta name="robots" content="noindex">/);
    assert.doesNotMatch(html, /TRANSLATE:/);
    for (const p of ["", "support/", "privacy/", "terms/"]) assert.ok(html.includes(`href="/${lang}/${p}"`), p);
  });

  test(`${lang}: the visit counter counts the translated privacy, terms and support pages`, () => {
    const hits = read("functions/api/hits.js");
    for (const p of ["privacy/", "terms/", "support/"]) assert.ok(hits.includes(`'/${lang}/${p}'`), p);
  });
}

test("the sitemap lists every page in all six languages, each with all six alternates and x-default", () => {
  const xml = read("sitemap.xml");
  // /pandit/ entries are written by scripts/pandit.mjs and checked by pandit.test.mjs (one language, no alternates).
  const urls = [...xml.matchAll(/<url>([\s\S]*?)<\/url>/g)].map((m) => m[1]).filter((u) => !u.includes("vedansh.app/pandit/"));
  assert.equal(urls.length, (PATHS.length + 1) * LANGS.length);
  for (const path of ["", ...PATHS]) {
    for (const lang of LANGS) {
      const entry = urls.find((u) => u.includes(`<loc>${url(lang, path)}</loc>`));
      assert.ok(entry, `${url(lang, path)} is listed`);
      const alt = [...entry.matchAll(/hreflang="([^"]+)" href="([^"]+)"/g)].map((m) => `${m[1]} ${m[2]}`);
      assert.deepEqual(alt, [...LANGS.map((l) => `${l}-IN ${url(l, path)}`), `x-default ${url("en", path)}`]);
    }
  }
});

test("every internal link on the static pages points at a file that exists", () => {
  for (const lang of LANGS) {
    for (const path of PATHS) {
      const html = read(file(lang, path));
      for (const [, h] of html.matchAll(/href="(\/[^"#?]*)/g)) {
        if (/^\/(gu|kn|mr|te)?\/?$/.test(h)) continue; // the six home pages are the React app's (built separately)
        if (h === "/" || h === "/hi/") continue;
        const target = h.endsWith("/") ? `${h.slice(1)}index.html` : h.slice(1);
        assert.ok(existsSync(new URL(target, site)), `${href(lang, path)} links to missing ${h}`);
      }
    }
  }
});

// Review fixes, 17 Dec 2026: guards for what the first green run missed.
const COMPARE = PATHS.filter((p) => p.startsWith("compare/"));
const ldNodes = (html) => [...html.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)]
  .map((m) => JSON.parse(m[1])).flatMap((b) => b["@graph"] || [b]);

test("every SoftwareApplication node on a static page lists all six app languages", () => {
  let seen = 0;
  for (const lang of LANGS) {
    for (const path of PATHS) {
      for (const node of ldNodes(read(file(lang, path))).filter((n) => n["@type"] === "SoftwareApplication")) {
        assert.deepEqual([...node.inLanguage].sort(), [...LANGS].sort(), href(lang, path));
        seen++;
      }
    }
  }
  assert.equal(seen, LANGS.length * COMPARE.length, "one app node on each comparison page");
});

test("every comparison page carries its trademark and not-affiliated notice, naming both apps", () => {
  for (const lang of LANGS) {
    for (const path of COMPARE) {
      const html = read(file(lang, path));
      const notes = html.match(/<div class="tm-note">[\s\S]*?<\/div>/g);
      assert.equal(notes?.length, 1, href(lang, path));
      const note = text(notes[0]);
      for (const name of ["Sri Mandir", "Drik Panchang"]) assert.ok(note.includes(name), `${href(lang, path)} names ${name}`);
      assert.match(note, /trademarks? of (its|their) owners?/, href(lang, path));
      assert.match(note, /not affiliated with or endorsed by/, href(lang, path));
      assert.match(note, /17 December 2026/, href(lang, path));
      // The Hindi note (English and Hindi pages) says neither app endorsed Vedansh, not only that they are unconnected.
      if (lang === "en" || lang === "hi") {
        const endorsed = (note.match(/वेदांश का समर्थन/g) || []).length;
        assert.equal(endorsed, path === "compare/" ? 1 : 2, `${href(lang, path)}: Hindi endorsement lines`);
      }
    }
  }
});

test("the visit counter counts all eighteen comparison pages", () => {
  const hits = read("functions/api/hits.js");
  for (const lang of LANGS) for (const path of COMPARE) assert.ok(hits.includes(`'${href(lang, path)}'`), href(lang, path));
});

test("a missing address under /hi/ gets a Hindi 404 page, and Hindi legal pages say English governs", () => {
  const html = read("hi/404.html");
  assert.match(html, /<html lang="hi">/);
  assert.match(html, /<meta name="robots" content="noindex">/);
  for (const p of ["", "support/", "privacy/", "terms/"]) assert.ok(html.includes(`href="/hi/${p}"`), p);
  for (const path of ["privacy/", "terms/"]) {
    assert.match(read(file("hi", path)), new RegExp(`<div class="wrap doc-inner">\\s*<p class="tr-note">[^]*?<a href="/${path}" hreflang="en"`), path);
  }
});
