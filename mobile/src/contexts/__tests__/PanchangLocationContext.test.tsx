import React from 'react';
import LocationPickerModal from '@/components/LocationPickerModal';
import { ThemeProvider } from '@/theme/ThemeContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { contentByLang } from '@/utils/localize';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { Modal, TextInput, InteractionManager } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { PanchangLocationProvider, usePanchangLocation } from '../PanchangLocationContext';
import { __resetPanchangPrefsForTests } from '@/panchang/panchangPrefs';

// Stateful in-memory AsyncStorage mock (jest requires the `mock` prefix to
// reference the closure variable from the hoisted factory).
let mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((k: string) => Promise.resolve(mockStore[k] ?? null)),
  setItem: jest.fn((k: string, v: string) => {
    mockStore[k] = v;
    return Promise.resolve();
  }),
  getAllKeys: jest.fn(() => Promise.resolve(Object.keys(mockStore))),
  multiGet: jest.fn((keys: string[]) => Promise.resolve(keys.map((k) => [k, mockStore[k] ?? null]))),
  multiRemove: jest.fn((keys: string[]) => {
    keys.forEach((k) => delete mockStore[k]);
    return Promise.resolve();
  }),
  removeItem: jest.fn((k: string) => {
    delete mockStore[k];
    return Promise.resolve();
  }),
}));

// Controllable expo-location mock — the GPS paths (grant/deny/timeout) are unit
// tested here because Maestro can't script the native permission dialog.
const mockRequestPermissions = jest.fn();
const mockLastKnown = jest.fn();
const mockCurrent = jest.fn();
jest.mock('expo-location', () => ({
  requestForegroundPermissionsAsync: (...args: unknown[]) => mockRequestPermissions(...args),
  getLastKnownPositionAsync: (...args: unknown[]) => mockLastKnown(...args),
  getCurrentPositionAsync: (...args: unknown[]) => mockCurrent(...args),
  Accuracy: { Low: 3 },
}));

// The real warm-up runs a multi-second astronomy scan — stub it and assert on calls.
const mockWarm: jest.Mock = jest.fn(() => Promise.resolve());
const mockHydrate: jest.Mock = jest.fn(() => Promise.resolve());
jest.mock('@/panchang/observanceCache', () => ({
  warmObservanceCache: (...args: unknown[]) => mockWarm(...args),
  hydrateObservanceCache: (...args: unknown[]) => mockHydrate(...args),
}));

const LOCATION_KEY = '@vedansh:panchang-location';

type Ctx = ReturnType<typeof usePanchangLocation>;
let captured!: Ctx;
function Probe() {
  captured = usePanchangLocation();
  return null;
}

async function flush() {
  await act(async () => {
    for (let i = 0; i < 5; i++) await Promise.resolve();
  });
}

let mounted: TestRenderer.ReactTestRenderer[] = [];

async function mountAndHydrate(): Promise<TestRenderer.ReactTestRenderer> {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <PanchangLocationProvider>
        <Probe />
      </PanchangLocationProvider>
    );
  });
  await flush();
  mounted.push(tree);
  return tree;
}

beforeEach(() => {
  mockStore = {};
  jest.clearAllMocks();
  // The provider no longer reads storage itself — it awaits the process-wide
  // panchang-preferences read, which is memoized so the launch prefetch and every
  // consumer share one round trip. That memo has to be cleared between tests, or
  // each case would be served the first case's (empty) storage.
  __resetPanchangPrefsForTests();
  // Run deferred work immediately — InteractionManager's real scheduler keeps
  // timers alive past the test run and stalls the deferred warm-up path.
  jest
    .spyOn(InteractionManager, 'runAfterInteractions')
    .mockImplementation((task) => {
      if (typeof task === 'function') task();
      return { then: jest.fn(), done: jest.fn(), cancel: jest.fn() };
    });
});

// Unmount so the provider's effect cleanup clears its deferred warm-up timer —
// otherwise the pending timeout keeps the jest process alive after the run.
afterEach(async () => {
  await act(async () => {
    mounted.forEach((tree) => tree.unmount());
  });
  mounted = [];
});

