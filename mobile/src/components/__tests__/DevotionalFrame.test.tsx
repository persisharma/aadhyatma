import React from 'react';
import { Image, View, StyleSheet } from 'react-native';
import { act, create, type ReactTestRenderer } from 'react-test-renderer';
import { DevotionalVerseBody, DevotionalFooter, DevotionalHero } from '../DevotionalFrame';
import manifest from '../../../assets/devotional-share/manifest.json';
import { devotionalArtRequest, devotionalSubjectArt, devotionalPlateArt } from '@/data/devotionalShareArt';
import * as devotionalArtData from '@/data/devotionalShareArt';
import { devotionalFrameSpec } from '@/data/devotionalFrameSpec';
import type { DevotionalArt } from '@/utils/devotionalShareLayout';
import { splitDevotionalMeaning } from '@/utils/devotionalShareLayout';

// The masters come from R2 through the download-once cache; tests resolve them to a local file.
jest.mock('@/utils/backgroundAssetCache', () => ({
  subscribeBackgroundAsset: (request: { key: string; ext: string }, listener: (uri: string | null) => void) => { listener(`file:///cache/${request.key}.${request.ext}`); return () => undefined; },
  evictBackgroundAsset: jest.fn(async () => undefined),
}));
it.each([288, 358, 540])('keeps readable verse type and lets the full paper width wrap at %s', width => {
  const verse = 'आशापाशशतैर्बद्धाः कामक्रोधपरायणाः। ईहन्ते कामभोगार्थमन्यायेनार्थसञ्चयान्।।16.12।।';
  let tree: ReactTestRenderer;
  act(() => { tree = create(<DevotionalVerseBody header="गीता · 16.12" verse={verse} meaning="अर्थ" lang="hi" art="krishna" width={width} verseStyle={{ fontSize: 22, lineHeight: 36 }} meaningStyle={{}} />); });
  const text = tree!.root.findByProps({ testID: 'devotional-share-verse' });
  expect(text.props.children).toBe(verse.replace('16.12।।', ''));
  expect(text.props.children).not.toContain('16.12');
  expect(StyleSheet.flatten(text.props.style).fontSize).toBe(22);
  expect(StyleSheet.flatten(text.parent!.props.style).paddingHorizontal).toBe(55 * width / 1080);
  expect(text.props.adjustsFontSizeToFit).toBeUndefined();
  expect(text.props.numberOfLines).toBeUndefined();
  expect(text.props.allowFontScaling).toBe(true);
  act(() => tree!.unmount());
});
describe('one charan per row', () => {
  const rows = ['सुनत सभय मन मुख मुसुकाई।', 'कहत दसानन सबहि सुनाई॥'], flow = rows.join(' ');
  const mount = (exportMode = false) => create(<DevotionalVerseBody header="सुंदरकाण्ड" verse={flow} verseRows={rows} meaning="अर्थ" lang="hi" art="hanuman"
    width={358} verseStyle={{ fontSize: 23, lineHeight: 36 }} meaningStyle={{}} exportMode={exportMode} />);
  const verse = (tree: ReactTestRenderer) => tree.root.findByProps({ testID: 'devotional-share-verse' });
  it('preserves charan boundaries even when a long row wraps on the phone', () => {
    let tree: ReactTestRenderer; act(() => { tree = mount(); });
    const text = verse(tree!);
    act(() => text.props.onTextLayout?.({ nativeEvent: { lines: Array.from({ length: 4 }, () => ({})) } }));
    expect(verse(tree!).props.children).toBe(rows.join('\n'));
    expect(StyleSheet.flatten(verse(tree!).props.style).opacity).toBeUndefined();
    act(() => tree!.unmount());
  });
  it('renders rows immediately without a hidden probe or timeout', () => {
    let tree: ReactTestRenderer; act(() => { tree = mount(); });
    expect(verse(tree!).props.children).toBe(rows.join('\n'));
    expect(verse(tree!).props.onTextLayout).toBeUndefined();
    expect(StyleSheet.flatten(verse(tree!).props.style).opacity).toBeUndefined();
    act(() => tree!.unmount());
  });
  it('shows the rows on the export card without probing', () => {
    let tree: ReactTestRenderer; act(() => { tree = mount(true); });
    expect(verse(tree!).props.children).toBe(rows.join('\n'));
    expect(verse(tree!).props.onTextLayout).toBeUndefined();
    expect(StyleSheet.flatten(verse(tree!).props.style).opacity).toBeUndefined();
    act(() => tree!.unmount());
  });
});
it('retains the complete long meaning and all commentary paragraphs', () => {
  const meaning = 'A complete meaning. '.repeat(100) + '\n\nFirst commentary.\n\nSecond commentary.';
  let tree: ReactTestRenderer;
  act(() => { tree = create(<DevotionalVerseBody header="Test" verse="Om" meaning={meaning} lang="en" art="shiva" verseStyle={{}} meaningStyle={{}} exportMode />); });
  const text = tree!.root.findByProps({ testID: 'devotional-share-meaning' });
  const commentary = tree!.root.findByProps({ testID: 'devotional-share-commentary' });
  expect(text.props.children + '\n\n' + commentary.props.children).toBe(meaning);
  expect(text.props.numberOfLines).toBeUndefined(); expect(text.props.adjustsFontSizeToFit).toBeUndefined();
  const frame = tree!.root.findByProps({ testID: 'devotional-meaning-frame' });
  const style = StyleSheet.flatten(frame.findAllByType(View).find(n => n.props.onLayout)?.props.style) ?? {};
  expect(StyleSheet.flatten(text.parent!.props.style).paddingHorizontal).toBeGreaterThan(20);
  expect(style.height).toBeUndefined(); expect(style.maxHeight).toBeUndefined(); act(() => tree!.unmount());
});
it('does not invent commentary', () => {
  expect(splitDevotionalMeaning('One complete paragraph.')).toEqual({ meaning: 'One complete paragraph.', commentary: '' });
  expect(splitDevotionalMeaning('')).toEqual({ meaning: '', commentary: '' });
});
it('keeps a lone heading paragraph with the paragraph it heads', () => {
  expect(splitDevotionalMeaning('महत्त्व:\n\nपूरा अर्थ।')).toEqual({ meaning: 'महत्त्व:\nपूरा अर्थ।', commentary: '' });
  expect(splitDevotionalMeaning('Significance:\n\nThe meaning.\n\nMore.')).toEqual({ meaning: 'Significance:\nThe meaning.', commentary: 'More.' });
  expect(splitDevotionalMeaning('He said: be steadfast.\n\nMore.')).toEqual({ meaning: 'He said: be steadfast.', commentary: 'More.' });
});
it('keeps the scenic footer after content', () => {
  let tree: ReactTestRenderer; act(() => { tree = create(<DevotionalFooter art="durga" width={324} />); });
  const footer = tree!.root.findByProps({ testID: 'devotional-footer' }), image = footer.findAllByType(Image)[0];
  let clip = image.parent!; while (clip.type !== View) clip = clip.parent!; // the slice's clipping box, above the R2 image wrapper
  expect(StyleSheet.flatten(clip.props.style).height).toBe(48);
  expect((StyleSheet.flatten(footer.props.style) ?? {}).position).toBeUndefined(); act(() => tree!.unmount());
});
it.each([288, 358, 540])('uses explicit full-master dimensions at width %s', width => {
  for (const art of ([...Object.keys(manifest.assets), ...Object.keys(manifest.subjects)] as DevotionalArt[]).filter(a => devotionalArtRequest(a))) {
    let tree: ReactTestRenderer; act(() => { tree = create(<><DevotionalHero art={art} lang="hi" width={width} /><DevotionalFooter art={art} width={width} /></>); });
    const images = tree!.root.findAllByType(Image);
    const footer = StyleSheet.flatten(images.find(n => n.props.testID === 'devotional-footer-image')!.props.style);
    expect(footer.width).toBe(width); expect(footer.height).toBe(width * 1456 / 1080); expect(footer.top).toBe(-width * 1296 / 1080);
    const hero = StyleSheet.flatten(images.find(n => n.props.testID === 'devotional-hero-image')!.props.style);
    expect(hero.width).toBe(width); expect(hero.height).toBe(art === 'prayer' ? devotionalFrameSpec(art).hero * width / 1080 : width * 1456 / 1080); act(() => tree!.unmount());
  }
});
it('uses the shared approved flute branding on the text-free Mahakaal hero and footer', () => {
  const original = devotionalArtData.devotionalArtRequest;
  const spy = jest.spyOn(devotionalArtData, 'devotionalArtRequest').mockImplementation(art => original(art === 'mahakaal' ? 'shiva' : art));
  let tree: ReactTestRenderer;
  act(() => { tree = create(<><DevotionalHero art="mahakaal" lang="hi" width={360} /><DevotionalFooter art="mahakaal" width={360} /></>); });
  expect(tree!.root.findByProps({ testID: 'devotional-header-brand' }).findAllByType(Image)).toHaveLength(1);
  expect(tree!.root.findByProps({ testID: 'devotional-domain-suffix' }).props.children).toBe('.app');
  expect(tree!.root.findAllByType(Image).map(n => n.props.testID)).toEqual(['devotional-hero-image', 'vedansh-wordmark-hi', 'devotional-footer-image', 'vedansh-wordmark-en']);
  act(() => tree!.unmount());
  spy.mockRestore();
});
it('grows the meaning box without distorting decorative caps or hiding scripture', () => {
  let tree: ReactTestRenderer; act(() => { tree = create(<DevotionalVerseBody header="Test" verse="A complete verse" meaning={'Complete meaning. '.repeat(200)} lang="en" art="vishnu" verseStyle={{}} meaningStyle={{}} exportMode />); });
  const frame = tree!.root.findByProps({ testID: 'devotional-meaning-frame' });
  const caps = () => frame.findAllByType(Image).filter(n => !n.props.testID).map(n => StyleSheet.flatten(n.props.style));
  const before = caps(); act(() => frame.findAllByType(View).find(n => n.props.onLayout)!.props.onLayout({ nativeEvent: { layout: { height: 1200 } } }));
  expect(caps()).toEqual(before); expect(tree!.root.findByProps({ testID: 'devotional-share-verse' }).props.numberOfLines).toBeUndefined(); act(() => tree!.unmount());
});
it('boxes a long explanation like the meaning, caps intact and a mirror-tiled middle', () => {
  const meaning = 'The meaning.\n\n' + 'A long explanation that keeps going. '.repeat(60);
  const width = 540, spec = devotionalFrameSpec('hanuman'), tile = (128 - 82) * 3 * width / 1080;
  const minimum = (spec.meaningBottom - spec.meaningTop) * width / 1080, caps = minimum - tile / 3;
  let tree: ReactTestRenderer; act(() => { tree = create(<DevotionalVerseBody header="Test" verse="Om" meaning={meaning} lang="hi" art="hanuman" verseStyle={{}} meaningStyle={{}} width={width} exportMode />); });
  const panel = tree!.root.findAllByProps({ testID: 'devotional-commentary-panel' }).find(n => n.props.onLayout)!;
  act(() => panel.props.onLayout({ nativeEvent: { layout: { height: caps + tile * 3.5 } } }));
  const tiles = panel.findAllByType(Image).filter(n => n.props.testID === 'devotional-commentary-panel-tile');
  expect(tiles).toHaveLength(4);
  // Alternate tiles flip so every seam joins identical rows.
  expect(panel.findAllByType(View).filter(n => StyleSheet.flatten(n.props.style)?.transform)).toHaveLength(2);
  expect(tree!.root.findByProps({ testID: 'devotional-commentary-label' }).props.children).toBe('महत्त्व');
  expect(tree!.root.findAllByProps({ testID: 'devotional-commentary-divider-image' }).length).toBeGreaterThan(0);
  expect(tree!.root.findByProps({ testID: 'devotional-share-commentary' }).props.children).toContain('A long explanation');
  act(() => tree!.unmount());
});
it('collapses the explanation box to nothing when the verse has meaning only', () => {
  let tree: ReactTestRenderer; act(() => { tree = create(<DevotionalVerseBody header="Test" verse="Om" meaning="Just a meaning, no explanation." lang="en" art="krishna" verseStyle={{}} meaningStyle={{}} exportMode />); });
  // No empty band before the footer scenery — the box is simply not rendered.
  expect(tree!.root.findAllByProps({ testID: 'devotional-commentary-panel' })).toHaveLength(0);
  act(() => tree!.unmount());
});
it('keeps the source header one calibrated size and script-correct face, long or short', () => {
  const render = (header: string) => {
    let tree: ReactTestRenderer; act(() => { tree = create(<DevotionalVerseBody header={header} verse="Om" meaning="A meaning." lang="hi" art="krishna" verseStyle={{}} meaningStyle={{}} exportMode />); });
    const source = tree!.root.findByProps({ testID: 'devotional-share-source' }); const style = StyleSheet.flatten(source.props.style);
    const out = { size: style.fontSize, face: style.fontFamily, fit: source.props.adjustsFontSizeToFit, lines: source.props.numberOfLines };
    act(() => tree!.unmount()); return out;
  };
  const short = render('श्रीकृष्ण'), long = render('श्रीमद्भगवद्गीता · अध्याय २, श्लोक ४७');
  expect(short.size).toBe(long.size); expect(short.face).toBe(long.face);
  expect(long.fit).toBe(true); expect(long.lines).toBe(2);
});
it.each(['hi', 'en', 'gu', 'kn', 'mr', 'te'] as const)('gives every %s first line room for the marks above it', lang => {
  const meaning = 'हे लक्ष्मण! धनुष-बाण लाओ, मैं अग्निबाण से समुद्र को सोख डालूँ। '.repeat(3) + '\n\nमूर्ख से विनय।';
  let tree: ReactTestRenderer; act(() => { tree = create(<DevotionalVerseBody header="सुंदरकाण्ड · चौपाई ५८·१" verse="लछिमन बान सरासन आनू।" meaning={meaning} lang={lang} art="hanuman" verseStyle={{}} meaningStyle={{}} exportMode />); });
  for (const id of ['source', 'verse', 'meaning', 'commentary'].map(k => `devotional-share-${k}`).concat('devotional-meaning-label')) {
    const s = StyleSheet.flatten(tree!.root.findByProps({ testID: id }).props.style);
    expect(s.paddingTop ?? 0).toBeGreaterThanOrEqual(1.53 * s.fontSize - s.lineHeight);
    expect((s.paddingTop ?? 0) + (s.marginTop ?? 0)).toBe(0);
  }
  act(() => tree!.unmount());
});

