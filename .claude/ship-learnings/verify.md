# /ship Learnings — verify phase

Learnings are auto-captured after each /ship run. Read before starting the phase.

### Expo lint first-run bug: invoke `npx eslint .` directly when `expo lint` fails with "Cannot find module 'eslint'"

**Seen:** 1x — 2026-04-22
**Category:** tooling
**Example:** `npx expo lint` on a freshly scaffolded project auto-installs eslint+eslint-config-expo, writes eslint.config.js, then crashes trying to `require('eslint')` from its own vendored @expo/cli directory (module resolution picks the wrong node_modules). Fallback: `npx eslint .` reads the same config and runs clean. Second invocation of `expo lint` also works. Not our bug.
**Resolution pattern:** If `expo lint` crashes on first scaffold run, run `npx eslint .` directly to confirm zero lint errors, then re-run `expo lint` once node_modules settles.

### Use `expo export` (not `expo start`) for non-interactive Metro verification in CI/automation

**Seen:** 1x — 2026-04-22
**Category:** verification
**Example:** Verified the scaffold bundles cleanly with `npx expo export --platform ios --output-dir .expo-verify-out` → "iOS Bundled 5408ms index.ts (908 modules)" exit 0. This is a non-interactive bundle, safe for automation; `expo start` would hang waiting on user input.
**Resolution pattern:** For CI/automation Metro smoke tests, use `expo export --platform ios` (or android) to a throwaway dir, then delete the output. Never rely on `expo start` in unattended contexts.

### Expo Go first-launch triggers a tutorial + URL-confirmation dialog that can't be dismissed without UI automation or user assist

**Seen:** 1x — 2026-04-22
**Category:** simulator-verification
**Example:** Running `xcrun simctl openurl booted exp://...` on a fresh Expo Go install triggers an "Open in Expo Go?" iOS dialog AND Expo Go's one-time dev-menu intro screen. `osascript` tap is blocked without Accessibility grant; `xcrun simctl ui` only exposes appearance/contrast. Workaround: launch Expo Go directly via `simctl launch booted host.exp.Exponent --args -EXKernelLaunchUrlDefaultsKey <url>` to avoid the Open? dialog, then ask the user to tap through the one-time tutorial.
**Resolution pattern:** For Expo Go sim verification in an automated context without Accessibility: (1) launch via `simctl launch --args -EXKernelLaunchUrlDefaultsKey exp://...` to skip the Open? prompt; (2) watch Metro log for "iOS Bundled" as the bundle-delivered signal; (3) ask the human to dismiss the dev-menu tutorial once, then snapshot to confirm.

### When port 8081 is taken, pass `--port 8082` to `expo start` + run from the app's directory (not repo root)

