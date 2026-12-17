import React, { useEffect, useState } from "react";
import { ArrowUpRight } from "@phosphor-icons/react";
import content from "./preview-content.json";
import { meaningOf } from "./preview.js";

// Showcase sections merged in from the single-file reference prototype:
// real story, comic, temple and share art (resized copies in public/assets),
// with copy taken from the app's own content files on main. Text is in the page
// dictionaries (story.<id>, temple.<id>, shareVerse.<id>, city.<id>, cg.<name>).

// Titles: mobile/src/data/kidsStories/<id>.json on main (hi, en, gu, kn).
const stories = ["krishna-janma", "hanuman-sun", "ganesha-birth", "durga-mahishasura", "kaliya-nag"];
const hindiTitle = {
  "krishna-janma": "कृष्ण की जन्म-कथा",
  "hanuman-sun": "हनुमान और सूर्य",
  "ganesha-birth": "गणेश की जन्म-कथा",
  "durga-mahishasura": "दुर्गा और महिषासुर",
  "kaliya-nag": "कृष्ण और कालिया नाग",
};

export function SanskarShowcase({ t, lang, onInstall }) {
  return (
    <section data-section="sanskar" className="showcase-section sanskar-section" id="sanskar-showcase" aria-labelledby="sanskar-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{t("sanskar.eyebrow")}</p>
          <h2 data-section-view id="sanskar-heading">{t("sanskar.title")}</h2>
        </div>
        <p>{t("sanskar.text")}</p>
      </div>
      <ul className="story-rail" aria-label={t("sanskar.rail")}>
        {stories.map((id) => (
          <li key={id} className="story-card">
            <img src={`/assets/sanskar/${id}.webp`} alt="" loading="lazy" width="520" height="650" />
            <span className="story-title">{t(`story.${id}`)}</span>
            {lang === "en" && <span className="story-sub" lang="hi">{hindiTitle[id]}</span>}
          </li>
        ))}
      </ul>
      <div className="comic-feature">
        <div className="comic-fan" aria-hidden="true">
          {[1, 2, 3].map((n) => <img key={n} src={`/assets/sanskar/comic-${n}.webp`} alt="" loading="lazy" />)}
        </div>
        <div>
          <p className="eyebrow">{t("comic.eyebrow")}</p>
          <h3>{t("comic.title")}</h3>
          <p>{t("comic.text")}</p>
          <button className="button" data-track="install-sanskar" onClick={() => onInstall("sanskar")}>
            {t("comic.cta")}
            <ArrowUpRight size={17} />
          </button>
        </div>
      </div>
    </section>
  );
}

// First sentence of each temple's significance: English and Hindi verbatim from
// mobile/src/data/theerth/details/legacy.ts on main; Gujarati, Kannada, Marathi and Telugu
// from the app's regional prose for the same text (docs/content-parity/regional-prose,
// reviewed), with spelling fixes noted in the dictionaries.
const temples = ["khatu-shyam", "salasar-balaji", "karni-mata", "khandoba-jejuri"];

export function TheerthShowcase({ t, onInstall }) {
  return (
    <section data-section="theerth" className="showcase-section theerth-section" id="theerth-showcase" aria-labelledby="theerth-heading">
      <div className="section-heading">
        <div>
          <p className="eyebrow">{t("theerth.eyebrow")}</p>
          <h2 data-section-view id="theerth-heading">{t("theerth.title")}</h2>
        </div>
        <p>{t("theerth.text")}</p>
      </div>
      <ul className="temple-grid">
        {temples.map((id) => {
          const [name, state, story] = t(`temple.${id}`);
          return (
            <li key={id} className="temple-card" tabIndex={0}>
              <img src={`/assets/theerth/${id}.webp`} alt="" loading="lazy" width="560" height="747" />
              <div className="temple-cap">
                <strong>{name}</strong>
                <span>{state}</span>
              </div>
              <p className="temple-story">{story}</p>
            </li>
          );
        })}
      </ul>
      <button className="text-button" data-track="install-theerth" onClick={() => onInstall("theerth")}>
        {t("theerth.cta")}
        <ArrowUpRight size={15} />
      </button>
    </section>
  );
}