it.each([288, 358, 540])('keeps lower Telugu marks inside both label boxes at %s dp', width => {
  let tree: ReactTestRenderer;
  act(() => { tree = create(<DevotionalVerseBody header="భగవద్గీత" verse="ఓం" meaning={'అర్థం\n\nవివరణ'}
    lang="te" art="gajendra" width={width} verseStyle={{}} meaningStyle={{}} exportMode={width === 540} />); });
  for (const id of ['devotional-meaning-label', 'devotional-commentary-label']) {
    const label = tree!.root.findByProps({ testID: id });
    const s = StyleSheet.flatten(label.props.style);
    // The smaller commentary face already has extra leading. The full-size
    // meaning needs additional room below its otherwise clipped last mark.
    const lowerSpace = (s.lineHeight - s.fontSize) / 2 + (s.paddingBottom ?? 0);
    expect(lowerSpace).toBeGreaterThanOrEqual(0.3 * s.fontSize);
    if (id === 'devotional-meaning-label') expect(s.fontSize).toBeCloseTo(42 * width / 1080);
    else expect(s.width).toBeGreaterThanOrEqual(3.6 * s.fontSize);
    expect(s.position).not.toBe('absolute');
    expect(label.props.numberOfLines).toBe(1);
    const slot = StyleSheet.flatten(label.parent!.props.style);
    expect(slot.minHeight).toBeCloseTo(devotionalFrameSpec('gajendra').meaningPad * width / 1080);
    expect(slot.paddingBottom).toBeGreaterThan(0);
  }
  act(() => tree!.unmount());
});

