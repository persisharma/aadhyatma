import React from "react";
import { hydrateRoot } from "react-dom/client";
import { App } from "./App.jsx";
import "./styles.css";
import { startAnalytics } from "./analytics.js";
import { loadLanguage } from "./i18n/index.js";
import { isLang } from "./i18n/languages.js";

try { startAnalytics(); } catch { /* The website works when measurement is unavailable. */ }

// The page was pre-rendered in its own language (<html lang>); load that dictionary
// before hydrating so the client renders the same text.
const lang = isLang(document.documentElement.lang) ? document.documentElement.lang : "en";
loadLanguage(lang)
  .then(() =>
    hydrateRoot(
      document.getElementById("root"),
      <React.StrictMode>
        <App lang={lang} />
      </React.StrictMode>,
    ),
  )
  .catch((error) => {
    // The pre-rendered page stays readable and its links work; only the previews stay inert.
    console.error("Vedansh: could not load the page language", error);
  });
