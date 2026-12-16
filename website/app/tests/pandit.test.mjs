import test from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync, statSync } from "node:fs";
import vm from "node:vm";
import { build, load, validate } from "../scripts/pandit.mjs";

// /pandit/ lists pandits by service; each has a branding page at /pandit/<slug>/, generated from content/pandits.json.
// While the list holds sample (made-up) people it is unlisted, like the other hidden pages.
const site = new URL("../../", import.meta.url);
const read = (path) => readFileSync(new URL(path, site), "utf8");
const index = read("pandit/index.html");
const { data } = load();
const { pandits, services } = data;
const detail = Object.fromEntries(pandits.map((p) => [p.slug, read(`pandit/${p.slug}/index.html`)]));
const all = { "pandit/": index, ...Object.fromEntries(Object.entries(detail).map(([s, h]) => [`pandit/${s}/`, h])) };
const cards = [...index.matchAll(/<article class="pandit"[\s\S]*?<\/article>/g)].map((m) => m[0]);
const clone = (o) => JSON.parse(JSON.stringify(o));
// A real pandit, as the owner would add one. The number is a placeholder, not anyone's.
const REAL = { ...clone(pandits[0]), slug: "real-one", sample: false, consent: "2026-12-16", contact: { whatsapp: "919999999999", phone: "+919999999999" } };
const withReal = (over = {}) => ({ ...clone(data), pandits: [{ ...clone(REAL), ...over }] });