// Verse, background and meaning per language: preview-content.json `share` (sources there).
const verses = content.share;

export function ShareMaker({ t, lang, onInstall }) {
  const [v, setV] = useState(0);
  const [story, setStory] = useState(false);
  const verse = verses[v];
  const meaning = meaningOf(verse, lang);
  return (
    <section data-section="share" className="showcase-section share-section" id="share-maker" aria-labelledby="share-heading">
      <div className="share-copy">
        <p className="eyebrow">{t("share.eyebrow")}</p>
        <h2 data-section-view id="share-heading">{t("share.title")}</h2>
        <p>{t("share.text")}</p>
        <div className="chip-row" role="group" aria-label={t("share.verseGroup")}>
          {verses.map(({ id }, i) => (
            <button key={id} aria-pressed={v === i} onClick={() => setV(i)}>{t(`shareVerse.${id}`)[0]}</button>
          ))}
        </div>
        <div className="chip-row" role="group" aria-label={t("share.formatGroup")}>
          <button aria-pressed={!story} onClick={() => setStory(false)}>{t("share.post")}</button>
          <button aria-pressed={story} onClick={() => setStory(true)}>{t("share.story")}</button>
        </div>
        <button className="button" data-track="install-share" onClick={() => onInstall("share")}>
          {t("share.cta")}
          <ArrowUpRight size={17} />
        </button>
      </div>
      <div className="share-stage">
        <figure className={`share-card${story ? " story" : ""}`} style={{ backgroundImage: `url(/assets/share/${verse.background}.webp)` }}>
          <p className="share-verse" lang="sa">{verse.text}</p>
          {/* The Hindi card shows the verse alone, as before. A page whose own meaning the app lacks shows the English line. */}
          {lang !== "hi" && (
            <p className="share-meaning" lang={meaning === verse.meaningEn ? "en" : lang}>{meaning}</p>
          )}
          <figcaption>{t(`shareVerse.${verse.id}`)[1]}</figcaption>
          <span className="share-brand"><img src="/assets/icon.webp" alt="" width="20" height="20" />Vedansh</span>
        </figure>
      </div>
    </section>
  );
}

// Sunrise/sunset (sunrise equation) and the day's choghadiya + Rahu Kaal —
// deterministic from date, place and weekday. Computed only after mount so the
// pre-rendered HTML stays identical across builds. Tithi and nakshatra stay in
// the app, which computes them precisely.
const D2R = Math.PI / 180;
const norm = (x) => ((x % 360) + 360) % 360;
function sunTimes(y, m, d, lat, lon) {
  const n = Math.round(Date.UTC(y, m, d, 12) / 864e5 + 2440587.5 - 2451545);
  const js = n - lon / 360, M = norm(357.5291 + 0.98560028 * js), Mr = M * D2R;
  const C = 1.9148 * Math.sin(Mr) + 0.02 * Math.sin(2 * Mr) + 0.0003 * Math.sin(3 * Mr);
  const lam = norm(M + C + 282.9372) * D2R;
  const jt = 2451545 + js + 0.0053 * Math.sin(Mr) - 0.0069 * Math.sin(2 * lam);
  const dec = Math.asin(Math.sin(lam) * Math.sin(23.4397 * D2R));
  const w = Math.acos((Math.sin(-0.833 * D2R) - Math.sin(lat * D2R) * Math.sin(dec)) / (Math.cos(lat * D2R) * Math.cos(dec))) / D2R;
  return { rise: (jt - w / 360 - 2440587.5) * 864e5, set: (jt + w / 360 - 2440587.5) * 864e5 };
}
const IST = 5.5 * 36e5;
const ist = (ms) => { const d = new Date(ms + IST); return { y: d.getUTCFullYear(), m: d.getUTCMonth(), d: d.getUTCDate(), wd: d.getUTCDay() }; };
const hm = (ms) => { const d = new Date(ms + IST); const h = d.getUTCHours(); return `${h % 12 || 12}:${String(d.getUTCMinutes()).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`; };
const CYCLE = ["udveg", "char", "labh", "amrit", "kaal", "shubh", "rog"];
const DAY_START = ["udveg", "amrit", "rog", "labh", "shubh", "char", "kaal"];
const RAHU_PART = [8, 2, 7, 5, 6, 4, 3];
// Each choghadiya's quality; its name is cg.<key> in the page dictionaries.
const CG = { udveg: "avoid", char: "neutral", labh: "good", amrit: "good", kaal: "avoid", shubh: "good", rog: "avoid" };
const cities = [["ujjain", 23.1765, 75.7885], ["delhi", 28.6139, 77.209], ["mumbai", 19.076, 72.8777], ["varanasi", 25.3176, 82.9739], ["bengaluru", 12.9716, 77.5946], ["kolkata", 22.5726, 88.3639], ["ahmedabad", 23.0225, 72.5714]];

