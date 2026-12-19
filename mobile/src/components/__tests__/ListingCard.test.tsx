import React from 'react';
import fs from 'fs';
import path from 'path';
import TestRenderer, { act } from 'react-test-renderer';
import CachedArtwork from '../CachedArtwork';

let mockLang = 'hi';
jest.mock('react-native', () => ({
  Image: Object.assign((props: object) => require('react').createElement('Image', props), { resolveAssetSource: () => ({ width: 960, height: 480 }) }),
  Pressable: 'Pressable', Text: 'Text', View: 'View',
  InteractionManager: { runAfterInteractions: () => ({ cancel: () => undefined }) },
  StyleSheet: { create: (x: unknown) => x, absoluteFillObject: { position: 'absolute' } },
  Platform: { OS: 'ios', select: (options: Record<string, unknown>) => options.ios ?? options.default },
}));
jest.mock('expo-linear-gradient', () => ({ LinearGradient: 'LinearGradient' }));
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: mockLang }) }));
jest.mock('@/theme/ThemeContext', () => ({ useTheme: () => ({
  colors: {}, radii: { lg: 18, sm: 10 }, typography: require('@/theme/typography').typography,
}) }));
jest.mock('@/utils/assetCache', () => ({}));
jest.mock('@/utils/useCachedAsset', () => ({ useCachedAsset: () => null }));

const { default: ListingCard, ListingThumbImage, LISTING_THUMB_WIDTH, LISTING_THUMB_MIN_HEIGHT } = require('../ListingCard');
const { kidsStoryArtCoverGeometry } = require('../KidsStoryArt');
const { kidsStories } = require('@/data/kidsStories');
const { kidsStoryArtRetainedHeight } = require('@/utils/kidsStoryArtFrame');

const trees: TestRenderer.ReactTestRenderer[] = [];
afterEach(() => { trees.splice(0).forEach(tree => act(() => tree.unmount())); mockLang = 'hi'; });
function render(props: Record<string, unknown>) {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => { tree = TestRenderer.create(<ListingCard onPress={jest.fn()} thumbnail={null} {...props} />); });
  trees.push(tree);
  const host = tree.root.find(node => node.type === ('Pressable' as any));
  const texts = tree.root.findAllByType('Text' as any);
  return { tree, host, texts, strings: texts.map(node => [].concat(node.props.children).join('')) };
}

test('renders eyebrow, a two-line title, a one-line description and the count — nothing else', () => {
  const { texts, strings } = render({ eyebrow: 'दिन 1', title: 'शैलपुत्री: पर्वत की पुत्री', description: 'पार्वती का जन्म और बचपन', meta: '4 पृष्ठ' });
  expect(strings).toEqual(['दिन 1', 'शैलपुत्री: पर्वत की पुत्री', 'पार्वती का जन्म और बचपन', '4 पृष्ठ', '›']);
  expect(texts[1].props.numberOfLines).toBe(2);
  expect(texts[2].props.numberOfLines).toBe(1);
});

test('a wrapping introduction keeps its entire collection name and a stable midpoint', () => {
  mockLang = 'en';
  const { tree, texts } = render({ testID: 'intro', eyebrow: 'Introduction 3', title: 'The reckoning of thirty-three',
    wrapTitle: true, wrapDescription: true, description: 'Thirty-three deities', meta: '3 pages' });
  expect(Object.assign({}, ...texts[0].props.style)).toMatchObject({ letterSpacing: 0, textTransform: 'none' });
  expect(texts[2].props.numberOfLines).toBeUndefined();
  expect(tree.root.findByProps({ testID: 'intro-chevron' }).props.accessible).toBe(false);
});

test.each([
  ['gu', 'ખોલવા માટે ટૅપ કરો.'], ['kn', 'ತೆರೆಯಲು ಟ್ಯಾಪ್ ಮಾಡಿ.'],
  ['mr', 'उघडण्यासाठी टॅप करा.'], ['te', 'తెరవడానికి నొక్కండి.'],
])('the %s reading row announces its action in the selected language', (lang, action) => {
  mockLang = lang;
  const { host } = render({ title: 'T', meta: '1' });
  expect(host.props.accessibilityLabel).toBe(`T. 1. ${action}`);
});

