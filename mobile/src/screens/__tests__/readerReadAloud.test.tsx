/**
 * The cross-reader read-aloud contract.
 *
 * Mounts EVERY reader inside the REAL providers — which is also the net that proves
 * App.tsx is wired, since `useReadAloud` is a lenient hook whose default silently
 * renders no control. Every reader (Japam excepted — it is a counter, not a reader)
 * carries read-aloud, so a new reader must be added to the READERS table below or this
 * suite is how its missing control is caught. RULEBOOK §3.
 */

import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, View as mockView } from 'react-native';

// Native WebView is supplied by the installed app; keep the real docked player in this contract.
jest.mock('react-native-webview', () => ({ WebView: 'WebView' }));

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'Light', Medium: 'Medium' },
  impactAsync: jest.fn(() => Promise.resolve()),
}));

// Only PitruKathaScreen reaches for the root navigator (useNavigation); every other
// reader takes navigation via props. None of the providers use it, so a stub is safe.
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: () => undefined,
  useNavigation: () => ({ navigate: () => undefined, goBack: () => undefined }),
}));

jest.mock('react-native-view-shot', () => ({ captureRef: jest.fn(() => Promise.resolve(null)) }));
jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(false)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));
jest.mock('@/audio/audioSession', () => ({ ensureBackgroundAudioMode: jest.fn() }));
jest.mock('@/contexts/AudioPlayerContext', () => ({
  useAudioPlayerContext: () => ({ playTrack: jest.fn(), openNowPlaying: jest.fn() }),
}));

// A speech engine with a Hindi voice, capturing every utterance.
jest.mock('expo-speech', () => {
  const calls: { text: string; options: Record<string, unknown> }[] = [];
  return {
    __esModule: true,
    speak: jest.fn((text: string, options: Record<string, unknown>) => calls.push({ text, options })),
    stop: jest.fn(() => Promise.resolve()),
    pause: jest.fn(() => Promise.resolve()),
    resume: jest.fn(() => Promise.resolve()),
    isSpeakingAsync: jest.fn(() => Promise.resolve(false)),
    getAvailableVoicesAsync: jest.fn(() =>
      Promise.resolve([
        { identifier: 'hi-voice', name: 'Lekha', quality: 'Default', language: 'hi-IN' },
      ])
    ),
    maxSpeechInputLength: 4000,
    __calls: calls,
  };
});

