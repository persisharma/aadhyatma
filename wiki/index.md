# Wiki Index

## Overview
- [[overview]] — Vedansh: offline-first Hindu devotional-text reader (Expo/React Native), stack, module map, content pipeline.

## Reference Docs (in place — not copied into the wiki)
- [`docs/engineering/vedansh-build-checklist.md`](../docs/engineering/vedansh-build-checklist.md) — shared assistant acceptance checks, remote work preservation, conditional checks and evidence report.
- [`RULEBOOK.md`](../RULEBOOK.md) — integration contract for adding a content section.
- [`design.md`](../design.md) — visual system spec (tokens, type scale, romanization rules).
- [`docs/roadmap/`](../docs/roadmap/) — Q3 2026 roadmap + PRDs 01–46 (incl. 28 पर्व-अर्क, 42 क्षेत्रीय पर्व — the Jain/per-state lens plan, 46 प्रथा और मान्यता).
- [`docs/superpowers/`](../docs/superpowers/) — deity-icon plan + design spec.
- [`docs/content-parity/chalisa-aarti-existing-deities.md`](../docs/content-parity/chalisa-aarti-existing-deities.md) — source-candidate manifest for Chalisa/Aarti parity using only existing deity ids.
- [`docs/content-parity/other-content-existing-deities.md`](../docs/content-parity/other-content-existing-deities.md) — full non-Chalisa/Aarti parity benchmark and acquisition waves for the existing deity taxonomy.