it.each([
  ['en', 'Significance', 5.45],
  ['kn', 'ಮಹತ್ತ್ವ', 3],
  ['te', 'మహత్త్వం', 3.6],
] as const)('fits the full %s commentary heading between the painted ornaments', (lang, heading, ems) => {
  let tree: ReactTestRenderer;
  act(() => { tree = create(<DevotionalVerseBody header="Ram Stuti" verse="Om" meaning={'Meaning.\n\nCommentary.'}
    lang={lang} art="gauri" width={540} verseStyle={{}} meaningStyle={{}} exportMode />); });
  const label = tree!.root.findByProps({ testID: 'devotional-commentary-label' });
  const style = StyleSheet.flatten(label.props.style);
  expect(label.props.children).toBe(heading);
  // Full untruncated advances measured with the app fonts at 540 dp.
  expect(style.width).toBe(50);
  expect(style.fontSize * ems).toBeLessThanOrEqual(style.width);
  expect(tree!.root.findByProps({ testID: 'devotional-share-commentary' }).props.children).toBe('Commentary.');
  act(() => tree!.unmount());
});

it.each((Object.keys(devotionalSubjectArt) as (keyof typeof devotionalSubjectArt)[]).filter(a => devotionalArtRequest(a)))('uses the same complete %s master for scene, reading areas and footer', art => {
  let tree: ReactTestRenderer;
  act(() => { tree = create(<><DevotionalHero art={art} lang="hi" width={324} /><DevotionalVerseBody header="Source" verse="Om" meaning="Complete meaning." lang="hi" art={art} width={324} verseStyle={{}} meaningStyle={{}} /><DevotionalFooter art={art} width={324} /></>); });
  const hero = tree!.root.findAllByType(Image).find(n => n.props.testID === 'devotional-hero-image')!;
  expect(hero.props.source).toEqual({ uri: `file:///cache/${devotionalArtRequest(art)!.key}.webp` });
  expect(hero.props.resizeMode).toBe('stretch');
  expect(StyleSheet.flatten(hero.props.style).height).toBe(1456 * 324 / 1080);
  let clip = hero.parent!; while (clip.type !== View) clip = clip.parent!;
  expect(StyleSheet.flatten(clip.props.style).height).toBe(devotionalFrameSpec(art).hero * 324 / 1080);
  expect(devotionalPlateArt(art)).toBe(art);
  for (const image of tree!.root.findAllByType(Image).filter(n => n !== hero && !n.props.testID?.startsWith('vedansh-wordmark-'))) {
    expect(image.props.source).toEqual({ uri: `file:///cache/${devotionalArtRequest(art)!.key}.webp` });
  }
  act(() => tree!.unmount());
});

