// website/script.js (the static pages' script): the visit counter's privacy guard and the
// language menu's close rules, run in a bare VM with only the DOM each part touches.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import vm from "node:vm";

const SOURCE = readFileSync(new URL("../../script.js", import.meta.url), "utf8");

function run({ nav = {}, menus = [], hits = [] } = {}) {
  const listeners = {};
  const fetches = [];
  const context = {
    navigator: { userAgent: "Mozilla/5.0 (Macintosh)", ...nav },
    location: { pathname: "/gu/compare/", search: "?utm_source=insta" },
    sessionStorage: { getItem: () => null, setItem() {} },
    URLSearchParams,
    requestAnimationFrame() {},
    matchMedia: () => ({ matches: false }),
    addEventListener() {},
    fetch: (url, opts) => { fetches.push({ url, method: opts.method }); return new Promise(() => {}); },
    document: {
      documentElement: { lang: "gu" },
      getElementById: () => null,
      querySelectorAll: (sel) => (sel === "[data-hits]" ? hits : sel === "details.lang-menu" ? menus : []),
      addEventListener: (type, fn) => (listeners[type] ||= []).push(fn),
    },
  };
  context.window = context;
  vm.runInNewContext(SOURCE, context);
  const fire = (type, e) => (listeners[type] || []).forEach((fn) => fn(e));
  return { fetches, fire };
}

for (const [name, nav] of [["Global Privacy Control", { globalPrivacyControl: true }], ["Do Not Track", { doNotTrack: "1" }]]) {
  test(`visit counter: with ${name} it only reads the total, recording no visit and no campaign`, () => {
    const { fetches } = run({ nav, hits: [{}] });
    assert.deepEqual(fetches, [{ url: "/api/hits?p=%2Fgu%2Fcompare%2F", method: "GET" }]);
  });
}

test("visit counter: without either signal the landing visit is counted with its campaign", () => {
  const { fetches } = run({ hits: [{}] });
  assert.deepEqual(fetches, [{ url: "/api/hits?p=%2Fgu%2Fcompare%2F&src=insta", method: "POST" }]);
});

function fakeMenu() {
  const summary = { focused: false, focus() { this.focused = true; } };
  const tile = {};
  const card = { contains: (n) => n === card || n === tile };
  summary.contains = (n) => n === summary;
  const handlers = {};
  const menu = {
    open: true,
    contains: (n) => [menu, summary, card, tile].includes(n),
    querySelector: (sel) => (sel === "summary" ? summary : sel === ".lang-card" ? card : null),
    addEventListener: (type, fn) => (handlers[type] = fn),
  };
  return { menu, summary, card, tile, handlers };
}

test("language menu: a tap on the button or inside the card keeps it open; the backdrop or the page closes it", () => {
  const m = fakeMenu();
  const { fire } = run({ menus: [m.menu] });
  for (const target of [m.summary, m.card, m.tile]) {
    fire("click", { target });
    assert.equal(m.menu.open, true);
  }
  fire("click", { target: m.menu }); // the phone backdrop is the <details>' own ::before
  assert.equal(m.menu.open, false);
  m.menu.open = true;
  fire("click", { target: {} });
  assert.equal(m.menu.open, false);
});

test("language menu: Tab out closes it; a click that moves focus nowhere (Safari) does not", () => {
  const m = fakeMenu();
  run({ menus: [m.menu] });
  m.handlers.focusout({ relatedTarget: null });
  assert.equal(m.menu.open, true);
  m.handlers.focusout({ relatedTarget: m.tile });
  assert.equal(m.menu.open, true);
  m.handlers.focusout({ relatedTarget: {} });
  assert.equal(m.menu.open, false);
});

test("language menu: Escape closes it and returns focus to the button", () => {
  const m = fakeMenu();
  const { fire } = run({ menus: [m.menu] });
  fire("keydown", { key: "Enter" });
  assert.equal(m.menu.open, true);
  fire("keydown", { key: "Escape" });
  assert.equal(m.menu.open, false);
  assert.equal(m.summary.focused, true);
});
