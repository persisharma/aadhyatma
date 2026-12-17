import React, { useEffect, useRef, useState } from "react";
import {
  House,
  BookOpen,
  FlowerLotus,
  CalendarBlank,
  Lamp,
  MapPin,
  Sun,
  MagnifyingGlass,
  ArrowRight,
  ArrowLeft,
  X,
  List,
  DeviceMobile,
  AppleLogo,
  GooglePlayLogo,
  Check,
  UsersThree,
  Bell,
  HandsPraying,
  CaretRight,
  ArrowUpRight,
  ArrowCounterClockwise,
  BookmarkSimple,
  Headphones,
  Heart,
  HandHeart,
  Compass,
  SquaresFour,
  InstagramLogo,
  FacebookLogo,
  YoutubeLogo,
} from "@phosphor-icons/react";
import {
  offerings,
  groups,
  faqIds,
  storeLinks,
  offeringName,
  offeringAbout,
  offeringPoints,
} from "./catalog.js";
import content from "./preview-content.json";
import { translator } from "./i18n/index.js";
import { LANGUAGES, languageOf, isDevanagari } from "./i18n/languages.js";
import { meaningOf } from "./preview.js";
import { track } from "./analytics.js";
import { FeatureExplorer } from "./FeatureExplorer.jsx";
import { SanskarShowcase, TheerthShowcase, ShareMaker, TodayCard } from "./Showcase.jsx";
import { VisitCounter } from "./VisitCounter.jsx";
import { MalaPreview } from "./MalaPreview.jsx";
const icons = {
  House,
  BookOpen,
  FlowerLotus,
  CalendarBlank,
  Lamp,
  MapPin,
  Sun,
  MagnifyingGlass,
  UsersThree,
  Bell,
  HandsPraying,
  BookmarkSimple,
  Headphones,
  Heart,
  HandHeart,
  Compass,
  SquaresFour,
  DeviceMobile,
};
const Icon = ({ name, ...props }) => {
  const Component = icons[name] || BookOpen;
  return <Component size={23} weight="light" aria-hidden="true" {...props} />;
};

// The app's approved flute wordmark (mobile/assets/branding/wordmarks on main). The app has
// English and Devanagari wordmarks only, so Hindi and Marathi show वेदांश and the
// Gujarati, Kannada and Telugu pages show the English mark.
function Wordmark({ lang }) {
  const dev = isDevanagari(lang);
  return (
    <img
      className="wordmark"
      src={dev ? "/assets/wordmark-hi.webp" : "/assets/wordmark-en.webp"}
      alt={dev ? "वेदांश" : "Vedansh"}
      width={dev ? 102 : 134}
      height="36"
    />
  );
}

