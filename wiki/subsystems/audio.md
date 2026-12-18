---
title: Audio & Read Aloud
type: subsystem
sources: [mobile/src/readAloud/readerScript.ts, mobile/src/screens/_useReaderReadAloud.ts, mobile/src/contexts/AudioPlayerContext.tsx, mobile/src/contexts/ReadAloudContext.tsx, mobile/src/contexts/ReadAloudPrefsContext.tsx, mobile/src/audio/audioSession.ts, mobile/src/audio/playbackArbiter.ts, mobile/src/readAloud/, mobile/src/screens/_useReaderReadAloud.ts, mobile/src/components/readAloud/ReadAloudButton.tsx, mobile/src/components/ReadAloudSettingsSheet.tsx, mobile/src/components/RateStepper.tsx, mobile/src/components/JapamAudioPlayer.tsx, mobile/src/components/audio/MiniPlayer.tsx, mobile/src/screens/audio/NowPlayingScreen.tsx, mobile/src/data/audio/tracks.ts, design.md, RULEBOOK.md]
last_verified_date: 2026-12-18
confidence: high
status: current
---

## Summary

The app makes sound three ways, and they are **mutually exclusive**:

1. **Recorded audio** — the Bhajan tab's library, played by one app-wide `expo-audio` player
   (`AudioPlayerContext`) with a root-overlay MiniPlayer + Now Playing surface. 18 catalog tracks,
   **10 real recordings**. The recordings are **served from the R2 CDN, not bundled** and play
   **streaming-first**: on first play the player is handed the CDN url so it starts buffering
   immediately (like any music app — no wait for a full download), while the file downloads once in
   the **background** to the OS-safe document dir (`assetCache` — plain, **not encrypted**). Every
   later play uses that local file: instant and offline. The player exposes `isBuffering` (spinner
   during the brief initial buffer) and `prefetchTrack` (warms the cache on TrackCard press-in).
   See `src/utils/assetCache.ts`;
   `assets/audio-library/index.ts` resolves a track id →
   `audioRemoteRequest` via `audioAssetManifest.json`. (`hare-rama.mp3` + `gayatri-mantra.mp3` stay
   bundled because the japam loop `require`s them for offline alarm playback.)
2. **The japam loop** — a component-scoped looping player inside `JapamAudioPlayer` that also
   drives the bead count. Most clips are bundled (`om-namah-shivaya`, plus the audio-library
   `hare-rama`/`gayatri` renditions `require`d for offline alarm playback), but the melodic
   **naam loops** (`radha-naam`, `sita-ram-naam`, `jai-jai-ram-sitaram`) are **CDN-served off-bundle**
   (`japamAudioAssetManifest.json`, prefix `japam-audio`; `getJapamAudioRemote` mirrors
   `audioRemoteRequest`). `RemoteJapamAudioPlayer` downloads the clip once via `cachedAssetUri`
   then loops the local copy ("Preparing audio…" until ready; "Audio not available" + retry on a
   failed fetch). Each naam loop is **seam-matched to an integer name count** (trimmed to a whole
   number of naam periods, endpoints waveform-aligned, 100 ms equal-power crossfade baked in) so
   the native hard loop wraps without an audible restart and `duration ÷ repetitions` puts one name
   on every bead (83 / 32 / 4; see design.md §35). The clip sources live in
   `mobile/assets/japam-audio-loops/` (committed for R2 publish, never `require`d → not bundled).
3. **Read aloud (पाठ सुनें)** — on-device TTS via `expo-speech`, reader-scoped, added July 2026.
   Covers the ~15 texts that will never get a recording — for whichever reading languages the
   device actually has a voice for; it never substitutes one language for another.

Exclusivity is arbitrated by `src/audio/playbackArbiter.ts`, **not** by any context's value.

## Details

### The arbiter — `src/audio/playbackArbiter.ts`

A plain module singleton: `registerStopper(kind, stop)` returns an unregister callback suitable
for a `useEffect`, and `claimPlayback(kind)` silences every *other* source. `PlaybackKind` is
`'recorded' | 'tts' | 'japam' | 'youtube'`.

**Gotcha — a source with its own controls must claim on *their* start too.** The docked YouTube
embed keeps YouTube's in-video ▶ (`controls: true`), which never passes through the strip's
`play()`. Until Nov 2026 its `onChangeState(PLAYING)` set state without claiming, so resuming from
the embed played over the bhajan that had paused it. It now claims when PLAYING arrives while its
`playingRef` says paused (design.md §91). Any future source with native/embedded controls needs
the same hook.

