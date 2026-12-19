import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text, View as mockView } from 'react-native';
import ResumeReadingSheet from '@/components/ResumeReadingSheet';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { ReadingProgressProvider } from '@/contexts/ReadingProgressContext';
import LibraryCard from '@/components/LibraryCard';
import GitaChapterCard from '@/components/GitaChapterCard';
import GranthProgressScope from '@/components/GranthProgressScope';
import ProgressResetDialog from '@/components/ProgressResetDialog';
import { useResumeSheetCoverage } from '@/components/useResumeSheetCoverage';
import { gitaChaptersManifest } from '@/data/gita';
import { library, type LibraryEntry } from '@/data/texts';
import { __resetReadCoverageStore } from '@/utils/readCoverageStore';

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

const gita = library.find((e) => e.id === 'bhagavad-gita') as LibraryEntry;
const chalisa = library.find((e) => e.id === 'hanuman-chalisa') as LibraryEntry;
const COVERAGE_KEY = '@vedansh/read-coverage';

/** Gita ch 1 complete (47), ch 3 read to 3.23 but the position back at 3.5 after a Start Over. */
function seedGita() {
  mockStore[COVERAGE_KEY] = JSON.stringify({
    v: 1,
    read: { 'bhagavad-gita::1': [[0, 46]], 'bhagavad-gita::3': [[0, 22]] },
    paath: { 'hanuman-chalisa': 2 },
    paathAt: {},
  });
  mockStore['@vedansh/reading-progress'] = JSON.stringify({
    'bhagavad-gita::1': { sourceId: 'bhagavad-gita', chapter: 1, verseIndex: 46, updatedAt: 1 },
    'bhagavad-gita::3': { sourceId: 'bhagavad-gita', chapter: 3, verseIndex: 4, updatedAt: 2 },
  });
}

function textOf(tree: TestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map((n) => n.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');
}

// Every tree is unmounted after its test: the reset undo holds a 6 s timer that
// must not fire after Jest tears the environment down.
const mounted: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => {
  act(() => {
    mounted.splice(0).forEach((t) => t.unmount());
  });
});

async function render(el: React.ReactElement, lang: Lang = 'hi') {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang={lang}>
        <ReadingProgressProvider>{el}</ReadingProgressProvider>
      </GitaLanguageProvider>
    );
  });
  await act(async () => {
    for (let i = 0; i < 8; i++) await Promise.resolve();
  });
  mounted.push(tree);
  return tree;
}

beforeEach(() => {
  mockStore = {};
  __resetReadCoverageStore();
  jest.clearAllMocks();
});

