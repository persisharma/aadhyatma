import React from 'react';
import { AppState, Pressable, TextInput, View } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import SuvicharScreen from '../SuvicharScreen';
import SuvicharCard from '@/components/SuvicharCard';
import SuvicharThoughtPicker from '@/components/SuvicharThoughtPicker';
import { suvicharDeities } from '@/data/suvichar';
import { suvicharThoughtsFor, sourceForSuvichar } from '@/data/suvicharContent';
import SuvicharPresetPicker from '@/components/SuvicharPresetPicker';
import { suvicharDay, suvicharTemplatesFor } from '@/data/suvicharTemplates';
// Built when called, so it pairs thoughts for the faked date rather than the import-time date.
const templatesToday = () => suvicharTemplatesFor(suvicharDay(new Date()));
import AsyncStorage from '@react-native-async-storage/async-storage';
import type { ShareableCard } from '@/utils/shareVerse';
jest.mock('@/components/ReaderHeader', () => () => null);
jest.mock('@/components/SuvicharCard', () => 'SuvicharCard');
jest.mock('@/components/SuvicharPresetPicker', () => 'SuvicharPresetPicker');
jest.mock('@/components/SuvicharThoughtPicker', () => 'SuvicharThoughtPicker');
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: 'hi' }) }));
jest.mock('@react-navigation/native', () => ({ useNavigation: () => ({ goBack: jest.fn(), setParams: mockSetParams }) }));
jest.mock('react-native-safe-area-context', () => ({ SafeAreaView: 'SafeAreaView' }));
// Capture, picker and delivery belong to the shared provider (its own suites); this screen hands it the card.
const mockSetParams=jest.fn();
const mockShare = jest.fn(async (..._args: unknown[]) => undefined);
jest.mock('@/utils/shareVerse', () => ({ useShare: () => ({ share: mockShare, dismiss: jest.fn(), busy: false }) }));
const sharedCard = () => mockShare.mock.calls[mockShare.mock.calls.length - 1][0] as ShareableCard;
// The photo picker and face detector are native; these suites cover a binary without them.
jest.mock('@/utils/suvicharPhoto', () => ({ isSenderPhotoAvailable: () => false, senderPhotoUri: () => null, pickSenderPhoto: jest.fn(async () => null), deleteSenderPhoto: jest.fn() }));
jest.mock('@/utils/backgroundAssetCache', () => ({ subscribeBackgroundAsset: jest.fn(() => () => undefined) }));
jest.mock('@react-native-async-storage/async-storage', () => ({ __esModule: true, default: { getItem: jest.fn(async () => null), setItem: jest.fn(async () => undefined) } }));
let tree: ReactTestRenderer;
async function flush() { await act(async () => { for (let i = 0; i < 8; i++) await Promise.resolve(); }); }
async function mount(custom = true) { await act(async () => { tree = create(<SuvicharScreen />); }); await flush(); if (custom) act(() => node('suvichar-mode-custom').props.onPress()); }
const pickDeity = (deity: string) => act(() => tree.root.findByType(SuvicharPresetPicker).props.onSelect(templatesToday().find(t => t.kind === 'daily' && t.deity === deity)!));
const node = (id: string) => tree.root.findAllByProps({ testID: id }).find(n => typeof n.props.onPress === 'function' || typeof n.props.onChangeText === 'function')!;
const nameToggle = () => tree.root.findAllByProps({ testID: 'suvichar-name-toggle' }).find(n => typeof n.props.onValueChange === 'function')!;
// Only Date is faked; promises, frames and timers stay real. Tests run on Sunday 25 October 2026 unless they pick a day.
const day = (date: number) => jest.useFakeTimers({ now: new Date(2026, 9, date, 9), doNotFake: ['hrtime', 'nextTick', 'performance', 'queueMicrotask',
  'requestAnimationFrame', 'cancelAnimationFrame', 'requestIdleCallback', 'cancelIdleCallback', 'setImmediate', 'clearImmediate', 'setInterval', 'clearInterval', 'setTimeout', 'clearTimeout'] });
