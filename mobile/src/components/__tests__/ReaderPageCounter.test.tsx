import React from 'react';
import fs from 'node:fs';
import path from 'node:path';
import TestRenderer, { act } from 'react-test-renderer';
import { Modal, StyleSheet, Text, TextInput } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { GitaLanguageProvider, type Lang } from '@/data/gita/language';
import { ThemeProvider } from '@/theme/ThemeContext';
import ReaderPageCounter from '../ReaderPageCounter';
import PageJumpSheet, { resolveSections } from '../PageJumpSheet';
import { useReaderJump } from '@/screens/_useReaderJump';

const trees: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => { act(() => trees.splice(0).forEach(tree => tree.unmount())); });
async function render(node: React.ReactNode, lang: Lang = 'en') {
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(<SafeAreaInsetsContext.Provider value={{ top: 47, bottom: 34, left: 0, right: 0 }}>
      <GitaLanguageProvider initialLang={lang}><ThemeProvider>{node}</ThemeProvider></GitaLanguageProvider>
    </SafeAreaInsetsContext.Provider>);
  });
  trees.push(tree);
  return tree;
}
const press = (tree: TestRenderer.ReactTestRenderer, id: string) => tree.root.findAll(node => node.props.testID === id && typeof node.props.onPress === 'function').at(-1)!;
const texts = (tree: TestRenderer.ReactTestRenderer) => tree.root.findAllByType(Text).map(node => [node.props.children].flat(Infinity).join(''));

describe('ReaderPageCounter', () => {
  test('is a 48pt button that keeps the counter text readable to flows and opens the picker', async () => {
    const onOpen = jest.fn();
    const onJump = jest.fn();
    const tree = await render(<ReaderPageCounter current={3} total={12} onOpen={onOpen} onJump={onJump} />);
    const counter = press(tree, 'reader-page-counter');
    // The label is the counter itself (Maestro asserts "3 / 12"); the action is the hint.
    expect(counter.props).toMatchObject({ accessibilityRole: 'button', accessibilityLabel: '3 / 12', accessibilityHint: 'Go to page' });
    expect(StyleSheet.flatten(counter.props.style({ pressed: false }))).toMatchObject({ minHeight: 48, minWidth: 60 });
    expect(texts(tree)).toContain('3 / 12');
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);

    act(() => counter.props.onPress());
    expect(onOpen).toHaveBeenCalledTimes(1);
    expect(tree.root.findAllByType(Modal)).toHaveLength(1);
    // The page on screen is preselected.
    expect(press(tree, 'page-jump-page-3').props.accessibilityState).toEqual({ selected: true });

    act(() => press(tree, 'page-jump-page-9').props.onPress());
    expect(onJump).not.toHaveBeenCalled();
    expect(texts(tree)).toContain('Open page 9');
    act(() => press(tree, 'page-jump-open').props.onPress());
    expect(onJump).toHaveBeenCalledWith(9);
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
  });

  test('cancel and the backdrop close without moving the reader', async () => {
    const onJump = jest.fn();
    const tree = await render(<ReaderPageCounter current={1} total={5} onJump={onJump} />);
    for (const id of ['page-jump-cancel', 'page-jump-backdrop']) {
      act(() => press(tree, 'reader-page-counter').props.onPress());
      act(() => press(tree, 'page-jump-page-4').props.onPress());
      act(() => press(tree, id).props.onPress());
      expect(tree.root.findAllByType(Modal)).toHaveLength(0);
    }
    expect(onJump).not.toHaveBeenCalled();
  });

  test('stays plain text when there is nowhere to jump', async () => {
    const single = await render(<ReaderPageCounter current={1} total={1} onJump={jest.fn()} />);
    const inert = await render(<ReaderPageCounter current={2} total={6} />);
    for (const tree of [single, inert]) {
      expect(tree.root.findAll(node => node.props.accessibilityRole === 'button')).toHaveLength(0);
    }
    expect(texts(inert)).toContain('2 / 6');
  });

  test('hands the tap to a reader that owns its picker, with that reader’s own label', async () => {
    const onPress = jest.fn();
    const tree = await render(<ReaderPageCounter testID="gita-jump-trigger" current={5} total={47} onPress={onPress}
      accessibilityLabel="Go to verse" accessibilityValueText="1.5" />);
    const counter = press(tree, 'gita-jump-trigger');
    expect(counter.props).toMatchObject({ accessibilityLabel: 'Go to verse', accessibilityValue: { text: '1.5' } });
    expect(counter.props.accessibilityHint).toBeUndefined();
    act(() => counter.props.onPress());
    expect(onPress).toHaveBeenCalledTimes(1);
    expect(tree.root.findAllByType(Modal)).toHaveLength(0);
  });
});