it('does not report a subject ready until its native image decodes, including source switches', () => {
  let tree: ReactTestRenderer;
  const ready = jest.fn(), error = jest.fn();
  act(() => { tree = create(<DevotionalHero art="lakshmi" lang="hi" width={324} onLoad={ready} onError={error} />); });
  expect(tree!.root.findAllByProps({ testID: 'devotional-subject-lakshmi' })).toHaveLength(0);
  act(() => { for (const image of tree!.root.findAllByType(Image)) image.props.onLoad(); });
  expect(tree!.root.findAllByProps({ testID: 'devotional-subject-lakshmi' }).length).toBeGreaterThan(0);
  expect(ready).toHaveBeenCalledTimes(1);
  act(() => { tree!.update(<DevotionalHero art="kali" lang="hi" width={324} onLoad={ready} onError={error} />); });
  expect(tree!.root.findAllByProps({ testID: 'devotional-subject-kali' })).toHaveLength(0);
  act(() => tree!.root.findAllByType(Image).find(n => n.props.testID === 'devotional-hero-image')!.props.onError());
  expect(error).toHaveBeenCalledTimes(1);
  expect(tree!.root.findAllByProps({ testID: 'devotional-subject-kali' })).toHaveLength(0);
  act(() => { for (const image of tree!.root.findAllByType(Image)) image.props.onLoad(); });
  expect(tree!.root.findAllByProps({ testID: 'devotional-subject-kali' }).length).toBeGreaterThan(0);
  act(() => tree!.unmount());
});