import * as Speech from 'expo-speech';
import { AppState } from 'react-native';
import { activateKeepAwakeAsync, deactivateKeepAwake } from 'expo-keep-awake';
import { GitaLanguageProvider } from '@/data/gita/language';
import { ShareProvider } from '@/utils/shareVerse';
import { ReadAloudPrefsProvider } from '@/contexts/ReadAloudPrefsContext';
import { ReadAloudProvider } from '@/contexts/ReadAloudContext';
import { prepareForSpeech } from '@/readAloud/pronounce';
import { getChalisa } from '@/data/chalisaRegistry';
import { getGitaChapter } from '@/data/gita';
import { getGarudPuranChapter } from '@/data/garud-puran';
import { getKathaChapter } from '@/data/katha-vachan';
import KathaVachanReaderScreen from '../KathaVachanReaderScreen';
import GarudPuranReaderScreen from '../GarudPuranReaderScreen';
import { getGitaSaarChapter } from '@/data/gita-saar';
import { getAarti } from '@/data/aarti';
import { getAshtakam } from '@/data/ashtakam';
import { getKavacham } from '@/data/kavacham';
import { getStuti } from '@/data/stuti';
import { getSuktam } from '@/data/suktam';
import { getSanskar } from '@/data/sanskar';
import { getKathaContent } from '@/panchang/kathaContent';
import { getPitruLessons, getPitruKathas } from '@/data/pitru';
import { getDaanKathas } from '@/data/daan';
import { getBajrangBaanChapter } from '@/data/bajrang-baan';
import { getHanumanAshtakChapter } from '@/data/hanuman-ashtak';
import { getKrishnaStotramChapter } from '@/data/krishna-stotram';
import { getRamStutiChapter } from '@/data/ram-stuti';
import { getRamcharitmanasChapter } from '@/data/ramcharitmanas';
import { getShivaStrotamChapter } from '@/data/shiva-strotam';
import { getSundarkandChapter } from '@/data/sundarkand';
import { getGaneshStotramChapter } from '@/data/ganesh-stotram';
import { getDurgaStotramChapter } from '@/data/durga-stotram';
import { getSaraswatiStotramChapter } from '@/data/saraswati-stotram';
import { getVishnuSahasranamaChapter } from '@/data/vishnu-sahasranama';
import { loadValmikiRamayanChapter, type ValmikiRamayanChapter } from '@/data/valmiki-ramayan';
// The published master: the kāṇḍa itself is loaded asynchronously, and this
// table is built at module scope.
import valmikiBalaKanda from '@/data/valmiki-ramayan/chapter-01.json';
import ChalisaReaderScreen from '../ChalisaReaderScreen';
import GitaReaderScreen from '../GitaReaderScreen';
import GitaSaarReaderScreen from '../GitaSaarReaderScreen';
import AartiReaderScreen from '../AartiReaderScreen';
import AshtakamReaderScreen from '../AshtakamReaderScreen';
import KavachamReaderScreen from '../KavachamReaderScreen';
import StutiReaderScreen from '../StutiReaderScreen';
import SuktamReaderScreen from '../SuktamReaderScreen';
import SanskarReaderScreen from '../SanskarReaderScreen';
import VratKathaReaderScreen from '../VratKathaReaderScreen';
import PrathaReaderScreen from '../PrathaReaderScreen';
import { getPratha } from '@/data/pratha';
import PitruParichayReaderScreen from '../PitruParichayReaderScreen';
import BajrangBaanReaderScreen from '../BajrangBaanReaderScreen';
import HanumanAshtakReaderScreen from '../HanumanAshtakReaderScreen';
import KrishnaStotramReaderScreen from '../KrishnaStotramReaderScreen';
import RamStutiReaderScreen from '../RamStutiReaderScreen';
import RamcharitmanasReaderScreen from '../RamcharitmanasReaderScreen';
import ShivaStrotamReaderScreen from '../ShivaStrotamReaderScreen';
import SundarkandReaderScreen from '../SundarkandReaderScreen';
import GaneshStotramReaderScreen from '../GaneshStotramReaderScreen';
import DurgaStotramReaderScreen from '../DurgaStotramReaderScreen';
import SaraswatiStotramReaderScreen from '../SaraswatiStotramReaderScreen';
import VishnuSahasranamaReaderScreen from '../VishnuSahasranamaReaderScreen';
import ValmikiRamayanReaderScreen from '../ValmikiRamayanReaderScreen';
import DaanKathaScreen from '../DaanKathaScreen';
import PitruKathaScreen from '../PitruKathaScreen';
import { VOICE_PROBE_DELAY_MS } from '../_useReaderReadAloud';

const speechMock = Speech as unknown as {
  __calls: { text: string; options: Record<string, unknown> }[];
  speak: jest.Mock;
  getAvailableVoicesAsync: jest.Mock;
};

/** Only the three methods the readers call; typed loosely on purpose. */
const navigation = {
  goBack: () => undefined,
  navigate: () => undefined,
  replace: () => undefined,
} as never;

/**
 * Any reader screen. `never` props are assignable to every screen's real props, so
 * the table below needs no per-screen cast.
 */
type AnyReaderScreen = React.ComponentType<{ navigation: never; route: never }>;

type ReaderEntry = {
  name: string;
  Screen: AnyReaderScreen;
  routeName: string;
  params: Record<string, unknown>;
  /** First Devanagari line page 1 speaks, read from the real bundled content. */
  firstSpokenLine: string;
};

function screen(
  Screen: AnyReaderScreen,
  routeName: string,
  params: Record<string, unknown>
): Pick<ReaderEntry, 'Screen' | 'routeName' | 'params'> {
  return { Screen, routeName, params };
}

function readerElement({ Screen, routeName, params }: ReaderEntry) {
  return (
    <Screen navigation={navigation} route={{ key: 'r', name: routeName, params } as never} />
  );
}