beforeEach(() => { jest.clearAllMocks(); day(25); jest.spyOn(global, 'requestAnimationFrame').mockImplementation(cb => { cb(0); return 0; }); });
afterEach(async () => { if (tree) act(() => tree.unmount()); await flush(); jest.restoreAllMocks(); jest.useRealTimers(); });
it('retains the sender through deity/frame changes and saves the latest name', async () => {
  await mount();
  act(() => node('suvichar-name').props.onChangeText('Sharma family'));
  pickDeity('rama');
  act(() => node('suvichar-frame-pushp-aangan').props.onPress());
  await flush();
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ name: 'Sharma family', deity: 'rama', frame: 'pushp-aangan' });
  const calls = jest.mocked(AsyncStorage.setItem).mock.calls;
  expect(JSON.parse(calls[calls.length - 1][1]).name).toBe('Sharma family');
});
it('selects Ram Lalla, saves the approved generated card and hands its selected frame and sender to sharing', async () => {
  await mount();
  act(() => node('suvichar-name').props.onChangeText('Sharma family'));
  pickDeity('ram-lalla');
  act(() => node('suvichar-frame-bhakti-patra').props.onPress());
  act(() => node('suvichar-favorite').props.onPress());
  await flush();
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ deity: 'ram-lalla', frame: 'bhakti-patra', name: 'Sharma family' });
  const stored = JSON.parse(jest.mocked(AsyncStorage.setItem).mock.calls.at(-1)![1]);
  expect(stored.favorites).toEqual(expect.arrayContaining([expect.objectContaining({ deity: 'ram-lalla', frame: 'bhakti-patra', name: 'Sharma family' })]));
  act(() => tree.root.findByType(SuvicharCard).props.onReady(true));
  await act(async () => node('suvichar-share').props.onPress());
  const element = sharedCard().render({ lang: 'hi', onReady: jest.fn() }) as React.ReactElement<Record<string, unknown>>;
  expect(element.props).toMatchObject({ deity: 'ram-lalla', frame: 'bhakti-patra', name: 'Sharma family', width: 540 });
  expect(sharedCard().caption('hi').label).toBe('श्री राम लला');
});
it('shares nothing before art readiness, then hands the provider the branded card', async () => {
  await mount(); expect(node('suvichar-share').props.disabled).toBe(true);
  await act(async () => node('suvichar-share').props.onPress()); expect(mockShare).not.toHaveBeenCalled();
  act(() => tree.root.findByType(SuvicharCard).props.onReady(true));
  await act(async () => node('suvichar-share').props.onPress());
  expect(mockShare).toHaveBeenCalledTimes(1);
  // Same flow as the Daily Bhakti card: 540 dp natural width, waits for its art, prints its own brand.
  expect(sharedCard()).toMatchObject({ kind: 'card', width: 540, awaitsArt: true, branded: true });
  expect(mockShare.mock.calls[0][1]).toBe('hi');
});
it('rejects stale ready callbacks after name changes', async () => {
  await mount(); const stale = tree.root.findByType(SuvicharCard).props.onReady;
  act(() => node('suvichar-name').props.onChangeText('Patel family'));
  act(() => stale(true)); expect(node('suvichar-share').props.disabled).toBe(true);
});
it('keeps the sender when selecting a festival and restores a saved favorite', async () => {
  await mount(false); act(() => node('suvichar-name').props.onChangeText('Sharma family'));
  act(() => node('suvichar-presets-wish').props.onPress());
  act(() => tree.root.findByType(SuvicharPresetPicker).props.onSelect(templatesToday().find(t => t.id === 'wish-diwali')!));
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ deity: 'lakshmi', name: 'Sharma family', original: false });
  act(() => node('suvichar-favorite').props.onPress());
  expect(node('suvichar-favorite').props.accessibilityState.selected).toBe(true);
  act(() => node('suvichar-mode-custom').props.onPress());
  pickDeity('rama');
  act(() => node('suvichar-saved-0').props.onPress());
  expect(tree.root.findByType(SuvicharCard).props.deity).toBe('lakshmi');
});
it('captions WhatsApp with the invite link and sends the wish as text with the sender', async () => {
  await mount(); act(() => node('suvichar-name').props.onChangeText('Sharma family'));
  act(() => tree.root.findByType(SuvicharCard).props.onReady(true));
  await act(async () => node('suvichar-share').props.onPress());
  const card = sharedCard();
  expect(card.message?.('hi')).toContain('https://vedansh.app/get');
  expect(card.text?.('hi')).toContain('Sharma family');
  expect(card.text?.('hi')).toContain(tree.root.findByType(SuvicharCard).props.message);
});

