import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync, statSync } from "node:fs";
import vm from "node:vm";

const site = new URL("../../", import.meta.url);
const read = (p) => readFileSync(new URL(p, site), "utf8");
const TAG = '<script src="/app-banner.js"></script>';

// Every subpage: all index.html files except the React home pages (built into dist/), /get/ (the store hand-off) and
// the app sources.
function subpages(dir = "") {
  return readdirSync(new URL(dir || "./", site)).flatMap((name) => {
    const rel = dir + name;
    if (statSync(new URL(rel, site)).isDirectory()) {
      return ["app", "dist", "node_modules", "get", "functions", "netlify-functions", ".well-known"].includes(name) && !dir ? [] : subpages(rel + "/");
    }
    return name === "index.html" && dir ? [rel] : [];
  });
}

function helpers() {
  const window = {};
  vm.runInNewContext(read("app-banner.js"), {
    window, document: { documentElement: { lang: "en", classList: { contains: () => false } }, body: null },
    navigator: { userAgent: "", maxTouchPoints: 0 }, location: { pathname: "/" },
  });
  return window.vedanshAppBanner;
}

test("every subpage loads the app banner first thing in <body>, and only once", () => {
  const pages = subpages();
  assert.ok(pages.length >= 60, `found ${pages.length} subpages`);
  for (const p of pages) {
    const html = read(p);
    assert.equal(html.split(TAG).length, 2, `${p} loads the banner once`);
    assert.match(html, /<body[^>]*>\n<script src="\/app-banner\.js"><\/script>/, `${p}: right after <body>`);
  }
  for (const g of ["app/scripts/pandit.mjs", "app/scripts/gauseva.mjs"]) assert.ok(read(g).includes(TAG), `${g} writes it`);
  assert.ok(!/app-banner|is-shown/.test(read("script.js") + read("styles.css")), "the old bottom banner is gone");
});

test("a tap credits the page it came from, and a phone is told apart from a desktop", () => {
  const { sourceOf, phoneOf } = helpers();
  assert.equal(sourceOf("/pandit/mk-shastri/"), "pandit-mk-shastri", "the same source the pandit page's own app links use");
  assert.equal(sourceOf("/hi/compare/sri-mandir-alternative/"), "hi-compare-sri-mandir-alternative");
  assert.equal(sourceOf("/"), "home");
  assert.ok(sourceOf("/" + "a".repeat(60) + "/").length <= 40, "fits /get/'s 40-character source");
  assert.equal(phoneOf("Mozilla/5.0 (Linux; Android 14)", 5), "android");
  assert.equal(phoneOf("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)", 5), "ios");
  assert.equal(phoneOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 5), "ios", "an iPad says Mac");
  assert.equal(phoneOf("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", 0), null, "a real Mac gets no banner");
  assert.equal(phoneOf("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", 0), null);
});

test("the banner speaks all six languages and matches the page's background", () => {
  const { TEXT, isDark } = helpers();
  assert.deepEqual(Object.keys(TEXT).sort(), ["en", "gu", "hi", "kn", "mr", "te"]);
  for (const [l, words] of Object.entries(TEXT)) assert.ok(words.length === 4 && words.every((w) => w.trim()), l);
  assert.equal(isDark("rgb(14, 11, 31)"), true);
  assert.equal(isDark("rgb(246, 239, 224)"), false);
  assert.equal(isDark("rgba(0, 0, 0, 0)"), null, "transparent: ask the <html> instead");
});