test('the description sizes from the listing token, never the 34pt reading line height', () => {
  const { typography } = require('@/theme/typography');
  const { texts } = render({ title: 'T', description: 'D', meta: '2 पृष्ठ' });
  expect(texts[1].props.style).toMatchObject({ fontSize: typography.listingBody.fontSize, lineHeight: typography.listingBody.lineHeight });
  expect(texts[1].props.style.lineHeight).toBeLessThan(typography.meaning.lineHeight);
});

test('English uses the Latin sizes', () => {
  mockLang = 'en';
  const { typography } = require('@/theme/typography');
  const { texts } = render({ title: 'Karma', description: 'D', meta: '2 pages' });
  expect(texts[0].props.style).toMatchObject({ fontStyle: 'italic', fontSize: typography.listingTitleLatin.fontSize });
  expect(texts[1].props.style).toMatchObject({ fontSize: typography.listingBodyLatin.fontSize });
});

test('accessibility label keeps the Maestro shape and progress is exposed as a value', () => {
  mockLang = 'en';
  const { host, tree } = render({ testID: 'card', eyebrow: 'Reading 1', title: 'Karma and its consequences', meta: '2 pages', progress: 0.5 });
  expect(host.props.accessibilityLabel).toBe('Reading 1. Karma and its consequences. 2 pages. Tap to open.');
  expect(host.props.accessibilityValue).toEqual({ min: 0, max: 100, now: 50 });
  const fill = tree.root.findByProps({ testID: 'card-progress' }).children[0] as TestRenderer.ReactTestInstance;
  expect(fill.props.style[1].width).toBe('50%');
});

test('no progress bar where the section does not track progress', () => {
  const { host, tree } = render({ testID: 'card', title: 'T', meta: '2 pages' });
  expect(host.props.accessibilityValue).toBeUndefined();
  expect(tree.root.findAllByProps({ testID: 'card-progress' })).toHaveLength(0);
});

test('the thumb is 92 wide and stretches to the card height from a 4:5 minimum', () => {
  const { tree } = render({ testID: 'card', title: 'T', meta: '2 pages', thumbnail: <ListingThumbImage source={1} /> });
  const thumb = tree.root.findByProps({ testID: 'card-thumb' });
  expect(Object.assign({}, ...thumb.props.style)).toMatchObject({ width: 92, minHeight: 115, alignSelf: 'stretch' });
  expect(LISTING_THUMB_MIN_HEIGHT / LISTING_THUMB_WIDTH).toBeCloseTo(5 / 4);
});

test('library artwork touches the row edges while the text column keeps its inset', () => {
  const { default: LibraryThumbnail } = require('../LibraryThumbnail');
  const { tree, host, texts } = render({
    testID: 'card',
    title: 'From Nanda’s courtyard to the shelter of Govardhan',
    meta: '6 stories',
    wrapTitle: true,
    fullHeightThumbnail: true,
    thumbnail: <LibraryThumbnail source={1} />,
  });
  const thumb = tree.root.findByProps({ testID: 'card-thumb' });
  const frame = Object.assign({}, ...thumb.props.style);
  expect(frame).toMatchObject({ width: 92, minHeight: 115, alignSelf: 'stretch', borderRadius: 0 });
  expect(Object.assign({}, ...host.props.style({ pressed: false }).flat())).toMatchObject({
    paddingVertical: 0,
    paddingLeft: 0,
  });
  expect(thumb.findByType('Image' as any).props.resizeMode).toBe('cover');
  expect(texts[0].props.numberOfLines).toBeUndefined();
});