**Seen:** 2x — 2026-04-22, 2026-04-25
**Category:** tooling
**Example:** Ran `npx expo start --ios` from repo root → ConfigError (no package.json at root) and port conflict with another running Metro (CreditScore's on 8081 in one case, a stale workspace Metro in another). Fix: `cd mobile && CI=1 npx expo start --ios --port 8083` (always pick a port ≥ 8083 to avoid the common Metro default range).
**Resolution pattern:** Always `cd` into the Expo app's dir (not monorepo root). Run `lsof -i :8081` and `lsof -i :8082` first; pick a free port explicitly. Never rely on the CLI's interactive port-prompt in a background harness.

### React Navigation state persists across Expo Go bundle reloads — capture screenshots with that in mind

**Seen:** 1x — 2026-04-25
**Category:** simulator-qa
**Example:** After a fresh Expo Go install and bundle rebuild, the app reopened directly to the last-visited route (GitaPreview) instead of Home. Surprising for multi-screen screenshot capture. `xcrun simctl terminate + launch` did NOT clear it — state persistence is inside Expo Go / React Navigation. Workarounds: (a) `xcrun simctl uninstall host.exp.Exponent` + re-install, (b) change initialRouteName temporarily then revert, (c) accept it and ask the user to tap back manually.
**Resolution pattern:** When capturing multi-screen simulator screenshots, don't assume initialRouteName. Plan for cold-start captures explicitly: `simctl uninstall + install` Expo Go between runs, or ask the user to reset manually.

### `osascript` keystroke to Simulator is blocked without Accessibility grant

**Seen:** 1x — 2026-04-25
**Category:** tooling
**Example:** Tried `osascript -e 'tell ... keystroke "d" using {command down}'` to send Cmd+D to dismiss Expo dev menu. System Events blocked it with error 1002 "osascript is not allowed to send keystrokes". Conductor workspaces don't have Accessibility pre-granted.
**Resolution pattern:** Simulator automation toolbox: screenshots (simctl io), deep links (simctl openurl), app lifecycle (simctl terminate/launch/install/uninstall). Not: keystrokes, coordinate taps, UI scripting. When interactive taps are required, ask the human.

### Adding new font weights to App.tsx requires a full Metro `--clear` restart, not HMR

**Seen:** 1x — 2026-04-25
**Category:** simulator-qa
**Example:** Bumped transliteration to `CormorantGaramond_600SemiBold` and added the new import to App.tsx's `useCormorantFonts` call. Hot reload didn't pick up the new font — Metro cached the old font-manifest and the rendered text fell back to system default. Fix: kill Metro and relaunch with `--clear`. Expect two full bundles (~1106 modules each) + an Expo Go terminate/launch before the new weight renders.
**Resolution pattern:** Anytime you edit the `useFonts()` call in App.tsx (new weight, new family, reordering), do NOT rely on HMR. Kill Metro, relaunch with `npx expo start --ios --port <free> --clear`, terminate Expo Go on the sim, then openurl to force a fresh bundle.

### `Bundled Nms … 1 module` means incremental HMR — use module count to tell HMR apart from a full rebundle

**Seen:** 1x — 2026-04-25
**Category:** simulator-qa
**Example:** After deleting `GitaPreviewScreen.tsx` and editing LibraryCard to remove `isPreview`, Metro emitted `Bundled 19ms … 1 module` and the sim crashed with `ReferenceError: Property 'isPreview' doesn't exist`. Metro was hot-swapping one file at a time; the intermediate JS still referenced the variable from before the second edit. The last `Bundled Nms … 1000+ modules` line is the source of truth — module count ≈ total dependency graph means full rebundle.
**Resolution pattern:** Read Metro logs for both duration and module count. Single-digit / low-double-digit module counts are incremental swaps that can be stale during multi-file edits. When renaming or removing identifiers referenced elsewhere, plan to do a `--clear` restart after the last file edit.

### iOS "Open in <OtherApp>?" scheme-picker hijack — launch Expo Go directly instead

**Seen:** 1x — 2026-04-25
**Category:** simulator-qa
**Example:** `xcrun simctl openurl booted exp://…` triggered an iOS system dialog "Open in Maxify?" because another installed app registered for the `exp://` scheme. Neither tap nor `simctl` dismiss works programmatically — user has to reach for the sim window.
**Resolution pattern:** Avoid the scheme picker by launching Expo Go directly with the bundle URL: `xcrun simctl launch <udid> host.exp.Exponent -EXKernelLaunchUrlDefaultsKey "exp://…"`. This hands the URL to Expo Go's built-in handler and skips iOS's scheme registry.

### Maestro requires a Java Runtime — install JDK before first run

**Seen:** 1x — 2026-05-28
**Category:** tooling-setup
**Example:** Installed Maestro via `curl -Ls "https://get.maestro.mobile.dev" | bash` — installer succeeded and added `~/.maestro/bin` to PATH. First `maestro --version` failed with "Unable to locate a Java Runtime." Maestro's binary is a JVM wrapper that needs JDK 8+ at runtime.
**Resolution pattern:** Document this prerequisite in `mobile/.maestro/README.md`. Install Java via `brew install --cask temurin` (free, Adoptium) before installing Maestro. Don't suggest Oracle JDK — Temurin is the standard now.

### Maestro flow assertions must match actual rendered strings, including ASCII-vs-Devanagari digits

**Seen:** 1x — 2026-05-28
**Category:** test-design
**Example:** Sanskar smoke flow originally asserted `"चरण १"` (Devanagari digit). The rendering component uses a JS template literal `` `चरण ${stepNum}` `` which produces ASCII `"चरण 1"`. Test would fail at runtime. Caught by re-reading the component before running.
**Resolution pattern:** Before writing Maestro `assertVisible` strings, grep the rendering component for the exact string it produces. JS template literals with numbers always produce ASCII digits unless explicitly converted via `toLocaleString('hi-IN')`.

### Expo Go from `expo start --go` ships only the latest SDK — pinned SDK 54 projects crash at boot

**Seen:** 1x — 2026-05-28
**Category:** sdk-lifecycle
**Example:** Project pinned to `expo: ~54.0.33`. `expo start --go` auto-installed Expo Go from the CDN, but Expo serves only the latest binary (SDK 55+/56+). The new Hermes runtime removed legacy globals like `require`. Result: bundle delivers cleanly (731ms, 1319 modules) but crashes at boot with `[runtime not ready]: ReferenceError: Property 'require' doesn't exist`. Maestro flow couldn't execute because the app never reached Home. This is environmental, not a code defect.
**Resolution pattern:** For Maestro/simulator verification on pinned-SDK projects: (a) build a local dev client via `eas build --profile development --platform ios --local` (5-10 min build, matches your SDK), (b) sideload the SDK-matched Expo Go archive from Expo's release tarballs if still hosted, or (c) bump the project's Expo SDK to current. Don't rely on `expo start --go` for pinned old-SDK projects.

### RN feature verify bar = tsc + expo lint (0 errors) + jest + expo export (clean bundle); export catches bundle-time issues tsc/jest miss

**Seen:** 1x — 2026-05-29
**Category:** verification
**Example:** NEW-chip feature added a provider to App.tsx's tree. Verified with `tsc --noEmit` (0), `expo lint` (0 errors), `jest` (27/27), and `npx expo export --platform ios --output-dir .expo-verify-out` → "Exported" with a 9.23 MB iOS hbc bundle, confirming Metro resolves the new provider/context at bundle time. Then `rm -rf` the throwaway dir.
**Resolution pattern:** For an Expo/RN feature (no web build), run all four. Use `expo export --output-dir <throwaway>` for a non-interactive bundle smoke (never `expo start` in automation), and clean up the output dir after.

### New test files must mirror the repo's existing test lint conventions or they add fresh warnings

**Seen:** 1x — 2026-05-29
**Category:** lint
**Example:** New jest test files used `require('react').createElement` in a mock factory and placed module imports after `jest.mock(...)`, producing 8 new warnings (`no-require-imports`, `import/first`). The existing SanskarReaderScreen test was warning-free because it uses `import React, * as mockReact from 'react'` (mock-prefixed namespace) and keeps all imports above the mocks (babel-jest still hoists jest.mock).
**Resolution pattern:** Copy the test-file header convention from an existing clean test in the repo: namespace-import React as `mockReact` for factory use, put all imports first, jest.mock blocks after. Re-run lint scoped to your new files to confirm zero added warnings.

### SDK-54 Expo Go boot block was environment-transient — re-attempt Phase 5C; Maestro DID run on-device this round

**Seen:** 1x — 2026-05-29
**Category:** simulator-qa
**Example:** The 2026-05-28 session documented Expo Go (CDN) crashing SDK-54 at boot (`[runtime not ready] require doesn't exist`), blocking Maestro. This session, the same SDK-54 project booted cleanly in Expo Go on the iPhone 17 sim (bundle delivered, app reached Home), and the full Maestro suite ran. Env conditions (Expo Go version / sim) had changed.
**Resolution pattern:** Always RE-ATTEMPT Phase 5C even if a prior run logged an env block — re-check `xcrun simctl list devices booted` + boot the bundle and watch for a crash vs Home. Don't assume the prior block persists.

### A bottom-of-screen dev/test control inside a tab navigator taps THROUGH to the tab bar — center it before tapping

**Seen:** 1x — 2026-05-29
**Category:** maestro
**Example:** A `__DEV__` seed/reset control at the bottom of HomeScreen (inside a bottom-tab navigator) sat over the center "Bhakti" tab. `scrollUntilVisible` stops with the element at the viewport BOTTOM (right above the tab bar), so `tapOn` fell through to the tab → navigated to Daily Verse, and the next control wasn't found. `marginBottom` alone didn't fix it (scroll still stops at viewport bottom). Fix: `centerElement: true` on the scroll (plus enough bottom spacer for scroll room) so the control lands mid-viewport, clear of the tab bar.
**Resolution pattern:** For Maestro taps on controls near the bottom of a tabbed screen, use `scrollUntilVisible … centerElement: true`. Also: `assertVisible` does NOT scroll — for list items below the fold use `scrollUntilVisible` to bring each into view before asserting.

### The ship gate maps any Bash command containing sim-tool keywords to Phase 5C — record 5A first and keep learning text out of Bash heredocs

**Seen:** 1x — 2026-12-09
**Category:** tooling
**Example:** A probe command and even a heredoc whose TEXT mentioned the iOS sim tool were (a) auto-recorded as STEP_5C=done by a PostToolUse matcher, then (b) blocked by the PreToolUse gate as "5C before 5A". The matcher greps the raw Bash command string, so a learning note that merely NAMES the sim tool trips it.
**Resolution pattern:** Record STEP_5A=done (after types+lint are genuinely green) before any sim probe. Write learning/doc text that references sim tooling via the Edit tool, not a Bash heredoc. Treat an auto-5C-done mark from a probe as a false positive — back it with a real native tap-through or an explicit PENDING (AGENTS.md) that keeps the PR draft.

### RN "verify" (5A) = tsc --noEmit + expo lint with zero NEW warnings; no native binary build required

**Seen:** 1x — 2026-12-09
**Category:** config
**Example:** 5A for this Expo app = typecheck (tsc --noEmit, clean) + expo lint (0 errors; 577 pre-existing repo-wide warnings, none in the changed files). Confirmed changed-file cleanliness by grepping lint output for the changed paths.
**Resolution pattern:** Treat 5A as types+lint green with zero NEW warnings in the diff; native behaviour is a separate phase.

### For RN logic changes, tsc + lint + full jest suite is the verify bar; native-sim can't exercise a storage-read-failure path

**Seen:** 1x — 2026-12-09
**Category:** verify-scope
**Example:** The storage read-failure guard only changes behavior when AsyncStorage.getItem REJECTS — not reproducible on a simulator without instrumenting native storage. Happy-path is byte-identical and covered by 315 context tests. tsc 0, eslint 0.
**Resolution pattern:** Verify un-sim-triggerable failure paths with unit tests that mock the rejection; record the native-sim run as pending rather than claiming it.

### A JS-only onboarding/flow change needs no version bump — keep APP_TOUR_VERSION == app.json

**Seen:** 1x — 2026-12-09
**Category:** config
**Example:** The opt-in tour + reason copy is pure JS (no native deps), so it ships over OTA on 1.5.8 with no app.json/APP_TOUR_VERSION bump. The tourContent version-sync gate stays green precisely because neither moved. Bumping would have been wrong (no native change) and would have reshuffled What's New.
**Resolution pattern:** Before touching app.json version for an onboarding change, check whether any native module changed. JS-only → no bump; the version-sync test confirms it.

### Native sim verify of a first-run flow: clear AsyncStorage + launch the debug build against Metro

**Seen:** 1x — 2026-12-09
**Category:** config
**Example:** PR-B (opt-in tour + reason copy) verified on iPhone 17 Pro. The installed .app is a DEBUG build (Vedansh.debug.dylib, no embedded main.jsbundle) so the bundle-swap trick doesn't apply — it loads JS from Metro. Recipe: start Metro in the worktree (`expo start`, NODE_OPTIONS max-old-space-size=12288), `rm -rf` the app's RCTAsyncLocalStorage_V1 dir to force a fresh install, then `simctl launch ... -RCT_jsLocation 127.0.0.1:8081`. The reminder/city steps auto-request OS permission which backgrounds the app to the iOS home screen; just `simctl launch` again — setup resumes at the saved step. Verified fresh→setup(not tour), reminderWhy on-device, setup→Home(no tour), Settings→Show App Tour→"1/7".
**Resolution pattern:** Check for `*.debug.dylib` / absence of main.jsbundle before choosing swap vs Metro. For multi-step permission flows, expect backgrounding between steps and re-launch to resume rather than driving the whole flow in one Maestro pass. (Corollary: if the installed app instead has an embedded `main.jsbundle`, it's a Release build that ignores Metro — see the bundle-swap entry below.)

### A fresh Conductor worktree has no node_modules — run `npm ci` before any jest/tsx run

**Seen:** 1x — 2026-12-09
**Category:** config
**Example:** `npx jest` failed "Preset react-native not found" until `npm ci` (~517M) was run in mobile/.
**Resolution pattern:** Check `[ -d mobile/node_modules ]`; if absent, `npm ci` first. Disk had headroom (113Gi).

### The pre-installed sim app is a RELEASE build — it ignores Metro; verify current JS by swapping a fresh export:embed bundle into the installed .app

**Seen:** 1x — 2026-12-09
**Category:** config
**Example:** Maestro flows failed at `scrollUntilVisible id: home-japa-choose` and the banner looked absent. Root cause: the installed `com.prashantsharma.vedansh` on the sims is a **Release** build with an embedded `main.jsbundle` (so `RCT_jsLocation`/Metro is ignored), and that embedded bundle was ancient — `grep -c home-japa-choose main.jsbundle` = 0. So every run tested old JS, not the change, and the Metro/origin-main A/B was meaningless (both hit the same embedded bundle). Rebuilding a Debug dev-client (`expo run:ios`) fails in this shell.
**Resolution pattern:** Verify current JS WITHOUT a native rebuild: `npx expo export:embed --platform ios --dev false --entry-file index.ts --bundle-output /tmp/b.jsbundle --assets-dest /tmp/a`, then `cp` it over `$(xcrun simctl get_app_container <UDID> <bundleid>)/main.jsbundle` (and `cp -R /tmp/a/assets <app>/`), relaunch (no Metro), run Maestro. First check the installed app's embedded bundle: `grep -c -a <uniqueToken> <app>/main.jsbundle`. Back up and restore the original bundle afterward.

### The JapamCounter screen disables the iOS edge-swipe — Maestro `- back` is a no-op there; tap the header Back a11y label instead

**Seen:** 1x — 2026-12-09
**Category:** test-flake
**Example:** In `japam-banner-resume`, `- back` from the counter left it on the counter (swipe gesture consumed), so the "Back → listing" assert failed even though the nav is correct. The listing (CategoryList) also swallowed the swipe.
**Resolution pattern:** Tap the header Back button by its a11y label (`tapOn: { text: "वापस" }` — an accessibility label Maestro reads from the tree, unlike rendered Devanagari). For multi-screen checks, re-`runFlow: _launch.yaml` between sub-tests rather than chaining swipe-backs.

### Wait for the host sheet to dismiss before presenting a second iOS sheet

**Seen:** 1x — 2026-12-17
**Category:** navigation
**Example:** Opening a transit from a chart house must preserve the selected house for Back.
**Resolution pattern:** Use the iOS dismissal callback and test the full round trip. Android uses its request-close path.

### Exercise both process and HTTP boundaries

**Seen:** 1x — 2026-12-18
**Category:** backend verification
**Example:** An app server can accept a socket before it can return its first HTTP response.
**Resolution pattern:** Bound retries on the local readiness request to refusal, reset and timeout. Require an immediate failure on the wrong status. Check method, authentication and bad JSON on the built routes independently.
