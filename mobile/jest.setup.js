/* global jest */
// Global mocks for the Jest suite.
//
// AsyncStorage has no native module under Jest, so importing it throws
// "NativeModule: AsyncStorage is null". ThemeContext now reaches AsyncStorage
// transitively (via FontScaleContext), so every useTheme() consumer would need
// its own mock. Register the library's official in-memory mock once, globally.
// Suites that need to control storage still override this with their own
// jest.mock() (a file-level mock takes precedence over this setup mock).
jest.mock('@react-native-async-storage/async-storage', () =>
  require('@react-native-async-storage/async-storage/jest/async-storage-mock')
);

// expo-secure-store / expo-application ship untranspiled ESM and register native
// modules, so any suite that transitively imports the install-id resolver
// (`installId.ts` -> `durableInstallId.ts`) would crash on import. These are the
// durable reinstall-stable sources; stub them to inert no-ops globally. Suites
// that exercise the durable paths inject a fake IO into getInstallId instead.
jest.mock('expo-secure-store', () => ({
  getItemAsync: jest.fn(async () => null),
  setItemAsync: jest.fn(async () => undefined),
  AFTER_FIRST_UNLOCK: 'afterFirstUnlock',
}));
jest.mock('expo-application', () => ({ getAndroidId: jest.fn(() => null) }));

// The Valmiki corpus is read from bundled asset parts through expo-asset, which
// has no native module here. `jest/textAssetTransformer.js` makes each part's
// asset handle its own path, so this stand-in can read the real published file.
jest.mock('@/data/valmiki-ramayan/partReader', () => {
  // Bound here, not at call time: a load can still be reading parts after the
  // test that started it has finished, and nothing may be required by then.
  const fs = require('fs');
  return { readValmikiPart: jest.fn(async (source) => fs.readFileSync(source, 'utf8')) };
});

// The new file-system API (`Directory`/`File`/`Paths`) backs `assetCache` —
// reached transitively by any screen that mounts a CDN-served asset (the Bhajan
// player, the japam naam loops). Default to a cold, offline cache: nothing
// exists, so a lookup returns null and a download is attempted (and fails under
// the offline legacy mock below). The dedicated assetCache/AudioPlayer suites
// register their own controlled `jest.mock('expo-file-system', …)`, which wins.
jest.mock('expo-file-system', () => {
  const join = (parts) => parts.map(p => (typeof p === 'string' ? p : p.uri)).join('/');
  class Directory {
    constructor(...parts) { this.uri = join(parts); }
    get exists() { return false; }
    create() {}
  }
  class File {
    constructor(...parts) { this.uri = join(parts); }
    get exists() { return false; }
    get size() { return 0; }
    delete() {}
    move() {}
  }
  const Paths = { document: new Directory('file:///test-documents'), cache: new Directory('file:///test-cache') };
  return { Directory, File, Paths };
});

// Decorative R2 backgrounds use the already-installed async file-system API.
// Default to offline; cache/lifecycle suites override this with controlled tasks.
jest.mock('expo-file-system/legacy', () => ({
  FileSystemSessionType: { BACKGROUND: 0, FOREGROUND: 1 },
  documentDirectory: 'file:///test-documents/',
  getInfoAsync: jest.fn(() => Promise.resolve({ exists: false })),
  makeDirectoryAsync: jest.fn(() => Promise.resolve()),
  moveAsync: jest.fn(() => Promise.resolve()),
  deleteAsync: jest.fn(() => Promise.resolve()),
  createDownloadResumable: jest.fn(() => ({
    downloadAsync: jest.fn(() => Promise.reject(new Error('offline in tests'))),
    cancelAsync: jest.fn(() => Promise.resolve()),
  })),
}));

// WebView is a native bridge reached by the docked video player in readers.
// Reader tests keep the real player component; only its native WebView boundary
// is inert here. Dedicated video/brand suites override this with their own spies.
jest.mock('react-native-webview', () => {
  const React = require('react');
  const { View } = require('react-native');
  const WebView = React.forwardRef(function MockWebView(props, ref) {
    return React.createElement(View, { ...props, ref });
  });
  return { __esModule: true, default: WebView, WebView };
});