It is a module rather than a context field on purpose: routing exclusion through
`AudioPlayerContext`'s value would force every screen test that stubs `useAudioPlayerContext` to
grow a new field (6 files). As a module, each source opts in with one line and no consumer's
contract changes.

### Audio session — `src/audio/audioSession.ts`

`ensureBackgroundAudioMode()` is idempotent behind a module flag; every player calls it on mount.
The platform branch on `interruptionMode` (`duckOthers` on Android, `mixWithOthers` on iOS) carries
a load-bearing comment — see Gotchas.

### Read aloud

**Pure layer** (`src/readAloud/`, all Jest-tested, no React):

| File | Job |
|---|---|
| `verseAdapter.ts` | `toReadableVerse(item)` — duck-typed `in`-guards over all 7 verse shapes. Returns `null` for chapter sentinels, checked first. No `as any` (RULEBOOK §3). |
| `verseScript.ts` | `buildVerseScript(verse, lang, opts)` → one chunk **per verse line**, then meaning, then commentary. Packs prose to `maxChars` at sentence/whitespace boundaries. |
| `pronounce.ts` | `prepareForSpeech` — danda → sentence stop. Touches **only** the synthesizer string. |
| `voices.ts` | `speechLangFor` / `resolveVoice` / `voicesForTarget` / `speakOptionsFor`. Where both platform traps are neutralised. |
| `prefs.ts` | `ReadAloudPrefs` shape, rate bounds, `clampRate`. |

**Contexts.** `ReadAloudPrefsContext` (persisted `@vedansh/read-aloud`; `NotificationPreferences`
template — field-by-field `parsePrefs`, `prefsRef` mirror) and `ReadAloudContext` (voice probe,
chunk loop, session bookkeeping). Split by volatility: the controller re-renders per utterance and
must not re-render the settings surfaces.

**The session contract.** A reader hands the controller `{sourceId, totalPages, chunksFor,
scrollToPage}`. The reader owns the FlatList, so it owns scrolling; the controller only asks.
`chunksFor` returning `null` means a chapter sentinel (stop); `[]` means an empty page (skip).

**Reader wiring.** `_useReaderReadAloud.ts` builds the session, owns the swipe latch, and stops on
unmount / `sourceId` change. `ReadAloudButton` renders on the language-toggle row, pinned right
(`readAloudSlot`), below the progress bar — not in `ReaderHeader`'s `right` slot. Enabled on
**every reader** (all 21 `<Pascal>ReaderScreen`s, plus `VidhiConductScreen`) since 2026-09-04;
v1 (July 2026) had shipped Gita + Chalisa only. Flat readers pass `offset: 0` and their verse
array; chaptered readers pass the sentinel-bearing `data` + `offset` (so speech stops at a chapter
card); single-chapter texts pass `chapter?.verses ?? []` with `offset: 0`; Vrat Katha passes its
`sections` under a `katha-<id>` sourceId (prose branch). **Japam is the one deliberate exception**
— it is a counter, not a reader.

**One voice per reading language, or none.** `speechLangFor` is identity: hi→hi-IN, en→en-IN,
gu→gu-IN, kn→kn-IN. The spoken text comes from the same `verseLinesByLang`/`meaningByLang` the page
renders with, authored `meaningGu`/`meaningKn` included, so **heard === seen**. A language whose
voice the device lacks reports `unavailable` (named in its own script, with an Android TTS-settings
hop) rather than being spoken by another language's voice. See design.md §56.1.