describe('PanchangLocationContext', () => {
  test('fresh install defaults to Ujjain', async () => {
    await mountAndHydrate();
    expect(captured.location.cityId).toBe('ujjain');
    expect(captured.location.source).toBe('default');
    expect(captured.gpsStatus).toBe('idle');
  });

  test('selectCity updates, persists, and warms the observance cache', async () => {
    await mountAndHydrate();
    await act(async () => {
      captured.selectCity('delhi');
    });
    await flush();
    expect(captured.location.cityId).toBe('delhi');
    expect(captured.location.source).toBe('city');
    expect(captured.location.labelEn).toBe('Delhi');
    expect(JSON.parse(mockStore[LOCATION_KEY]).cityId).toBe('delhi');
    expect(mockWarm).toHaveBeenCalled();
  });

  test('selecting Ujjain back records the default source and skips warming', async () => {
    await mountAndHydrate();
    await act(async () => {
      captured.selectCity('delhi');
    });
    await flush();
    mockWarm.mockClear();
    await act(async () => {
      captured.selectCity('ujjain');
    });
    await flush();
    expect(captured.location.cityId).toBe('ujjain');
    expect(captured.location.source).toBe('default');
    expect(mockWarm).not.toHaveBeenCalled();
  });

  test('unknown cityId is ignored', async () => {
    await mountAndHydrate();
    await act(async () => {
      captured.selectCity('atlantis');
    });
    await flush();
    expect(captured.location.cityId).toBe('ujjain');
  });

  test('requestDeviceLocation snaps a granted GPS fix to the nearest pincode', async () => {
    mockRequestPermissions.mockResolvedValue({ status: 'granted' });
    // Near Varanasi (25.32, 82.97) but not exactly on it. Before the pincode tier this
    // landed on the bundled `varanasi` entry; now a Varanasi pincode sits closer, which
    // is the point — the fix resolves to where the user actually is.
    mockLastKnown.mockResolvedValue({ coords: { latitude: 25.36, longitude: 83.01 } });
    await mountAndHydrate();
    let result: string | undefined;
    await act(async () => {
      result = await captured.requestDeviceLocation();
    });
    await flush();
    expect(result).toBe('granted');
    expect(captured.location.cityId).toMatch(/^pin-\d{6}$/);
    expect(captured.location.labelEn).toContain('Uttar Pradesh');
    expect(captured.location.source).toBe('gps');
    expect(JSON.parse(mockStore[LOCATION_KEY]).cityId).toBe(captured.location.cityId);
    expect(mockWarm).toHaveBeenCalled();
  });

  test('a GPS fix outside India is refused and the chosen place is kept', async () => {
    // New Jersey. The snap had no distance limit, so this used to be stored as
    // the nearest Indian pincode, thousands of km away, with no notice.
    mockRequestPermissions.mockResolvedValue({ status: 'granted' });
    mockLastKnown.mockResolvedValue({ coords: { latitude: 40.0583, longitude: -74.4057 } });
    await mountAndHydrate();
    const before = captured.location;
    let result: string | undefined;
    await act(async () => {
      result = await captured.requestDeviceLocation();
    });
    await flush();
    expect(result).toBe('outside');
    expect(captured.gpsStatus).toBe('outside');
    expect(captured.location).toEqual(before);
    expect(mockStore[LOCATION_KEY]).toBeUndefined();
  });

  test('only a recent last-known fix is accepted', async () => {
    mockRequestPermissions.mockResolvedValue({ status: 'granted' });
    mockLastKnown.mockResolvedValue({ coords: { latitude: 25.36, longitude: 83.01 } });
    await mountAndHydrate();
    await act(async () => {
      await captured.requestDeviceLocation();
    });
    // Without a max age the OS may return a fix from days ago in another city.
    expect(mockLastKnown).toHaveBeenCalledWith({ maxAge: 60 * 60 * 1000 });
  });

  test('a GPS fix keeps the bundled city when no pincode is closer', async () => {
    mockRequestPermissions.mockResolvedValue({ status: 'granted' });
    // A fix exactly on the bundled Srinagar entry. Under the first geocoder (1 of 207 J&K
    // pincodes) the nearest pincode was 156 km away in Doda; coverage is complete now, but
    // the guard is unchanged — whichever tier is closer wins, ties to the city.
    mockLastKnown.mockResolvedValue({ coords: { latitude: 34.0837, longitude: 74.7973 } });
    await mountAndHydrate();
    await act(async () => {
      await captured.requestDeviceLocation();
    });
    await flush();
    expect(captured.location.cityId).toBe('srinagar');
    expect(captured.location.source).toBe('gps');
  });

  test('falls back to getCurrentPositionAsync when no last-known fix exists', async () => {
    mockRequestPermissions.mockResolvedValue({ status: 'granted' });
    mockLastKnown.mockResolvedValue(null);
    mockCurrent.mockResolvedValue({ coords: { latitude: 19.05, longitude: 72.9 } });
    await mountAndHydrate();
    await act(async () => {
      await captured.requestDeviceLocation();
    });
    await flush();
    expect(mockCurrent).toHaveBeenCalled();
    // Chembur Extension, ~7 km from the bundled Mumbai centroid this used to snap to.
    expect(captured.location.cityId).toBe('pin-400074');
    expect(captured.location.labelEn).toContain('Mumbai');
  });

  test('permission denied keeps the current location and surfaces status', async () => {
    mockRequestPermissions.mockResolvedValue({ status: 'denied' });
    await mountAndHydrate();
    let result: string | undefined;
    await act(async () => {
      result = await captured.requestDeviceLocation();
    });
    await flush();
    expect(result).toBe('denied');
    expect(captured.gpsStatus).toBe('denied');
    expect(captured.location.cityId).toBe('ujjain');
    expect(mockStore[LOCATION_KEY]).toBeUndefined();
  });

  test('position lookup failure reports error and keeps the current location', async () => {
    mockRequestPermissions.mockResolvedValue({ status: 'granted' });
    mockLastKnown.mockRejectedValue(new Error('no fix'));
    mockCurrent.mockRejectedValue(new Error('no fix'));
    await mountAndHydrate();
    let result: string | undefined;
    await act(async () => {
      result = await captured.requestDeviceLocation();
    });
    await flush();
    expect(result).toBe('error');
    expect(captured.gpsStatus).toBe('error');
    expect(captured.location.cityId).toBe('ujjain');
  });

  test('persisted city is restored on mount, rebuilt from the bundled list', async () => {
    mockStore[LOCATION_KEY] = JSON.stringify({
      cityId: 'kochi',
      source: 'city',
      // Stale coords/labels from an older app version — must be rebuilt.
      latitude: 0,
      longitude: 0,
      elevation: 0,
      labelHi: 'x',
      labelEn: 'x',
    });
    await mountAndHydrate();
    expect(captured.location.cityId).toBe('kochi');
    expect(captured.location.labelEn).toBe('Kochi');
    expect(captured.location.latitude).toBeCloseTo(9.9312);
  });

  test('corrupt or unknown persisted location falls back to the default', async () => {
    mockStore[LOCATION_KEY] = JSON.stringify({ cityId: 'gone-city', source: 'city' });
    await mountAndHydrate();
    expect(captured.location.cityId).toBe('ujjain');
    mockStore[LOCATION_KEY] = 'not-json{';
    await mountAndHydrate();
    expect(captured.location.cityId).toBe('ujjain');
  });
});