test('full-bleed reading units share a two-line minimum with saved progress inside the text inset', () => {
  const props = { testID: 'day', eyebrow: 'दिन 4', meta: '5 प्रसंग', wrapTitle: true, fullHeightThumbnail: true };
  const fresh = render({ ...props, title: 'ब्रज से विदर्भ' });
  const saved = render({ ...props, title: 'गजेन्द्र, बलि और कान्हा', progress: 0.4 });
  const thumbStyle = (tree: TestRenderer.ReactTestRenderer) => Object.assign({}, ...tree.root.findByProps({ testID: 'day-thumb' }).props.style);
  expect(thumbStyle(fresh.tree)).toEqual(thumbStyle(saved.tree));
  expect(thumbStyle(saved.tree).minHeight).toBeGreaterThan(LISTING_THUMB_MIN_HEIGHT);
  const bar = saved.tree.root.findByProps({ testID: 'day-progress' });
  expect(Object.assign({}, ...bar.props.style)).toMatchObject({ position: 'absolute', height: 3 });
});

test('a wide painting is cover-cropped around its focal point once the thumb is measured', () => {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => { tree = TestRenderer.create(<ListingThumbImage source={1} focusX={0.68} />); });
  trees.push(tree);
  expect(tree.root.findAllByType('Image' as any)).toHaveLength(0);
  act(() => tree.root.findByType('View' as any).props.onLayout({ nativeEvent: { layout: { width: 92, height: 115 } } }));
  const image = tree.root.findByType('Image' as any);
  expect(image.props.style).toMatchObject({ width: 230, height: 115 });
  expect(image.props.style.left).toBeCloseTo(46 - 0.68 * 230);
});

test('a published R2 painting is cropped from its manifest size before it downloads', () => {
  const remote = { kind: 'remote-background', stem: 'garud-puran--cover' } as const;
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => { tree = TestRenderer.create(<ListingThumbImage source={remote} focusX={0.68} />); });
  trees.push(tree);
  act(() => tree.root.findAllByType('View' as any)[0].props.onLayout({ nativeEvent: { layout: { width: 92, height: 115 } } }));
  const art = tree.root.findByType(CachedArtwork);
  expect(art.props.source).toBe(remote);
  expect(art.props.imageStyle).toMatchObject({ width: 230, height: 115, right: 'auto', bottom: 'auto' });
  expect(art.props.imageStyle.left).toBeCloseTo(46 - 0.68 * 230);
});

test('every story cover fills a listing thumb without showing its reviewed blank band', () => {
  for (const story of kidsStories) for (const height of [115, 140]) {
    const g = kidsStoryArtCoverGeometry(story.coverArt, 92, height);
    expect(g.top).toBe(0);
    expect(g.left).toBeLessThanOrEqual(0);
    expect(g.left + g.width).toBeGreaterThanOrEqual(92 - 1e-6);
    expect(g.height * kidsStoryArtRetainedHeight(story.coverArt)).toBeGreaterThanOrEqual(height - 1e-6);
    expect(g.width / g.height).toBeCloseTo(4 / 5);
  }
});

// RULEBOOK §3 "Listing cards": the section listings may not grow their own card
// again. A new illustrated listing joins this list and renders ListingCard.
test('every content listing screen renders the shared ListingCard and no private card', () => {
  const screens = ['BhagavatSaptahDaysScreen.tsx', 'ReadingLibraryScreen.tsx', 'ComicChaptersScreen.tsx', 'GarudPuranChaptersScreen.tsx', 'KathaVachanChaptersScreen.tsx', 'KidsStoryDeityScreen.tsx', 'SanatanParichayScreen.tsx', 'SaptashatiCoreScreen.tsx'];
  for (const file of ['GitaChaptersIndex', 'SundarkandChapters', 'BhagavatamChapters', 'ValmikiRamayanChapters']) {
    const source = fs.readFileSync(path.join(__dirname, '../../screens', file + 'Screen.tsx'), 'utf8');
    expect(source).toContain('<GranthChapterListing');
    expect(source).not.toMatch(/LinearGradient|orderTitlesByLanguage|GitaChapterCard/);
  }
  screens.push('../components/GranthChapterListing.tsx');
  for (const file of screens) {
    const source = fs.readFileSync(path.join(__dirname, '../../screens', file), 'utf8');
    expect(source).toContain("from '@/components/ListingCard'");
    expect(source).not.toMatch(/LinearGradient|orderTitlesByLanguage|GitaChapterCard/);
  }
});