describe('PageJumpSheet', () => {
  test('accepts a typed page in any reading script and rejects pages outside the text', async () => {
    const onOpen = jest.fn();
    const tree = await render(<PageJumpSheet current={2} total={40} onOpen={onOpen} onClose={jest.fn()} />, 'hi');
    const input = () => tree.root.findByType(TextInput);
    expect(texts(tree)).toContain('पृष्ठ पर जाएँ');
    act(() => input().props.onChangeText('४१'));
    expect(texts(tree)).toContain('1 से 40 तक पृष्ठ संख्या डालें।');
    expect(press(tree, 'page-jump-open').props.disabled).toBe(true);
    act(() => press(tree, 'page-jump-open').props.onPress());
    expect(onOpen).not.toHaveBeenCalled();
    act(() => input().props.onChangeText('३७'));
    expect(texts(tree)).toContain('पृष्ठ 37 खोलें');
    act(() => input().props.onSubmitEditing());
    expect(onOpen).toHaveBeenCalledWith(37);
  });

  test('names each page instead of numbering a grid when the reader has page titles', async () => {
    const onOpen = jest.fn();
    const tree = await render(<PageJumpSheet current={1} total={3} titles={['Koti means kinds', '8 + 11 + 12 + 1 + 1', 'Beyond the count']} onOpen={onOpen} onClose={jest.fn()} />);
    expect(tree.root.findAllByType(TextInput)).toHaveLength(0);
    expect(texts(tree)).toEqual(expect.arrayContaining(['1 · Koti means kinds', '3 · Beyond the count']));
    const row = press(tree, 'page-jump-page-3');
    expect(row.props.accessibilityLabel).toBe('Page 3. Beyond the count');
    expect(StyleSheet.flatten(row.props.style)).toMatchObject({ minHeight: 48, flexBasis: '100%' });
    act(() => row.props.onPress());
    act(() => press(tree, 'page-jump-open').props.onPress());
    expect(onOpen).toHaveBeenCalledWith(3);
  });

  test.each([['en', 'Go to page', 'Cancel'], ['hi', 'पृष्ठ पर जाएँ', 'रद्द करें'], ['gu', 'પૃષ્ઠ પર જાઓ', 'રદ કરો'], ['kn', 'ಪುಟಕ್ಕೆ ಹೋಗಿ', 'ರದ್ದುಮಾಡಿ']] as const)(
    'is fully localized in %s', async (lang, heading, cancel) => {
      const tree = await render(<PageJumpSheet current={1} total={8} onOpen={jest.fn()} onClose={jest.fn()} />, lang);
      expect(texts(tree)).toEqual(expect.arrayContaining([heading, cancel]));
    });
});

