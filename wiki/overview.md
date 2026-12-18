---
title: Overview
type: overview
sources: [mobile/src/components/home/HomeJyotishRow.tsx, README.md, mobile/package.json, mobile/app.json, mobile/jest.config.js, mobile/App.tsx, mobile/src/navigation/, mobile/src/data/texts.ts, mobile/src/data/backgrounds.ts, mobile/src/data/routine/, mobile/src/panchang/, mobile/src/notifications/japamAlarms.ts, mobile/assets/backgrounds/, RULEBOOK.md, design.md, scripts/, push.sh, mobile/eslint.config.js, mobile/src/theme/, mobile/src/components/ReaderHeader.tsx, mobile/src/components/TextField.tsx]
last_verified_date: 2026-12-18
confidence: medium
status: current
---

## Summary

Aadhyatma is an umbrella repo housing **Vedansh**, an offline-first Hindu devotional-text
reader built with Expo / React Native. It bundles bilingual (Hindi/English) content — Bhagavad
Gita, chalisas, Sundarkand, stotrams, aartis, sanskar — and layers on a Panchang (Hindu
calendar) engine, a japam counter, daily-bhakti notifications, verse sharing, and a Daily
Routine (नित्य साधना) planner. All content ships inside the app bundle; there is no content
backend.

## Stack
- **Language:** TypeScript ~5.9.2 (strict). Path aliases `@/*` → `src/*`, `@assets/*` → `assets/*`.
- **Framework:** Expo SDK ~54.0.33 · React Native 0.81.5 · React 19.1.0 (New Architecture **enabled** — flipped on to fix an iOS 26 legacy-bridge launch crash; legacy arch must stay off).
- **Navigation:** React Navigation 7 — `native-stack` + `bottom-tabs`. **Not** expo-router.
- **State:** React Context only (no Redux/Zustand). `@react-native-async-storage/async-storage` 2.2.0 for persistence.
- **OTA:** `expo-updates` ~29.0.17, `runtimeVersion` policy `appVersion`.
- **Install measurement:** build-gated Android/iOS Meta Core SDK integration; standard activation only, no private feature payloads. Requires new native binaries and revised privacy disclosures before production enablement. See [[integrations/meta-app-events]].
- **Audio:** `expo-audio` (japam + the bhajan library). **Speech:** `expo-speech` ~14.0.8 — on-device TTS read-aloud on the Gita and chalisa readers (see [[audio]]). **Notifications:** `expo-notifications`. **Calendar math:** `astronomy-engine` ~2.1.19.
- **Fonts:** Noto Serif Devanagari (Devanagari), Cormorant Garamond (Latin), Noto Serif Gujarati + Noto Serif Kannada (the gu/kn reading languages).
- **Reading languages:** `hi · en · gu · kn` (one shared `useGitaLanguage()` pref). gu/kn carry no authored content — derived at runtime by transliterating the Devanagari. See [[languages]].
- **App version:** 1.4.9, iOS build 69, Android version code 11 (`mobile/app.json`).
- **Entry Point:** `mobile/index.ts` → `registerRootComponent(App)` → `mobile/App.tsx`.

## Request Shape

`App.tsx` wraps the tree in `GestureHandlerRootView` + `SafeAreaProvider`, then nests ~14
context providers (Theme, GitaLanguage, Bookmarks, UserActivity, NewContent, ReadingProgress,
JapamCounter, Routine, RoutineSheet, NotificationPreferences, Share) around a
`NavigationContainer` → `RootNavigator` → a **5-tab bottom navigator**:

The native splash is an explicit transparent placeholder on brand ivory, held through fonts and persisted font-size/language hydration and particle-canvas readiness **on iOS only**. On Android a held splash vetoes the first draw, leaving the window unfocused (Play "No focused window" ANRs), so the ivory `LaunchCover` releases it on first layout and new builds clear the keep flag in `MainActivity` with an ivory window background (`plugins/withAndroidLaunchWindow.js`, design.md §64). The canvas waits at frame zero until native splash dismissal resolves; only then does the approved particle clock start at timeline 1,000ms, cutting its initial second. The final 3,350ms frame remains unchanged, so native visible playback lasts 2,350ms. This requires a new native binary to remove the old static emblem. Branding plays only in a new process after a kill/reopen. Completion or cancellation stays in memory: background returns, inactive app-switcher returns and system interruptions never replay. The gate has no AppState replay or resume modal; a temporary handoff-only listener cancels the outgoing cover. Initial inactive cold startup, target priority and accessibility/error bypass remain.