const mumbaiFix = { coords: { latitude: 19.05, longitude: 72.9 } };

function delayFix() {
  let resolve!: (value: typeof mumbaiFix | null) => void;
  const pending = new Promise<typeof mumbaiFix | null>((done) => { resolve = done; });
  mockCurrent.mockReturnValueOnce(pending);
  return resolve;
}

async function openPicker(lang: Lang = 'en') {
  mockRequestPermissions.mockResolvedValue({ status: 'granted' });
  mockLastKnown.mockResolvedValue(null);
  const onClose = jest.fn();
  let reopen!: () => void;
  function Screen() {
    const [visible, setVisible] = React.useState(true);
    reopen = () => setVisible(true);
    return <LocationPickerModal visible={visible} onClose={() => { onClose(); setVisible(false); }} />;
  }
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <FontScaleProvider><ThemeProvider><GitaLanguageProvider initialLang={lang}><PanchangLocationProvider>
        <Probe /><Screen />
      </PanchangLocationProvider></GitaLanguageProvider></ThemeProvider></FontScaleProvider>
    );
  });
  mounted.push(tree);
  const tap = async (label: string) => {
    const button = tree.root.findAll((node) =>
      node.props.accessibilityLabel?.startsWith?.(label) && typeof node.props.onPress === 'function'
    )[0];
    expect(button).toBeDefined();
    expect(button.props.disabled).not.toBe(true);
    await act(async () => { void button.props.onPress(); });
  };
  const search = (query: string) => act(async () => {
    tree.root.findByType(TextInput).props.onChangeText(query);
  });
  return { tree, tap, search, onClose, reopen: () => act(async () => reopen()) };
}