// The language menu of the static pages (website/styles.css "Reading-language menu", design C):
// an अ/A button with this page's language opens a card of six tiles, each language in its own
// script with its English name under it. Plain links to every language's home page, so it works
// before hydration and search engines follow each one. On phones the card is a bottom sheet.
// Escape, a tap outside the button and the card, or tabbing away closes it.
function LanguageMenu({ lang, t, className = "" }) {
  const ref = useRef(null);
  useEffect(() => {
    const menu = ref.current;
    const onKey = (e) => {
      if (e.key !== "Escape" || !menu?.open) return;
      menu.open = false;
      menu.querySelector("summary")?.focus();
    };
    const onClick = (e) => {
      if (!menu?.open) return;
      const inside = menu.querySelector("summary")?.contains(e.target) || menu.querySelector(".lang-card")?.contains(e.target);
      if (!inside) menu.open = false; // includes the phone backdrop, the <details>' own ::before
    };
    // Only a focus move to another element closes it: Safari does not focus links on click.
    const onFocusOut = (e) => {
      if (menu?.open && e.relatedTarget && !menu.contains(e.relatedTarget)) menu.open = false;
    };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    menu?.addEventListener("focusout", onFocusOut);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
      menu?.removeEventListener("focusout", onFocusOut);
    };
  }, []);
  const current = languageOf(lang);
  return (
    <details className={`lang-menu ${className}`.trim()} ref={ref}>
      <summary data-track="language-menu" aria-label={`${t("lang.label")}: ${current.label}`}>
        <span className="lang-glyph" aria-hidden="true">अ<i>A</i></span>
        <span lang={current.code}>{current.label}</span>
      </summary>
      <div className="lang-card">
        <p className="lang-card-title">
          {current.code !== "en" && <><span lang={current.code}>{t("lang.label")}</span> · </>}
          <span lang="en">Language</span>
        </p>
        <ul>
          {LANGUAGES.map((l) => (
            <li key={l.code}>
              <a
                href={l.path}
                hrefLang={l.code}
                lang={l.code}
                data-track={`language-${l.code}`}
                aria-current={l.code === lang ? "page" : undefined}
              >
                {l.label}
                <small lang="en" aria-hidden="true">{l.name}</small>
              </a>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
function ModalShell({ children, title, close, back, t, section = "modal" }) {
  const ref = useRef(null);
  useEffect(() => {
    const previous = document.activeElement;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    ref.current.showModal();
    return () => {
      document.body.style.overflow = overflow;
      if (previous?.isConnected) previous.focus();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="modal"
      data-section={section}
      aria-labelledby="modal-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
      <div className="modal-top">
        {back ? (
          <button data-track="back" className="text-button back-button" onClick={back}>
            <ArrowLeft size={18} />
            {t("modal.back")}
          </button>
        ) : (
          <span className="eyebrow">{t("modal.glimpse")}</span>
        )}
        <button
          autoFocus
          className="icon-button"
          data-track="close-preview" aria-label={t("modal.close")}
          onClick={close}
        >
          <X size={22} />
        </button>
      </div>
      <div className="modal-content">
        <h2 id="modal-title">{title}</h2>
        {children}
      </div>
    </dialog>
  );
}
function StoreButtons({ t, source }) {
  return (
    <div className="store-buttons">
      <a
        data-track={`store-ios-${source}`} className="store-button"
        href={storeLinks.ios}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => track("store_click", { platform: "ios", source })}
      >
        <AppleLogo size={30} weight="fill" aria-hidden="true" />
        <span>
          <small>{t("store.ios")}</small>
          App Store
        </span>
        <ArrowUpRight size={17} />
      </a>
      <a
        data-track={`store-android-${source}`} className="store-button"
        href={storeLinks.android}
        target="_blank"
        rel="noopener noreferrer"
        onClick={() => track("store_click", { platform: "android", source })}
      >
        <GooglePlayLogo size={28} aria-hidden="true" />
        <span>
          <small>{t("store.android")}</small>Google
          Play
        </span>
        <ArrowUpRight size={17} />
      </a>
    </div>
  );
}
function JapaPreview({
  t,
  count,
  setCount,
  mantra,
  setMantra,
  install,
  compact = false,
}) {
  const complete = count >= 11;
  return (
    <div className={`japa-preview ${compact ? "compact" : ""}`}>
      <img
        className="japa-art"
        src="/assets/japa.webp"
        width="120"
        height="120"
        alt=""
        loading="lazy"
      />
      <div className="japa-controls">
        <label
          className="sr-only"
          htmlFor={compact ? "home-mantra" : "modal-mantra"}
        >
          {t("japa.choose")}
        </label>
        <select
          data-track="choose-mantra" id={compact ? "home-mantra" : "modal-mantra"}
          value={mantra}
          onChange={(e) => {
            setMantra(Number(e.target.value));
            setCount(0);
          }}
        >
          {content.mantras.map((m, i) => (
            <option key={m.id} value={i}>
              {t(`mantra.${m.id}`)}
            </option>
          ))}
        </select>
        <div className="japa-number" role="status" aria-live="polite">
          <strong>{String(count).padStart(2, "0")}</strong>
          <span>
            {" "}
            / 11 <small>{t("japa.preview")}</small>
          </span>
        </div>
        {!complete ? (
          <button
            data-track="count-chant" className="button small"
            onClick={() => {
              setCount((n) => Math.min(n + 1, 11));
              if (count === 0) track("preview_start", { feature: "japa" });
            }}
          >
            <FlowerLotus size={18} />
            {count ? t("japa.next") : t("japa.try")}
          </button>
        ) : (
          <button
            data-track="continue-japa" className="button small"
            onClick={() => install("japa-complete")}
          >
            {t("japa.continue")}
            <ArrowRight size={17} />
          </button>
        )}
        {count > 0 && (
          <button
            data-track="reset-japa" className="reset-button"
            aria-label={t("japa.reset")}
            onClick={() => setCount(0)}
          >
            <ArrowCounterClockwise size={17} />
          </button>
        )}
        {!compact && (
          <p className="small-copy" role="status">
            {complete ? t("japa.done") : t("japa.hint")}
          </p>
        )}
      </div>
    </div>
  );
}

export function App({ lang = "en" }) {
  const [group, setGroup] = useState("all"),
    [query, setQueryState] = useState(""),
    [menu, setMenu] = useState(false),
    [modal, setModal] = useState(null),
    [verseIndex, setVerseIndex] = useState(0),
    [count, setCount] = useState(0),
    [mantra, setMantra] = useState(0),
    [readerLang, setReaderLang] = useState(null),
    [experience, setExperience] = useState("library"),
    [textSize, setTextSize] = useState(20),
    [showIast, setShowIast] = useState(false);
  const menuClose = useRef(null),
    menuButton = useRef(null);
  const t = translator(lang);
  const page = languageOf(lang);
  // Only the Hindi app has its own screenshots; the other pages show the English app.
  const shots = lang === "hi" ? "hi/" : "";
  // The temple-walk site at /mandir/ is in English and Hindi only.
  const mandir = lang === "hi" ? "/mandir/?lang=hi" : "/mandir/";
  function setQuery(value) {
    setQueryState(value);
    const url = new URL(window.location.href);
    value ? url.searchParams.set("q", value) : url.searchParams.delete("q");
    window.history.replaceState(null, "", url);
  }
  useEffect(() => {
    const q = new URLSearchParams(window.location.search).get("q");
    if (q) {
      setQuery(q);
      requestAnimationFrame(() =>
        document.getElementById("offerings")?.scrollIntoView(),
      );
    }
    const onHash = () => {
      const id = window.location.hash.slice(1);
      if (offerings.some((f) => f.id === id)) { setModal({ type: "feature", id }); track("offering_open", { feature: id }); }
    };
    onHash();
    window.addEventListener("hashchange", onHash);
    return () => window.removeEventListener("hashchange", onHash);
  }, []);
  useEffect(() => {
    if (!menu) return;
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    menuClose.current?.focus();
    const trap = (e) => {
      if (e.key === "Escape") setMenu(false);
      if (e.key === "Tab") {
        const list = [
          ...document.querySelectorAll(".sidebar button, .sidebar a"),
        ].filter((el) => el.offsetParent !== null);
        const first = list[0],
          last = list[list.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    document.addEventListener("keydown", trap);
    return () => {
      document.body.style.overflow = overflow;
      document.removeEventListener("keydown", trap);
      menuButton.current?.focus();
    };
  }, [menu]);
  function chooseGroup(id) {
    setGroup(id);
    setExperience(id);
    setQuery("");
    setMenu(false);
    requestAnimationFrame(() =>
      document
        .getElementById("experience")
        ?.scrollIntoView({ behavior: "smooth" }),
    );
  }
  function home() {
    setMenu(false);
    setGroup("all");
    setQuery("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  function install(source, origin = null) {
    track("install_prompt", { source });
    setModal({ type: "install", source, origin });
  }
  function openFeature(id) {
    setReaderLang(null);
    setModal({ type: "feature", id });
    track("offering_open", { feature: id });
    if (["gita", "japa", "chalisa"].includes(id)) track("preview_start", { feature: id });
  }
  useEffect(() => {
    if (count === 11) track("preview_complete", { feature: "japa" });
  }, [count]);
  const closeModal = () => setModal(null);
  // Search this page's names and descriptions, and the English ones too.
  const english = translator("en");
  const filtered = offerings.filter(
    (f) =>
      (group === "all" || f.group === group) &&
      [...t(`o.${f.id}`), ...english(`o.${f.id}`)]
        .join(" ")
        .toLocaleLowerCase()
        .includes(query.trim().toLocaleLowerCase()),
  );
  const feature =
      modal?.type === "feature"
        ? offerings.find((f) => f.id === modal.id)
        : null,
    verse = content.gita[verseIndex],
    meaningLang = readerLang || lang;
  const imageByGroup = {
      panchang: "panchang",
      puja: "vrat",
      explore: "theerth",
      jyotish: "jyotish",
      practice: "sadhana",
      stories: "app-kids",
    },
    japaProps = { t, count, setCount, mantra, setMantra };
  // The Gita reader offers this page's meaning first, then Hindi and English.
  const meaningLangs = [...new Set([lang, "hi", "en"])].map(languageOf);
  return (
    <>
      <a className="skip-link" href="#main">
        {t("skip")}
      </a>
      {menu && (
        <button
          className="menu-scrim"
          aria-label={t("nav.close")}
          onClick={() => setMenu(false)}
          tabIndex={-1}
        />
      )}
      <aside
        data-section="sidebar"
        id="mobile-navigation"
        className={`sidebar ${menu ? "open" : ""}`}
        aria-label={t("nav.main")}
      >
        <div className="sidebar-brand">
          <a
            href={page.path}
            onClick={(e) => {
              e.preventDefault();
              home();
            }}
            className="brand"
          >
            <img src="/assets/icon.webp" width="43" height="43" alt="" />
            <Wordmark lang={lang} />
          </a>
          <button
            ref={menuClose}
            className="icon-button mobile-only"
            aria-label={t("nav.close")}
            onClick={() => setMenu(false)}
          >
            <X size={23} />
          </button>
        </div>
        <nav>
          <button
            className={`nav-item ${group === "all" && !query ? "active" : ""}`}
            data-track="home" onClick={home}
          >
            <House size={24} weight="light" />
            {t("nav.welcome")}
          </button>
          {groups.slice(1).map(([id, icon]) => (
            <button
              key={id}
              data-track={`nav-${id}`} className={`nav-item ${group === id ? "active" : ""}`}
              aria-current={group === id ? "true" : undefined}
              onClick={() => chooseGroup(id)}
            >
              <Icon name={icon} />
              <span>{t(`group.${id}`)}</span>
            </button>
          ))}
        </nav>
        <div className="sidebar-bottom">
          <LanguageMenu lang={lang} t={t} className="lang-menu-up" />
          <div className="sidebar-download">
            <DeviceMobile size={29} weight="light" />
            <p>
              {t("sidebar.companion")}
              <small>{t("sidebar.carry")}</small>
            </p>
          </div>
          <button
            data-track="install" className="button sidebar-cta"
            onClick={() => {
              setMenu(false);
              install("sidebar");
            }}
          >
            {t("cta.freeApp")}
            <ArrowUpRight size={18} />
          </button>
          <p className="sidebar-platforms">{t("platforms")}</p>
          <VisitCounter t={t} lang={lang} className="sidebar-visits" />
        </div>
      </aside>
      <div className="app-shell" inert={menu ? true : undefined}>
        <header className="topbar" data-section="header">
          <button
            ref={menuButton}
            className="icon-button mobile-only"
            data-track="open-menu" aria-label={t("nav.open")}
            aria-expanded={menu}
            aria-controls="mobile-navigation"
            onClick={() => setMenu(true)}
          >
            <List size={24} />
          </button>
          <a href="#main" className="brand mobile-brand">
            <img src="/assets/icon.webp" width="30" height="30" alt="" />
            <Wordmark lang={lang} />
          </a>
          <form
            className="search-form"
            role="search"
            onSubmit={(e) => {
              e.preventDefault();
              setGroup("all");
              const u = new URL(window.location.href);
              query
                ? u.searchParams.set("q", query)
                : u.searchParams.delete("q");
              window.history.replaceState(null, "", u);
              document
                .getElementById("offerings")
                ?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            <MagnifyingGlass size={21} weight="light" aria-hidden="true" />
            <input
              aria-label={t("search.label")}
              placeholder={t("search.placeholder")}
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setGroup("all");
              }}
            />
            {query && (
              <button
                type="button"
                className="icon-button"
                data-track="clear-search" aria-label={t("search.clear")}
                onClick={() => setQuery("")}
              >
                <X size={16} />
              </button>
            )}
          </form>
          <div className="topbar-lang mobile-only">
            <LanguageMenu lang={lang} t={t} />
          </div>
          <button className="topbar-install" data-track="install" onClick={() => install("header")}>
            {t("cta.getApp")}
            <ArrowUpRight size={17} />
          </button>
        </header>
        <main id="main">
          <section data-section="hero" className="hero" aria-labelledby="hero-title">
            <img
              className="hero-art"
              src="/assets/hero-krishna-arjuna.webp"
              alt={t("hero.alt")}
              width="1315"
              height="1196"
              fetchPriority="high"
            />
            <div className="hero-copy">
              <a className="new-site-card" data-track="try-new-site" href={mandir}>
                <img className="new-site-art" src="/assets/mandir-teaser.webp" alt="" width="560" height="350" decoding="async" />
                <span className="new-site-text">
                  <span className="new-site-badge">{t("newSite.badge")}</span>
                  <strong className="new-site-title">{t("newSite.title")}</strong>
                  <span className="new-site-cta">
                    {t("newSite.cta")}
                    <ArrowRight size={15} weight="bold" aria-hidden="true" />
                  </span>
                </span>
              </a>
              <p className="eyebrow">
                {t("hero.eyebrow")}
              </p>
              <h1 data-section-view id="hero-title">
                <span className="hero-brand">{t("hero.brand")}</span>
                {t("hero.line1")}
                <br />
                {t("hero.line2")}
              </h1>
              <p className="hero-lede">
                {t("hero.lede")}
              </p>
              <div className="hero-actions">
                <button className="button" data-track="install" onClick={() => install("hero")}>
                  <DeviceMobile size={21} />
                  {t("hero.cta")}
                  <ArrowRight size={19} />
                </button>
                <button
                  className="text-button"
                  data-track="preview-gita" onClick={() => openFeature("gita")}
                >
                  {t("hero.preview")}
                  <ArrowRight size={18} />
                </button>
              </div>
              <div className="trust-line">
                <span>
                  <Check size={14} />
                  {t("trust.free")}
                </span>
                <span>
                  <Check size={14} />
                  {t("trust.noAds")}
                </span>
                <span>
                  <Check size={14} />
                  {t("trust.noAccount")}
                </span>
              </div>
            </div>
          </section>
          <section
            data-section="daily" className="daily-section"
            aria-label={t("daily.label")}
          >
            <div className="daily-practice">
              <p className="eyebrow">
                {t("daily.eyebrow")}
              </p>
              <h2 data-section-view>{t("daily.title")}</h2>

              <JapaPreview
                {...japaProps}
                compact
                install={(source) => install(source)}
              />
              <a data-track="open-mala" className="text-button open-mala" href="#mala">
                {t("daily.openMala")}
                <ArrowRight size={16} />
              </a>
            </div>
            <div className="daily-explore">
              <p className="eyebrow">
                {t("daily.exploreEyebrow")}
              </p>
              <h2>{t("daily.exploreTitle")}</h2>

              {[
                ["panchang", "CalendarBlank", ...t("daily.panchang")],
                ["vidhi", "Lamp", ...t("daily.vidhi")],
              ].map(([id, icon, title, desc]) => (
                <button
                  key={id}
                  data-track={`preview-${id}`} className="explore-row"
                  onClick={() => openFeature(id)}
                >
                  <span className="icon-medallion">
                    <Icon name={icon} size={26} />
                  </span>
                  <span>
                    <strong>{title}</strong>
                    <small>{desc}</small>
                  </span>
                  <CaretRight size={18} />
                </button>
              ))}
            </div>
          </section>
          <FeatureExplorer
            t={t}
            lang={lang}
            active={experience}
            setActive={setExperience}
            onPreview={openFeature}
            onInstall={install}
          />
          <section
            data-section="mala" className="mala-section"
            id="mala"
            aria-labelledby="mala-heading"
          >
            <div className="mala-intro">
              <p className="eyebrow">
                {t("mala.eyebrow")}
              </p>
              <h2 data-section-view id="mala-heading">
                {t("mala.title1")}
                <br />
                <em>{t("mala.title2")}</em>
              </h2>
              <p>{t("mala.text")}</p>
              <button
                className="button"
                data-track="install" onClick={() => install("mala-section")}
              >
                {t("mala.cta")}
                <ArrowUpRight size={17} />
              </button>
            </div>
            <MalaPreview
              t={t}
              count={count}
              setCount={setCount}
              mantra={mantra}
              setMantra={setMantra}
              onInstall={() => install("mala-complete")}
            />
          </section>
          <TodayCard t={t} onInstall={install} />
          <SanskarShowcase t={t} lang={lang} onInstall={install} />
          <TheerthShowcase t={t} onInstall={install} />
          <ShareMaker t={t} lang={lang} onInstall={install} />
          <section
            id="offerings"
            data-section="catalog"
            className="offerings-section"
            aria-labelledby="offerings-title"
          >
            <div className="section-heading">
              <div>
                <p className="eyebrow">
                  {t("catalog.eyebrow")}
                </p>
                <h2 data-section-view id="offerings-title">
                  {t("catalog.title")}
                </h2>
              </div>
            </div>
            <div
              className="category-filters"
              role="group"
              aria-label={t("catalog.filter")}
            >
              {groups.map(([id]) => (
                <button
                  key={id}
                  data-track={`filter-${id}`} aria-pressed={group === id}
                  className={group === id ? "selected" : ""}
                  onClick={() => {
                    setGroup(id);
                    setQuery("");
                  }}
                >
                  {t(`group.${id}`)}
                </button>
              ))}
            </div>
            {(query || group !== "all") && (
              <div className="results-summary" role="status">
                {filtered.length} {t("catalog.count")}
                {query ? ` · “${query}”` : ` · ${t(`group.${group}`)}`}
                <button
                  className="text-button"
                  onClick={() => {
                    setGroup("all");
                    setQuery("");
                  }}
                >
                  {t("catalog.showAll")}
                  <X size={14} />
                </button>
              </div>
            )}
            <div className="catalog-groups">
              {groups.slice(1).map(([id, icon]) => {
                const items = filtered.filter(f => f.group === id);
                if (!items.length) return null;
                return <details key={`${id}-${group}-${Boolean(query)}`} className="catalog-group" open={group !== "all" || Boolean(query)}>
                  <summary data-track={`catalog-${id}`}>
                    <Icon name={icon} size={24}/>
                    <span>{t(`group.${id}`)}</span>
                    <small>{items.length}</small><CaretRight size={18}/>
                  </summary>
                  <div className="offering-list">
                    {items.map(f => <article className="offering" key={f.id} id={f.id}>
                      <div>
                        <h3><a data-track={`offering-${f.id}`} href={`#${f.id}`} onClick={e => {e.preventDefault();openFeature(f.id);}}>
                          {offeringName(t, f.id)}<ArrowUpRight size={16}/>
                        </a></h3>
                        <p>{offeringAbout(t, f.id)}</p>
                        {f.preview && <span className="preview-badge">{t("catalog.tryPreview")}</span>}
                      </div>
                    </article>)}
                  </div>
                </details>;
              })}
            </div>
            {filtered.length === 0 && (
              <div className="empty-state">
                <MagnifyingGlass size={35} weight="light" />
                <h3>
                  {t("empty.title")}
                </h3>
                <p>
                  {t("empty.text")}
                </p>
                <button
                  className="button"
                  onClick={() => {
                    setQuery("");
                    setGroup("all");
                  }}
                >
                  {t("empty.cta")}
                </button>
              </div>
            )}
          </section>
          <section data-section="page-install" className="app-invitation" aria-labelledby="install-heading">
            <img
              src="/assets/icon.webp"
              width="76"
              height="76"
              alt={t("invite.iconAlt")}
              loading="lazy"
            />
            <p className="eyebrow">
              {t("invite.eyebrow")}
            </p>
            <h2 data-section-view id="install-heading">
              {t("invite.title")}
            </h2>
            <p>
              {t("invite.text")}
            </p>
            <StoreButtons t={t} source="page-install" />
            <p className="install-trust">
              {t("invite.trust")}
            </p>
          </section>
          <section
            id="questions"
            data-section="faq"
            className="faq-section"
            aria-labelledby="faq-title"
          >
            <p className="eyebrow">
              {t("faq.eyebrow")}
            </p>
            <h2 data-section-view id="faq-title">{t("faq.title")}</h2>
            <div className="faq-list">
              {faqIds.map((id, i) => {
                const [q, a] = t(`faq.${id}`);
                return (
                  <details key={id}>
                    <summary data-track={`faq-${i + 1}`}>
                      {q}
                      <CaretRight size={19} />
                    </summary>
                    <p>{a}</p>
                  </details>
                );
              })}
            </div>
          </section>
          <footer data-section="footer" className="footer">
            <a href="#main" className="brand">
              <img src="/assets/icon.webp" width="30" height="30" alt="" />
              <Wordmark lang={lang} />
            </a>
            <p>
              {t("footer.tagline")}
            </p>
            <VisitCounter t={t} lang={lang} className="footer-visits" />
            <div>
              <a
                data-track="privacy" href="https://vedansh.app/privacy/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("footer.privacy")}
              </a>
              <a
                data-track="terms" href="https://vedansh.app/terms/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("footer.terms")}
              </a>
              <a
                data-track="support" href="https://vedansh.app/support/"
                target="_blank"
                rel="noopener noreferrer"
              >
                {t("footer.support")}
              </a>
              <a data-track="footer-new-site" href={mandir}>
                {t("footer.newSite")}
              </a>
            </div>
            <nav className="footer-social" aria-label={t("footer.social")}>
              <a data-track="social-instagram" href="https://www.instagram.com/vedansh.app/" target="_blank" rel="noopener noreferrer">
                <InstagramLogo size={18} weight="regular" aria-hidden="true" />
                <span>Instagram</span>
              </a>
              <a data-track="social-facebook" href="https://www.facebook.com/profile.php?id=61594970420675" target="_blank" rel="noopener noreferrer">
                <FacebookLogo size={18} weight="regular" aria-hidden="true" />
                <span>Facebook</span>
              </a>
              <a data-track="social-youtube" href="https://www.youtube.com/shorts/mrDun5TXJEU" target="_blank" rel="noopener noreferrer">
                <YoutubeLogo size={18} weight="regular" aria-hidden="true" />
                <span>{t("footer.youtube")}</span>
              </a>
            </nav>
          </footer>
        </main>
        <div data-section="mobile-sticky" className="mobile-install-bar">
          <img src="/assets/icon.webp" width="40" height="40" alt="" />
          <div>
            <strong>{t("brand")}</strong>
            <small>{t("sticky.note")}</small>
          </div>
          <a
            data-track="install" className="button small"
            href="https://vedansh.app/get/?utm_source=website&utm_medium=sticky&utm_campaign=interactive_preview"
            target="_blank"
            rel="noopener noreferrer"
            onClick={() =>
              track("smart_download_click", { source: "mobile-sticky" })
            }
          >
            {t("cta.getApp")}
            <ArrowUpRight size={17} />
          </a>
        </div>
      </div>
      {modal?.type === "install" && (
        <ModalShell
          section="install-dialog"
          t={t}
          title={t("install.title")}
          close={closeModal}
          back={modal.origin ? () => setModal(modal.origin) : null}
        >
          <div className="install-modal">
            <img
              className="install-icon"
              src="/assets/icon.webp"
              width="72"
              height="72"
              alt={t("brand")}
            />
            <p className="modal-lede">
              {t("install.lede")}
            </p>
            <ul className="benefit-list">
              {t("install.benefits").map((s) => (
                <li key={s}>
                  <Check size={18} />
                  {s}
                </li>
              ))}
            </ul>
            <StoreButtons t={t} source={modal.source} />
            <p className="install-trust">
              {t("install.trust")}
            </p>
            <div className="qr-block">
              <img
                src="/assets/get-qr.svg"
                alt={t("qr.alt")}
                width="100"
                height="100"
              />
              <p>
                <strong>{t("qr.title")}</strong>
                {t("qr.text")}
                <a
                  data-track="download-link" href="https://vedansh.app/get/?utm_source=website&utm_medium=install-dialog"
                  onClick={() => track("smart_download_click", { source: modal.source, platform: "smart" })}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  vedansh.app/get <ArrowUpRight size={13} />
                </a>
              </p>
            </div>
          </div>
        </ModalShell>
      )}
      {feature && (
        <ModalShell
          key="feature"
          section={`preview-${feature.id}`}
          t={t}
          title={offeringName(t, feature.id)}
          close={closeModal}
        >
          <p className="modal-lede">
            {offeringAbout(t, feature.id)}
          </p>
          {feature.preview === "reader" ? (
            <>
              <div className="reader-meta">
                <span>
                  {t("reader.selected")} · 2.{verse.number}
                </span>
                <span>
                  {verseIndex + 1} / 3 {t("reader.preview")}
                </span>
              </div>
              <img
                className="reader-art"
                src="/assets/gita.webp"
                alt={t("reader.artAlt")}
                width="1054"
                height="1492"
              />
              <div className="reader-settings">
                <label>
                  {t("reader.size")}
                  <input
                    data-track="text-size" type="range"
                    min="16"
                    max="28"
                    value={textSize}
                    aria-label={t("reader.size")}
                    onChange={(e) => setTextSize(Number(e.target.value))}
                  />
                </label>
                <button
                  className={showIast ? "selected" : ""}
                  data-track="transliteration" aria-pressed={showIast}
                  onClick={() => setShowIast(!showIast)}
                >
                  {t("reader.iast")}
                </button>
              </div>
              <div
                className="reader-verse"
                lang="sa"
                style={{ fontSize: textSize }}
              >
                {verse.sanskrit.map((line) => (
                  <p key={line}>{line}</p>
                ))}
              </div>
              {showIast && (
                <div className="reader-iast" lang="sa-Latn">
                  {verse.transliteration.map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
              )}
              <div
                className="reader-language"
                role="group"
                aria-label={t("reader.meaningLang")}
              >
                {meaningLangs.map((l) => (
                  <button
                    key={l.code}
                    lang={l.code}
                    data-track={`meaning-${l.code}`} aria-pressed={meaningLang === l.code}
                    onClick={() => setReaderLang(l.code)}
                  >
                    {l.meaning}
                  </button>
                ))}
              </div>
              <p
                className={`reader-meaning ${meaningLang === "en" ? "" : "indic"}`}
                lang={meaningLang}
              >
                {meaningOf(verse, meaningLang)}
              </p>
              <div className="reader-pagination">
                <button
                  className="text-button"
                  data-track="previous-verse" disabled={verseIndex === 0}
                  onClick={() => setVerseIndex((i) => i - 1)}
                >
                  <ArrowLeft size={17} />
                  {t("reader.previous")}
                </button>
                <button
                  className="text-button"
                  data-track={verseIndex < 2 ? "next-verse" : "continue-reading"} onClick={() =>
                    verseIndex < 2
                      ? setVerseIndex((i) => i + 1)
                      : install("gita-preview-complete", modal)
                  }
                >
                  {verseIndex < 2
                    ? t("reader.next")
                    : t("reader.continue")}
                  <ArrowRight size={17} />
                </button>
              </div>
            </>
          ) : feature.preview === "chalisa" ? (
            <>
              <img
                className="chalisa-art"
                src="/assets/hanuman.webp"
                width="420"
                height="420"
                alt={t("chalisa.artAlt")}
              />
              <div className="reader-meta">
                <span>{t("chalisa.opening")}</span>
                <span>{t("chalisa.short")}</span>
              </div>
              <div className="reader-verse" lang="hi">
                {content.chalisa.lines.map((l) => (
                  <p key={l}>{l}</p>
                ))}
              </div>
              <p className="reader-meaning" lang={lang}>
                {meaningOf(content.chalisa, lang)}
              </p>
            </>
          ) : feature.preview === "japa" ? (
            <MalaPreview
              {...japaProps}
              onInstall={() => install("japa-mala-preview", modal)}
            />
          ) : (
            <div className="feature-overview">
              <div className="feature-overview-copy">
                <p className="eyebrow">
                  {t("overview.eyebrow")}
                </p>
                <h3>
                  {t("overview.title")}
                </h3>
                <ul className="feature-benefits">
                  {offeringPoints(t, feature).map((point) => (
                    <li key={point}>
                      <Check size={16} />
                      <span>{point}</span>
                    </li>
                  ))}
                </ul>
                {feature.group === "panchang" && (
                  <p className="small-copy">
                    {t("overview.panchangNote")}
                  </p>
                )}
              </div>
              {imageByGroup[feature.group] &&
                (feature.group === "jyotish" ||
                  feature.group === "stories" ||
                  [
                    "panchang",
                    "choghadiya",
                    "muhurat",
                    "vrat",
                    "my-vrat",
                    "theerth",
                    "routine",
                    "sankalp",
                  ].includes(feature.id)) && (
                  <figure>
                    <img
                      src={`/assets/${shots}${feature.id === "ramayan-comic" ? "app-comic" : imageByGroup[feature.group]}.webp`}
                      alt={t("overview.shotAlt", { group: t(`group.${feature.group}`) })}
                      width="600"
                      height="1304"
                      loading="lazy"
                    />
                    <figcaption>
                      {t("overview.caption")}
                    </figcaption>
                  </figure>
                )}
            </div>
          )}
          <div className="preview-gate">
            <BookOpen size={25} weight="light" />
            <div>
              <strong>
                {t("gate.title")}
              </strong>
              <p>
                {t("gate.text")}
              </p>
            </div>
            <button
              className="button"
              data-track={`install-${feature.id}`} onClick={() => install(`${feature.id}-preview`, modal)}
            >
              {t("cta.freeApp")}
              <ArrowRight size={17} />
            </button>
          </div>
        </ModalShell>
      )}
    </>
  );
}
