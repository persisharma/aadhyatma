---
title: Gita Saar design prototype
type: runbook
sources: [prototypes/gita-saar-delight/app/src/Prototype.tsx, prototypes/gita-saar-delight/app/src/prototype.css, prototypes/gita-saar-delight/AUDIT.md]
last_verified_date: 2026-10-26
confidence: high
status: current
---

## Summary

An isolated mobile web prototype explores Gita Saar as a flagship experience. It does not change the live React Native app. The reviewed direction is one continuous lesson: sourced essence, visual explanation, takeaway, and optional writing, with no mandatory lesson tabs. This is a design proposal, not production approval.

## Preview and scope

Prototype: `prototypes/gita-saar-delight/app/`. Run its `npm run dev -- --host 0.0.0.0 --port 5186 --strictPort` for local preview. `public/audit.html` presents current-run screenshots and rationale. `../AUDIT.md` records evidence limits; `design-qa.md` records local visual and interaction verification.

All 16 themes and 170 entries were copied from the available current-feature checkout's Gita Saar and Gita corpus; Gita 2.47 has the fully illustrated editorial sample. Other verses retain existing Saar with a generic reflection prompt. New editorial content still requires review. Bookmarks and reflections persist only in this prototype's browser storage.

## Design invariant from user feedback

“Each page causing too many clicks” led to removing the initial Essence / Understand / In life tabs. Reading a complete lesson now requires one entry tap and scrolling. Effort and outcome appear together; a single save keeps the verse and any optional note. Original Sanskrit and extended commentary remain optional depth.

The prototype uses the Product Design mobile template. Preserve its device frame, keyboard, safe areas, runtime files and integrity checks. App-owned code lives in `src/Prototype.tsx` and `src/prototype.css`.

## Related pages

- [[overview]]
- [[readers]]