describe('LibraryCard read coverage', () => {
  test('a chaptered text shows a bar with percent read and where you stopped', async () => {
    seedGita();
    const tree = await render(<LibraryCard entry={gita} onPress={() => undefined} />);
    expect(tree.root.findAllByProps({ testID: 'library-card-progress' }).length).toBeGreaterThan(0);
    expect(textOf(tree)).toContain('9% · 3.5'); // floor(70 / 701 · 100)
  });

  test('a short text shows its पाठ count instead of a bar', async () => {
    seedGita();
    const tree = await render(<LibraryCard entry={chalisa} onPress={() => undefined} />);
    expect(textOf(tree)).toContain('2 पाठ');
  });

  test.each([
    ['gu', '40 ચોપાઈ', 'અર્થ સાથે', 'પાઠ'],
    ['kn', '40 ಚೌಪಾಯಿಗಳು', 'ಅರ್ಥ ಸಹಿತ', 'ಪಠಣಗಳು'],
    ['mr', '40 चौपाया', 'अर्थासह', 'पाठ'],
    ['te', '40 చౌపాయిలు', 'అర్థాలతో', 'పారాయణాలు'],
  ] as const)('%s localizes the catalogue description and completed reading count', async (lang, verses, meaning, readings) => {
    seedGita();
    const tree = await render(<LibraryCard entry={chalisa} onPress={() => undefined} />, lang);
    const text = textOf(tree);
    expect(text).toContain(verses);
    expect(text).toContain(meaning);
    expect(text).toContain('2 ' + readings);
    expect(text).not.toContain('अर्थ सहित');
    const card = tree.root.findByType(LibraryCard).findAll(n => !!n.props.accessibilityValue)[0];
    expect(card.props.accessibilityValue.text).toContain('2 ' + readings);
  });

  test('an unread text renders exactly as before', async () => {
    const tree = await render(<LibraryCard entry={gita} onPress={() => undefined} />);
    expect(tree.root.findAllByProps({ testID: 'library-card-progress' })).toHaveLength(0);
  });

  test('long-press asks to reset; confirming clears the marks and offers an inline undo', async () => {
    seedGita();
    const tree = await render(<LibraryCard entry={gita} onPress={() => undefined} />, 'en');
    const card = tree.root.find((n) => n.props.accessibilityLabel?.startsWith('Bhagavad') && n.props.onLongPress);
    await act(async () => card.props.onLongPress());
    const dialog = tree.root.findByType(ProgressResetDialog);
    expect(dialog.props.visible).toBe(true);
    expect(dialog.props.readCount).toBe(70);
    await act(async () => dialog.props.onConfirm());
    expect(textOf(tree)).toContain('Progress reset');
    expect(JSON.parse(mockStore[COVERAGE_KEY]).read['bhagavad-gita::3']).toBeUndefined();
    // The पाठ count of another text is untouched; the undo restores both chapters.
    expect(JSON.parse(mockStore[COVERAGE_KEY]).paath['hanuman-chalisa']).toBe(2);
    const undo = tree.root.findByProps({ testID: 'progress-reset-undo' });
    await act(async () => undo.props.onPress());
    expect(JSON.parse(mockStore[COVERAGE_KEY]).read['bhagavad-gita::3']).toEqual([[0, 22]]);
    expect(textOf(tree)).toContain('9% · 3.5');
  });
});