it('chooses a fresh reflection while preserving the sender and frame', async () => {
  await mount(); act(() => node('suvichar-name').props.onChangeText('Sharma family'));
  act(() => node('suvichar-frame-bhakti-patra').props.onPress());
  act(() => node('suvichar-next').props.onPress());
  const first = tree.root.findByType(SuvicharCard).props.message;
  act(() => node('suvichar-next').props.onPress());
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ name: 'Sharma family', frame: 'bhakti-patra' });
  expect(tree.root.findByType(SuvicharCard).props.message).not.toBe(first);
});

it('keeps a ready card shareable when its selected frame is tapped again', async () => {
  await mount(); act(() => tree.root.findByType(SuvicharCard).props.onReady(true));
  act(() => node('suvichar-frame-mandir-jharokha').props.onPress());
  expect(node('suvichar-share').props.disabled).toBe(false);
});

it('mounts the same card for the capture: deity, frame, message, sender and 540 dp width', async () => {
  await mount(); const props = tree.root.findByType(SuvicharCard).props;
  act(() => props.onReady(true));
  await act(async () => node('suvichar-share').props.onPress());
  const onReady = jest.fn();
  const element = sharedCard().render({ lang: 'hi', onReady }) as React.ReactElement<Record<string, unknown>>;
  expect(element.props).toMatchObject({ deity: props.deity, frame: props.frame, message: props.message, name: props.name, width: 540, onReady });
});

it('opens ready-made cards first and shares one without editing a message', async () => {
  await mount(false);
  expect(node('suvichar-mode-ready').props.accessibilityState.selected).toBe(true);
  expect(node('suvichar-message').props.value).toBe('');
  act(() => node('suvichar-presets-daily').props.onPress());
  const picker = tree.root.findByType(SuvicharPresetPicker);
  expect(picker.props.templates).toHaveLength(suvicharDeities.length);
  act(() => node('suvichar-name').props.onChangeText('Sharma family'));
  const preset = templatesToday().find(t => t.id === 'daily-salasar-balaji')!;
  act(() => picker.props.onSelect(preset));
  const card = tree.root.findByType(SuvicharCard).props;
  expect(card).toMatchObject({ deity: 'salasar-balaji', frame: preset.frame, message: preset.messageHi, name: 'Sharma family', original: true });
  act(() => card.onReady(true));
  await act(async () => node('suvichar-share').props.onPress());
  expect(mockShare).toHaveBeenCalledTimes(1);
});

it('offers seven ready-made wishes and keeps the selected card when switching to customize', async () => {
  await mount(false); act(() => node('suvichar-presets-wish').props.onPress());
  const picker = tree.root.findByType(SuvicharPresetPicker);
  expect(picker.props.templates).toHaveLength(7);
  const diwali = templatesToday().find(t => t.id === 'wish-diwali')!;
  act(() => picker.props.onSelect(diwali));
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ deity: 'lakshmi', original: false, message: diwali.messageHi });
  act(() => node('suvichar-mode-custom').props.onPress());
  expect(node('suvichar-message').props.value).toBe(diwali.messageHi);
});

