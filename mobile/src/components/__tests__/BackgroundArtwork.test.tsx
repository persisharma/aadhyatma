import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Image, InteractionManager, StyleSheet } from 'react-native';
import { NavigationContext } from '@react-navigation/native';
import BackgroundArtwork from '../BackgroundArtwork';
import CachedArtwork from '../CachedArtwork';
import { ArtworkCaptureContext, createArtworkPaintBarrier } from '../ArtworkCaptureContext';
import { readerIllustrationAsset } from '@/data/readerIllustrationAsset';
import { lessonArtSource, lessonArtRequest } from '@/data/sanatan-parichay/lessonArt';
import { backgroundAsset, bundledReadingFallback } from '@/data/backgroundAsset';
import { evictBackgroundAsset, subscribeBackgroundAsset } from '@/utils/backgroundAssetCache';
import { readFileSync } from 'fs';
import path from 'path';

jest.mock('@/utils/backgroundAssetCache', () => ({
  subscribeBackgroundAsset: jest.fn(),
  evictBackgroundAsset: jest.fn(async () => undefined),
}));

jest.mock('@/data/readerIllustrationManifest.json', () => ({
  prefix: 'reader-illustrations',
  assets: { 'deity-krishna-bansuri': { hash: 'krishna-fixture', ext: 'webp', width: 960, height: 480 } },
}));

const approvedCorrections: { assets: Record<string, { sha256: string }> } = JSON.parse(readFileSync(
  path.join(__dirname, '../../../../docs/evaluations/artwork-corrections-2026-10-14/approved.json'), 'utf8'));
const source = backgroundAsset('backgrounds--source-vishnu-narayana');
const other = backgroundAsset('backgrounds--deity-durga-lion');
const neutral = backgroundAsset('backgrounds--reading-parchment-option2');
let deferred: (() => void)[];
let cancels: jest.Mock[];
let callbacks: ((uri: string | null) => void)[];
let releases: jest.Mock[];
let tree: TestRenderer.ReactTestRenderer;

beforeEach(() => {
  deferred = []; cancels = []; callbacks = []; releases = [];
  jest.clearAllMocks();
  jest.spyOn(InteractionManager, 'runAfterInteractions').mockImplementation(callback => {
    deferred.push(callback as () => void);
    const cancel = jest.fn(); cancels.push(cancel);
    return { cancel, then: jest.fn(), done: jest.fn() } as never;
  });
  jest.mocked(subscribeBackgroundAsset).mockImplementation((_request, callback) => {
    callbacks.push(callback);
    const release = jest.fn(); releases.push(release);
    return release;
  });
});
afterEach(() => { act(() => tree?.unmount()); jest.restoreAllMocks(); });

test('a second capture of the same failed source reuses its painted fallback without a timeout or refetch', async () => {
  const first = createArtworkPaintBarrier();
  act(() => { tree = TestRenderer.create(<ArtworkCaptureContext.Provider value={first}><BackgroundArtwork source={source} /></ArtworkCaptureContext.Provider>); });
  act(() => tree.root.findByType(Image).props.onLoad());
  act(() => deferred[0]());
  act(() => callbacks[0](null));
  await expect(first.wait(1)).resolves.toBe(false);
  const second = createArtworkPaintBarrier();
  act(() => tree.update(<ArtworkCaptureContext.Provider value={second}><BackgroundArtwork source={source} /></ArtworkCaptureContext.Provider>));
  await expect(second.wait(1)).resolves.toBe(false);
  expect(subscribeBackgroundAsset).toHaveBeenCalledTimes(1);
});

test('paints the bundled fallback before starting deferred work and waits for native decode', () => {
  act(() => { tree = TestRenderer.create(<BackgroundArtwork source={source} />); });
  const fallback = tree.root.findByType(Image);
  expect(fallback.props.source).toBe(bundledReadingFallback);
  expect(StyleSheet.flatten(fallback.props.style)).toMatchObject({ width: '100%', height: '100%' });
  expect(subscribeBackgroundAsset).not.toHaveBeenCalled();
  act(() => deferred[0]());
  act(() => callbacks[0]('file:///vishnu.webp'));
  const remote = tree.root.findAllByType(Image)[1];
  expect(StyleSheet.flatten(remote.props.style).opacity).toBe(0);
  act(() => remote.props.onLoad());
  expect(StyleSheet.flatten(remote.props.style).opacity).toBe(1);
});

test('the already-bundled neutral paper needs no disk lookup or network work', () => {
  act(() => { tree = TestRenderer.create(<BackgroundArtwork source={neutral} />); });
  expect(tree.root.findByType(Image).props.source).toBe(bundledReadingFallback);
  expect(deferred).toHaveLength(0);
  expect(subscribeBackgroundAsset).not.toHaveBeenCalled();
});

test('source changes and unmount release work and ignore late image results', () => {
  act(() => { tree = TestRenderer.create(<BackgroundArtwork source={source} />); });
  act(() => deferred[0]());
  act(() => tree.update(<BackgroundArtwork source={other} />));
  expect(releases[0]).toHaveBeenCalledTimes(1);
  act(() => callbacks[0]('file:///old.webp'));
  expect(tree.root.findAllByType(Image)).toHaveLength(1);
  act(() => tree.unmount());
  expect(cancels[1]).toHaveBeenCalledTimes(1);
  act(() => callbacks[0]('file:///late.webp'));
});

test('decode failure keeps the supplied bundled fallback visible and evicts the damaged cached image', () => {
  act(() => { tree = TestRenderer.create(<BackgroundArtwork source={source} fallback={<Image source={99} />} />); });
  act(() => deferred[0]());
  act(() => callbacks[0]('file:///broken.webp'));
  act(() => tree.root.findAllByType(Image)[1].props.onError());
  expect(tree.root.findAllByType(Image)).toHaveLength(1);
  expect(tree.root.findByType(Image).props.source).toBe(99);
  expect(evictBackgroundAsset).toHaveBeenCalledTimes(1);
});