// W9: a Valmiki kāṇḍa has thousands of pages. One Pressable per page froze
// low-end Android when the sheet opened; long texts draw a bounded window and
// offer a sarga + shloka picker instead.
describe('PageJumpSheet on a long text', () => {
  const pageCells = (tree: TestRenderer.ReactTestRenderer) => [...new Set(tree.root
    .findAll(node => typeof node.props.testID === 'string' && /^page-jump-page-\d+$/.test(node.props.testID))
    .map(node => node.props.testID as string))];

  test('never draws one button per page: 5,693 pages render a bounded window around the page on screen', async () => {
    const onOpen = jest.fn();
    const tree = await render(<PageJumpSheet current={3000} total={5693} onOpen={onOpen} onClose={jest.fn()} />);
    expect(pageCells(tree).length).toBeLessThanOrEqual(60);
    expect(press(tree, 'page-jump-page-3000').props.accessibilityState).toEqual({ selected: true });
    // Tapping inside the window does not move it.
    const before = pageCells(tree);
    act(() => press(tree, 'page-jump-page-3010').props.onPress());
    expect(pageCells(tree)).toEqual(before);
    // A typed page outside the window brings its own window; the edges clamp.
    act(() => tree.root.findByProps({ testID: 'page-jump-input' }).props.onChangeText('5693'));
    expect(pageCells(tree).length).toBeLessThanOrEqual(60);
    expect(pageCells(tree).at(-1)).toBe('page-jump-page-5693');
    act(() => tree.root.findByProps({ testID: 'page-jump-input' }).props.onChangeText('1'));
    expect(pageCells(tree)[0]).toBe('page-jump-page-1');
    act(() => press(tree, 'page-jump-open').props.onPress());
    expect(onOpen).toHaveBeenCalledWith(1);
  });

  test('a short text still draws every page', async () => {
    const tree = await render(<PageJumpSheet current={2} total={120} onOpen={jest.fn()} onClose={jest.fn()} />);
    expect(pageCells(tree)).toHaveLength(120);
  });

  const sections = {
    starts: [0, 100, 143, -1, 212], // sarga 4 has no verse
    label: { hi: 'सर्ग', en: 'Sarga', gu: 'સર્ગ', kn: 'ಸರ್ಗ', mr: 'सर्ग', te: 'సర్గ' },
    itemLabel: { hi: 'श्लोक', en: 'Shloka', gu: 'શ્લોક', kn: 'ಶ್ಲೋಕ', mr: 'श्लोक', te: 'శ్లోకం' },
  };

  test('any sarga is three taps away: counter, sarga, open', async () => {
    const onJump = jest.fn();
    const tree = await render(<ReaderPageCounter current={120} total={2187} sections={sections} onJump={onJump} />);
    act(() => press(tree, 'reader-page-counter').props.onPress());
    // The sarga holding the page on screen is preselected, with its shloka.
    expect(press(tree, 'page-jump-section-2').props.accessibilityState).toEqual({ selected: true });
    expect(tree.root.findByProps({ testID: 'page-jump-item-input' }).props.value).toBe('20');
    expect(pageCells(tree)).toHaveLength(0);
    expect(tree.root.findAll(node => node.props.testID === 'page-jump-section-4')).toHaveLength(0);
    act(() => press(tree, 'page-jump-section-5').props.onPress());
    expect(texts(tree)).toContain('Open Sarga 5 · Shloka 1');
    act(() => press(tree, 'page-jump-open').props.onPress());
    expect(onJump).toHaveBeenCalledWith(213);
  });

  test('a shloka inside the sarga opens that page; one outside it is refused', async () => {
    const onOpen = jest.fn();
    const tree = await render(<PageJumpSheet current={1} total={2187} sections={sections} onOpen={onOpen} onClose={jest.fn()} />, 'hi');
    const item = () => tree.root.findByProps({ testID: 'page-jump-item-input' });
    act(() => press(tree, 'page-jump-section-3').props.onPress());
    expect(texts(tree)).toContain('श्लोक · 1–69');
    act(() => item().props.onChangeText('७०'));
    expect(press(tree, 'page-jump-open').props.disabled).toBe(true);
    expect(texts(tree)).toContain('1 से 69 तक श्लोक संख्या डालें।');
    act(() => press(tree, 'page-jump-open').props.onPress());
    expect(onOpen).not.toHaveBeenCalled();
    act(() => item().props.onChangeText('१२'));
    expect(texts(tree)).toContain('सर्ग 3 · श्लोक 12 खोलें');
    act(() => press(tree, 'page-jump-open').props.onPress());
    expect(onOpen).toHaveBeenCalledWith(155);
    // The page number still works beside it, and keeps the sarga in step.
    act(() => tree.root.findByProps({ testID: 'page-jump-input' }).props.onChangeText('101'));
    expect(press(tree, 'page-jump-section-2').props.accessibilityState).toEqual({ selected: true });
    expect(item().props.value).toBe('1');
  });

  test('a broken or empty sarga table falls back to the page picker', async () => {
    expect(resolveSections([5000, -1, Number.NaN, 0.5], 100)).toEqual([]);
    expect(resolveSections([0, 10, 10, 30], 40)).toEqual([
      { number: 1, start: 0, count: 10 }, { number: 3, start: 10, count: 20 }, { number: 4, start: 30, count: 10 },
    ]);
    const tree = await render(<PageJumpSheet current={7} total={500} sections={{ ...sections, starts: [] }} onOpen={jest.fn()} onClose={jest.fn()} />);
    expect(tree.root.findAll(node => node.props.testID === 'page-jump-item-input')).toHaveLength(0);
    expect(press(tree, 'page-jump-page-7').props.accessibilityState).toEqual({ selected: true });
  });

  test('the real sarga table covers every kāṇḍa without loading the corpus', () => {
    const { valmikiSargaStartsForKanda, valmikiRamayanChaptersManifest } = jest.requireActual<typeof import('@/data/valmiki-ramayan')>('@/data/valmiki-ramayan');
    for (const kanda of valmikiRamayanChaptersManifest) {
      const resolved = resolveSections(valmikiSargaStartsForKanda(kanda.chapter), kanda.verseCount);
      expect(resolved).toHaveLength(kanda.sargaCount);
      expect(resolved.reduce((sum, sarga) => sum + sarga.count, 0)).toBe(kanda.verseCount);
    }
    expect(valmikiSargaStartsForKanda(99)).toEqual([]);
    const index = fs.readFileSync(path.resolve(__dirname, '..', '..', 'data', 'valmiki-ramayan', 'index.ts'), 'utf8');
    const accessor = index.slice(index.indexOf('export function valmikiSargaStartsForKanda'));
    expect(accessor.slice(0, accessor.indexOf('\n}'))).not.toMatch(/loadValmiki|getValmiki|corpusSource|parts/);
  });
});