describe('R2 master states', () => {
  const cache = jest.requireMock('@/utils/backgroundAssetCache') as { subscribeBackgroundAsset: unknown };
  const original = cache.subscribeBackgroundAsset;
  afterEach(() => { cache.subscribeBackgroundAsset = original; });
  it('shows paper and reports nothing while the master downloads', () => {
    cache.subscribeBackgroundAsset = () => () => undefined;
    const onLoad = jest.fn(), onError = jest.fn();
    let tree: ReactTestRenderer; act(() => { tree = create(<DevotionalFooter art="durga" width={324} onLoad={onLoad} onError={onError} />); });
    expect(tree!.root.findAllByType(Image).filter(n => n.props.testID === 'devotional-footer-image')).toHaveLength(0);
    expect(tree!.root.findAllByType(Image).filter(n => n.props.testID === 'vedansh-wordmark-en')).toHaveLength(1);
    expect(StyleSheet.flatten(tree!.root.findAllByType(View).find(n => n.props.testID === 'devotional-footer-image')!.props.style).backgroundColor).toBe('#FAE7BE');
    expect(onLoad).not.toHaveBeenCalled(); expect(onError).not.toHaveBeenCalled(); act(() => tree!.unmount());
  });
  it('reports an error when the master cannot be downloaded, so capture refuses', () => {
    cache.subscribeBackgroundAsset = (_: unknown, listener: (uri: string | null) => void) => { listener(null); return () => undefined; };
    const onError = jest.fn();
    let tree: ReactTestRenderer; act(() => { tree = create(<DevotionalFooter art="durga" width={324} onError={onError} />); });
    expect(onError).toHaveBeenCalledTimes(1); act(() => tree!.unmount());
  });
  it('paints the cached local file once downloaded', () => {
    let tree: ReactTestRenderer; act(() => { tree = create(<DevotionalFooter art="durga" width={324} />); });
    expect(tree!.root.findAllByType(Image).find(n => n.props.testID === 'devotional-footer-image')!.props.source).toEqual({ uri: expect.stringMatching(/^file:\/\/\/cache\/[0-9a-f]{16}\.webp$/) });
    act(() => tree!.unmount());
  });
});