export function TodayCard({ t, onInstall }) {
  const [city, setCity] = useState(0);
  const [now, setNow] = useState(null);
  useEffect(() => { setNow(Date.now()); const id = setInterval(() => setNow(Date.now()), 60000); return () => clearInterval(id); }, []);
  let day = null;
  if (now) {
    const [, lat, lon] = cities[city], p = ist(now), s = sunTimes(p.y, p.m, p.d, lat, lon), len = (s.set - s.rise) / 8;
    const start = CYCLE.indexOf(DAY_START[p.wd]);
    const parts = Array.from({ length: 8 }, (_, i) => ({ key: CYCLE[(start + i) % 7], at: s.rise + i * len, rahu: RAHU_PART[p.wd] === i + 1 }));
    day = { s, parts, cur: now >= s.rise && now < s.set ? Math.floor((now - s.rise) / len) : -1 };
  }
  return (
    <section data-section="today" className="showcase-section today-section" id="today-panchang" aria-labelledby="today-heading">
      <div className="today-head">
        <div>
          <p className="eyebrow">{t("today.eyebrow")}</p>
          <h2 data-section-view id="today-heading">{t("today.title")}</h2>
        </div>
        <label className="city-pick">
          <span>{t("today.city")}</span>
          <select value={city} onChange={(e) => setCity(+e.target.value)}>
            {cities.map(([id], i) => <option key={id} value={i}>{t(`city.${id}`)}</option>)}
          </select>
        </label>
      </div>
      <div className="today-stats" aria-live="polite">
        <div><small>{t("today.sunrise")}</small><b>{day ? hm(day.s.rise) : "—"}</b></div>
        <div><small>{t("today.sunset")}</small><b>{day ? hm(day.s.set) : "—"}</b></div>
        <div><small>{t("today.now")}</small><b>{day && day.cur >= 0 ? t(`cg.${day.parts[day.cur].key}`) : t("today.afterSunset")}</b></div>
        <div><small>{t("today.rahuKaal")}</small><b>{day ? (() => { const r = day.parts.find((x) => x.rahu); return `${hm(r.at)}`; })() : "—"}</b></div>
      </div>
      <ol className="cg-strip">
        {(day ? day.parts : Array.from({ length: 8 }, () => null)).map((x, i) => (
          <li key={i} data-rahu={t("today.rahu")} className={x ? `${CG[x.key]}${day.cur === i ? " now" : ""}${x.rahu ? " rahu" : ""}` : ""}>
            <b>{x ? t(`cg.${x.key}`) : "·"}</b>
            <span>{x ? hm(x.at) : ""}</span>
          </li>
        ))}
      </ol>
      <p className="today-note">
        {t("today.note")}{" "}
        <button className="text-button" data-track="install-today" onClick={() => onInstall("today")}>
          {t("today.cta")}<ArrowUpRight size={14} />
        </button>
      </p>
    </section>
  );
}
