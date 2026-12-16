/**
 * W1 — a reading position survives every door.
 *
 * Home's featured tiles pushed the reader at chapter 1 / page 1, whose mount
 * effect then saved that page as the book's latest place. These tests keep the
 * real ReadingProgressProvider in the loop: with a place saved deep in a text,
 * tapping a door must offer the resume sheet, navigate nowhere by itself, and
 * write nothing.
 */
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Pressable as mockPressable, Text, View as mockView } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import FeaturedReadings from '@/components/home/FeaturedReadings';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import { isFinishedPosition } from '@/components/useResumeSheetCoverage';
import { useLibraryEntryNavigation } from '@/components/useLibraryEntryNavigation';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import { GitaLanguageProvider } from '@/data/gita/language';
import { gitaChaptersManifest } from '@/data/gita';
import { getCoverageShape } from '@/data/readCoverage';
import { library, type LibraryEntry } from '@/data/texts';
import { __resetReadCoverageStore } from '@/utils/readCoverageStore';

const PROGRESS_KEY = '@vedansh/reading-progress';
let mockStore: Record<string, string> = {};
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: jest.fn((k: string) => Promise.resolve(mockStore[k] ?? null)),
  setItem: jest.fn((k: string, v: string) => {
    mockStore[k] = v;
    return Promise.resolve();
  }),
  getAllKeys: jest.fn(() => Promise.resolve(Object.keys(mockStore))),
  removeItem: jest.fn((k: string) => {
    delete mockStore[k];
    return Promise.resolve();
  }),
}));
jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));
jest.mock('@/components/CategoryCard', () => ({
  __esModule: true,
  default: (props: { testID: string; onPress: () => void }) =>
    mockReact.createElement(mockPressable, { testID: props.testID, onPress: props.onPress }),
}));
jest.mock('@/contexts/NewContentContext', () => ({
  useNewContent: () => ({ isNew: () => false, hasNewInCategory: () => false, markSeen: jest.fn() }),
}));
jest.mock('@/contexts/TilePressContext', () => ({
  useTilePress: () => ({
    beginTilePress: jest.fn(),
    finishTilePress: jest.fn(),
    activateTile: (action: () => void) => action(),
  }),
}));

const entryOf = (id: string) => library.find((e) => e.id === id) as LibraryEntry;
const lastOf = (id: string) => {
  const shape = getCoverageShape(id)!;
  return shape[shape.length - 1];
};

let tree: TestRenderer.ReactTestRenderer | null = null;
beforeEach(() => {
  mockStore = {};
  __resetReadCoverageStore();
  jest.clearAllMocks();
});
afterEach(() => {
  act(() => tree?.unmount());
  tree = null;
});

async function mount(node: React.ReactElement) {
  await act(async () => {
    tree = TestRenderer.create(
      <GitaLanguageProvider>
        <ReadingProgressProvider>{node}</ReadingProgressProvider>
      </GitaLanguageProvider>
    );
  });
  // Let the provider hydrate from the seeded store.
  await act(async () => {});
  return tree!;
}

function progressWrites() {
  return (AsyncStorage.setItem as jest.Mock).mock.calls.filter(([k]) => k === PROGRESS_KEY);
}