test.each([
  ['Delhi', 'Delhi', 'delhi'],
  ['Kothimir', 'Kothimir', 'pin-504273'],
  ['416001', 'Pincode 416001', 'pin-416001'],
])('manual row %s owns the saved location after a late GPS fix and relaunch', async (query, label, id) => {
  const picker = await openPicker();
  const finish = delayFix();
  await picker.tap('Use my location');
  await picker.search(query);
  await picker.tap(label);
  await act(async () => finish(mumbaiFix));
  expect(captured.location.cityId).toBe(id);
  expect(JSON.parse(mockStore[LOCATION_KEY]).cityId).toBe(id);
  expect(picker.onClose).toHaveBeenCalledTimes(1);
  await act(async () => picker.tree.unmount());
  mounted.pop();
  __resetPanchangPrefsForTests();
  await mountAndHydrate();
  expect(captured.location.cityId).toBe(id);
});

test.each(['success', 'failure'])('reopened picker retains its new search when old GPS returns %s first', async (outcome) => {
  const picker = await openPicker();
  const old = delayFix();
  await picker.tap('Use my location');
  await act(async () => picker.tree.root.findByType(Modal).props.onRequestClose());
  await picker.reopen();
  const fresh = delayFix();
  await picker.tap('Use my location');
  await act(async () => old(outcome === 'success' ? mumbaiFix : null));
  expect(captured.gpsStatus).toBe('locating');
  expect(mockStore[LOCATION_KEY]).toBeUndefined();
  expect(picker.onClose).toHaveBeenCalledTimes(1);
  await picker.search('999999');
  await act(async () => fresh(mumbaiFix));
  expect(captured.gpsStatus).toBe('idle');
  expect(JSON.parse(mockStore[LOCATION_KEY]).cityId).toBe('pin-400074');
  expect(picker.onClose).toHaveBeenCalledTimes(2);
});

test('close button cancels an outstanding permission prompt', async () => {
  const picker = await openPicker();
  let deny!: (value: { status: string }) => void;
  mockRequestPermissions.mockReturnValueOnce(new Promise((resolve) => { deny = resolve; }));
  await picker.tap('Use my location');
  await picker.tap('Close');
  await act(async () => deny({ status: 'denied' }));
  expect(captured.gpsStatus).toBe('idle');
  expect(mockStore[LOCATION_KEY]).toBeUndefined();
  expect(picker.onClose).toHaveBeenCalledTimes(1);
});

describe.each(['en', 'hi', 'gu', 'kn'] as const)('%s picker controls', (lang) => {
  test.each(['M', 'L'])('GPS and close remain actionable at size %s', async (scale) => {
    mockStore['@vedansh/font-scale'] = scale;
    const picker = await openPicker(lang);
    const finish = delayFix();
    await picker.tap(contentByLang(lang, 'मेरा स्थान उपयोग करें', 'Use my location'));
    expect(captured.gpsStatus).toBe('locating');
    await picker.tap(contentByLang(lang, 'बंद करें', 'Close'));
    await act(async () => finish(mumbaiFix));
    expect(captured.gpsStatus).toBe('idle');
    expect(mockStore[LOCATION_KEY]).toBeUndefined();
    expect(picker.onClose).toHaveBeenCalledTimes(1);
  });
});

test('current GPS timeout leaves the picker open for a retry', async () => {
  const picker = await openPicker();
  const finish = delayFix();
  jest.useFakeTimers();
  try {
    await picker.tap('Use my location');
    await act(async () => jest.advanceTimersByTimeAsync(10000));
    expect(captured.gpsStatus).toBe('error');
    expect(mockStore[LOCATION_KEY]).toBeUndefined();
    expect(picker.onClose).not.toHaveBeenCalled();
    await act(async () => finish(mumbaiFix));
  } finally {
    jest.useRealTimers();
  }
});