it('picks deities from compact painted tiles in custom mode', async () => {
  await mount();
  const picker = tree.root.findByType(SuvicharPresetPicker);
  expect(picker.props).toMatchObject({ compact: true }); expect(picker.props.templates).toHaveLength(suvicharDeities.length);
  expect(picker.props.testIDFor(picker.props.templates[0])).toBe(`suvichar-deity-${picker.props.templates[0].deity}`);
  pickDeity('rama');
  expect(tree.root.findByType(SuvicharCard).props.deity).toBe('rama');
  expect(tree.root.findByType(SuvicharPresetPicker).props.selectedId).toBe(templatesToday().find(t => t.kind === 'daily' && t.deity === 'rama')!.id);
});

it('offers message editing on ready-made cards', async () => {
  await mount(false);
  const preset = templatesToday().find(t => t.id === 'daily-salasar-balaji')!;
  act(() => tree.root.findByType(SuvicharPresetPicker).props.onSelect(preset));
  expect(node('suvichar-message').props.value).toBe(preset.messageHi);
  act(() => node('suvichar-message').props.onChangeText('आपका दिन मंगलमय हो।'));
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ message: 'आपका दिन मंगलमय हो।', original: false });
});

it('asks for the sender once, then shows it as an editable row', async () => {
  jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(JSON.stringify({ deity: 'krishna', frame: 'mandir-jharokha', message: '', name: 'Sharma family', favorites: [] }));
  await mount(false);
  expect(tree.root.findAllByProps({ testID: 'suvichar-name' })).toHaveLength(0);
  act(() => node('suvichar-name-row').props.onPress());
  expect(node('suvichar-name').props.value).toBe('Sharma family');
  act(() => node('suvichar-name').props.onChangeText('Patel family'));
  act(() => node('suvichar-name').props.onBlur());
  expect(tree.root.findAllByProps({ testID: 'suvichar-name' })).toHaveLength(0);
  expect(tree.root.findByType(SuvicharCard).props.name).toBe('Patel family');
});

it('switches the sender line off and on without clearing the saved name', async () => {
  jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(JSON.stringify({ deity: 'krishna', frame: 'mandir-jharokha', message: '', name: 'Sharma family', favorites: [] }));
  await mount(false);
  expect(nameToggle().props.value).toBe(true);
  act(() => tree.root.findByType(SuvicharCard).props.onReady(true));
  act(() => nameToggle().props.onValueChange(false));
  await flush();
  expect(tree.root.findByType(SuvicharCard).props.name).toBe('');
  expect(tree.root.findAllByProps({ testID: 'suvichar-name-row' })).toHaveLength(0);
  expect(tree.root.findAllByProps({ testID: 'suvichar-name' })).toHaveLength(0);
  // The card changed, so the old readiness cannot unlock sharing.
  expect(node('suvichar-share').props.disabled).toBe(true);
  const calls = jest.mocked(AsyncStorage.setItem).mock.calls;
  expect(JSON.parse(calls[calls.length - 1][1])).toMatchObject({ name: 'Sharma family', nameOn: false });
  act(() => tree.root.findByType(SuvicharCard).props.onReady(true));
  await act(async () => node('suvichar-share').props.onPress());
  expect(sharedCard().text?.('hi')).not.toContain('Sharma family');
  expect((sharedCard().render({ lang: 'hi', onReady: jest.fn() }) as React.ReactElement<Record<string, unknown>>).props.name).toBe('');
  act(() => node('suvichar-favorite').props.onPress());
  await flush();
  expect(JSON.parse(calls[calls.length - 1][1]).favorites[0]).toMatchObject({ name: '' });
  expect(JSON.parse(calls[calls.length - 1][1]).name).toBe('Sharma family');
  act(() => nameToggle().props.onValueChange(true));
  expect(tree.root.findByType(SuvicharCard).props.name).toBe('Sharma family');
  expect(node('suvichar-name-row')).toBeTruthy();
});