describe('chapter cards inside GranthProgressScope', () => {
  async function renderList() {
    return render(
      <GranthProgressScope sourceId="bhagavad-gita">
        {gitaChaptersManifest.slice(0, 4).map((chapter) => (
          <GitaChapterCard key={chapter.chapter} chapter={chapter} onPress={() => undefined} />
        ))}
      </GranthProgressScope>
    );
  }

  test('show ✓ for a finished chapter, read count + saved verse for a partial one, and a summary', async () => {
    seedGita();
    const tree = await renderList();
    expect(tree.root.findAllByProps({ testID: 'chapter-complete' }).length).toBeGreaterThan(0);
    const text = textOf(tree);
    expect(text).toContain('23 / 43 श्लोक · अंतिम 5');
    expect(text).toContain('70 / 701 पठित · 1 / 18 पूर्ण');
    // Untouched chapter keeps today's subtitle.
    expect(text).toContain('42 श्लोक');
  });

  test('outside a scope the card is unchanged even when the chapter has been read', async () => {
    seedGita();
    const tree = await render(<GitaChapterCard chapter={gitaChaptersManifest[2]} onPress={() => undefined} />);
    expect(textOf(tree)).toContain('43 श्लोक');
    expect(textOf(tree)).not.toContain('23 / 43');
  });

  test.each([
    ['gu', 'પૂર્ણ પાઠ', 'પૂર્ણ પાઠ', 'પ્રગતિ રીસેટ કરો', '43માંથી 23 વાંચ્યા', '1 નિશાની'],
    ['kn', 'ಪೂರ್ಣ ಪಠಣ', 'ಪೂರ್ಣ ಪಠಣಗಳು', 'ಪ್ರಗತಿಯನ್ನು ಮರುಹೊಂದಿಸಿ', '43ರಲ್ಲಿ 23 ಓದಲಾಗಿದೆ', '1 ಗುರುತು'],
    ['mr', 'पूर्ण पाठ', 'पूर्ण पाठ', 'प्रगती रीसेट करा', '43 पैकी 23 वाचले', '1 खूण'],
    ['te', 'పూర్తి పారాయణం', 'పూర్తి పారాయణాలు', 'పురోగతిని రీసెట్ చేయండి', '43లో 23 చదివారు', '1 గుర్తు'],
  ] as const)('%s announces progress, full readings and the action to clear marks', async (lang, one, two, reset, position, mark) => {
    seedGita();
    const store = JSON.parse(mockStore[COVERAGE_KEY]);
    store.paath[gita.id] = 1;
    mockStore[COVERAGE_KEY] = JSON.stringify(store);
    const tree = await render(<>
      <GranthProgressScope sourceId={gita.id}>
        <GitaChapterCard chapter={gitaChaptersManifest[2]} onPress={jest.fn()} />
      </GranthProgressScope>
      <GranthProgressScope sourceId={chalisa.id}>{null}</GranthProgressScope>
    </>, lang);
    const summaries = tree.root.findAllByProps({ testID: 'granth-progress-summary' });
    for (const [n, word] of [[1, one], [2, two]] as const) {
      expect(textOf(tree)).toContain(n + ' ' + word);
      expect(summaries.some(view => view.props.accessibilityLabel.includes(n + ' ' + word))).toBe(true);
    }
    const card = tree.root.findAll(n => n.props.accessibilityValue?.text === position)[0];
    expect(card.props.accessibilityActions[0].label).toBe(reset);
    const dialog = await render(<ProgressResetDialog visible targetLabel="3" readCount={1}
      onConfirm={jest.fn()} onCancel={jest.fn()} />, lang);
    expect(textOf(dialog)).toContain(mark);
    expect(dialog.root.findByProps({ testID: 'progress-reset-confirm' }).props.accessibilityLabel).toBe(reset);
  });

  test('long-press resets just that chapter', async () => {
    seedGita();
    const tree = await renderList();
    const ch3 = tree.root.find((n) => n.props.accessibilityLabel?.startsWith('अध्याय 3') && n.props.onLongPress);
    await act(async () => ch3.props.onLongPress());
    const dialog = tree.root.findByType(ProgressResetDialog);
    expect(dialog.props.readCount).toBe(23);
    await act(async () => dialog.props.onConfirm());
    const read = JSON.parse(mockStore[COVERAGE_KEY]).read;
    expect(read['bhagavad-gita::3']).toBeUndefined();
    expect(read['bhagavad-gita::1']).toEqual([[0, 46]]);
  });
});