it('waits for unique tile paints in any order and rechecks tiles removed then added by layout', () => {
  const ready = jest.fn();
  const width = 540, spec = devotionalFrameSpec('hanuman'), tile = (128 - 82) * 3 * width / 1080;
  const caps = (spec.meaningBottom - spec.meaningTop) * width / 1080 - tile / 3;
  let tree: ReactTestRenderer;
  act(() => { tree = create(<DevotionalVerseBody header="Test" verse="Om" meaning={'Meaning.\n\n' + 'Commentary. '.repeat(60)} lang="en" art="hanuman" verseStyle={{}} meaningStyle={{}} width={width} exportMode onLoad={ready} />); });
  const panel = () => tree!.root.findAllByProps({ testID: 'devotional-commentary-panel' }).find(n => n.props.onLayout)!;
  const size = (count: number) => act(() => panel().props.onLayout({ nativeEvent: { layout: { height: caps + tile * (count - .5) } } }));
  const tiles = () => panel().findAllByType(Image).filter(n => n.props.testID === 'devotional-commentary-panel-tile');
  const paint = (indices: number[]) => act(() => { for (const i of indices) tiles()[i].props.onLoad(); });
  size(4);
  act(() => { for (const image of tree!.root.findAllByType(Image)) if (image.props.testID !== 'devotional-commentary-panel-tile') image.props.onLoad?.(); });
  paint([3, 2, 1, 3]); expect(ready).not.toHaveBeenCalled();
  paint([0]); expect(ready).toHaveBeenCalled(); ready.mockClear();
  size(7); paint([6, 5, 6]); expect(ready).not.toHaveBeenCalled();
  paint([4]); expect(ready).toHaveBeenCalled();
  size(3); ready.mockClear(); size(7);
  expect(ready).not.toHaveBeenCalled();
  paint([6, 5, 4]); expect(ready).not.toHaveBeenCalled();
  paint([3]); expect(ready).toHaveBeenCalled();
  act(() => tree!.unmount());
});
