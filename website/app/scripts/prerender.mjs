import { createServer } from "vite";
import { readFile, writeFile, mkdir } from "node:fs/promises";
import { seo } from "../src/seo.js";
import { offerings } from "../src/catalog.js";
import { dictionaries } from "../src/i18n/all.js";
import { LANGUAGES, SITE } from "../src/i18n/languages.js";
const launch = process.env.VEDANSH_PUBLIC_LAUNCH === "true";
const server = await createServer({
  server: { middlewareMode: true, hmr: false },
  appType: "custom",
  // SSR-only use: skip the dev dependency optimizer, whose run is cancelled
  // (and throws) when the server closes straight after rendering.
  optimizeDeps: { noDiscovery: true, include: [] },
});
try {
  const { render } = await server.ssrLoadModule("/src/entry-server.jsx");
  const template = await readFile("dist/client/index.html", "utf8");
  // Each non-English page fetches its dictionary before hydrating; preload that chunk
  // alongside the main script so it costs no extra round trip.
  const manifest = JSON.parse(await readFile("dist/client/.vite/manifest.json", "utf8"));
  for (const { code: lang, path } of LANGUAGES) {
    let head = seo(lang, launch);
    if (lang !== "en") {
      const chunk = manifest[`src/i18n/${lang}.js`];
      if (!chunk) throw new Error(`No built chunk for the ${lang} dictionary`);
      head += `\n<link rel="modulepreload" crossorigin href="/${chunk.file}"/>`;
    }
    const html = template
      .replace(/<html lang="en">/, `<html lang="${lang}">`)
      .replace(/<title>[\s\S]*?<\/script>/, head)
      .replace('<div id="root"></div>', `<div id="root">${render(lang)}</div>`);
    const folder = "dist/client" + path.replace(/\/$/, "");
    await mkdir(folder, { recursive: true });
    await writeFile(folder + "/index.html", html);
  }
  const alternates = LANGUAGES.map(
    (l) => `<xhtml:link rel="alternate" hreflang="${l.hreflang}" href="${SITE}${l.path}"/>`,
  ).join("");
  const sitemap =
    '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">' +
    LANGUAGES.map((l) => `<url><loc>${SITE}${l.path}</loc>${alternates}</url>`).join("") +
    "</urlset>";
  await writeFile(
    "dist/client/robots.txt",
    launch
      ? "User-agent: *\nAllow: /\nDisallow: /stats/\nDisallow: /api/\nSitemap: https://vedansh.app/sitemap.xml\n"
      : "User-agent: *\nDisallow: /\n",
  );
  await writeFile("dist/client/sitemap.xml", sitemap);
  await writeFile(
    "dist/client/llms.txt",
    "# Vedansh\n\nVedansh is a free Hindu devotion app for iOS and Android. This website offers limited previews; complete tools and texts are in the app.\n\n## Official pages\n" +
      LANGUAGES.map((l) => `- [${l.name}](${SITE}${l.path})`).join("\n") +
      "\n- [Download](https://vedansh.app/get/)\n- [Privacy](https://vedansh.app/privacy/)\n- [Support](https://vedansh.app/support/)\n\n## Offerings\n" +
      offerings
        .map((f) => {
          const [name, about] = dictionaries.en[`o.${f.id}`];
          return `- [${name}](https://vedansh.app/#${f.id}): ${about}`;
        })
        .join("\n") +
      "\n\n## Website preview boundaries\nThree Gita verses (2.47, 2.48, 2.50), one opening Hanuman Chalisa doha, and 11-count japa. An approximate sunrise, sunset, day choghadiya and Rahu Kaal for a chosen Indian city (IST); no tithi, nakshatra or full Panchang, birth chart calculation, or payment on the website.\n",
  );
  console.log(
    `Pre-rendered ${LANGUAGES.map((l) => l.name).join(", ")}. Search indexing: ${launch ? "enabled for public launch" : "disabled for prototype"}.`,
  );
} finally {
  await server.close();
}
