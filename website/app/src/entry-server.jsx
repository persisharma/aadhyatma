import React from "react";
import { renderToString } from "react-dom/server";
import { App } from "./App.jsx";
import "./i18n/all.js";
export function render(lang = "en") {
  return renderToString(<App lang={lang} />);
}
