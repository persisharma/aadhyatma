import React from 'react';
import { Text } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import SuvicharEntryCard from '../SuvicharEntryCard';
import { peekBackgroundAsset } from '@/utils/backgroundAssetCache';
import { suvicharArtRequest } from '@/data/suvichar';
jest.mock('@/utils/backgroundAssetCache', () => ({ peekBackgroundAsset: jest.fn(async () => null) }));
let tree: ReactTestRenderer;
// Only Date is faked; 27 October 2026 is a Tuesday and 25 October a Sunday.
const day = (date: number) => jest.useFakeTimers({ now: new Date(2026, 9, date, 9), doNotFake: ['nextTick', 'queueMicrotask', 'setImmediate', 'setTimeout', 'setInterval'] });
async function mount() { await act(async () => { tree = create(<SuvicharEntryCard lang="hi" onPress={jest.fn()} />); }); }
const texts = () => tree.root.findAllByType(Text).map(t => [t.props.children].flat().join(''));
afterEach(() => { act(() => tree.unmount()); jest.useRealTimers(); jest.clearAllMocks(); });

it('names the day and its deity, and shows the painting only from the cache', async () => {
  day(27); await mount();
  expect(texts()).toEqual(expect.arrayContaining(['शुभ मंगलवार भेजें', 'श्रीहनुमान का आज का कार्ड, आपके नाम के साथ']));
  expect(peekBackgroundAsset).toHaveBeenCalledWith(suvicharArtRequest('hanuman', 'mandir-jharokha'));
  expect(tree.root.findAllByProps({ testID: 'open-suvichar-art' })).toHaveLength(0);
  expect(texts()).toContain('ॐ');
  act(() => tree.unmount());
  jest.mocked(peekBackgroundAsset).mockResolvedValueOnce('file:///hanuman.webp');
  await mount();
  expect(tree.root.findByProps({ testID: 'open-suvichar-art' }).props.source).toEqual({ uri: 'file:///hanuman.webp' });
});

it('names Sunday with Vishnu as Surya-Narayan', async () => {
  day(25); await mount();
  expect(texts()).toEqual(expect.arrayContaining(['शुभ रविवार भेजें', 'भगवान विष्णु का आज का कार्ड, आपके नाम के साथ']));
  expect(peekBackgroundAsset).toHaveBeenCalledWith(suvicharArtRequest('vishnu', 'mandir-jharokha'));
});

it('uses the same weekday card and a separate Home entry selector with tap recovery', async () => {
  day(27);
  const onPress = jest.fn();
  await act(async () => { tree = create(<SuvicharEntryCard lang="hi" testID="home-suvichar" onPress={onPress} />); });
  expect(texts()).toContain('शुभ मंगलवार भेजें');
  const entry = tree.root.findAll(n => n.props.testID === 'home-suvichar' && typeof n.props.onPress === 'function')[0];
  expect(typeof entry.props.onPressIn).toBe('function');
  expect(typeof entry.props.onPressOut).toBe('function');
  act(() => entry.props.onPress());
  expect(onPress).toHaveBeenCalledTimes(1);
});

it('rechecks the existing cache when Home returns from the composer', async () => {
  day(27);
  const onPress = jest.fn();
  await act(async () => { tree = create(<SuvicharEntryCard lang="hi" testID="home-suvichar" active onPress={onPress} />); });
  expect(texts()).toContain('ॐ');
  await act(async () => tree.update(<SuvicharEntryCard lang="hi" testID="home-suvichar" active={false} onPress={onPress} />));
  jest.mocked(peekBackgroundAsset).mockResolvedValueOnce('file:///hanuman.webp');
  await act(async () => tree.update(<SuvicharEntryCard lang="hi" testID="home-suvichar" active onPress={onPress} />));
  expect(tree.root.findByProps({ testID: 'open-suvichar-art' }).props.source).toEqual({ uri: 'file:///hanuman.webp' });
});
