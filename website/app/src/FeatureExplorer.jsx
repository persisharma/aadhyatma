import React from "react";
import {
  ArrowRight,
  ArrowUpRight,
  Check,
  BookOpen,
  CaretRight,
} from "@phosphor-icons/react";
import { groups } from "./catalog.js";

// Each section's screenshot and the offering its "try" link opens. Its heading and link
// text are scene.<id> = [title, action] in the page dictionaries. The section highlights
// below the heading are details.<id>.
const scenes = {
  library: { image: "reader", feature: "gita" },
  stories: { image: "kids", feature: "kids-stories" },
  practice: { image: "sadhana", feature: "japa" },
  panchang: { image: "panchang", feature: "panchang" },
  puja: { image: "vrat", feature: "vidhi" },
  explore: { image: "theerth", feature: "theerth" },
  jyotish: { image: "jyotish", feature: "kundali" },
  family: { image: "share", feature: "parampara" },
};

export function FeatureExplorer({
  t,
  lang,
  active,
  setActive,
  onPreview,
  onInstall,
}) {
  const scene = scenes[active];
  const [title, action] = t(`scene.${active}`);
  return (
    <section
      data-section="experience"
      id="experience"
      className="feature-explorer"
      aria-labelledby="experience-title"
    >
      <div className="section-heading">
        <div>
          <p className="eyebrow">
            {t("explorer.eyebrow")}
          </p>
          <h2 data-section-view id="experience-title">
            {t("explorer.title")}
          </h2>
        </div>
      </div>
      <div className="showcase-layout">
        <div
          className="showcase-tabs"
          role="tablist"
          aria-label={t("explorer.tabs")}
        >
          {groups.slice(1).map(([id], i) => (
            <button
              data-track={`tab-${id}`}
              key={id}
              id={`showcase-tab-${id}`}
              role="tab"
              aria-selected={active === id}
              aria-controls="showcase-panel"
              tabIndex={active === id ? 0 : -1}
              onClick={() => setActive(id)}
              onKeyDown={(e) => {
                if (
                  [
                    "ArrowRight",
                    "ArrowDown",
                    "ArrowLeft",
                    "ArrowUp",
                    "Home",
                    "End",
                  ].includes(e.key)
                ) {
                  e.preventDefault();
                  const step = ["ArrowRight", "ArrowDown"].includes(e.key)
                    ? 1
                    : -1;
                  const next =
                    e.key === "Home"
                      ? 0
                      : e.key === "End"
                        ? groups.length - 2
                        : (i + step + groups.length - 1) % (groups.length - 1);
                  setActive(groups[next + 1][0]);
                  document
                    .getElementById(`showcase-tab-${groups[next + 1][0]}`)
                    ?.focus();
                }
              }}
            >
              <span>{String(i + 1).padStart(2, "0")}</span>
              {t(`group.${id}`)}
              <CaretRight size={15} />
            </button>
          ))}
        </div>
        <div
          role="tabpanel"
          id="showcase-panel"
          aria-labelledby={`showcase-tab-${active}`}
          className="showcase-panel"
        >
          <figure className="app-screenshot">
            <img
              key={scene.image}
              src={`/assets/${lang === "hi" ? "hi/" : ""}app-${scene.image}.webp`}
              alt={t("explorer.shotAlt", { group: t(`group.${active}`) })}
              width="900"
              height="1956"
              loading="lazy"
            />
            <figcaption>
              {t("explorer.caption")}
            </figcaption>
          </figure>
          <div className="showcase-copy">
            <span className="eyebrow">
              {t("explorer.glimpse")}
            </span>
            <h3>{title}</h3>
            <p className="scene-highlights">{t(`details.${active}`).join(" · ")}</p>
            <button
              data-track={`install-${active}`} className="button"
              onClick={() => onInstall(`experience-${active}`)}
            >
              {t("cta.freeApp")}
              <ArrowUpRight size={17} />
            </button>
            <button
              data-track={`preview-${active}`} className="text-button"
              onClick={() => onPreview(scene.feature)}
            >
              {action}
              <ArrowRight size={17} />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
