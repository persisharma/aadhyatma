import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";

// Every brand mark on the website shows the app's approved flute wordmark (mobile/assets/branding/wordmarks on
// main), never the name typed as text. Light pages use the master; the dark pages (/mandir/, /gauseva/) use a
// copy whose lettering is ivory, with the flute and feather untouched.
const site = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, site), "utf8");

test("the classic site's header, phone bar and footer show the wordmark in the page's language", () => {
  const app = read("app/src/App.jsx");
  assert.doesNotMatch(app, /<span>Vedansh<\/span>/);
  assert.equal(app.match(/<Wordmark lang=\{lang\} \/>/g)?.length, 3);
  assert.match(app, /src=\{dev \? "\/assets\/wordmark-hi\.webp" : "\/assets\/wordmark-en\.webp"\}/);
  // The app has English and Devanagari wordmarks only: Hindi and Marathi show वेदांश, the Gujarati,
  // Kannada and Telugu home pages the English mark (as their static pages do).
  const WORDMARK = { en: "en", hi: "hi", gu: "en", kn: "en", mr: "hi", te: "en" };
  for (const [lang, mark] of Object.entries(WORDMARK)) {
    const html = read(`app/dist/client/${lang === "en" ? "" : lang + "/"}index.html`);
    const marks = [...html.matchAll(/<img class="wordmark" src="\/assets\/wordmark-(\w+)\.webp"/g)].map((m) => m[1]);
    assert.deepEqual(marks, [mark, mark, mark], `${lang} home page`);
  }
});

test("the static pages, /get/ and /stats/ show the wordmark", () => {
  for (const page of ["privacy", "terms", "support"]) {
    assert.match(read(`${page}/index.html`), /<a class="brand" href="\/"><img [^>]+><img class="wordmark" src="\.\.\/images\/brand\/wordmark-en\.webp" alt="Vedansh"/, page);
    assert.match(read(`hi/${page}/index.html`), /<a class="brand" href="\/hi\/"><img [^>]+><img class="wordmark" src="\.\.\/\.\.\/images\/brand\/wordmark-hi\.webp" alt="वेदांश"/, `hi/${page}`);
  }
  assert.match(read("get/index.html"), /<img class="wordmark" src="\.\.\/images\/brand\/wordmark-en\.webp" alt="Vedansh"/);
  assert.match(read("app/public/stats/index.html"), /<img class="wordmark" src="\/assets\/wordmark-en\.webp" alt="Vedansh"/);
});

test("the dark pages show the ivory wordmark for each language", () => {
  const mandir = read("mandir/shared/chrome.js");
  assert.match(mandir, /asset\('\.\/img\/wordmark-en-light\.webp'\)/);
  assert.match(mandir, /asset\('\.\/img\/wordmark-hi-light\.webp'\)/);
  const gauseva = read("gauseva/index.html");
  assert.match(gauseva, /src="\/images\/brand\/wordmark-en-light\.webp" alt="Vedansh"/);
  assert.match(gauseva, /src="\/images\/brand\/wordmark-hi-light\.webp" alt="वेदांश"/);
});

test("every wordmark file a page asks for exists", () => {
  const wanted = [
    ...["en", "hi", "en-light", "hi-light"].map((k) => `images/brand/wordmark-${k}.webp`),
    "app/public/assets/wordmark-en.webp", "app/public/assets/wordmark-hi.webp",
    "mandir/shared/img/wordmark-en-light.webp", "mandir/shared/img/wordmark-hi-light.webp",
  ];
  for (const f of wanted) assert.ok(existsSync(new URL(f, site)), `missing ${f}`);
});