describe('resume sheet coverage', () => {
  let out!: ReturnType<typeof useResumeSheetCoverage>;
  const navigate = jest.fn();
  const close = jest.fn();
  function Probe() {
    out = useResumeSheetCoverage(
      gita,
      { sourceId: 'bhagavad-gita', chapter: 3, verseIndex: 4, updatedAt: 2 },
      { navigate } as unknown as Parameters<typeof useResumeSheetCoverage>[2],
      close
    );
    return null;
  }


  const regional = [
    ['gu', 'જ્યાં અટક્યા હતા ત્યાંથી આગળ વાંચશો?', 'અધ્યાય 3 · શ્લોક', 'કુલ 9%', 'વાંચેલા', 'ફરીથી વાંચો', 'પાઠ'],
    ['kn', 'ನಿಲ್ಲಿಸಿದಲ್ಲಿಂದ ಓದು ಮುಂದುವರಿಸುವಿರಾ?', 'ಅಧ್ಯಾಯ 3 · ಶ್ಲೋಕ', 'ಒಟ್ಟು 9%', 'ಓದಿದ', 'ಮತ್ತೆ ಓದಿ', 'ಪಠಣಗಳು'],
    ['mr', 'जिथे थांबलात तिथून पुढे वाचायचे?', 'अध्याय 3 · श्लोक', 'एकूण 9%', 'वाचलेल्या', 'पुन्हा वाचा', 'पाठ'],
    ['te', 'ఆపిన చోటు నుంచి చదవడం కొనసాగించాలా?', 'అధ్యాయం 3 · శ్లోకం', 'మొత్తం 9%', 'చదివిన', 'మళ్లీ చదవండి', 'పారాయణాలు'],
  ] as const;

  test.each(regional)('%s shows the saved and next positions with the correct progress', async (lang, prompt, label, total, marks) => {
    seedGita();
    await render(<Probe />, lang);
    const tree = await render(<ResumeReadingSheet visible titleHi={gita.nameHi} titleEn={gita.nameEn}
      locationHi="अध्याय 3 · श्लोक 5" locationEn="Chapter 3 · Verse 5"
      onDismiss={close} onResume={jest.fn()} onStartOver={jest.fn()} {...out} />, lang);
    const text = textOf(tree);
    for (const word of [prompt, label + ' 5', label + ' 24', '23 / 43', total, marks]) expect(text).toContain(word);
    expect(text).not.toMatch(/अगला अपठित|जहाँ छोड़ा था|इस भाग में|पठित चिह्न|सभी अध्याय/);
    act(() => tree.root.findByProps({ testID: 'resume-next-unread' }).props.onPress());
    expect(navigate).toHaveBeenCalledWith('GitaReader', expect.objectContaining({ chapter: 3, initialIndex: 23 }));
  });

  test.each(regional)('%s retains full reading counts and a separate return to the saved place', async (lang, _prompt, _label, _total, _marks, again, readings) => {
    seedGita();
    const onResume = jest.fn(), onReadAgain = jest.fn();
    function Finished() {
      const props = useResumeSheetCoverage(chalisa,
        { sourceId: chalisa.id, verseIndex: 42, updatedAt: 2 },
        { navigate } as unknown as Parameters<typeof useResumeSheetCoverage>[2], close);
      return <ResumeReadingSheet visible titleHi={chalisa.nameHi} titleEn={chalisa.nameEn}
        locationHi="पद 43" locationEn="Verse 43" onDismiss={close} onResume={onResume}
        onStartOver={jest.fn()} {...props} onReadAgain={onReadAgain} />;
    }
    const tree = await render(<Finished />, lang);
    expect(textOf(tree)).toContain(again);
    expect(textOf(tree)).toContain('2 ' + readings);
    expect(textOf(tree)).not.toMatch(/फिर आरंभ से पढ़ें|अंतिम पठित स्थान खोलें/);
    act(() => tree.root.findByProps({ testID: 'resume-last-read' }).props.onPress());
    expect(onResume).toHaveBeenCalledTimes(1);
    expect(onReadAgain).not.toHaveBeenCalled();
  });

  test('reports chapter + overall coverage and jumps to the first unread verse', async () => {
    seedGita();
    await render(<Probe />);
    expect(out.coverage?.en).toBe('23 / 43 read here · 9% overall');
    expect(out.coverage?.hi).toBe('इस भाग में 23 / 43 पठित · कुल 9%');
    expect(out.nextUnreadHi).toBe('अध्याय 3 · श्लोक 24');
    expect(out.onAllChapters).toBeDefined();
    await act(async () => out.onNextUnread!());
    expect(close).toHaveBeenCalled();
    expect(navigate).toHaveBeenCalledWith('GitaReader', expect.objectContaining({ chapter: 3, initialIndex: 23 }));
  });

  test('with nothing read yet it adds only the chapters link', async () => {
    await render(<Probe />);
    expect(out.coverage).toBeUndefined();
    expect(out.onNextUnread).toBeUndefined();
    expect(out.onAllChapters).toBeDefined();
  });
});
