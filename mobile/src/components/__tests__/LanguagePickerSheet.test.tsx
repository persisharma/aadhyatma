import React from 'react';
import { Text } from 'react-native';
import TestRenderer, { act } from 'react-test-renderer';
import { ThemeProvider } from '@/theme/ThemeContext';
import { LANGUAGES } from '@/data/gita/language';
import AppIcon from '../AppIcon';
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

  test('keeps the selection icon separate from each native language name', async () => {
    const tree = await renderSheet(() => {});
    for (const { a11yLabel, nativeLabel } of LANGUAGES) {
      act(() => radio(tree, a11yLabel).props.onPress());
      const option = radio(tree, a11yLabel);
      expect(option.props.accessibilityRole).toBe('radio');
      expect(option.props.accessibilityState.selected).toBe(true);
      expect(option.findByType(Text).props.children).toBe(nativeLabel);
      expect(option.findByType(AppIcon).props.name).toBe('check');
    }
    act(() => tree.unmount());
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