describe('useReaderJump', () => {
  test('stops hands-free reading on open and moves the pager past a previous-chapter card', () => {
    const scrollToIndex = jest.fn();
    const setCurrentIndex = jest.fn();
    const readAloud = { stop: jest.fn() };
    const autoSlide = { stop: jest.fn() };
    const jump = useReaderJump({ listRef: { current: { scrollToIndex } }, offset: 1, setCurrentIndex, readAloud, autoSlide });
    jump.onOpen();
    expect(readAloud.stop).toHaveBeenCalledTimes(1);
    expect(autoSlide.stop).toHaveBeenCalledTimes(1);
    jump.onJump(7);
    expect(setCurrentIndex).toHaveBeenCalledWith(6);
    expect(scrollToIndex).toHaveBeenCalledWith({ index: 7, animated: false });
  });
});

// RULEBOOK §3 "Reader page counter": a hand-rolled counter cannot jump, so no
// screen may draw one. New readers are covered automatically.
describe('every paged reader uses the shared counter', () => {
  const screens = path.resolve(__dirname, '..', '..', 'screens');
  const files = fs.readdirSync(screens).filter(name => name.endsWith('.tsx'));
  const read = (name: string) => fs.readFileSync(path.join(screens, name), 'utf8');

  test('no screen styles its own page counter', () => {
    expect(files.filter(name => read(name).includes('typography.pageCounter'))).toEqual([]);
  });

  test('each reader screen with a ReaderHeader counter renders ReaderPageCounter', () => {
    const readers = files.filter(name => /ReaderScreen\.tsx$/.test(name));
    expect(readers.length).toBeGreaterThanOrEqual(27);
    expect(readers.filter(name => !read(name).includes('<ReaderPageCounter'))).toEqual([]);
  });
});