function textOf(t: TestRenderer.ReactTestRenderer): string {
  return t.root
    .findAllByType(Text)
    .map((n) => n.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');
}

describe('Home featured tiles keep the saved place', () => {
  const cases = [
    {
      tile: 'valmiki-ramayan',
      saved: { 'valmiki-ramayan::5': { sourceId: 'valmiki-ramayan', chapter: 5, verseIndex: 40, updatedAt: 5 } },
      resume: [
        ['ValmikiRamayanChapters'],
        ['ValmikiRamayanReader', { chapter: 5, initialIndex: 40 }],
      ],
    },
    {
      tile: 'sundarkand',
      saved: { 'sundarkand::7': { sourceId: 'sundarkand', chapter: 7, verseIndex: 3, updatedAt: 5 } },
      resume: [['SundarkandChapters'], ['SundarkandReader', { chapter: 7, initialIndex: 3 }]],
    },
    {
      tile: 'hanuman-chalisa',
      saved: { 'hanuman-chalisa': { sourceId: 'hanuman-chalisa', verseIndex: 12, updatedAt: 5 } },
      resume: [['ChalisaReader', { chalisaId: 'hanuman-chalisa', initialIndex: 12 }]],
    },
  ];

  it.each(cases)('$tile: a saved place opens the resume sheet, not page 1', async ({ tile, saved, resume }) => {
    mockStore[PROGRESS_KEY] = JSON.stringify(saved);
    const navigate = jest.fn();
    const t = await mount(<FeaturedReadings navigation={{ navigate } as never} width={360} largeText={false} launcherHeight={72} />);

    act(() => t.root.findByProps({ testID: `home-featured-${tile}` }).props.onPress());

    expect(navigate).not.toHaveBeenCalled();
    const sheet = t.root.findByType(ResumeReadingSheet);
    act(() => sheet.props.onResume());
    expect(navigate.mock.calls).toEqual(resume);
    expect(t.root.findAllByType(ResumeReadingSheet)).toHaveLength(0);
    // The door itself never writes: only a page turn in the reader may.
    expect(progressWrites()).toHaveLength(0);
    expect(JSON.parse(mockStore[PROGRESS_KEY])).toEqual(saved);
  });

  it.each([
    ['valmiki-ramayan', 'ValmikiRamayanChapters'],
    ['sundarkand', 'SundarkandChapters'],
  ])('%s with nothing saved opens its chapter listing, like the Gita tile', async (tile, route) => {
    const navigate = jest.fn();
    const t = await mount(<FeaturedReadings navigation={{ navigate } as never} width={360} largeText={false} launcherHeight={72} />);
    act(() => t.root.findByProps({ testID: `home-featured-${tile}` }).props.onPress());
    expect(navigate.mock.calls).toEqual([[route]]);
    expect(progressWrites()).toHaveLength(0);
  });

  it('a chaptered text whose latest place is the top of a later chapter never opens chapter 1', async () => {
    mockStore[PROGRESS_KEY] = JSON.stringify({
      'sundarkand::9': { sourceId: 'sundarkand', chapter: 9, verseIndex: 0, updatedAt: 9 },
    });
    const navigate = jest.fn();
    const t = await mount(<FeaturedReadings navigation={{ navigate } as never} width={360} largeText={false} launcherHeight={72} />);
    act(() => t.root.findByProps({ testID: 'home-featured-sundarkand' }).props.onPress());
    expect(navigate.mock.calls).toEqual([['SundarkandChapters']]);
  });

  it('Hanuman Chalisa with nothing saved still opens the reader at the start', async () => {
    const navigate = jest.fn();
    const t = await mount(<FeaturedReadings navigation={{ navigate } as never} width={360} largeText={false} launcherHeight={72} />);
    act(() => t.root.findByProps({ testID: 'home-featured-hanuman-chalisa' }).props.onPress());
    expect(navigate.mock.calls).toEqual([['ChalisaReader', { initialIndex: 0, chalisaId: 'hanuman-chalisa' }]]);
  });
});

describe('a finished text leads with reading again', () => {
  it('isFinishedPosition is true only on the last page of the last subsection', () => {
    const chalisaLast = lastOf('hanuman-chalisa').verseCount - 1;
    expect(isFinishedPosition({ sourceId: 'hanuman-chalisa', verseIndex: chalisaLast, updatedAt: 1 })).toBe(true);
    expect(isFinishedPosition({ sourceId: 'hanuman-chalisa', verseIndex: chalisaLast - 1, updatedAt: 1 })).toBe(false);
    const gitaLast = gitaChaptersManifest[gitaChaptersManifest.length - 1];
    expect(
      isFinishedPosition({ sourceId: 'bhagavad-gita', chapter: gitaLast.chapter, verseIndex: gitaLast.verseCount - 1, updatedAt: 1 })
    ).toBe(true);
    // The end of a middle chapter is a place to resume from, not the end of the text.
    const ch3 = gitaChaptersManifest[2];
    expect(
      isFinishedPosition({ sourceId: 'bhagavad-gita', chapter: 3, verseIndex: ch3.verseCount - 1, updatedAt: 1 })
    ).toBe(false);
    expect(isFinishedPosition({ sourceId: 'no-such-text', verseIndex: 99, updatedAt: 1 })).toBe(false);
  });

  const DoorButton = mockPressable;
  function Door({ entry, navigate }: { entry: LibraryEntry; navigate: jest.Mock }) {
    const { openEntry, resumeSheet } = useLibraryEntryNavigation({ navigate } as never);
    return (
      <>
        <DoorButton testID="door" onPress={() => openEntry(entry)} />
        {resumeSheet}
      </>
    );
  }

  it('a finished chalisa: the primary action reopens page 1 and nothing is cleared', async () => {
    const last = lastOf('hanuman-chalisa').verseCount - 1;
    const saved = { 'hanuman-chalisa': { sourceId: 'hanuman-chalisa', verseIndex: last, updatedAt: 5 } };
    mockStore[PROGRESS_KEY] = JSON.stringify(saved);
    const navigate = jest.fn();
    const t = await mount(<Door entry={entryOf('hanuman-chalisa')} navigate={navigate} />);
    act(() => t.root.findByProps({ testID: 'door' }).props.onPress());

    expect(textOf(t)).toContain('Read again');
    expect(textOf(t)).not.toContain('जारी रखें · Resume');
    // Flows that dismiss a stale sheet tap this id; it must stay the "from the start" action.
    act(() => t.root.findByProps({ testID: 'resume-start-over' }).props.onPress());
    expect(navigate.mock.calls).toEqual([['ChalisaReader', { initialIndex: 0, chalisaId: 'hanuman-chalisa' }]]);
    // Routine and sankalp completion derive from the stored entry: the door must not clear it.
    expect(progressWrites()).toHaveLength(0);
    expect(JSON.parse(mockStore[PROGRESS_KEY])).toEqual(saved);
  });

  it('a finished chalisa can still reopen its last read place', async () => {
    const last = lastOf('hanuman-chalisa').verseCount - 1;
    mockStore[PROGRESS_KEY] = JSON.stringify({
      'hanuman-chalisa': { sourceId: 'hanuman-chalisa', verseIndex: last, updatedAt: 5 },
    });
    const navigate = jest.fn();
    const t = await mount(<Door entry={entryOf('hanuman-chalisa')} navigate={navigate} />);
    act(() => t.root.findByProps({ testID: 'door' }).props.onPress());
    act(() => t.root.findByProps({ testID: 'resume-last-read' }).props.onPress());
    expect(navigate.mock.calls).toEqual([['ChalisaReader', { initialIndex: last, chalisaId: 'hanuman-chalisa' }]]);
  });

  it('a finished Gita starts again at chapter 1 and keeps every chapter entry', async () => {
    const lastChapter = gitaChaptersManifest[gitaChaptersManifest.length - 1];
    const saved = {
      'bhagavad-gita::3': { sourceId: 'bhagavad-gita', chapter: 3, verseIndex: 4, updatedAt: 2 },
      [`bhagavad-gita::${lastChapter.chapter}`]: {
        sourceId: 'bhagavad-gita',
        chapter: lastChapter.chapter,
        verseIndex: lastChapter.verseCount - 1,
        updatedAt: 9,
      },
    };
    mockStore[PROGRESS_KEY] = JSON.stringify(saved);
    const navigate = jest.fn();
    const t = await mount(<Door entry={entryOf('bhagavad-gita')} navigate={navigate} />);
    act(() => t.root.findByProps({ testID: 'door' }).props.onPress());
    act(() => t.root.findByProps({ testID: 'resume-start-over' }).props.onPress());
    expect(navigate.mock.calls).toEqual([['GitaChapters'], ['GitaReader', { chapter: 1, initialIndex: 0 }]]);
    expect(progressWrites()).toHaveLength(0);
    expect(JSON.parse(mockStore[PROGRESS_KEY])).toEqual(saved);
  });

  it('mid-text the sheet is unchanged: Resume leads and Start Over clears the place', async () => {
    mockStore[PROGRESS_KEY] = JSON.stringify({
      'hanuman-chalisa': { sourceId: 'hanuman-chalisa', verseIndex: 5, updatedAt: 5 },
    });
    const navigate = jest.fn();
    const t = await mount(<Door entry={entryOf('hanuman-chalisa')} navigate={navigate} />);
    act(() => t.root.findByProps({ testID: 'door' }).props.onPress());
    expect(textOf(t)).toContain('जारी रखें · Resume');
    expect(t.root.findAllByProps({ testID: 'resume-last-read' })).toHaveLength(0);
    act(() => t.root.findByProps({ testID: 'resume-start-over' }).props.onPress());
    expect(navigate.mock.calls).toEqual([['ChalisaReader', { initialIndex: 0, chalisaId: 'hanuman-chalisa' }]]);
    expect(JSON.parse(mockStore[PROGRESS_KEY])).toEqual({});
  });
});

it.each([true, false])('library taps wait for storage, then respect focus (%s)', async focused => {
  let complete!: (raw: string) => void;
  const loading = new Promise<string>(resolve => { complete = resolve; });
  const read = jest.spyOn(AsyncStorage, 'getItem');
  const original = read.getMockImplementation();
  read.mockImplementation(key => key === PROGRESS_KEY ? loading : Promise.resolve(null));
  const navigate = jest.fn();
  const Button = mockPressable;
  function Probe() {
    const { openEntry, resumeSheet } = useLibraryEntryNavigation({ navigate, isFocused: () => focused });
    return <><Button testID="late" onPress={() => openEntry(entryOf('hanuman-chalisa'))} />{resumeSheet}</>;
  }
  try {
    const t = await mount(<Probe />);
    act(() => t.root.findByProps({ testID: 'late' }).props.onPress());
    expect(navigate).not.toHaveBeenCalled();
    await act(async () => complete(JSON.stringify({
      'hanuman-chalisa': {sourceId:'hanuman-chalisa', verseIndex:12, updatedAt:5},
    })));
    expect(t.root.findAllByType(ResumeReadingSheet)).toHaveLength(focused ? 1 : 0);
    expect(navigate).not.toHaveBeenCalled();
    expect(progressWrites()).toHaveLength(0);
  } finally {
    if (original) read.mockImplementation(original);
  }
});
