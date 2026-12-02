import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";

// /gauseva/ is an unlisted page, like /stats/: reachable by its address, kept out of search and site navigation.
const site = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, site), "utf8");
const page = read("gauseva/index.html");
const css = page.match(/<style>([\s\S]*?)<\/style>/)[1];
const script = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
const cards = [...page.matchAll(/<article class="gaushala">[\s\S]*?<\/article>/g)].map((m) => m[0]);

test("/gauseva/ stays hidden: noindex, disallowed for crawlers, absent from the sitemap and from every other page", () => {
  assert.match(page, /<meta name="robots" content="noindex,nofollow">/);
  assert.match(read("robots.txt"), /^Disallow: \/gauseva\/$/m);
  assert.doesNotMatch(read("sitemap.xml"), /gauseva/);
  // robots.txt names the page only to disallow it.
  const skip = new Set(["node_modules", "dist", "gauseva", ".wrangler", "robots.txt"]);
  const linking = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      if (skip.has(name)) continue;
      const path = new URL(name, dir);
      if (statSync(path).isDirectory()) walk(new URL(`${name}/`, dir));
      else if (/\.(html|jsx?|txt|xml)$/.test(name) && /\/gauseva/.test(readFileSync(path, "utf8"))) linking.push(path.pathname);
    }
  })(site);
  assert.deepEqual(linking, [], "no other page may link to the hidden page");
});

test("every Hindi line has its English twin, so the EN/हि switch never leaves a gap", () => {
  const hi = page.match(/class="hi"/g).length;
  const en = page.match(/class="en"/g).length;
  assert.equal(hi, en);
  assert.ok(hi > 20);
});

test("each gaushala card names it in both languages, describes it in both, and links to its own Instagram page", () => {
  assert.equal(cards.length, 2);
  for (const card of cards) {
    assert.match(card, /<h3><span class="hi" lang="hi">[^<]+<\/span><span class="en" lang="en">[^<]+<\/span><\/h3>/, "name");
    assert.match(card, /<p class="desc"><span class="hi" lang="hi">[^<]+<\/span><span class="en" lang="en">[^<]+<\/span><\/p>/, "description");
    assert.match(card, /href="https:\/\/www\.instagram\.com\/[a-z0-9_.]+\/"/, "Instagram link");
  }
});

test("outbound links open safely, and the page carries no phone, UPI or payment details", () => {
  const links = [...page.matchAll(/<a [^>]*href="(https?:[^"]+)"[^>]*>/g)];
  assert.ok(links.length >= 3);
  for (const [tag, href] of links) {
    assert.match(href, /^https:\/\//, href);
    assert.match(tag, /target="_blank"/, href);
    assert.match(tag, /rel="noopener"/, href);
    assert.doesNotMatch(href, /[?&](si|igsh|utm_[a-z]+)=/, `tracking parameter left in ${href}`);
  }
  assert.doesNotMatch(page, /tel:|upi:|@ok[a-z]+|@ybl|@paytm|\b\d{10}\b|\+91/i);
});

test("every offering button has its icon, its caption in both languages, and its tally word", () => {
  const offers = [...page.matchAll(/data-offer="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(offers, ["roti", "chara", "jal"]);
  for (const kind of offers) {
    assert.match(page, new RegExp(`<symbol id="i-${kind}"`), `${kind} icon`);
    assert.match(script, new RegExp(`${kind}: \\{ cap: \\{ hi: '[^']+', en: '[^']+' \\}, one: \\{ hi: '[^']+', en: '[^']+' \\} \\}`), `${kind} caption`);
  }
});

test("Devanagari never gets a line-height below 1.65, so matras are not clipped", () => {
  // Every rule that targets Hindi text or sets a Devanagari font.
  const hiRules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel, body]) => /\[lang="hi"\]/.test(sel) || /var\(--font-(deva|body-hi)\)/.test(body));
  assert.ok(hiRules.length > 10);
  for (const [, sel, body] of hiRules) {
    for (const m of body.matchAll(/(?:font:[^;]*?\/|line-height:)\s*([\d.]+)/g)) {
      assert.ok(Number(m[1]) >= 1.65, `${sel.trim()} sets line-height ${m[1]}`);
    }
  }
});

test("every painting the page asks for exists, in both sizes", () => {
  const files = new Set([...page.matchAll(/img\/([a-z-]+(?:-\d+)?\.webp)/g)].map((m) => m[1]));
  assert.ok(files.size >= 8);
  for (const f of files) assert.ok(existsSync(new URL(`gauseva/img/${f}`, site)), `missing gauseva/img/${f}`);
});

test("CSS sums inside clamp()/calc() keep their spaces (without them the browser drops the whole rule)", () => {
  for (const [expr] of css.matchAll(/(?:clamp|calc)\([^)]*\)/g)) assert.doesNotMatch(expr, /[\w.%][+-][\d.]/, expr);
});
