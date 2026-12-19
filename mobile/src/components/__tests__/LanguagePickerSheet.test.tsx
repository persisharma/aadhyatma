import React from 'react';
import * as Native from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ThemeProvider } from '@/theme/ThemeContext';
import LanguagePickerSheet from '../LanguagePickerSheet';

const mockGetItem = jest.fn((_key: string) => Promise.resolve<string | null>(null));
const mockSetItem = jest.fn((_key: string, _value: string) => Promise.resolve());
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: (key: string) => mockGetItem(key),
  setItem: (key: string, value: string) => mockSetItem(key, value),
}));

const { GitaLanguageProvider } =
  jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');

async function renderSheet(onClose: () => void) {
  let tree: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <ThemeProvider>
        <GitaLanguageProvider initialLang="hi">
          <LanguagePickerSheet visible onClose={onClose} />
        </GitaLanguageProvider>
      </ThemeProvider>,
    );
  });
  return tree!;
}

function radio(tree: TestRenderer.ReactTestRenderer, label: string) {
  return tree.root.findAll(
    (n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function',
  )[0];
}

describe('LanguagePickerSheet', () => {
  beforeEach(() => {
    mockGetItem.mockReset().mockResolvedValue(null);
    mockSetItem.mockReset().mockResolvedValue(undefined);
  });

  test('offers all six reading languages as radios', async () => {
    const tree = await renderSheet(() => {});
    for (const l of ['Hindi', 'English', 'Gujarati', 'Kannada', 'Marathi', 'Telugu']) {
      expect(radio(tree, l)).toBeDefined();
      expect(radio(tree, l).props.accessibilityRole).toBe('radio');
    }
  });

  test.each([320, 390])('allows enlarged language names to occupy a full row at %i points', async width => {
    const dimensions = jest.spyOn(Native, 'useWindowDimensions').mockReturnValue({ width, height: 844, fontScale: 2.8, scale: 3 });
    const close = jest.fn();
    const tree = await renderSheet(close);
    try {
      for (const label of ['Hindi', 'English', 'Gujarati', 'Kannada', 'Marathi', 'Telugu']) {
        const option = radio(tree, label);
        const style = Native.StyleSheet.flatten(option.props.style);
        expect(style.flexBasis).toBeGreaterThan(width / 2);
        expect(style.flexGrow).toBe(1);
        expect(style.maxWidth).toBe('100%');
        const text = option.findByType(Native.Text);
        expect(text.props.allowFontScaling).not.toBe(false);
        expect(text.props.numberOfLines).toBeUndefined();
      }
      act(() => radio(tree, 'Kannada').props.onPress());
      expect(mockSetItem).toHaveBeenCalledWith('@vedansh/language', 'kn');
      expect(close).toHaveBeenCalledTimes(1);
    } finally {
      dimensions.mockRestore();
      act(() => tree.unmount());
    }
  });

  test('marks the current language selected', async () => {
    const tree = await renderSheet(() => {});
    expect(radio(tree, 'Hindi').props.accessibilityState.selected).toBe(true);
    expect(radio(tree, 'English').props.accessibilityState.selected).toBe(false);
  });

  test('choosing a language persists it and closes the sheet', async () => {
    const onClose = jest.fn();
    const tree = await renderSheet(onClose);
    act(() => {
      radio(tree, 'English').props.onPress();
    });
    expect(mockSetItem).toHaveBeenCalledWith('@vedansh/language', 'en');
    expect(onClose).toHaveBeenCalled();
    expect(radio(tree, 'English').props.accessibilityState.selected).toBe(true);
  });
});

test('custom script and fallback save together without switching app menus', async () => {
  const close = jest.fn();
  const tree = await renderSheet(close);
  act(() => tree.root.findByProps({ testID: 'choose-script' }).props.onPress());
  act(() => radio(tree, 'Kannada').props.onPress());
  act(() => tree.root.findByProps({ testID: 'choose-fallback' }).props.onPress());
  act(() => radio(tree, 'English').props.onPress());
  expect(close).not.toHaveBeenCalled();
  act(() => tree.root.findByProps({ testID: 'save-language' }).props.onPress());
  expect(mockSetItem).toHaveBeenCalledWith(
    '@vedansh/reading-options-v1',
    JSON.stringify({ script: 'kn', meaning: 'hi', fallback: 'en' }),
  );
  expect(close).toHaveBeenCalled();
  act(() => tree.unmount());
});

test('reader-only editing keeps menus unchanged and waits for Save', async () => {
  mockSetItem.mockClear();
  const close = jest.fn();
  const tree = await renderSheet(close);
  act(() => tree.root.findByProps({ testID: 'choose-script' }).props.onPress());
  act(() => radio(tree, 'Hindi').props.onPress());
  act(() => tree.root.findByProps({ testID: 'save-language' }).props.onPress());
  act(() =>
    tree.update(
      <ThemeProvider>
        <GitaLanguageProvider initialLang="hi">
          <LanguagePickerSheet key="reader" visible readerOnly onClose={close} />
        </GitaLanguageProvider>
      </ThemeProvider>,
    ),
  );
  expect(tree.root.findAllByProps({ testID: 'choose-app' })).toHaveLength(0);
  act(() => tree.root.findByProps({ testID: 'choose-meaning' }).props.onPress());
  act(() => radio(tree, 'English').props.onPress());
  expect(mockSetItem).toHaveBeenCalledTimes(1);
  act(() => tree.root.findByProps({ testID: 'save-language' }).props.onPress());
  expect(mockSetItem).toHaveBeenLastCalledWith(
    '@vedansh/reading-options-v1',
    JSON.stringify({ script: 'hi', meaning: 'en', fallback: 'hi' }),
  );
  expect(mockSetItem).not.toHaveBeenCalledWith('@vedansh/language', expect.anything());
  act(() => tree.unmount());
});

test('a reader with custom preferences pauses playback, dismisses changes and leaves menus alone', async () => {
  const { useGitaLanguage } =
    jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
  const ReaderLanguage =
    jest.requireActual<typeof import('../study/ReaderLanguage')>('../study/ReaderLanguage').default;
  const pause = jest.fn();
  function Probe() {
    const initialSetReading = React.useRef(useGitaLanguage().setReading);
    React.useEffect(() => {
      initialSetReading.current({ script: 'hi', meaning: 'gu', fallback: 'en' });
    }, []);
    return <ReaderLanguage pause={pause} />;
  }
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <ThemeProvider>
        <GitaLanguageProvider initialLang="en">
          <Probe />
        </GitaLanguageProvider>
      </ThemeProvider>,
    );
  });
  mockSetItem.mockClear();
  act(() => tree.root.findByProps({ testID: 'reader-language' }).props.onPress());
  expect(pause).toHaveBeenCalledTimes(1);
  expect(tree.root.findAllByProps({ testID: 'choose-app' })).toHaveLength(0);
  act(() => tree.root.findByProps({ testID: 'choose-script' }).props.onPress());
  act(() => radio(tree, 'Kannada').props.onPress());
  act(() => tree.root.findByType(LanguagePickerSheet).props.onClose());
  expect(mockSetItem).not.toHaveBeenCalled();
  act(() => tree.unmount());
});

test('a late storage read cannot override new menu and reading choices', async () => {
  const { useGitaLanguage } = jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
  let current!: ReturnType<typeof useGitaLanguage>;
  function Probe() { current = useGitaLanguage(); return null; }
  let resolve!: (value: string) => void;
  const wait = new Promise<string>(done => { resolve = done; });
  mockGetItem.mockImplementation(key => key.includes('reading-options') ? wait : wait.then(() => 'hi'));
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => { tree = TestRenderer.create(<GitaLanguageProvider><Probe /></GitaLanguageProvider>); });
  const selected = { script: 'kn', meaning: 'gu', fallback: 'en' } as const;
  act(() => { current.setLang('te'); current.setReading(selected); });
  await act(async () => { resolve(JSON.stringify({ script:'hi', meaning:'mr', fallback:'hi' })); });
  expect(current).toMatchObject({ lang:'te', regionalLang:'te', reading:selected, isLoading:false });
  act(() => tree.unmount());
});
