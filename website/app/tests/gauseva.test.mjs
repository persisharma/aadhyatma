import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import { build, load } from "../scripts/gauseva.mjs";

// /gauseva/ is an unlisted page, like /stats/: reachable by its address, kept out of search and site navigation.
// Each listed gaushala has its own page at /gauseva/<slug>/, generated from content/gaushalas.json.
const site = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, site), "utf8");
const page = read("gauseva/index.html");
const { data } = load();
const detail = Object.fromEntries(data.map((g) => [g.slug, read(`gauseva/${g.slug}/index.html`)]));
const all = { "gauseva/": page, ...Object.fromEntries(Object.entries(detail).map(([s, h]) => [`gauseva/${s}/`, h])) };
const cssOf = (html) => [...html.matchAll(/<style>([\s\S]*?)<\/style>/g)].map((m) => m[1]).join("\n");
const script = [...page.matchAll(/<script>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join("\n");
const cards = [...page.matchAll(/<article class="gaushala">[\s\S]*?<\/article>/g)].map((m) => m[0]);

test("/gauseva/ stays hidden: noindex, disallowed for crawlers, absent from the sitemap and from every other page", () => {
  for (const [name, html] of Object.entries(all)) assert.match(html, /<meta name="robots" content="noindex,nofollow">/, name);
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

test("the committed gaushala pages are exactly what the data produces (run node scripts/gauseva.mjs after editing it)", () => {
  const out = build(page, data);
  assert.equal(out.index, page, "gauseva/index.html cards");
  for (const g of data) assert.equal(out.pages[g.slug], detail[g.slug], `gauseva/${g.slug}/`);
  const dirs = readdirSync(new URL("gauseva/", site), { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "img").map((d) => d.name);
  assert.deepEqual(dirs.sort(), data.map((g) => g.slug).sort(), "one folder per gaushala, none left over");
});

test("every Hindi line has its English twin on every page, so the EN/हि switch never leaves a gap", () => {
  for (const [name, html] of Object.entries(all)) {
    const hi = html.match(/class="hi"/g).length;
    assert.equal(hi, html.match(/class="en"/g).length, name);
    assert.ok(hi > 10, name);
  }
});

test("each card names the gaushala in both languages, describes it, and opens its own page and its Instagram", () => {
  assert.equal(cards.length, data.length);
  cards.forEach((card, i) => {
    const page = `/gauseva/${data[i].slug}/`;
    assert.match(card, new RegExp(`<h3><a class="card-title" href="${page}" data-keep-lang="en"><span class="hi" lang="hi">[^<]+</span><span class="en" lang="en">[^<]+</span></a></h3>`), "name");
    assert.match(card, /<p class="desc"><span class="hi" lang="hi">[^<]+<\/span><span class="en" lang="en">[^<]+<\/span><\/p>/, "description");
    assert.match(card, new RegExp(`<a class="primary" href="${page}"`), "its page");
    assert.match(card, /href="https:\/\/www\.instagram\.com\/[a-z0-9_.]+\/"/, "Instagram link");
  });
});

test("the listing runs from the most followed page down, each with its Instagram follower count", () => {
  for (const g of data) assert.ok(Number.isInteger(g.followers) && g.followers > 0, `${g.slug} followers`);
  const counts = data.map((g) => g.followers);
  assert.deepEqual(counts, [...counts].sort((a, b) => b - a), "gaushalas.json is in follower order");
  cards.forEach((card, i) => assert.ok(card.includes(`href="/gauseva/${data[i].slug}/"`), `card ${i + 1} is ${data[i].slug}`));
  assert.equal(new Set(data.map((g) => g.handle)).size, data.length, "no page listed twice");
});

test("each gaushala page has its name, the way back, its links and a place for every detail still to come", () => {
  for (const g of data) {
    const html = detail[g.slug];
    assert.match(html, new RegExp(`<title>${g.name.hi} · गौ सेवा</title>`));
    assert.match(html, new RegExp(`<h1 class="display" id="g-name"><span class="hi" lang="hi">${g.name.hi}</span><span class="en" lang="en">${g.name.en}</span></h1>`));
    assert.match(html, /<a class="back" href="\/gauseva\/#gaushalas" data-keep-lang="en">/);
    for (const l of g.links) assert.ok(html.includes(`href="${l.url}"`), l.url);
    for (const id of ["about", "location", "photos", "hours", "help", "follow"]) assert.match(html, new RegExp(`aria-labelledby="s-${id}"`), id);
    // The shared bar, footer and script come from /gauseva/ itself, so the look never drifts.
    assert.ok(html.includes(page.slice(page.indexOf('<header class="bar"'), page.indexOf("</header>"))), "same top bar");
    assert.ok(html.includes(page.slice(page.lastIndexOf("<script>"))), "same script");
  }
});

test("outbound links open safely, and no page or data carries phone, UPI or payment details", () => {
  for (const [name, html] of Object.entries(all)) {
    const links = [...html.matchAll(/<a [^>]*href="(https?:[^"]+)"[^>]*>/g)];
    assert.ok(links.length >= 2, name);
    for (const [tag, href] of links) {
      assert.match(href, /^https:\/\//, href);
      assert.match(tag, /target="_blank"/, href);
      assert.match(tag, /rel="noopener"/, href);
      assert.doesNotMatch(href, /[?&](si|igsh|utm_[a-z]+)=/, `tracking parameter left in ${href}`);
    }
  }
  const banned = /tel:|upi:|@ok[a-z]+|@ybl|@paytm|\b\d{10}\b|\+91|ifsc|a\/c no|account no/i;
  for (const [name, html] of Object.entries(all)) assert.doesNotMatch(html, banned, name);
  assert.doesNotMatch(JSON.stringify(data), banned, "content/gaushalas.json");
});

test("every offering button has its icon, its caption in both languages, and its tally word", () => {
  const offers = [...page.matchAll(/data-offer="([a-z]+)"/g)].map((m) => m[1]);
  assert.deepEqual(offers, ["roti", "chara", "jal"]);
  for (const kind of offers) {
    assert.match(page, new RegExp(`<symbol id="i-${kind}"`), `${kind} icon`);
    assert.match(script, new RegExp(`${kind}: \\{ cap: \\{ hi: '[^']+', en: '[^']+' \\}, one: \\{ hi: '[^']+', en: '[^']+' \\} \\}`), `${kind} caption`);
  }
});

test("offering water fills the whole trough, which then stays full, with her drinking frame over the water", () => {
  // The water is cut to the trough's inside (x 154-1422, y 739-806 of the 1536x1024 painting) and rises from the front lip.
  assert.match(page, /<div class="water" aria-hidden="true"><img class="w-up" src="img\/water-up\.webp"[^>]*><img class="w-down" src="img\/water-down\.webp"[^>]*>/);
  const css = cssOf(page);
  assert.match(css, /\.water\{position:absolute;left:10\.026%;top:72\.168%;width:82\.5521%;height:6\.543%/, "water sits exactly on the trough");
  assert.match(css, /\.stage\.is-full \.water\{[^}]*mask-position:0 100%/, "full trough shows all the water");
  assert.match(css, /\.stage\.is-eating \.w-down\{opacity:1\}/, "her lowered head shows over the water");
  assert.match(script, /kind === 'jal'[\s\S]{0,400}stage\.classList\.add\('is-full'\)/, "water fills the trough");
  assert.doesNotMatch(script, /classList\.remove\('is-full'\)/, "and it stays full");
});

test("Devanagari never gets a line-height below 1.65, so matras are not clipped", () => {
  for (const [name, html] of Object.entries(all)) {
    // Every rule that targets Hindi text or sets a Devanagari font.
    const hiRules = [...cssOf(html).matchAll(/([^{}]+)\{([^{}]*)\}/g)].filter(([, sel, body]) => /\[lang="hi"\]/.test(sel) || /var\(--font-(deva|body-hi)\)/.test(body));
    assert.ok(hiRules.length > 10, name);
    for (const [, sel, body] of hiRules) {
      for (const m of body.matchAll(/(?:font:[^;]*?\/|line-height:)\s*([\d.]+)/g)) {
        assert.ok(Number(m[1]) >= 1.65, `${name} ${sel.trim()} sets line-height ${m[1]}`);
      }
    }
  }
});

test("every painting a page asks for exists", () => {
  for (const [name, html] of Object.entries(all)) {
    const files = new Set([...html.matchAll(/img\/([a-z-]+(?:-\d+)?\.webp)/g)].map((m) => m[1]));
    assert.ok(files.size >= 2, name);
    for (const f of files) assert.ok(existsSync(new URL(`gauseva/img/${f}`, site)), `${name}: missing gauseva/img/${f}`);
  }
});

test("on a portrait screen the seva painting shows whole, so all three people feeding stay in view", () => {
  // Cropped to fill a tall phone screen, only the girl in the middle showed (36% of the width).
  const portrait = cssOf(page).match(/@media \(max-aspect-ratio:13\/10\)\{([\s\S]*?)\n\}/);
  assert.ok(portrait, "a portrait-screen rule for the seva section");
  assert.match(portrait[1], /\.seva>img\{[^}]*position:relative[^}]*height:auto[^}]*aspect-ratio:3\/2/, "painting in the flow at its own 3:2 shape");
  assert.match(portrait[1], /\.seva\{[^}]*min-height:0/, "the section shrinks to the painting");
});

test("CSS sums inside clamp()/calc() keep their spaces (without them the browser drops the whole rule)", () => {
  for (const html of Object.values(all)) {
    for (const [expr] of cssOf(html).matchAll(/(?:clamp|calc)\([^)]*\)/g)) assert.doesNotMatch(expr, /[\w.%][+-][\d.]/, expr);
  }
});
