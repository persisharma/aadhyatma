import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { offerings, groups, faqIds, storeLinks } from "../src/catalog.js";
import { seo } from "../src/seo.js";
import { dictionaries } from "../src/i18n/all.js";
import { LANG_CODES } from "../src/i18n/languages.js";

// The home page in each of the six languages: / (English), /hi/, /gu/, /kn/, /mr/, /te/.
const pageFile = (lang) => new URL(`../dist/client/${lang === "en" ? "" : lang + "/"}index.html`, import.meta.url);
const escapeHtml = (s) => s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");

for (const lang of LANG_CODES) {
  test(`${lang}: production output is readable without JavaScript and agrees with its structured data`, async () => {
    const html = await readFile(pageFile(lang), "utf8");
    assert.match(html, new RegExp(`<html lang="${lang}">`));
    assert.equal((html.match(/<h1\b/g) || []).length, 1);
    assert.equal(
      (html.match(/class="offering"/g) || []).length,
      offerings.length,
    );
    assert.equal(
      (html.match(/type="module"/g) || []).length,
      1,
      "The application remains hydrated, not a static screenshot",
    );
    assert.equal((html.match(/application\/ld\+json/g) || []).length, 1);
    // Either build mode is valid output; the public-launch switch itself is tested below.
    assert.match(html, /name="robots" content="(noindex,follow|index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1)"/);
    const graph = JSON.parse(
      html.match(
        /<script type="application\/ld\+json">([\s\S]*?)<\/script>/,
      )[1],
    )["@graph"];
    const list = graph.find((x) => x["@type"] === "ItemList");
    assert.equal(list.numberOfItems, offerings.length);
    for (const f of offerings) {
      assert.ok(
        html.includes(`id="${f.id}"`),
        f.id + " has a readable destination",
      );
      const item = list.itemListElement.find((x) =>
        x.item.url.endsWith("#" + f.id),
      );
      const [name] = dictionaries[lang][`o.${f.id}`];
      assert.equal(item.item.name, name);
      assert.ok(html.includes(escapeHtml(name)), `${f.id} is named on the page`);
    }
    assert.equal(
      graph.find((x) => x["@type"] === "FAQPage").mainEntity.length,
      faqIds.length,
    );
    assert.ok(html.includes(storeLinks.ios));
    assert.ok(html.includes(storeLinks.android));
    assert.ok(
      !html.includes("localhost"),
      "No local development URLs in production content",
    );
  });
}
test("web samples stay deliberately limited; the full library is not bundled", async () => {
  const d = JSON.parse(
    await readFile(
      new URL("../src/preview-content.json", import.meta.url),
      "utf8",
    ),
  );
  assert.deepEqual(
    d.gita.map((v) => v.number),
    [47, 48, 50],
  );
  assert.ok(
    d.gita.every((v) => !("commentaryHi" in v) && !("commentaryEn" in v)),
  );
  assert.equal(d.chalisa.lines.length, 2, "Only the opening doha is present");
  assert.equal(d.mantras.length, 3);
  assert.equal(offerings.filter((x) => x.preview).length, 3);
  assert.equal(new Set(offerings.map((f) => f.id)).size, offerings.length);
  assert.ok(offerings.every((f) => groups.some((g) => g[0] === f.group)));
});
test("prototype indexing is disabled, with an explicit public-launch switch", async () => {
  const robots = await readFile(
    new URL("../dist/client/robots.txt", import.meta.url),
    "utf8",
  );
  assert.match(robots, /Disallow: \//);
  for (const lang of LANG_CODES) {
    assert.match(
      seo(lang, true),
      /content="index,follow,max-image-preview:large/,
    );
    assert.match(seo(lang, false), /content="noindex,follow"/);
  }
});

test('mala coordinates have stable precision for server/browser hydration', async () => {
  const html = await readFile(new URL('../dist/client/index.html', import.meta.url), 'utf8');
  const ring = html.match(/<svg[^>]*class="mala-ring"[\s\S]*?<\/svg>/)[0];
  assert.equal((ring.match(/<circle/g) || []).length, 109);
  for (const coordinate of ring.matchAll(/c[xy]="([^"]+)"/g)) {
    assert.match(coordinate[1], /^\d+(\.\d{1,3})?$/);
  }
});

const SOCIAL = {
  "social-instagram": "https://www.instagram.com/vedansh.app/",
  "social-facebook": "https://www.facebook.com/profile.php?id=61594970420675",
  "social-youtube": "https://www.youtube.com/shorts/mrDun5TXJEU",
};
for (const lang of LANG_CODES) {
  test(`${lang}: the footer links to Instagram, Facebook and the YouTube short, each tracked and opening in a new tab`, async () => {
    const html = await readFile(pageFile(lang), "utf8");
    for (const [id, href] of Object.entries(SOCIAL)) {
      const tag = html.match(new RegExp(`<a[^>]*data-track="${id}"[^>]*>`));
      assert.ok(tag, `${id} link is in the pre-rendered page`);
      assert.ok(tag[0].includes(`href="${href.replaceAll("&", "&amp;")}"`), `${id} points at ${href}`);
      assert.ok(tag[0].includes('target="_blank"') && tag[0].includes('rel="noopener noreferrer"'));
    }
    const org = JSON.parse(html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)[1])["@graph"].find((n) => n.sameAs);
    assert.deepEqual(org.sameAs, [SOCIAL["social-instagram"], SOCIAL["social-facebook"], "https://www.youtube.com/@vedansh.app1"]);
  });
}

// The new temple-walk site runs beside this one at /mandir/; every page offers the switch. /mandir/ is in
// English and Hindi only, so the Hindi page opens its Hindi version and the others its English one.
for (const lang of LANG_CODES) {
  test(`${lang}: the hero and the footer offer the new temple-walk site, tracked`, async () => {
    const html = await readFile(pageFile(lang), "utf8");
    const want = lang === "hi" ? "/mandir/?lang=hi" : "/mandir/";
    for (const id of ["try-new-site", "footer-new-site"]) {
      const tag = html.match(new RegExp(`<a[^>]*data-track="${id}"[^>]*>`));
      assert.ok(tag, `${id} is in the pre-rendered page`);
      assert.ok(tag[0].includes(`href="${want}"`), `${id} points at ${want}`);
    }
  });
}
