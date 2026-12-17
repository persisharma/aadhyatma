import { offerings, faqIds, storeLinks } from "./catalog.js";
import { translator } from "./i18n/index.js";
import "./i18n/all.js";
import { LANGUAGES, LANG_CODES, SITE, languageOf } from "./i18n/languages.js";

const escape = (s) =>
  s.replaceAll("&", "&amp;").replaceAll('"', "&quot;").replaceAll("<", "&lt;");
const names = ["Vedansh App", "Vedansh app", "Vedaansh", "Vedaansh App", "Vedānsh", "वेदांश", "वेदांश ऐप", "વેદાંશ", "ವೇದಾಂಶ", "వేదాంశ్", "vedansh.app"];

// The <head> of one language's home page: title, description, canonical to itself,
// reciprocal hreflang for all six pages (x-default → English) and structured data in the
// page's language. The FAQ data reads the same dictionary entries the visible FAQ shows.
export function seo(lang = "en", launch = false) {
  const t = translator(lang);
  const page = languageOf(lang);
  const title = t("seo.title");
  const description = t("seo.description");
  const url = SITE + page.path;
  const graph = [
    {
      "@type": "Organization",
      "@id": `${SITE}/#organization`,
      name: "Vedansh",
      alternateName: names,
      url: `${SITE}/`,
      logo: `${SITE}/images/icon.png`,
      sameAs: ["https://www.instagram.com/vedansh.app/", "https://www.facebook.com/profile.php?id=61594970420675", "https://www.youtube.com/@vedansh.app1"],
    },
    {
      "@type": "MobileApplication",
      "@id": `${SITE}/#app`,
      name: "Vedansh",
      alternateName: names,
      applicationCategory: "LifestyleApplication",
      operatingSystem: "iOS, Android",
      url: `${SITE}/`,
      installUrl: [storeLinks.ios, storeLinks.android],
      image: `${SITE}/images/icon.png`,
      description,
      inLanguage: LANG_CODES,
      isAccessibleForFree: true,
      offers: { "@type": "Offer", price: "0", priceCurrency: "INR" },
      featureList: offerings.map((f) => t(`o.${f.id}`)[0]),
      publisher: { "@id": `${SITE}/#organization` },
    },
    {
      "@type": "WebSite",
      "@id": `${SITE}/#website`,
      name: "Vedansh",
      alternateName: names,
      url: `${SITE}/`,
      publisher: { "@id": `${SITE}/#organization` },
      inLanguage: LANG_CODES,
    },
    {
      "@type": "WebPage",
      "@id": url + "#webpage",
      url,
      name: title,
      description,
      inLanguage: lang,
      isPartOf: { "@id": `${SITE}/#website` },
      about: { "@id": `${SITE}/#app` },
    },
    {
      "@type": "ItemList",
      "@id": url + "#offerings",
      name: t("seo.offerings"),
      numberOfItems: offerings.length,
      itemListElement: offerings.map((f, i) => {
        const [name, about] = t(`o.${f.id}`);
        return {
          "@type": "ListItem",
          position: i + 1,
          item: { "@type": "Thing", name, description: about, url: url + "#" + f.id },
        };
      }),
    },
    {
      "@type": "FAQPage",
      "@id": url + "#questions",
      mainEntity: faqIds.map((id) => {
        const [question, answer] = t(`faq.${id}`);
        return {
          "@type": "Question",
          name: question,
          acceptedAnswer: { "@type": "Answer", text: answer },
        };
      }),
    },
  ];
  const alternates = LANGUAGES.map(
    (l) => `<link rel="alternate" hreflang="${l.hreflang}" href="${SITE}${l.path}"/>`,
  ).join("\n");
  const localeAlternates = LANGUAGES.filter((l) => l.code !== lang)
    .map((l) => `<meta property="og:locale:alternate" content="${l.locale}"/>`)
    .join("\n");
  // Gujarati, Kannada and Telugu pages load their own script's serif; Devanagari, Latin
  // and the shared faces come from styles.css on every page.
  const font = page.font
    ? `\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=${page.font}:wght@400;500;600&display=swap"/>`
    : "";
  // The language menu's labels in the static pages' faces: a text-only subset of each regional
  // script this page does not load in full (ગુજરાતી, ಕನ್ನಡ, తెలుగు) and of EB Garamond for the
  // English names, fetched without blocking render.
  const others = LANGUAGES.filter((l) => l.font && l.code !== lang);
  const latin = [...LANGUAGES.map((l) => l.name), "Language"].join("");
  const labelText = [...new Set([...others.map((l) => l.label).join(""), ...latin, ...latin.toUpperCase()])].join("");
  const labelFont = `\n<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=EB+Garamond:wght@400;500&${others
    .map((l) => `family=${l.font}`)
    .join("&")}&text=${encodeURIComponent(labelText)}&display=swap" media="print" onload="this.media='all'"/>`;
  return `<title>${escape(title)}</title>
<meta name="description" content="${escape(description)}"/>
<meta name="robots" content="${launch ? "index,follow,max-image-preview:large,max-snippet:-1,max-video-preview:-1" : "noindex,follow"}"/>
<meta name="theme-color" content="#F3E7C9"/>
<meta name="apple-itunes-app" content="app-id=6766086529"/>
<link rel="canonical" href="${url}"/>
${alternates}
<link rel="alternate" hreflang="x-default" href="${SITE}/"/>
<link rel="icon" type="image/png" href="/assets/favicon.png"/>
<link rel="preconnect" href="https://fonts.googleapis.com"/>
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin/>${font}${labelFont}
<link rel="preload" as="image" href="/assets/hero-krishna-arjuna.webp"/>
<meta property="og:type" content="website"/>
<meta property="og:site_name" content="Vedansh"/>
<meta property="og:title" content="${escape(title)}"/>
<meta property="og:description" content="${escape(description)}"/>
<meta property="og:url" content="${url}"/>
<meta property="og:locale" content="${page.locale}"/>
${localeAlternates}
<meta property="og:image" content="${SITE}/images/og.png"/>
<meta property="og:image:alt" content="${escape(t("seo.ogAlt"))}"/>
<meta name="twitter:card" content="summary_large_image"/>
<meta name="twitter:title" content="${escape(title)}"/>
<meta name="twitter:description" content="${escape(description)}"/>
<meta name="twitter:image" content="${SITE}/images/og.png"/>
<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@graph": graph }).replaceAll("<", "\\u003c")}</script>`;
}