/**
 * The first Devanagari line page 1 speaks, read from the real bundled content. A
 * stotram's chapter 1 opens on an intro page with no lines, which the controller
 * skips rather than stalls on — so the first *non-empty* line is what is heard.
 */
function firstLine(pages: readonly (readonly string[])[]): string {
  const page = pages.find((lines) => lines.some((l) => l.trim().length > 0));
  if (!page) throw new Error('fixture has no speakable line');
  return page.find((l) => l.trim().length > 0)!;
}

function chapter1<T>(get: (chapter: number) => T | null | undefined): T {
  const c = get(1);
  if (!c) throw new Error('chapter 1 must exist');
  return c;
}

const katha = getKathaContent('nirjala-ekadashi-katha');
if (!katha) throw new Error('fixture katha must exist');

/**
 * Every reader wired to read-aloud. `firstSpokenLine` comes from the bundled content,
 * not hardcoded. Japam is deliberately absent: it is a counter, not a reader.
 */
const READERS: readonly ReaderEntry[] = [
  {
    name: 'KathaVachanReaderScreen',
    ...screen(KathaVachanReaderScreen, 'KathaVachanReader', { chapter: 1 }),
    firstSpokenLine: getKathaChapter(1).stories[0].bodyHi[0],
  },
  { name: 'Garud Puran', ...screen(GarudPuranReaderScreen, 'GarudPuranReader', { chapter: 1 }), firstSpokenLine: getGarudPuranChapter(1).verses[0].bodyHi[0] },
  {
    name: 'ChalisaReaderScreen (hanuman-chalisa)',
    ...screen(ChalisaReaderScreen, 'ChalisaReader', {
      chalisaId: 'hanuman-chalisa',
      initialIndex: 0,
    }),
    firstSpokenLine: firstLine(getChalisa('hanuman-chalisa').verses.map((v) => v.lines)),
  },
  {
    name: 'GitaReaderScreen (chapter 1)',
    ...screen(GitaReaderScreen, 'GitaReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(getGitaChapter(1).verses.map((v) => v.sanskrit)),
  },
  {
    name: 'GitaSaarReaderScreen (theme 1)',
    ...screen(GitaSaarReaderScreen, 'GitaSaarReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(getGitaSaarChapter(1).verses.map((v) => v.sanskrit)),
  },
  {
    name: 'AartiReaderScreen (index 0)',
    ...screen(AartiReaderScreen, 'AartiReader', { aartiIndex: 0, initialIndex: 0 }),
    firstSpokenLine: firstLine(getAarti(0).verses.map((v) => v.lines)),
  },
  {
    name: 'AshtakamReaderScreen (lingashtakam)',
    ...screen(AshtakamReaderScreen, 'AshtakamReader', {
      ashtakamId: 'lingashtakam',
      initialIndex: 0,
    }),
    firstSpokenLine: firstLine(getAshtakam('lingashtakam').verses.map((v) => v.lines)),
  },
  {
    name: 'KavachamReaderScreen (rama-raksha-stotra)',
    ...screen(KavachamReaderScreen, 'KavachamReader', {
      kavachamId: 'rama-raksha-stotra',
      initialIndex: 0,
    }),
    firstSpokenLine: firstLine(getKavacham('rama-raksha-stotra').verses.map((v) => v.lines)),
  },
  {
    name: 'StutiReaderScreen (krishna-stuti)',
    ...screen(StutiReaderScreen, 'StutiReader', { stutiId: 'krishna-stuti', initialIndex: 0 }),
    firstSpokenLine: firstLine(getStuti('krishna-stuti').verses.map((v) => v.lines)),
  },
  {
    name: 'SuktamReaderScreen (devi-suktam)',
    ...screen(SuktamReaderScreen, 'SuktamReader', { suktamId: 'devi-suktam', initialIndex: 0 }),
    firstSpokenLine: firstLine(getSuktam('devi-suktam').verses.map((v) => v.lines)),
  },
  {
    name: 'SanskarReaderScreen (prabhati-shloka)',
    ...screen(SanskarReaderScreen, 'SanskarReader', {
      sanskarId: 'prabhati-shloka',
      initialIndex: 0,
    }),
    firstSpokenLine: firstLine(getSanskar('prabhati-shloka').verses.map((v) => v.lines)),
  },
  {
    // Prose: the katha body IS the text (adapter's `bodyHi` branch).
    name: 'VratKathaReaderScreen (nirjala-ekadashi-katha)',
    ...screen(VratKathaReaderScreen, 'VratKathaReader', { kathaId: 'nirjala-ekadashi-katha' }),
    firstSpokenLine: firstLine(katha.sections.map((s) => s.bodyHi)),
  },
  {
    // Prose, the katha branch again: a customs question opens on its practice paragraph.
    name: 'PrathaReaderScreen (K1)',
    ...screen(PrathaReaderScreen, 'PrathaReader', { prathaId: 'K1' }),
    firstSpokenLine: getPratha('K1')!.practiceHi,
  },
  {
    // Prose, same branch as the katha: a परिचय lesson's body IS the text.
    name: 'PitruParichayReaderScreen (first lesson)',
    ...screen(PitruParichayReaderScreen, 'PitruParichayReader', {}),
    firstSpokenLine: firstLine(getPitruLessons('parichay').map((l) => l.bodyHi)),
  },
  {
    name: 'BajrangBaanReaderScreen (chapter 1)',
    ...screen(BajrangBaanReaderScreen, 'BajrangBaanReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(chapter1(getBajrangBaanChapter).verses.map((v) => v.lines)),
  },
  {
    name: 'HanumanAshtakReaderScreen (chapter 1)',
    ...screen(HanumanAshtakReaderScreen, 'HanumanAshtakReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(chapter1(getHanumanAshtakChapter).verses.map((v) => v.sanskrit)),
  },
  {
    name: 'KrishnaStotramReaderScreen (chapter 1)',
    ...screen(KrishnaStotramReaderScreen, 'KrishnaStotramReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(chapter1(getKrishnaStotramChapter).verses.map((v) => v.sanskrit)),
  },
  {
    name: 'RamStutiReaderScreen (chapter 1)',
    ...screen(RamStutiReaderScreen, 'RamStutiReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(chapter1(getRamStutiChapter).verses.map((v) => v.sanskrit)),
  },
  {
    name: 'RamcharitmanasReaderScreen (chapter 1)',
    ...screen(RamcharitmanasReaderScreen, 'RamcharitmanasReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(chapter1(getRamcharitmanasChapter).verses.map((v) => v.lines)),
  },
  {
    name: 'ShivaStrotamReaderScreen (chapter 1)',
    ...screen(ShivaStrotamReaderScreen, 'ShivaStrotamReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(chapter1(getShivaStrotamChapter).verses.map((v) => v.sanskrit)),
  },
  {
    name: 'SundarkandReaderScreen (chapter 1)',
    ...screen(SundarkandReaderScreen, 'SundarkandReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(chapter1(getSundarkandChapter).verses.map((v) => v.lines)),
  },
  {
    name: 'GaneshStotramReaderScreen (chapter 1)',
    ...screen(GaneshStotramReaderScreen, 'GaneshStotramReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(chapter1(getGaneshStotramChapter).verses.map((v) => v.sanskrit)),
  },
  {
    name: 'DurgaStotramReaderScreen (chapter 1)',
    ...screen(DurgaStotramReaderScreen, 'DurgaStotramReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine(chapter1(getDurgaStotramChapter).verses.map((v) => v.sanskrit)),
  },
  {
    name: 'SaraswatiStotramReaderScreen (chapter 1)',
    ...screen(SaraswatiStotramReaderScreen, 'SaraswatiStotramReader', {
      chapter: 1,
      initialIndex: 0,
    }),
    firstSpokenLine: firstLine(chapter1(getSaraswatiStotramChapter).verses.map((v) => v.sanskrit)),
  },
  {
    name: 'VishnuSahasranamaReaderScreen (chapter 1)',
    ...screen(VishnuSahasranamaReaderScreen, 'VishnuSahasranamaReader', {
      chapter: 1,
      initialIndex: 0,
    }),
    firstSpokenLine: firstLine(chapter1(getVishnuSahasranamaChapter).verses.map((v) => v.sanskrit)),
  },
  {
    name: 'ValmikiRamayanReaderScreen (kāṇḍa 1)',
    ...screen(ValmikiRamayanReaderScreen, 'ValmikiRamayanReader', { chapter: 1, initialIndex: 0 }),
    firstSpokenLine: firstLine((valmikiBalaKanda as unknown as ValmikiRamayanChapter).verses.map((v) => v.lines)),
  },
];

let tree: TestRenderer.ReactTestRenderer | null = null;

async function mount(entry: ReaderEntry) {
  await act(async () => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang="hi">
        <ReadAloudPrefsProvider>
          <ReadAloudProvider>
            <ShareProvider>{readerElement(entry)}</ShareProvider>
          </ReadAloudProvider>
        </ReadAloudPrefsProvider>
      </GitaLanguageProvider>
    );
  });
  // Voice probe + prefs hydration.
  await act(async () => {
    await Promise.resolve();
  });
  return tree!;
}

/**
 * Matches on `accessibilityLabel` rather than component type: a `Pressable` renders
 * through several host/composite layers, so `findAllByType(Pressable)` misses it.
 * `.filter(has onPress)` keeps one node per control instead of every layer carrying
 * the inherited label. Same approach as JapamAlarmEditor.test.tsx's `byLabel`.
 */
function findByA11y(t: TestRenderer.ReactTestRenderer, label: string) {
  return t.root.findAll(
    (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function'
  );
}

// The kāṇḍa is loaded, not required. Loading it once up front puts the reader
// on its synchronous path (already in memory), which is the path under test here.
beforeAll(async () => {
  await loadValmikiRamayanChapter(1);
});

beforeEach(() => {
  speechMock.__calls.length = 0;
  speechMock.speak.mockClear();
});

afterEach(() => {
  if (tree) {
    act(() => tree!.unmount());
    tree = null;
  }
});

describe.each(READERS)('$name', (entry) => {
  const { firstSpokenLine } = entry;
  it('renders exactly one read-aloud control on the toggle row', async () => {
    const t = await mount(entry);
    // Exactly one: the control is a screen-level control on the language-toggle
    // row, NOT in the per-page `topActions` (one copy per verse page).
    expect(findByA11y(t, 'Read aloud')).toHaveLength(1);
  });

  it('speaks the first line of the current page when pressed', async () => {
    const t = await mount(entry);

    await act(async () => {
      findByA11y(t, 'Read aloud')[0].props.onPress();
      await Promise.resolve();
    });

    expect(speechMock.speak).toHaveBeenCalled();
    // The utterance is the line after the synthesizer normalisation (dandas → stops,
    // avagraha dropped), so compare against the same transform. A long katha
    // paragraph may be packed into several utterances; its leading run is always in
    // the first one.
    const expected = prepareForSpeech(firstSpokenLine, 'hi').slice(0, 40);
    expect(expected.length).toBeGreaterThan(0);
    expect(speechMock.__calls[0].text).toContain(expected);
  });

  it('flips to a pause affordance while speaking', async () => {
    const t = await mount(entry);

    await act(async () => {
      findByA11y(t, 'Read aloud')[0].props.onPress();
      await Promise.resolve();
    });

    expect(findByA11y(t, 'Pause reading aloud')).toHaveLength(1);
    expect(findByA11y(t, 'Read aloud')).toHaveLength(0);
  });

  it('returns to the idle affordance when paused', async () => {
    const t = await mount(entry);

    await act(async () => {
      findByA11y(t, 'Read aloud')[0].props.onPress();
      await Promise.resolve();
    });
    await act(async () => {
      findByA11y(t, 'Pause reading aloud')[0].props.onPress();
      await Promise.resolve();
    });

    expect(findByA11y(t, 'Read aloud')).toHaveLength(1);
  });

  it('keeps the page counter visible in the header', async () => {
    // The control lives on the toggle row, off the header, so the counter keeps its
    // space; if the counter is ever squeezed out again, this is the tripwire.
    const t = await mount(entry);
    const text = t.root
      .findAllByType(Text)
      .map((n) => n.props.children)
      .flat(Number.POSITIVE_INFINITY)
      .join(' ');
    // The counter renders as three children (`1`, ' / ', total), so match loosely.
    expect(text).toMatch(/1\s+\/\s+\d+/);
  });
});

/**
 * The two single-scroll teaching-katha readers (दान-कथा, पितृ-कथा). They are NOT in
 * the paged READERS table — they have no page counter and read as one continuous
 * scroll — but they carry the same read-aloud control over their story prose. Their
 * section shape is `paragraphs*`, mapped to the adapter's prose `body*` branch.
 */
const SCROLL_KATHAS: readonly { name: string; element: React.ReactElement; firstSpokenLine: string }[] = [
  {
    name: 'DaanKathaScreen (first teaching-katha)',
    element: (
      <DaanKathaScreen
        navigation={navigation}
        route={{ key: 'r', name: 'DaanKatha', params: { kathaId: getDaanKathas()[0].id } } as never}
      />
    ),
    firstSpokenLine: firstLine(getDaanKathas()[0].sections.map((s) => s.paragraphsHi)),
  },
  {
    name: 'PitruKathaScreen (first teaching-katha)',
    element: (
      <PitruKathaScreen
        navigation={navigation}
        route={{ key: 'r', name: 'PitruKatha', params: { kathaId: getPitruKathas()[0].id } } as never}
      />
    ),
    firstSpokenLine: firstLine(getPitruKathas()[0].sections.map((s) => s.paragraphsHi)),
  },
];

describe.each(SCROLL_KATHAS)('$name', ({ element, firstSpokenLine }) => {
  async function mountScroll() {
    await act(async () => {
      tree = TestRenderer.create(
        <GitaLanguageProvider initialLang="hi">
          <ReadAloudPrefsProvider>
            <ReadAloudProvider>
              <ShareProvider>{element}</ShareProvider>
            </ReadAloudProvider>
          </ReadAloudPrefsProvider>
        </GitaLanguageProvider>
      );
    });
    await act(async () => {
      await Promise.resolve();
    });
    return tree!;
  }

  it('renders exactly one read-aloud control', async () => {
    const t = await mountScroll();
    expect(findByA11y(t, 'Read aloud')).toHaveLength(1);
  });

  it('speaks the first story paragraph when pressed', async () => {
    const t = await mountScroll();
    await act(async () => {
      findByA11y(t, 'Read aloud')[0].props.onPress();
      await Promise.resolve();
    });
    expect(speechMock.speak).toHaveBeenCalled();
    const expected = prepareForSpeech(firstSpokenLine, 'hi').slice(0, 40);
    expect(expected.length).toBeGreaterThan(0);
    expect(speechMock.__calls[0].text).toContain(expected);
  });
});

describe('voice probe timing', () => {
  // The provider never probes at app start (ANR audit); opening a read-aloud
  // reader is what asks for it, once the screen's interactions settle.
  it('probes installed voices once a reader opens, after the transition delay', async () => {
    speechMock.getAvailableVoicesAsync.mockClear();
    jest.useFakeTimers();
    try {
      await mount(READERS[0]);
      act(() => jest.advanceTimersByTime(VOICE_PROBE_DELAY_MS - 1));
      expect(speechMock.getAvailableVoicesAsync).not.toHaveBeenCalled();
      await act(async () => {
        jest.advanceTimersByTime(1);
        await Promise.resolve();
      });
      expect(speechMock.getAvailableVoicesAsync).toHaveBeenCalledTimes(1);
    } finally {
      if (tree) {
        act(() => tree!.unmount());
        tree = null;
      }
      jest.useRealTimers();
    }
  });

  it('cancels the pending probe when the reader closes first', async () => {
    speechMock.getAvailableVoicesAsync.mockClear();
    jest.useFakeTimers();
    try {
      await mount(READERS[0]);
      act(() => tree!.unmount());
      tree = null;
      act(() => jest.advanceTimersByTime(VOICE_PROBE_DELAY_MS * 2));
      expect(speechMock.getAvailableVoicesAsync).not.toHaveBeenCalled();
    } finally {
      jest.useRealTimers();
    }
  });
});

// W2 — speech stops when the app leaves the foreground, so the display timeout
// used to end a recitation mid-text. The screen is held awake only while speech
// is actually playing, and every way speech can stop must release the hold.
describe('read-aloud keeps the screen awake only while speaking', () => {
  const activate = jest.mocked(activateKeepAwakeAsync);
  const deactivate = jest.mocked(deactivateKeepAwake);
  const TAG = 'read-aloud-hanuman-chalisa';
  const held = () =>
    activate.mock.calls.filter(([tag]) => tag === TAG).length -
    deactivate.mock.calls.filter(([tag]) => tag === TAG).length;
  const chalisa = READERS.find((r) => r.routeName === 'ChalisaReader')!;

  beforeEach(() => {
    activate.mockClear();
    deactivate.mockClear();
  });

  async function startSpeaking() {
    const t = await mount(chalisa);
    expect(held()).toBe(0);
    await act(async () => {
      findByA11y(t, 'Read aloud')[0].props.onPress();
      await Promise.resolve();
    });
    expect(held()).toBe(1);
    return t;
  }

  it('holds nothing until speech starts, then holds one tag', async () => {
    await startSpeaking();
    expect(activate).toHaveBeenCalledWith(TAG);
    expect(held()).toBe(1);
  });

  it('releases on pause and holds again on resume', async () => {
    const t = await startSpeaking();
    await act(async () => {
      findByA11y(t, 'Pause reading aloud')[0].props.onPress();
      await Promise.resolve();
    });
    expect(held()).toBe(0);
    await act(async () => {
      findByA11y(t, 'Read aloud')[0].props.onPress();
      await Promise.resolve();
    });
    expect(held()).toBe(1);
  });

  it('releases when the engine fails mid-text', async () => {
    await startSpeaking();
    const last = speechMock.__calls[speechMock.__calls.length - 1];
    await act(async () => {
      (last.options.onError as () => void)();
      await Promise.resolve();
    });
    expect(held()).toBe(0);
  });

  it('releases when the last page finishes', async () => {
    await startSpeaking();
    // Drain the chunk loop: every utterance finishes until the text runs out.
    for (let i = 0; i < 5000 && held() > 0; i += 1) {
      const last = speechMock.__calls[speechMock.__calls.length - 1];
      await act(async () => {
        (last.options.onDone as () => void)();
        await Promise.resolve();
      });
    }
    expect(held()).toBe(0);
  });

  it('releases when the app leaves the foreground', async () => {
    // The preset's AppState is a jest.fn registry: take only this mount's listeners.
    const add = AppState.addEventListener as unknown as jest.Mock;
    const before = add.mock.calls.length;
    await startSpeaking();
    expect(held()).toBe(1);
    const listeners = add.mock.calls
      .slice(before)
      .filter(([type]) => type === 'change')
      .map(([, listener]) => listener as (state: string) => void);
    expect(listeners.length).toBeGreaterThan(0);
    act(() => listeners.forEach((listener) => listener('background')));
    expect(held()).toBe(0);
  });

  it('releases when the reader closes while speaking', async () => {
    await startSpeaking();
    act(() => tree!.unmount());
    tree = null;
    expect(held()).toBe(0);
  });
});

describe('read-aloud is absent without a provider', () => {
  it('renders no control, so a reader suite mounted without the provider is unaffected', async () => {
    // The lenient hook's default reports available: false. This is what keeps every
    // reader's own smoke suite green without adding a provider to it.
    await act(async () => {
      tree = TestRenderer.create(
        <GitaLanguageProvider initialLang="hi">
          <ShareProvider>{readerElement(READERS[0])}</ShareProvider>
        </GitaLanguageProvider>
      );
    });

    expect(findByA11y(tree!, 'Read aloud')).toHaveLength(0);
    expect(speechMock.speak).not.toHaveBeenCalled();
  });
});