The persisted font-size and reading-language preferences hydrate before Home mounts. Those preferences alter Home geometry, so this gate makes the first
visible Home frame stable instead of moving the launcher grid immediately after landing.

1. **Home** → `HomeStackNavigator` (native-stack, 30+ reader screens: Gita, chalisas,
   Sundarkand, stotrams, sanskar, japam, search — plus 5 Daily-Routine screens:
   RoutineToday/List/Create/Detail/AddItems). HomeScreen shows the ॐ वेदांश़ ॐ `HomeWordmark`
   between Settings and Search, then the Panchang-backed Today strip, the illustrated Rashifal / Kundali / All Jyotish row, the Suvichar greeting, the Cloudflare-controlled [भक्ति के रंग gallery with a Suvichar-sized Home entry, latest-only retry and profile buttons inside the gallery](../docs/proposals/home-instagram-card.md) with [anonymous measurement](../backend/docs/metrics/events.md#home-social-banner), the unpinned FOR TODAY row (its `All` link opens the Library), six untitled featured-reading tiles and an inline `RoutineBanner`. Search, Rashifal and the Categories Saved Verses shortcut open in the Home stack so Back returns to the same Home page.
   The optional social card requires a successful check on Home entry and foreground return. A missing first gallery route (HTTP 404) can show one freshly verified item from the bare URL while the Worker rolls out. Feed errors hide it without an offline fallback. Only the server publisher uses Meta account tokens, and failed media reads clear the shared item.
2. **DailyBhakti** → `DailyBhaktiScreen`.
3. **Panchang** → lazy `PanchangStackNavigator` (PanchangScreen, observances, katha library,
   vrat, Kundali, Rashifal). Its modules are evaluated only when the tab/launcher first opens,
   keeping Home startup independent of the heavier calendar/Jyotish graph.
4. **Vrat** → a second lazy `PanchangStackNavigator`, starting with `initialMode="catalog"` (Vrat & Parv), with independent navigation state. Both instances share the chunk loader.
5. **Audio ("Bhajan")** → `AudioStackNavigator` (all audio together; the tab is selected/highlighted when opened).

**Settings** opens from Home’s top-left 44 pt menu → hidden `MoreTab` → `MoreStackNavigator` (MoreHome, Wishlist, Profile, Reminders and family tools).
   `MoreScreen` reads raw family counts immediately; `panchang/useMoreFamilySummary.ts`
   hydrates persisted next-date answers and cooperatively derives/solves missing ones only
   while the hub is focused. Blur, unmount and record changes cancel pending work. The
   hub must not call `useJanmaTithiPeople` (birth math during render) or wrap synchronous
   annual solvers in a timer. Closed settings sheets are not mounted. More stack destinations use literal `getComponent`
   loaders, keeping unvisited tools out of the eager launch graph. `MoreTab` retains its name and typed deep-link targets but has no bottom-bar slot. The hub has a localized Settings title and Back to Home. VoiceOver announces five visible tabs; the tour highlights the Settings menu and only focused instances register shared Panchang/Vrat anchors. Maestro’s `_open-settings.yaml` centralizes entry through Home.

Deep links and notification taps route through `navigationRef`, exported from
`mobile/src/notifications/deepLink.ts`; route mapping lives in `mobile/src/navigation/entryRoutes.ts`.

The temple registry includes substantial detail prose. `NewContentContext` loads it during asynchronous badge hydration, `HomeStackNavigator` lazy-loads the map and detail routes, and `kulParampara` looks up a temple only while validating or exporting a family record. Keep these paths out of the static Home import graph; the data launch-budget test catches regressions. This repairs an inherited budget failure on the 25 September 2026 main snapshot without changing the budget.

## Module Map

| Module | Purpose | Key Paths |
|---|---|---|
| `mobile/src/screens/` | Reader & feature screens (one per text/variant) | `GitaReaderScreen`, `ChalisaReaderScreen`, `DailyBhaktiScreen`, `PanchangScreen`, `MuhuratDetailScreen`, `JapamAlarmsScreen` |
| `mobile/src/components/` | Reusable UI | `ListCard` (the one list-row shell, design.md §8 — every list row renders it except `ListingCard`), `GitaVersePage`, `LibraryCard`, `UpdateReadyModal`, `ReminderOptInModal`, `LanguageToggle`, `RoutineBanner`, `AddToRoutineButton`, `HomeWordmark`, `MuhuratGlanceCard`, `MuhuratCardBody` |
| `mobile/src/navigation/` | Nav graph + types | `RootNavigator`, `TabNavigator`, `HomeStackNavigator`, `MoreStackNavigator`, `PanchangStackNavigator`, `types.ts`, `entryRoutes.ts` |
| `mobile/src/contexts/` | App state | `BookmarksContext`, `JapamCounterContext`, `JapamAlarmsContext`, `ReadingProgressContext`, `UserActivityContext`, `NewContentContext`, `NotificationPreferencesContext`, `RoutineContext`, `RoutineSheetProvider` |
| `mobile/src/data/` | Bundled content + registries | `texts.ts` (library index), `searchIndex.ts`, `deities.ts`, `categories.ts`, `gita/chapter-01..18.json`, `chalisa/`, `sundarkand/`, stotram dirs, `sourceIdMigration.ts`, `routine/` (types, units, vaar, useRoutineToday — see [[routine]]) |
| `mobile/src/panchang/` | Hindu-calendar engine | `festivals.ts` + astronomy-engine; `muhurat.ts` (Choghadiya/Kaal/Abhijit engine — pure), `muhuratFormat.ts`, `useMuhurat.ts` (see [[panchang]]) |
| `mobile/src/theme/` | Design tokens (light-only) | `ThemeContext.tsx`, `colors.ts`, `typography.ts`, `spacing.ts` (spacing + radii), `elevation.ts`, `fontScale.ts` |
| `mobile/src/readAloud/` | Pure read-aloud layer (no React) | `verseAdapter.ts`, `verseScript.ts`, `voices.ts`, `pronounce.ts`, `prefs.ts` — see [[audio]] |
| `mobile/src/audio/` | Audio session + cross-source arbitration | `audioSession.ts`, `playbackArbiter.ts` |
| `mobile/src/utils/` | Helpers | `shareVerse.tsx`, `semverCompare.ts`, `titleByLanguage.ts`, `useMinuteTick.ts` |
| `backend/` | Oracle-hosted write-only device and heartbeat API | `/api/mobile/devices`, `/api/mobile/heartbeat`, systemd/Caddy deployment |

## Data Layer

All content is **bundled**, not fetched — as JSON modules, with one exception: from app version
1.5.7 the Valmiki Ramayan corpus (27 MB) ships as bundled asset files read on demand, because a
required JSON is compiled into the Hermes bundle and re-downloaded by every OTA. A bundle built
for an older runtime still carries it as JSON, so OTAs from the latest branch keep working on
older store builds (see [[readers]], RULEBOOK §2).
The canonical source is markdown at the repo
root; `scripts/*.mjs` (Node ESM) transform it into per-text JSON under `mobile/src/data/`,
which the reader screens consume. `texts.ts` is the library index (`LibraryEntry`: id, names,
category, deities, verseCount, `addedInVersion` for the NEW badge). `searchIndex.ts` is the
full-text search index. `sourceIdMigration.ts` keeps bookmarks/progress stable across content
ID changes. Bhagavad Gita search also indexes the reader’s displayed recitation lines in all four languages. User language preference, routines (`@vedansh/routines`) and daily done-marks
(`@vedansh/routine-done`) are persisted in AsyncStorage.

Background artwork is R2-backed with one 3 KB bundled neutral paper fallback.
`mobile/assets/backgrounds/index.ts` carries typed remote descriptors; `backgrounds.ts` still
deterministically maps category, deity, reader and Theerth surfaces to their semantic plates.
`CachedArtwork` paints the fallback immediately and resolves cached artwork with async disk
operations and bounded, cancellable downloads after interactions. `backgrounds.coverage.jest.test.ts`
still pins asset identity. The approved Option 2 Katha/Pitru/Daan prose shares a continuous
parchment folio, compact opening art and an existing manuscript icon as its offline illustration.
Standalone reader illustrations now have a distinct descriptor/manifest/R2 prefix, with the
Krishna storybook rendering as their style reference. `BackgroundArtwork` remains the typed
background wrapper; both purposes share the loader/cache. Three storybook drafts are ready for
a three-style comparison; wider generation/adoption is held for the user's direction.
See [[integrations/reading-artwork]] for publishing, caching and QA limits.

## Content Pipeline

1. **Canonical markdown** at repo root: `BhagwadGita/` (18 chapter files), `HanumanChalisa/`,
   `Sundarkand/`, and the master `bhagavad-gita-complete-hi-en.md`.
2. **`scripts/*.mjs`** (Node ESM, run manually — **not** a build step): `parse-gita`,
   `split-sundarkand`, `transliterate-shloka`, and `fix-*` repair tools → write JSON into `mobile/src/data/`.
3. The app reads only the JSON. `RULEBOOK.md` is the integration contract for adding a new
   section; `design.md` is the visual-system spec; `push.sh` wraps `eas update` for OTA publishing.
4. **Metro strips editorial metadata at bundle time.** `mobile/metro.config.js` sets
   `mobile/readerContentTransformer.js` as the transformer. It removes source URLs, review notes and
   draft markers from reader JSON and editorial modules before Expo generates modules, for store,
   offline-pack and OTA builds alike, and keeps the credit, licence name and adaptation note. It
   throws on an external link left in reader content, and never rewrites functional URLs such as the
   donation destination or the live-stream resolver. `mobile/scripts/check-reader-bundle.cjs` checks
   the export. So a field present in a source file can be absent at runtime: registries that read a
   stripped review block must accept `null` (PR #857).

## Testing

- **Jest 29** (react-native preset) for screens/utils/contexts/components/theme — `npm run test:readers` (`--runInBand`).
- **tsx + `node:assert`** for the Panchang engine — `npm run test:engine`; and for `src/data` /
  `src/notifications` suites, which are **deliberately excluded from Jest** (see the comment in
  `mobile/jest.config.js`). Run those via `tsx --test`.
- **Maestro** E2E — 18+ flows in `mobile/.maestro/` (`npm run test:e2e`): per-category smokes,
  NEW-badge ×3, routine ×2, sadhana-sankalp, japam-alarms, search, wishlist, reminders, more-hub,
  resume-reading, deity-browse, gita-reader, language-smoke. The README table lists behaviours
  **deliberately covered by unit tests instead** (chapter auto-advance, OTA modal, notification
  deep-link, share card, japam reset).
- `contentCorrectness.test.ts` pins RULEBOOK content rules; `readerTypeScale`, `colors.contrast`,
  `semverCompare`, and `entryRoutes` tests gate the rest.

## Reference Docs (linked in place — not copied into the wiki)

- `RULEBOOK.md` — integration contract for adding a content section (file list, content shape, design rules, verification checklist).
- `design.md` — visual system spec (color/type tokens, type scale, romanization rules by source language).
- `docs/roadmap/` — Q3 2026 roadmap and PRDs 01–07 (07 = Daily Routine).
- `docs/superpowers/` — deity-icon plan + design spec.

## Gotchas

- **`index.ts` has two imports that must stay first, in order.** `launchTrace` (temporary) and then `utils/devicePace` (permanent): its module body starts the stopwatch that `markBundleEvaluated()` stops once `App`'s whole graph has been evaluated. At or above 800 ms the launch is "constrained" and the background warm-up narrows to what Home opens directly, with no background search-index build (design.md §75). Both modules import nothing, on purpose.
- **Low-end / slow-network numbers are reproducible, not anecdotal.** `mobile/scripts/perf-report.mts` (downloads, icon bitmaps, warm-up, search-index cost) and `PERF_REPORT=1 npx jest src/notifications/__tests__/rearmCost.jest.test.ts` print the figures recorded in `docs/engineering/android-low-end-performance-2026-11.md`. They are counted, modelled or desktop-measured — never a substitute for a device run.

- **App icon exports** — `mobile/assets/branding/app-icon-master.png` is the approved copper-relief master; `node mobile/scripts/export-app-icons.mjs` regenerates all four Expo icon/splash/favicon assets and their hash manifest. Android receives padded adaptive artwork; `mobile/app.json` supplies an explicit splash plugin and ivory backgrounds. These native-shell changes require a rebuilt app, not OTA. The Home wordmark and share-footer text are separate from the launcher icon (design.md §2.1).

- **OTA + `runtimeVersion: appVersion`** — an OTA update reaches only users on a matching store
  build. Publish at the *live store runtime*, not blindly at `app.json`'s version (store builds
  have historically run ahead of `app.json`).
- **Light theme only** — `ThemeMode` allows `dark`, but the app is hardcoded to light (`userInterfaceStyle: "light"`).
- **Not expo-router** — navigation is hand-wired React Navigation stacks; there is no file-based routing.
- **Content is bundled** — OTA ships the JS bundle, **not** new festival data or audio; those require a store release. **Native modules too**: read-aloud (`expo-speech`) shipped as a store release, and that version bump drags `APP_TOUR_VERSION` + a `whatsNew` entry with it.
- **Two test runners** — never add `src/data` tests to Jest; they run via `tsx --test` and Jest's `testMatch` excludes them.
- **Jest suites that render a FlatList/VirtualizedList must unmount their trees** (`afterEach` + `act`). VirtualizedList schedules cell-batch `setTimeout`s; a timer that outlives its suite fires after teardown and Jest converts the late console.error into "Cannot log after tests are done" — **the run exits 1 under a fully green summary** (all suites PASS, exit code 1). Diagnosed Aug 2026 via `LocationPickerModal.test.tsx`; note the summary line alone can't be trusted — check `$?`, and don't pipe Jest through `tail`/`grep` when you need its exit code.
- **Romanization is by source language, not module** — Sanskrit = IAST; Awadhi/Hindi = pronunciation ASCII (design.md §3.1).
- **Scripts are manual** — `scripts/*.mjs` are one-time transform/repair tools, not part of the build.
- **Notification permission goes through `src/notifications/permissionState.ts`** — on Android, expo's raw `getPermissionsAsync()` reports a never-requested `POST_NOTIFICATIONS` as `denied`, so "never asked" and "user refused" are indistinguishable from `status` alone. The module resolves an effective status from `canAskAgain` + a persisted app-wide "we asked" flag, and both reminder features (daily verse, japam alarms) read it. See [[japam-alarms]].
- **Three design-token rules are lint-enforced, because all three fail silently in RN** —
  `mobile/eslint.config.js` (`no-restricted-syntax`) rejects a font-family **string literal**, a
  hex on **`shadowColor`**, and a **`fontSize` below 10** anywhere in `src/` outside `src/theme/`.
  An unloaded/misspelled font family renders in the system font with no warning — that is how four
  call sites shipped naming `NotoSansDevanagari_600SemiBold`, a family the app never installed.
  `npm run lint` must report **0 errors** (RULEBOOK §4 step 3).
- **Shared UI contracts to reuse, not re-implement** — `ReaderHeader.tsx` is the only reader/
  chapters top bar (`variant="reader"` 16pt / `"index"` 22-20pt), and `TextField.tsx` is the only
  text-input spec (`variant="search"` 44/Cormorant for content search, `"form"` 48/Inter for data
  entry). Both were extracted in July 2026 from ~32 and 3 divergent copies respectively;
  hand-rolling either is a RULEBOOK §3 hard reject.

- **`mobile/metro.config.js` exists for one line.** It registers `txt` as an asset extension so the Valmiki parts are assets. Removing it turns 73 `require('….txt')` calls into parse errors.
- **Android store builds embed the fonts and shrink the binary (11 Nov 2026).** `app.json` lists all fifteen font files under `expo-font` → `android.fonts`, so `useFonts` is already satisfied on the first render; `EmbeddedAndroidFonts.test.ts` fails if that list and the `useFonts` map diverge. `plugins/withAndroidReleaseShrink.js` turns on R8 and resource shrinking, keeps app-owned native code, and writes `res/raw/vedansh_release_keep.xml` keeping every raw resource — the Japam alarm sounds are found only by `getIdentifier(<mantra id>, "raw")`, so a shrunk build would otherwise ring silent (RULEBOOK §2). The fonts are in the Android binary twice (embedded, and still as Metro assets through the unchanged `useFonts` map): 5.6 MB before compression, a known cost. Both are native-shell changes: a rebuilt app, not OTA. Neither has been built or run yet — see `docs/engineering/android-low-end-performance-native-2026-11.md`.
- **An OTA from the latest branch must run on the oldest store build it can reach — and the Valmiki corpus is the one place that needed a switch.** `mobile/corpusDelivery.js` picks the delivery from the app version being bundled for (= the runtime; `ota-push.yml` rewrites `expo.version` to the target): below `VALMIKI_ASSETS_SINCE_VERSION` (1.5.7) `metro.config.js` answers the corpus module's `./corpusSource` with `corpusSource.inbundle.ts` and the masters stay in the bundle, as before; from 1.5.7 the parts are read as assets. Verified with real exports: a 1.5.6 update is 51.7 MB with 318 assets and no part files, a 1.5.7 update is 26.6 MB with 391. `push.sh` prints the delivery; `VALMIKI_CORPUS_DELIVERY` forces one. Nothing else in the low-end pass depends on the binary (fonts and R8 are native-only; the JS is unchanged for them). Before adding anything that needs a new native file or module, gate it the same way.

- **Patching an Expo module's native code also needs `buildFromSource`.** Expo SDK 54 links prebuilt AARs from each module's `local-maven-repo`. That covers expo-notifications, expo-splash-screen, expo-speech and 16 more. A patch-package edit to their `android/src` is never compiled unless `mobile/package.json` → `expo.autolinking.android.buildFromSource` names the module. `patchedExpoModulesBuildFromSource.test.ts` fails when a patched prebuilt module is missing from that list. The shipped 0.32.17/31.0.13/14.0.8 AARs contain none of the patches.

> Personal identifiers (owner email, bundle IDs, EAS project id/URL) live in `mobile/app.json`
> and `mobile/eas.json` and are intentionally **not** reproduced here — see those files directly.

## Approved particle launch boundary (1 November 2026)

**Disabled 7 November 2026 on all platforms** (`BRAND_LAUNCH_REVEAL_ENABLED = false` in `BrandLaunchGate.tsx`; every launch uses the gate's bypass path, no WebView). Reason (Android ANR mitigation): the reveal mounted a WebView on every cold start, and a process's first WebView initialises Chromium on Android's main thread. The description below is the contract to restore if it is re-enabled with ANR evidence.

`AppReadyGate` wraps navigation/launch surfaces in `BrandLaunchGate` after language/size hydration. The native splash is released on actual canvas readiness; ordinary navigation mounts after formation under the final canvas. Native content layout and two animation frames precede a 180ms native cover fade. App interaction and automatic asks remain blocked until that cover exits; a separate 1,200ms watchdog bounds the handoff. Targets, interruptions, accessibility changes and errors fail open. The approved 3,809-particle fragment is embedded verbatim and the existing WebView is loaded on demand; no substitute font/motion is used. Targeted launches bypass it, and cancellation/error/watchdog paths fail open. `scripts/prepare-approved-brand.mjs --check` verifies the accepted source and lossless name crops; `scripts/export-approved-particle-logo.mjs` executes the same source for downloads. Shared mark decodes join `ArtworkCaptureContext` before capture. Native fidelity/performance and font-registration confirmation remain separate release checks.

## Home crest restoration (2 November 2026)

Home retains the previous compact 42pt row, saffron Om circles/rules and dark-ink name. It uses the approved lettering at a 28pt image height, plus the Hindi dot below श, rather than mounting the larger launch/share lockup. The companion subtitle remains localized at 14/22; system text can grow/wrap. Original launch source, export colours, crops and capture readiness are unchanged. See design.md §§5/18 and `HomeWordmark.test.tsx`.