it('restores a nameless favorite without erasing the saved sender', async () => {
  const f = { deity: 'lakshmi', frame: 'pushp-aangan', message: '', name: '' };
  jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(JSON.stringify({ deity: 'krishna', frame: 'mandir-jharokha', message: '', name: 'Sharma family', favorites: [f, { ...f, deity: 'rama', name: 'Patel family' }] }));
  await mount(false);
  act(() => node('suvichar-saved-0').props.onPress());
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ deity: 'lakshmi', name: '' });
  expect(nameToggle().props.value).toBe(false);
  expect(node('suvichar-favorite').props.accessibilityState.selected).toBe(true);
  act(() => nameToggle().props.onValueChange(true));
  expect(tree.root.findByType(SuvicharCard).props.name).toBe('Sharma family');
  act(() => node('suvichar-saved-1').props.onPress());
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ deity: 'rama', name: 'Patel family' });
  expect(nameToggle().props.value).toBe(true);
});

it('keeps the saved sender when an Explore hand-off arrives without a name', async () => {
  jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(JSON.stringify({ deity: 'krishna', frame: 'mandir-jharokha', message: '', name: 'Sharma family', favorites: [] }));
  const route = { key: 'explore', name: 'Suvichar' as const, params: { exploreDraft: { name: '  ', deity: 'ram-darbar' as const } } };
  await act(async () => { tree = create(<SuvicharScreen route={route} />); }); await flush();
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ deity: 'ram-darbar', name: '' });
  act(() => nameToggle().props.onValueChange(true));
  expect(tree.root.findByType(SuvicharCard).props.name).toBe('Sharma family');
});

it('titles the shared text of a wish “शुभकामनाएँ”', async () => {
  await mount(false);
  act(() => node('suvichar-presets-wish').props.onPress());
  act(() => tree.root.findByType(SuvicharPresetPicker).props.onSelect(templatesToday().find(t => t.id === 'wish-diwali')!));
  act(() => tree.root.findByType(SuvicharCard).props.onReady(true));
  await act(async () => node('suvichar-share').props.onPress());
  expect(sharedCard().text?.('hi').split('\n')[0]).toBe('शुभकामनाएँ');
});