test("/pandit/ stays hidden while it holds samples: noindex, disallowed, not in the sitemap, linked from nowhere", () => {
  for (const [name, html] of Object.entries(all)) assert.match(html, /<meta name="robots" content="noindex,nofollow">/, name);
  assert.match(read("robots.txt"), /^Disallow: \/pandit\/$/m);
  assert.doesNotMatch(read("sitemap.xml"), /\/pandit/);
  const skip = new Set(["node_modules", "dist", "pandit", ".wrangler", "robots.txt"]), linking = [];
  (function walk(dir) {
    for (const name of readdirSync(dir)) {
      if (skip.has(name)) continue;
      const path = new URL(name, dir);
      if (statSync(path).isDirectory()) walk(new URL(`${name}/`, dir));
      else if (/\.(html|jsx?|txt|xml)$/.test(name) && /\/pandit\//.test(readFileSync(path, "utf8"))) linking.push(path.pathname);
    }
  })(site);
  assert.deepEqual(linking, []);
});

test("the committed pages are exactly what the data produces (run node scripts/pandit.mjs after editing it)", () => {
  const out = build(index, data);
  assert.equal(out.index, index, "pandit/index.html");
  for (const p of pandits) assert.equal(out.pages[p.slug], detail[p.slug], `pandit/${p.slug}/`);
  const dirs = readdirSync(new URL("pandit/", site), { withFileTypes: true }).filter((d) => d.isDirectory() && d.name !== "img").map((d) => d.name);
  assert.deepEqual(dirs.sort(), pandits.map((p) => p.slug).sort());
});

test("every Hindi line has its English twin on every page", () => {
  for (const [name, html] of Object.entries(all)) {
    const count = (c) => html.match(new RegExp(`class="(?:[a-z]+ )?${c}"`, "g")).length;
    assert.equal(count("hi"), count("en"), name);
    assert.equal(html.match(/data-[a-z]+-hi="/g).length, html.match(/data-[a-z]+-en="/g).length, name);
  }
});

test("there is a filter for every service with its true count, and no filter leads to an empty list", () => {
  assert.equal(cards.length, pandits.length);
  for (const s of services) {
    const n = pandits.filter((p) => p.services.some((x) => x.kind === s.key)).length;
    assert.ok(n > 0, s.key);
    assert.match(index, new RegExp(`data-service="${s.key}"[^>]*aria-pressed="false">[\\s\\S]*?<small>${n}</small>`), s.key);
    assert.equal(cards.filter((c) => c.match(/data-services="([^"]+)"/)[1].split(" ").includes(s.key)).length, n, s.key);
  }
  for (const p of pandits) assert.ok(index.includes(`<option value="${p.city.en}"`), p.city.en);
});

test("a sample says so on its card and page, and holds no number, link or way to reach a real person", () => {
  pandits.forEach((p, i) => {
    if (!p.sample) return;
    assert.match(cards[i], /<p class="badge"><span class="hi" lang="hi">नमूना<\/span>/);
    assert.match(detail[p.slug], /class="sample-note"/);
    assert.doesNotMatch(cards[i] + detail[p.slug], /wa\.me\/\d|tel:|data-wa=/, p.slug);
    for (const over of [{ contact: { whatsapp: "919999999999", phone: null } }, { links: [{ kind: "website", url: "https://example.com/" }] }, { photo: "/pandit/img/x.webp" }])
      assert.throws(() => validate({ ...data, pandits: [{ ...p, ...over }] }), /not a real person/);
  });
});

test("a real pandit's page opens their own WhatsApp and phone, and drops the sample label", () => {
  const out = build(index, withReal());
  const html = out.pages["real-one"];
  assert.equal(html.match(/href="https:\/\/wa\.me\/919999999999" data-wa="919999999999" target="_blank" rel="noopener"/g).length, 3, "hero, form and dock");
  assert.equal(html.match(/href="tel:\+919999999999"/g).length, 3);
  assert.doesNotMatch(html, /class="sample-note"|<button[^>]*data-sample=/);
  assert.match(out.index, /data-wa="919999999999"/);
  const callOnly = build(index, withReal({ contact: { whatsapp: null, phone: "+919999999999" } })).index;
  assert.match(callOnly, /href="tel:\+919999999999"/, "a pandit without WhatsApp can still be called from the list");
});

test("a real pandit cannot go up without consent, a working number, or complete text", () => {
  assert.doesNotThrow(() => validate(withReal()));
  assert.throws(() => validate(withReal({ consent: null })), /consent/);
  assert.throws(() => validate(withReal({ contact: { whatsapp: null, phone: null } })), /needs a WhatsApp or phone number/);
  assert.throws(() => validate(withReal({ contact: { whatsapp: "9999999999", phone: null } })), /91XXXXXXXXXX/);
  assert.throws(() => validate(withReal({ title: { hi: "कथा", en: "" } })), /title needs Hindi and English/);
  assert.throws(() => validate(withReal({ services: [{ kind: "nope", name: { hi: "क", en: "k" }, about: { hi: "क", en: "k" } }] })), /incomplete/);
  assert.throws(() => validate({ ...clone(data), joinForm: "https://example.com/form" }), /Google Forms/);
});

test("each page's app links name that pandit as the source, in the form the visit counter accepts", () => {
  const SOURCE = new RegExp(read("functions/api/hits.js").match(/const SOURCE = \/(.+)\/;/)[1]);
  for (const p of pandits) {
    const links = [...detail[p.slug].matchAll(/href="\/get\/\?utm_source=([^&"]+)&amp;utm_medium=([a-z]+)"/g)];
    assert.deepEqual(links.map((m) => m[2]).sort(), ["bar", "page"], p.slug);
    for (const [, source] of links) {
      assert.equal(source, `pandit-${p.slug}`);
      assert.match(source, SOURCE);
    }
  }
  assert.ok(SOURCE.test(`pandit-${"a".repeat(32)}`), "the longest slug allowed still counts");
  assert.match(index, /href="\/get\/\?utm_source=pandit&amp;utm_medium=bar"/);
});

test("pandits are invited to ask for a page through the Google Form", () => {
  assert.match(data.joinForm, /^https:\/\/docs\.google\.com\/forms\/d\/e\/[\w-]+\/viewform$/);
  assert.ok(index.includes(`<a class="cta" href="${data.joinForm}" target="_blank" rel="noopener">`));
  assert.match(build(index, { ...clone(data), joinForm: null }).index, /class="cta is-off"/, "without a form the button says so");
});

test("a shared link previews with the pandit's own name, and every local file a page names exists", () => {
  for (const p of pandits) {
    assert.ok(detail[p.slug].includes(`<meta property="og:title" content="${p.name.hi} · ${p.city.hi}">`));
    assert.ok(detail[p.slug].includes(`<meta property="og:url" content="https://vedansh.app/pandit/${p.slug}/">`));
  }
  for (const [name, html] of Object.entries(all)) {
    const files = [...html.matchAll(/(?:src="|srcset="|, |content="https:\/\/vedansh\.app)(\/(?:images|pandit\/img)\/[^" ]+)/g)].map((m) => m[1]);
    assert.ok(files.length >= 5, name);
    for (const f of files) assert.ok(existsSync(new URL(`.${f}`, site)), `${name} names ${f}`);
  }
});

test("the page's message carries the service, date and place in the language being read", () => {
  const script = index.slice(index.lastIndexOf("<script>") + 8, index.lastIndexOf("</script>"));
  const fn = script.slice(script.indexOf("function message("), script.indexOf("function fillWa("));
  const say = (lang, ...a) => vm.runInNewContext(`${fn}; message(${a.map((x) => JSON.stringify(x)).join(",")})`, { html: { lang }, Intl, Date });
  assert.equal(say("hi", "गृह प्रवेश", "2027-01-14", "पुणे"), "नमस्ते, वेदांश पर आपका पेज देखा।\nसेवा: गृह प्रवेश\nतारीख: 14 जनवरी 2027\nजगह: पुणे\nकृपया जानकारी दें।");
  assert.equal(say("en", "Griha pravesh", "2027-01-14", "Pune"), "Namaste, I saw your page on Vedansh.\nService: Griha pravesh\nDate: 14 January 2027\nPlace: Pune\nPlease tell me more.");
  assert.equal(say("hi", ""), "नमस्ते, वेदांश पर आपका पेज देखा।\nकृपया जानकारी दें।");
});
