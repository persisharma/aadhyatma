// What the app offers. Names and descriptions live in the page dictionaries
// (src/i18n/<lang>.js): group.<id>, o.<id> = [name, description], details.<group>,
// feature.<id> and faq.<id> = [question, answer].
export const storeLinks = {
  ios: "https://apps.apple.com/app/vedansh/id6766086529",
  android:
    "https://play.google.com/store/apps/details?id=com.prashantsharma.vedansh",
};

// [id, icon]
export const groups = [
  ["all", "SquaresFour"],
  ["library", "BookOpen"],
  ["stories", "BookOpen"],
  ["practice", "FlowerLotus"],
  ["panchang", "CalendarBlank"],
  ["puja", "Lamp"],
  ["explore", "MapPin"],
  ["jyotish", "Sun"],
  ["family", "UsersThree"],
];

// Discoverability is broad; interactive and downloaded text samples stay small.
// This catalog is grounded in this checkout's navigation and content registries.
// [id, group, icon, preview]
const rows = [
  ["gita-saar", "library", "BookOpen"],
  ["garud-puran", "library", "BookOpen"],
  ["kids-stories", "stories", "Heart"],
  ["ramayan-comic", "stories", "BookOpen"],
  ["gita", "library", "BookOpen", "reader"],
  ["ramayan", "library", "BookOpen"],
  ["sundarkand", "library", "BookOpen"],
  ["chalisa", "library", "HandsPraying", "chalisa"],
  ["aarti", "library", "Lamp"],
  ["stotram", "library", "BookOpen"],
  ["ashtakam", "library", "BookOpen"],
  ["kavacham", "library", "BookOpen"],
  ["suktam", "library", "BookOpen"],
  ["sanskar", "library", "Heart"],
  ["japa", "practice", "FlowerLotus", "japa"],
  ["routine", "practice", "FlowerLotus"],
  ["sankalp", "practice", "HandsPraying"],
  ["daily-bhakti", "practice", "Sun"],
  ["alarms", "practice", "Bell"],
  ["panchang", "panchang", "CalendarBlank"],
  ["muhurat", "panchang", "Sun"],
  ["choghadiya", "panchang", "Sun"],
  ["ask", "panchang", "MagnifyingGlass"],
  ["vrat", "puja", "CalendarBlank"],
  ["vidhi", "puja", "Lamp"],
  ["my-vrat", "puja", "Bell"],
  ["theerth", "explore", "MapPin"],
  ["deity", "explore", "HandsPraying"],
  ["purpose", "explore", "Heart"],
  ["daan", "explore", "HandHeart"],
  ["audio", "explore", "Headphones"],
  ["kundali", "jyotish", "Sun"],
  ["guna-milan", "jyotish", "UsersThree"],
  ["rashifal", "jyotish", "Sun"],
  ["gochar", "jyotish", "Sun"],
  ["namkaran", "jyotish", "Heart"],
  ["pitru", "family", "FlowerLotus"],
  ["janma-tithi", "family", "CalendarBlank"],
  ["parampara", "family", "UsersThree"],
  ["vastu", "family", "Compass"],
  ["widgets", "family", "DeviceMobile"],
  ["share", "family", "BookmarkSimple"],
];
export const offerings = rows.map(([id, group, icon, preview]) => ({
  id,
  group,
  icon,
  preview,
}));

// Offerings whose dialog lists their own points (feature.<id>) instead of their section's.
export const featureDetailIds = [
  "ramayan", "sundarkand", "theerth", "deity", "purpose", "daan", "audio", "kundali",
  "guna-milan", "rashifal", "gochar", "namkaran", "pitru", "janma-tithi", "parampara",
  "vastu", "widgets", "share",
];

export const faqIds = [
  "free", "texts", "panchang", "kundali", "languages", "website", "offline", "platforms", "spelling",
];

// One page's text for the catalog, from its translator t.
export const offeringName = (t, id) => t(`o.${id}`)[0];
export const offeringAbout = (t, id) => t(`o.${id}`)[1];
export const offeringPoints = (t, f) =>
  t(featureDetailIds.includes(f.id) ? `feature.${f.id}` : `details.${f.group}`);
export const faqsFor = (t) => faqIds.map((id) => t(`faq.${id}`));