describe('weekday cards', () => {
  const card = () => tree.root.findByType(SuvicharCard).props;
  const stored = (prefs: object) => jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(JSON.stringify({ deity: 'krishna', frame: 'mandir-jharokha', message: '', name: '', favorites: [], ...prefs }));

  it('opens a weekday on its own card: day title, that day’s deity and a day-free reflection', async () => {
    day(27); await mount(false);
    expect(node('suvichar-presets-vaar').props.accessibilityState.selected).toBe(true);
    const picker = tree.root.findByType(SuvicharPresetPicker);
    expect(picker.props.templates.map((t: { id: string }) => t.id)).toEqual(['hanuman', 'salasar-balaji'].flatMap(d => ['mandir-jharokha', 'pushp-aangan', 'bhakti-patra'].map(f => `vaar-${d}-${f}`)));
    expect(picker.props.selectedId).toBe('vaar-hanuman-mandir-jharokha');
    expect(card()).toMatchObject({ deity: 'hanuman', title: 'शुभ मंगलवार', message: templatesToday().find(t => t.kind === 'daily' && t.deity === 'hanuman')!.messageHi, original: true });
    expect(node('suvichar-message').props.value).toBe('');
  });

  it('shows Vishnu as Surya-Narayan on Sunday', async () => {
    await mount(false);
    expect(node('suvichar-presets-vaar').props.accessibilityState.selected).toBe(true);
    expect(card()).toMatchObject({ deity: 'vishnu', title: 'शुभ रविवार' });
  });

  it('keeps the saved frame, and never replaces a message the reader wrote', async () => {
    day(27); stored({ frame: 'bhakti-patra' }); await mount(false);
    expect(card()).toMatchObject({ deity: 'hanuman', frame: 'bhakti-patra', title: 'शुभ मंगलवार' });
    act(() => tree.unmount());
    stored({ frame: 'pushp-aangan', message: 'मेरा अपना संदेश' }); await mount(false);
    expect(card()).toMatchObject({ deity: 'krishna', frame: 'pushp-aangan', message: 'मेरा अपना संदेश', title: undefined });
  });

  it('drops the title for another card and restores it from a weekday tile, keeping it through a new reflection', async () => {
    day(27); await mount(false);
    act(() => node('suvichar-presets-daily').props.onPress());
    act(() => tree.root.findByType(SuvicharPresetPicker).props.onSelect(templatesToday().find(t => t.id === 'daily-rama')!));
    expect(card()).toMatchObject({ deity: 'rama', title: undefined });
    act(() => node('suvichar-presets-vaar').props.onPress());
    const picker = tree.root.findByType(SuvicharPresetPicker);
    act(() => picker.props.onSelect(picker.props.templates.find((t: { id: string }) => t.id === 'vaar-salasar-balaji-pushp-aangan')));
    expect(card()).toMatchObject({ deity: 'salasar-balaji', frame: 'pushp-aangan', title: 'शुभ मंगलवार' });
    expect(tree.root.findByType(SuvicharPresetPicker).props.selectedId).toBe('vaar-salasar-balaji-pushp-aangan');
    const first = card().message;
    act(() => node('suvichar-next').props.onPress());
    expect(card().title).toBe('शुभ मंगलवार'); expect(card().message).not.toBe(first);
  });

  it('rolls over to the new day on return, and a saved weekday card never names a past day', async () => {
    let onChange: (state: string) => void = () => undefined;
    jest.spyOn(AppState, 'addEventListener').mockImplementation((_, handler) => { onChange = handler as typeof onChange; return { remove: jest.fn() } as never; });
    day(27); await mount(false);
    act(() => node('suvichar-favorite').props.onPress());
    const calls = jest.mocked(AsyncStorage.setItem).mock.calls; await flush();
    expect(JSON.parse(calls[calls.length - 1][1]).favorites[0]).toMatchObject({ deity: 'hanuman', vaar: true });
    act(() => card().onReady(true)); expect(node('suvichar-share').props.disabled).toBe(false);
    day(28); act(() => onChange('active'));
    expect(card()).toMatchObject({ deity: 'ganesha', title: 'शुभ बुधवार' });
    expect(node('suvichar-share').props.disabled).toBe(true);
    act(() => node('suvichar-saved-0').props.onPress());
    expect(card()).toMatchObject({ deity: 'hanuman', title: 'शुभ बुधवार' });
  });
});

it('browses a late catalogue entry, shares its reference, restores it from favorites and drops the reference on edit', async () => {
  await mount();pickDeity('krishna');
  act(() => node('suvichar-browse-thoughts').props.onPress());
  expect(tree.root.findByType(SuvicharThoughtPicker).props.visible).toBe(true);
  const late = suvicharThoughtsFor('krishna').find(t => t.id === 'SV-0099')!;
  act(() => tree.root.findByType(SuvicharThoughtPicker).props.onSelect(late));
  let card = tree.root.findByType(SuvicharCard).props;
  expect(card.message).toBe(late.hi);expect(card.attribution).toContain(sourceForSuvichar(late).referenceHi);
  // The source is credited on the card, but never a tappable external link in the composer (RULEBOOK §11.16).
  expect(tree.root.findAll(n => n.props.testID === 'suvichar-source-link').length).toBe(0);
  expect(tree.root.findAll(n => n.props.accessibilityRole === 'link').length).toBe(0);
  act(() => node('suvichar-favorite').props.onPress());
  act(() => card.onReady(true));await act(async () => node('suvichar-share').props.onPress());
  expect(sharedCard().text?.('hi')).toContain(card.attribution);
  act(() => node('suvichar-message').props.onChangeText('मेरा अपना नया संदेश'));
  expect(tree.root.findByType(SuvicharCard).props.attribution).toBeUndefined();
  act(() => node('suvichar-saved-0').props.onPress());
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ message: late.hi, attribution: card.attribution });
});

it('switches a supplied thought with its deity while preserving custom writing', async () => {
  await mount();pickDeity('krishna');act(() => node('suvichar-next').props.onPress());
  pickDeity('ganesha');
  const card = tree.root.findByType(SuvicharCard).props;
  expect(suvicharThoughtsFor('ganesha').some(t => t.hi === card.message)).toBe(true);
  expect(card.attribution).toBe('वेदांश · मौलिक विचार');
  act(() => node('suvichar-message').props.onChangeText('मेरी शुभकामना'));
  pickDeity('rama');expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ message: 'मेरी शुभकामना', attribution: undefined });
});