test('late native events from a replaced image cannot hide or evict the current painting', () => {
  act(() => { tree = TestRenderer.create(<BackgroundArtwork source={source} />); });
  act(() => deferred[0]());
  act(() => callbacks[0]('file:///old.webp'));
  const oldEvents = tree.root.findAllByType(Image)[1].props;
  act(() => tree.update(<BackgroundArtwork source={other} />));
  act(() => deferred[1]());
  act(() => callbacks[1]('file:///new.webp'));
  act(() => tree.root.findAllByType(Image)[1].props.onLoad());
  act(() => { oldEvents.onLoad(); oldEvents.onError(); });
  const current = tree.root.findAllByType(Image)[1];
  expect(current.props.source).toEqual({ uri: 'file:///new.webp' });
  expect(StyleSheet.flatten(current.props.style).opacity).toBe(1);
  expect(evictBackgroundAsset).not.toHaveBeenCalled();
});

test('inactive screens defer requests until focus and blur cancels their subscription', () => {
  const listeners: Record<string, () => void> = {};
  const navigation = {
    isFocused: () => false,
    addListener: (event: string, listener: () => void) => { listeners[event] = listener; return jest.fn(); },
  };
  act(() => { tree = TestRenderer.create(
    <NavigationContext.Provider value={navigation as never}><BackgroundArtwork source={source} /></NavigationContext.Provider>,
  ); });
  expect(deferred).toHaveLength(0);
  act(() => listeners.focus());
  act(() => deferred[0]());
  act(() => listeners.blur());
  expect(releases[0]).toHaveBeenCalledTimes(1);
  act(() => callbacks[0]('file:///late.webp'));
  expect(tree.root.findAllByType(Image)).toHaveLength(1);
});

test('Sanatan plates use foreground transfers on iOS and ignore the previous language after a switch', () => {
  const english = lessonArtSource('thirty', 'en')!;
  const gujarati = lessonArtSource('thirty', 'gu')!;
  act(() => { tree = TestRenderer.create(<CachedArtwork source={english} />); });
  expect(subscribeBackgroundAsset).not.toHaveBeenCalled();
  act(() => deferred[0]());
  expect(subscribeBackgroundAsset).toHaveBeenCalledWith(lessonArtRequest(english), expect.any(Function), { foregroundIOS: true });
  act(() => tree.update(<CachedArtwork source={gujarati} />));
  expect(releases[0]).toHaveBeenCalledTimes(1);
  act(() => deferred[1]());
  expect(subscribeBackgroundAsset).toHaveBeenLastCalledWith(lessonArtRequest(gujarati), expect.any(Function), { foregroundIOS: true });
  act(() => callbacks[0]('file:///english.webp'));
  expect(tree.root.findByType(Image).props.source).toBe(bundledReadingFallback);
  act(() => callbacks[1]('file:///devanagari.webp'));
  const plate = tree.root.findAllByType(Image)[1];
  expect(plate.props.source).toEqual({ uri: 'file:///devanagari.webp' });
  expect(StyleSheet.flatten(plate.props.style).opacity).toBe(0);
  act(() => plate.props.onLoad());
  expect(StyleSheet.flatten(plate.props.style).opacity).toBe(1);
});

test('reader illustrations share deferred work and keep fallback until native decode', () => {
  act(() => { tree = TestRenderer.create(<CachedArtwork source={readerIllustrationAsset('deity-krishna-bansuri')} fallback={<Image source={99} />} />); });
  expect(tree.root.findByType(Image).props.source).toBe(99);
  expect(subscribeBackgroundAsset).not.toHaveBeenCalled();
  act(() => deferred[0]());
  expect(subscribeBackgroundAsset).toHaveBeenCalledWith(expect.objectContaining({
    subdir: 'reader-illustrations', remoteUrl: expect.stringContaining('/reader-illustrations/krishna-fixture.webp'),
  }), expect.any(Function));
  act(() => callbacks[0]('file:///krishna.webp'));
  const remote = tree.root.findAllByType(Image)[1];
  expect(StyleSheet.flatten(remote.props.style).opacity).toBe(0);
  act(() => remote.props.onLoad());
  expect(StyleSheet.flatten(remote.props.style).opacity).toBe(1);
});

// The reviewed 14 Oct refinements ship from R2 under their own hashes: a new hash
// is a new cache file, so stale downloads of the old art are never reused.
test.each([
  ['backgrounds--theerth-karni-mata', 'theerth-karni-mata-background.webp'],
  ['chalisa--Hanuman_sita', 'hanuman-sita-background.webp'],
  ['chalisa--Ram_hanuman', 'ram-hanuman-background.webp'],
  ['backgrounds--deity-rama-darbar', 'rama-darbar-background.webp'],
] as const)('reviewed correction %s is requested from R2 at its approved hash', (stem, file) => {
  const hash = approvedCorrections.assets[file].sha256.slice(0, 16);
  act(() => { tree = TestRenderer.create(<CachedArtwork source={backgroundAsset(stem)} />); });
  expect(tree.root.findByType(Image).props.source).toBe(bundledReadingFallback);
  act(() => deferred[0]());
  expect(subscribeBackgroundAsset).toHaveBeenCalledWith(expect.objectContaining({
    key: hash, subdir: 'reading-backgrounds', remoteUrl: expect.stringContaining(`/reading-backgrounds/${hash}.webp`),
  }), expect.any(Function));
});