## Subsystems
- [[subsystems/sanatan-parichay]] — question-led introductory learning, uniform painted collections, internal provenance, the customs door and serialized progress.
- [[subsystems/pratha]] — प्रथा और मान्यता ("ऐसा क्यों?"): customs registry inside Sanatan — 208 rows / 305 stories, 19 verified and 189 hidden drafts; ten-Kartik pilot gate, three-entry month cards; hub, katha-shell reader, Vrat and Panchang contextual cards.
- [[readers]] — per-text paged `FlatList` reader screens; chapter auto-advance contract.
- [[kids-stories]] — lazy four-deity library, nineteen readings including Durga/Navaratri, 143 reviewed illustrations, four-language causal review, reviewed frames, multi-card sharing and hashed R2 delivery; native/editorial/CDN evidence remains explicit.
- [[routine]] — Daily Routine (नित्य साधना): daily/weekday schedules, vaar deity suggestions, derived completion, per-routine reminders, home banner + celebration.
- [[panchang]] — Panchang tab: Hindu-calendar engine, festival/vrat observances, **festival arcs (पर्व-अर्क: sthapana → family-chosen visarjan)**, Daily Muhurat, shubh-yoga annotations (annotate-only), Kundali (incl. the draft **graha-by-graha cards with counted labels and upay**, jyotishi-gated), deterministic Daily Rashifal, private IST-only Guna Milan, newborn-private Namkaran, and dated one-shot muhurat follows.
- [[japam]] — JapaMala counter: per-id 108-bead counts, the mantra list vs the id resolver, and **sloka japa** (any stotram shloka chanted like a mantra from the reader's `जप` pill, `sloka.<source>.<chapter>.<number>` ids).
- [[japam-alarms]] — Japam Alarms: repeat-days, one-time, and skip-next; native AlarmKit/AlarmManager tier with expo fallback.
- [[subsystems/bhajan-text]] — भजन संग्रह: bhajan lyrics + meaning listed inside the Bhajan tab (`placement: 'bhajan-tab'`), deity/region-grouped shelf, shared Home/Audio reader routes, four-part test-pinned registry; shipped empty pending verified sources.
- [[audio]] — the three sound sources (recorded library, japam loop, read-aloud TTS), the playback arbiter that keeps them mutually exclusive, and the expo-speech platform traps.
- [[notifications]] — ten local notification families (daily verse, vrat, **muhurat**, festive, **return / वापसी स्मरण**, sadhana, **routine**, personal Pitru Smaran, public Pitru Paksha, japam), the pure-planner + glue + headless-scheduler shape, the shared iOS pending budget, and notification-tap deep links.
- [[home-widgets]] — cross-platform Home/Lock Screen widgets: versioned 14-day IST snapshot, atomic native bridges, generated extension/provider wiring, gallery, and exact deep links.
- [[puja-vidhi]] — festival and personal-tithi household guidance: occurrence-scoped preparation, illustrated timeline conduct, private provenance, shipped-text hand-offs, and the verified-only status boundary (draft visarjan family).
- [[bhog-naivedya]] — verified offerings, vrat food, prohibited offerings, parana meals, and the Vidhi kitchen-checklist integration.
- [[ask]] — जिज्ञासा · Ask Vedansh: deterministic answer engine over the shipped engines (fold → derived lexicon → intents → answer-or-abstain), answer-first Search, आज का विधान briefing, answers that act.
- [[vastu-disha]] — live 8-dik compass (fused→magnetometer source ladder, true-north grid correction, tilt/Hold honesty) + गृह वास्तु: mandala-grid home capture, five-class weighted readings, private roster + compare, text handoff, Ask `vastu.myhome`; Phase 1 store-gated (expo-sensors), Phase 2 OTA.
- [[pitru-shiksha]] — पितृ पक्ष परिचय (PRD-44): the education layer beside the Pitru reminder and the tila-tarpana vidhi — verified-only registry (lessons · tithis · glossary · verse spine with reader refs · kathas · प्रश्नोत्तर), the reading-order screen, the gated overview door, the stance guard.
- [[gita-saar]] — गीता सार: themed readings over the bundled Gita (a chapter is a theme, a page is one shloka + its plain-language सार), refs never re-typed scripture, five-file theme additions with distinct sourced story art, sixteen themes, continuous learning and private reflections.
- [[share]] — share cards: the one `ShareProvider`, verse/prose/illustrated story cards, density-correct PNG export, the measured paginator that splits long prose into a series, the pages strip / preview, all-pages share via the native-gated `react-native-share`, and the no-share Pitru surfaces.
- [[daan-punya]] — the education-led giving layer: verse spine + five teaching-kathas, occasion/vaar coverage over real solver rule ids, the private no-totals ledger (gupt-daan structural guarantee), and a verified directory available from both the giving home and the journey's terminal actions.

## Concepts
- [[concepts/karaoke]] — shared whole-word native-opacity highlight progression, host-owned configurable reading clock, Infinity first and future स्वतः integration contract.
- [[languages]] — reading languages hi/en/gu/kn/mr/te; gu/kn/te derived at runtime by transliterating the Devanagari, mr reads it directly; selection + typography helpers, story/comic/widget fallbacks.
- [[deity-icons]] — shared Storybook icon system: 56 painted assets across Home/More/Discover, 21 deity attributes, direct Phosphor utility imports, offline art, shared celestial decorations and stable layout/accessibility contracts.

## Entities
_(none yet — add per-model pages as they warrant)_

## Integrations
- [[integrations/device-registry]] — install identity, heartbeat, push registration, analytics and retention.
- [[integrations/live-darshan]] — Home floating door, native quick sheet and official-broadcast resolution with honest channel fallbacks.
- [[integrations/meta-app-events]] — build-gated Android/iOS Meta activation measurement, ATT/privacy guards, native release requirements and verification limits.
- [[integrations/reading-artwork]] — distinct reading backgrounds and Krishna-style reader illustrations, R2 manifests, immediate offline visuals, shared lifetime cache and bounded downloads.

## Runbooks
- [[runbooks/store-submission]] — store asset dimensions, capture provenance and production privacy/delivery gates.
- [[e2e-verification]] — Maestro e2e: authoring rules, the isolated-simulator verification recipe (multi-worktree machines), gotchas, and the "every change ships with e2e" policy.

## Decisions
- [[decisions/ramayan-comic-character-continuity]] — approved comic direction, event-based continuity, 29-episode Hindi/English edition and complete62-page/four-language illustrated preview drafts, measured frames, complete81-page/four-language Ayodhyakanda preview and editorial/native/production boundaries.

- [[subsystems/suvichar]] — personalized devotional wishes, sender persistence, weekday (शुभ मंगलवार) cards, 84 original daily/deity/humility reflections (including Khatu Shyam Hare Ka Sahara) plus 621 preserved referenced meanings, deity-scoped search and 54 published masters across 18 painted deities.

- [[subsystems/explore-sheet]] — Immersive Story launch sheet, sixteen destinations, cadence, persisted visit ledger and artwork provenance.

- [[subsystems/engagement-prompts]] — rating → social-follow action prompts, confirmations, launch guards and independent campaign resets.