it('shares and persists an approved humility thought as a Vedansh original and restores its complete favorite', async () => {
  await mount(); pickDeity('hanuman');
  act(() => node('suvichar-browse-thoughts').props.onPress());
  const thought = suvicharThoughtsFor('hanuman').find(t => t.id === 'VD-0055')!;
  act(() => tree.root.findByType(SuvicharThoughtPicker).props.onSelect(thought));
  let card = tree.root.findByType(SuvicharCard).props;
  expect(card).toMatchObject({ deity: 'hanuman', message: thought.hi, attribution: 'वेदांश · मौलिक विचार' });
  act(() => node('suvichar-favorite').props.onPress());
  await flush();
  const writes = jest.mocked(AsyncStorage.setItem).mock.calls;
  const saved = JSON.parse(writes[writes.length - 1][1]);
  expect(saved.thoughtId).toBe(thought.id);
  expect(saved.favorites[0]).toMatchObject({ thoughtId: thought.id, message: thought.hi });
  act(() => card.onReady(true));
  await act(async () => node('suvichar-share').props.onPress());
  expect(sharedCard().text?.('hi')).toContain(thought.hi);
  expect(sharedCard().text?.('hi')).toContain('वेदांश · मौलिक विचार');
  expect(sharedCard().text?.('hi')).not.toContain('हनुमान चालीसा');
  act(() => node('suvichar-message').props.onChangeText('हमारे परिवार की प्रार्थना'));
  expect(tree.root.findByType(SuvicharCard).props.attribution).toBeUndefined();
  act(() => node('suvichar-saved-0').props.onPress());
  card = tree.root.findByType(SuvicharCard).props;
  expect(card).toMatchObject({ message: thought.hi, attribution: 'वेदांश · मौलिक विचार' });
  // A cold remount rotates the supplied main message, but keeps the stable favorite.
  act(() => tree.unmount());
  jest.mocked(AsyncStorage.getItem).mockResolvedValueOnce(JSON.stringify(saved));
  await mount();
  act(() => node('suvichar-saved-0').props.onPress());
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({ message: thought.hi, attribution: 'वेदांश · मौलिक विचार' });
});

it('applies an Explore draft once and clears its route handoff',async()=>{
  const route={key:'explore',name:'Suvichar' as const,params:{exploreDraft:{name:'Prashant',deity:'ram-darbar' as const}}};
  await act(async()=>{tree=create(<SuvicharScreen route={route}/>);});await flush();
  expect(tree.root.findByType(SuvicharCard).props).toMatchObject({name:'Prashant',deity:'ram-darbar'});
  act(()=>tree.update(<SuvicharScreen route={route}/>));await flush();
  expect(mockSetParams).toHaveBeenCalledTimes(1);
  expect(mockSetParams).toHaveBeenCalledWith({exploreDraft:undefined});
});

it('keeps the exact text being typed when replacing a doha, including spaces between words', async () => {
  await mount();
  pickDeity('krishna');
  act(() => node('suvichar-browse-thoughts').props.onPress());
  const doha = suvicharThoughtsFor('krishna').find(t => t.id === 'DH-kabir-doha-sumiran')!;
  act(() => tree.root.findByType(SuvicharThoughtPicker).props.onSelect(doha));
  expect(tree.root.findByType(SuvicharCard).props.attribution).toBeTruthy();

  for (const value of [' ', '', 'Our ', 'Our family ', 'Our family wishes']) {
    act(() => node('suvichar-message').props.onChangeText(value));
    expect(node('suvichar-message').props.value).toBe(value);
  }
  const card = tree.root.findByType(SuvicharCard).props;
  expect(card.message).toBe('Our family wishes');
  expect(card.attribution).toBeUndefined();
});