**Independent script and meaning choices (PR #858, 15 December 2026).** Readers that let the user pick the script and the meaning language separately pass `reading` to `_useReaderReadAloud`, which builds each page through `readAloud/readerScript.ts`. Recitation chunks are tagged with the chosen script. The meaning and commentary are resolved **per page** by `readingFor`, so a verse with no regional meaning falls back for that page only and its prose chunks carry the language actually spoken. The session then changes voice just for that prose, keeps chapter boundaries, and never repeats the recitation. The missing-voice notice also checks the fallback language, but only when that page will speak it. A late disk read of the read-aloud preferences must not roll back an explicit selection or reset. Pinned by `readerScript.test.ts` and `ReadAloudContext.test.tsx`.

**Indian accent only; English's one exception is `en-US`.** The picker offers a single accent per
language — the Indian one (`voicesForTarget` filters to the exact `-IN` locale, so American/British/
etc. never appear as choices). `resolveVoice` is Indian-first, then the `FALLBACK_LOCALE` map allows
**English alone** to fall back to `en-US` (near-universal default) when no `en-IN` voice is installed
— to *no other accent*. So an `en-GB`-only device reports English `unavailable`, and the `en-US`
voice is only ever the invisible fallback, never a presented option. hi/gu/kn have no fallback. A
saved voice is honoured only if its locale is still accepted (the `-IN` voice, or English's `en-US`),
so a stale non-Indian preference can never resurrect a dropped accent.

## Dependencies

- [[readers]] — the reader shell the control mounts into.
- [[overview]] — stack and module map.
- `design.md` §34 (Audio tab), §35 (Japam), §56 (Read Aloud), §57 (Rate Stepper).
- `RULEBOOK.md` §3 (read-aloud bullets), §11.15 (synthetic recitation is assistive).
- `docs/roadmap/prds/02-verse-audio.md` — the bundled-recitation plan read-aloud complements.

## Gotchas

- **A track that never loads no longer spins forever (Nov 2026 audit, UX-01).** `AudioPlayerContext` arms a 15 s stall timer on tap; on expiry buffering clears and `playbackNotice` is `loadFailed` (message + Retry in the mini-player and Now Playing); a late load still plays and clears it. `noAudio` covers a track with no source. Position lives in `AudioPositionContext` (`useAudioPosition`), so action-only consumers do not re-render twice a second; speed and repeat persist under `@vedansh/audio-prefs`. Customer copy must pass `userFacingImplementationCopy.test.ts` (no "internet/offline" wording).
- **Downloads are verified before they are trusted** (`assetIntegrity.ts`): every manifest key is `sha256(bytes)[0:16]` (all 11 manifests, checked against the live CDN), files up to 4 MiB are hashed natively with expo-crypto, larger ones only need to be non-empty. An empty cached file is no longer a hit.

- **The app-wide player is created on first use, never at launch (Nov 2026 ANR fix).** `AudioPlayerProvider` holds no player until `playTrack`/`togglePlay`/`toggleLoop` call `ensurePlayer()`. On Android, expo-audio's constructor builds ExoPlayer on the main thread (the JS thread blocks on it via `runBlocking`), and `sendPlayerUpdate` emits status from `Dispatchers.Main`. That is the `JSTypeConverter` frame in Play's launch ANR clusters. `stop()`, `seekTo` and `setRate` never create a player, because the arbiter calls `stop()` whenever read-aloud or japam starts. The status listener is attached inside `ensurePlayer()`, synchronously before `replace()`, because a cached file can report loaded before an effect would subscribe. `ensureBackgroundAudioMode()` moved there too.

- **Never substitute a voice across languages, and never let the engine do it for you.** This is
  the whole point of the per-language design: reading Gujarati with only a Hindi voice installed must
  be *silent*, not Gujarati-read-as-Hindi. Three guards, all needed — `resolveVoice` returns `null`
  instead of falling back (and rejects a saved identifier whose language no longer matches the
  target), `start()`/`speakPreview()` refuse when `availability === 'unavailable'`, and the probe
  gates the UI. Dropping any one of them re-opens the failure below.
- **Both platforms fail SILENTLY for a missing voice — `onError` never fires.** iOS leaves
  `utterance.voice = nil` and uses the system default; Android's `speakOut` falls back to
  `Locale.getDefault()`. Availability therefore comes from a `getAvailableVoicesAsync()` probe
  (**on first need only** — `ensureVoices()` from `useReaderReadAloud` on a cleared 500 ms timer after mount — not `InteractionManager`, whose immediate outlived Jest fake timers and hung the CI reader shard — or the voice
  sheet opening; never at provider mount, because Android answers it with a main-thread `getVoices()`
  binder call in expo-speech's init callback — Nov 2026 ANR audit). `patches/expo-speech+14.0.8.patch`
  also moves that init-callback drain onto expo's serial AsyncFunction queue (ready flag flipped there,
  so queued work keeps order) and stops activity-destroy from constructing an engine just to shut it
  down; `expoSpeechPatch.test.ts` pins the installed source — re-port it on any expo-speech upgrade
  (raced against a 4 s timeout — Android's engine binds slowly) plus a **3 s `onStart` watchdog**
  for the OEM engine that reports a language then emits nothing. Never gate on `onError`.
- **Never pass `'hi-IN'` as Android's `language`.** `SpeechModule.kt` does `Locale(options.language)`
  and Java's single-arg `Locale` treats the whole string as the language, so `'hi-IN'` becomes
  `"hi-in"` → `LANG_NOT_SUPPORTED` → silent device-default fallback. `speakOptionsFor()` omits
  `language` entirely when a probed `voice` identifier exists (`setVoice` runs after it anyway) and
  otherwise passes the bare primary subtag (`'hi'`, `'gu'`, `'kn'`, `'en'`). Note `getVoices()`
  *returns* the `hi-IN` form — the format you read back is not the format Android accepts.
- **`Speech.pause`/`resume` do not exist on Android** — the native module defines only
  `isSpeaking`/`getVoices`/`stop`/`speak`. So the app never calls them on **either** platform;
  pause stops the engine and re-speaks the remembered line on resume. Granularity is one verse line.
- **iOS needs `useApplicationAudioSession: true`** or the hardware mute switch silences speech
  (`AVSpeechSynthesizer` otherwise builds its own session). Cost: under `mixWithOthers` TTS won't
  duck other apps on iOS.
- **Android `speak()` throws above ~4000 chars** (`SpeechInputIsToLongException`). The chunker caps
  at 1000 and hard-truncates a pathological no-whitespace run rather than letting it throw.
- **`expo-speech` and `expo-audio` are unparseable by Jest** — untranspiled ESM outside the RN
  preset's `transformIgnorePatterns`. Both are globally stubbed in `mobile/jest.setup.js`, because
  every reader screen now reaches them transitively (`ReaderHeader` → `ReadAloudButton` →
  `ReadAloudContext` → `audioSession` → `expo-audio`). Suites that drive playback override with
  their own `jest.mock()`. Without the global stubs, 4 reader suites fail to *run*.
- **`useReadAloud()` is a LENIENT hook** (default value, not a throw) — deliberately, so every
  reader's own smoke suite mounts without a provider. Its default reports `available: false` and
  renders no control — which also means a reader that forgot the pill looks identical to one whose
  provider is missing. The net for both is `readerReadAloud.test.tsx`, which mounts all 21 readers
  inside real providers and presses the pill on each.
- **Now Playing is not a route, so it handles Android Back itself (W3, 10 Dec 2026).** It is an
  absolute-fill view at the app root; without a `BackHandler` the press went to the navigator
  underneath. The listener is added only while the surface shows and removed on close/unmount.
  Any other root-level overlay that is not a `Modal` needs the same treatment (`FeatureTour` is
  one; the routine and sankalp celebration overlays are Modals and get `onRequestClose`).
- **Read-aloud holds keep-awake only while speaking (W2, 10 Dec 2026).** The provider stops speech
  whenever `AppState` is not `active`, so a display timeout used to cut a recitation off. The hold
  is in `_useReaderReadAloud.ts` (tag `read-aloud-<sourceId>`, effect keyed on `isSpeaking`), not in
  `ReadAloudContext`: the provider is on the launch graph and `expo-keep-awake` must stay off it.
  Every stop path flips the status, which releases the tag; pause releases it too. A reader that
  stays mounted behind another tab keeps speaking and keeps the hold until speech ends.
- **A manual swipe re-targets, it does not stop.** The controller's own `scrollToIndex` fires the
  same `onViewableItemsChanged`/`handleScroll` a user swipe does, so a pending-page latch
  distinguishes them; a 250 ms debounce keeps a multi-page flick to one session.
- **Verify a failed scroll.** `onScrollToIndexFailed` is a no-op in every reader, so `scrollToPage`
  checks the target was reached within 600 ms and stops otherwise — else the controller speaks an
  invisible page.
- **Session token, not just a flag.** Hitting a chapter sentinel fires `navigation.replace` 400 ms
  later; a monotonic token makes any stale `onDone` from the outgoing screen instance a no-op.
- **The `interruptionMode` platform branch must not be collapsed** — expo-audio resolves
  `interruptionMode ?? interruptionModeAndroid`, so an iOS value overrides the Android one, and
  `mixWithOthers` on Android means audio focus is never requested (Android 12+ then force-mutes).
- **No OTA for read-aloud.** `expo-speech` is a native module, so it needs a store release. That
  bump drags `APP_TOUR_VERSION` + a `whatsNew[version]` entry (gated by `tourContent.jest.test.ts`).
- **The reader control is a labelled pill** — `▶︎`/`❚❚` icon + a localized "Listen"/"Pause" label
  (design.md §56.2), not a bare glyph. The `▶︎`/`❚❚` carry U+FE0E so they render monochrome —
  RULEBOOK forbids emoji. The visible label is localized; the `accessibilityLabel` stays English
  ("Read aloud" / "Pause reading aloud" / "Read aloud unavailable") for Maestro. The `♪`
  (`READ_ALOUD_GLYPH`) now only marks the More → Read Aloud settings row.


### Screen-clipping corrections (5 November 2026)

Now Playing keeps Minimize outside a vertically scrolling body. Full track titles wrap; compact/enlarged layouts can scroll through seek, transport and repeat without changing playback callbacks. Browser regression evidence and pending native checks are recorded in `docs/reviews/2026-11-05-screen-clipping.md`.