// expo-speech ships untranspiled ESM and is outside the RN preset's
// transformIgnorePatterns, so Jest cannot even PARSE it — and it is reached
// transitively by every reader screen (ReaderHeader → ReadAloudButton →
// ReadAloudContext). Without a global stub all 20 reader suites fail to run.
// An inert stub is the right default: no reader test drives speech, and the
// suites that do (ReadAloudContext) override this with their own jest.mock().
// expo-audio has the same untranspiled-ESM problem as expo-speech, and it is now
// reached transitively by every reader screen (ReadAloudContext → audioSession →
// expo-audio), not just by AudioPlayerContext. Suites that actually drive playback
// (AudioPlayerContext, audioSession) override this with their own jest.mock().
jest.mock('expo-audio', () => {
  const player = {
    play: jest.fn(),
    pause: jest.fn(),
    replace: jest.fn(),
    remove: jest.fn(),
    seekTo: jest.fn(() => Promise.resolve()),
    setPlaybackRate: jest.fn(),
    setActiveForLockScreen: jest.fn(),
    clearLockScreenControls: jest.fn(),
    addListener: jest.fn(() => ({ remove: jest.fn() })),
    isLoaded: false,
    loop: false,
    shouldCorrectPitch: false,
  };
  return {
    setAudioModeAsync: jest.fn(() => Promise.resolve()),
    createAudioPlayer: jest.fn(() => player),
    useAudioPlayer: jest.fn(() => player),
    useAudioPlayerStatus: jest.fn(() => ({ isLoaded: false, playing: false })),
  };
});

// expo-location is untranspiled ESM for the same reason as expo-speech below,
// and it is now reached transitively by Home: TodayStrip / TodayRecommendations
// → useMuhuratFinder → PanchangLocationContext (PRD-16 §6.7's follow chip and
// abujh card both need the location that every sunrise-derived window depends
// on). Permission is never granted under test, so the context falls back to its
// bundled default city — which is what these suites want anyway.
jest.mock('expo-location', () => ({
  PermissionStatus: { GRANTED: 'granted', DENIED: 'denied', UNDETERMINED: 'undetermined' },
  Accuracy: { Lowest: 1, Low: 2, Balanced: 3, High: 4, Highest: 5, BestForNavigation: 6 },
  requestForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'denied', granted: false })),
  getForegroundPermissionsAsync: jest.fn(() => Promise.resolve({ status: 'denied', granted: false })),
  getCurrentPositionAsync: jest.fn(() => Promise.reject(new Error('location unavailable in tests'))),
  getLastKnownPositionAsync: jest.fn(() => Promise.resolve(null)),
  hasServicesEnabledAsync: jest.fn(() => Promise.resolve(false)),
}));

// expo-haptics is untranspiled ESM like expo-location; the dik-feedback hook
// (PRD-24 Phase 2 §A4) reaches it from every screen that mounts the compass.
// Reader suites that pin haptics behaviour override this with their own mock.
jest.mock('expo-haptics', () => ({
  selectionAsync: jest.fn(() => Promise.resolve()),
  impactAsync: jest.fn(() => Promise.resolve()),
  notificationAsync: jest.fn(() => Promise.resolve()),
  ImpactFeedbackStyle: { Light: 'light', Medium: 'medium', Heavy: 'heavy', Soft: 'soft', Rigid: 'rigid' },
  NotificationFeedbackType: { Success: 'success', Warning: 'warning', Error: 'error' },
}));

jest.mock('expo-speech', () => ({
  speak: jest.fn(),
  stop: jest.fn(() => Promise.resolve()),
  pause: jest.fn(() => Promise.resolve()),
  resume: jest.fn(() => Promise.resolve()),
  isSpeakingAsync: jest.fn(() => Promise.resolve(false)),
  getAvailableVoicesAsync: jest.fn(() => Promise.resolve([])),
  maxSpeechInputLength: 4000,
}));

// expo-keep-awake is untranspiled ESM (same class as expo-speech above) and every
// paged reader now reaches it through the auto-slide hook (`_useAutoSlide`), which
// holds the screen awake while a slideshow plays. File-level mocks still win.
jest.mock('expo-keep-awake', () => ({
  useKeepAwake: jest.fn(),
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

// The share provider (utils/shareVerse.tsx) is now mounted by every content screen
// that carries a share button — readers, kathas, Theerth, Daan, Vidhi (PRD-45).
// react-native-view-shot and expo-sharing are native; inert stubs let those screen
// suites render the provider without each re-declaring them. Suites that assert on
// capture/share (shareVerseTarget, shareSeries) override these with their own mocks.
jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(() => Promise.resolve(null)) }));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

// expo-linear-gradient is untranspiled ESM (same class as expo-speech above), so no
// suite can load the real module. The share provider now reaches it through the
// prose card's BackgroundLayer (PRD-45), so screens that mount the provider but never
// stubbed it would fail to parse. Inert View stub; file-level mocks still win.
jest.mock('expo-linear-gradient', () => {
  const { View } = require('react-native');
  return { LinearGradient: View };
});
