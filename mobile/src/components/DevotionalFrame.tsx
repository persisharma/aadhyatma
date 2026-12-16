import { verseLinesForDisplay } from '@/utils/versePresentation';
import React, { useEffect, useState } from 'react';
import { Image, PixelRatio, Pressable, StyleSheet, Text, View, type StyleProp, type TextStyle, type ViewStyle } from 'react-native';
import type { Lang } from '@/data/gita/language';
import { devotionalSceneArt } from '@/data/devotionalScenes';
import { devotionalArtRequest, devotionalPlateArt } from '@/data/devotionalShareArt';
import { evictBackgroundAsset, subscribeBackgroundAsset } from '@/utils/backgroundAssetCache';
import { devotionalFrameSpec, devotionalFrameCanvas as canvas } from '@/data/devotionalFrameSpec';
import { devotionalFrameType as type, devotionalFrameColors } from '@/theme/devotionalFrame';
import { fontFamilies } from '@/theme/typography';
import { pick, isDevanagariLang } from '@/utils/localize';
import { splitDevotionalMeaning, type DevotionalArt } from '@/utils/devotionalShareLayout';
import { withMarkHeadroom } from '@/utils/markHeadroom';
import { DevotionalHeaderBrand, DevotionalFooterBrand } from './DevotionalBranding';

export function devotionalFace(lang: Lang): string {
  return lang === 'gu' ? fontFamilies.gujarati : lang === 'kn' ? fontFamilies.kannada : lang === 'te' ? fontFamilies.telugu : fontFamilies.sanskritLatin;
}
// Shared with every share card that sets tight Indic leading (utils/markHeadroom.ts).
export { withMarkHeadroom };
/**
 * Resolve a master from R2 through the shared download-once cache. Every slice of one
 * card subscribes to the same content hash, so a card costs one download. `failed`
 * reports a download that could not complete, so capture refuses instead of sharing
 * a card with missing artwork.
 */
function useDevotionalArt(art: DevotionalArt): { uri: string | null; failed: boolean } {
  const request = devotionalArtRequest(art);
  const url = request?.remoteUrl ?? null;
  const [state, setState] = useState<{ url: string | null; uri: string | null; failed: boolean }>({ url: null, uri: null, failed: false });
  useEffect(() => {
    if (!request) { setState({ url, uri: null, failed: true }); return; }
    let active = true;
    const unsubscribe = subscribeBackgroundAsset(request, local => { if (active) setState({ url, uri: local, failed: !local }); });
    return () => { active = false; unsubscribe(); };
    // The manifest URL identifies the master; request objects are rebuilt per render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [url]);
  return state.url === url ? state : { uri: null, failed: false };
}
/** One master image (or the paper colour while it downloads), reporting paint or failure. */
function MasterImage({ art, testID, style, resizeMode, onLoad, onError }: {
  art: DevotionalArt; testID?: string; style: { [key: string]: number | string };
  resizeMode: 'stretch' | 'cover'; onLoad?: () => void; onError?: () => void;
}) {
  const { uri, failed } = useDevotionalArt(art);
  useEffect(() => { if (failed) onError?.(); }, [failed]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!uri) return <View testID={testID} accessible={false} style={[style, { backgroundColor: devotionalFrameColors.paper }]} />;
  return <Image testID={testID} source={{ uri }} accessible={false} resizeMode={resizeMode} style={style} onLoad={onLoad}
    onError={() => { const request = devotionalArtRequest(art); if (request) void evictBackgroundAsset(request); onError?.(); }} />;
}
/** Clip the complete portrait master. Stretch only a specified plain-paper band. */
export function DevotionalSlice({ art, width, top, bottom, height, testID, onLoad, onError }: {
  art: DevotionalArt; width: number; top: number; bottom: number; height?: number;
  testID?: string; onLoad?: () => void; onError?: () => void;
}) {
  const displayHeight = height ?? (bottom - top) * width / canvas.width;
  // At natural scale every crop must use identical master dimensions, regardless of its height.
  const scaled = (px: number) => height == null ? px * width / canvas.width : px * height / (bottom - top);
  return <View pointerEvents="none" accessible={false} style={{ width, height: displayHeight, overflow: 'hidden' }}>
    <MasterImage art={devotionalPlateArt(art)} testID={testID} resizeMode="stretch"
      style={{ position: 'absolute', left: 0, top: scaled(-top), width, height: scaled(canvas.height) }}
      onLoad={onLoad} onError={onError} />
  </View>;
}
/** Two bounded paint events, with stale callbacks disabled on unmount. A broken
 * logo must never release a successful capture merely because its master decoded. */
function useBrandedPaint(onLoad?: () => void, onError?: () => void) {
  const active = React.useRef(true), failed = React.useRef(false), reported = React.useRef(false);
  const painted = React.useRef(new Set<string>());
  useEffect(() => { active.current = true; return () => { active.current = false; }; }, []);
  return {
    loaded(part: 'master' | 'brand') {
      if (!active.current || failed.current || reported.current) return;
      painted.current.add(part);
      if (painted.current.size === 2) { reported.current = true; onLoad?.(); }
    },
    error() {
      if (!active.current || failed.current) return;
      failed.current = true; onError?.();
    },
  };
}

type HeroProps = { art: DevotionalArt; lang: Lang; width: number; onLoad?: () => void; onError?: () => void };
export function DevotionalHero(props: HeroProps) {
  return <BrandedHero key={`${props.art}:${props.lang}`} {...props} />;
}
function BrandedHero({ art, lang, width, onLoad, onError }: HeroProps) {
  const h = devotionalFrameSpec(art).hero;
  const [paintedArt, setPaintedArt] = useState<DevotionalArt | null>(null);
  const paint = useBrandedPaint(onLoad, onError);
  const loaded = () => { setPaintedArt(art); paint.loaded('master'); };
  const failed = () => { setPaintedArt(null); paint.error(); };
  return <View testID="devotional-share-artwork">
    <View testID={`devotional-subject-${paintedArt === art ? art : `loading-${art}`}`} collapsable={false}>
      {art === 'prayer' ? <View style={{ height: h * width / canvas.width, overflow: 'hidden' }}>
        <MasterImage key={art} art={art} testID="devotional-hero-image" resizeMode="cover"
          style={{ width, height: h * width / canvas.width }} onLoad={loaded} onError={failed} />
      </View> : <DevotionalSlice key={art} art={art} width={width} top={0} bottom={h}
        testID="devotional-hero-image" onLoad={loaded} onError={failed} />}
    </View>
    <DevotionalHeaderBrand art={art} lang={lang} width={width} onLoad={() => paint.loaded('brand')} onError={failed} />
  </View>;
}
/** Mirror-tile a clean band of paper and rules into `height`, each tile `stretch`× the band, so a
 * tall box grows without smearing grain into streaks and each seam joins identical rows. */
function Tiles({ art, width, top, bottom, height, stretch, testID, onLoad, onError }: {
  art: DevotionalArt; width: number; top: number; bottom: number; height: number; stretch: number;
  testID?: string; onLoad?: () => void; onError?: () => void;
}) {
  const tile = (bottom - top) * width / canvas.width * stretch;
  const count = height > 0 ? Math.ceil(height / tile) : 0;
  const painted = React.useRef(new Set<number>());
  // Each index is checked at most once as paint events arrive, even in reverse
  // order. Do not rebuild/rescan an N-element array after every tile decode.
  const contiguousPainted = React.useRef(0);
  const previousCount = React.useRef(count);
  React.useLayoutEffect(() => {
    if (count < previousCount.current) {
      // Only committed removals invalidate paint; abandoned renders do not.
      for (const index of painted.current) if (index >= count) painted.current.delete(index);
      contiguousPainted.current = Math.min(contiguousPainted.current, count);
    }
    previousCount.current = count;
  }, [count]);
  const report = () => {
    while (contiguousPainted.current < count && painted.current.has(contiguousPainted.current)) contiguousPainted.current++;
    if (count > 0 && contiguousPainted.current >= count) onLoad?.();
  };
  React.useEffect(report, [count]); // eslint-disable-line react-hooks/exhaustive-deps
  return <View style={{ height, overflow: 'hidden' }}>
    {Array.from({ length: count }, (_, i) => <View key={i} style={i % 2 ? { transform: [{ scaleY: -1 }] } : undefined}>
      <DevotionalSlice art={art} width={width} top={top} bottom={bottom} height={tile} testID={testID}
        onLoad={() => { painted.current.add(i); report(); }} onError={onError} />
    </View>)}
  </View>;
}
/** Both decorated caps stay intact while the middle paper/vertical rules grow: stretched, or
 * mirror-tiled at `tile`× when the middle is a clean band and the box may grow very tall. */
function Panel({ art, width, top, bottom, topCap = 0, bottomCap = 0, tile, children, testID, contentStyle, onLoad, onError }: {
  art: DevotionalArt; width: number; top: number; bottom: number; topCap?: number; bottomCap?: number; tile?: number;
  children?: React.ReactNode; testID: string; contentStyle?: ViewStyle; onLoad?: () => void; onError?: () => void;
}) {
  const scale = width / canvas.width, minimum = (bottom - top) * scale;
  const [height, setHeight] = React.useState(minimum);
  const painted = React.useRef(new Set<string>());
  const paintedPart = (part: string) => { painted.current.add(part); if (painted.current.size === 1 + Number(topCap > 0) + Number(bottomCap > 0)) onLoad?.(); };
  const middle = Math.max(0, height - (topCap + bottomCap) * scale);
  return <View testID={testID} onLayout={e => setHeight(e.nativeEvent.layout.height)} style={{ minHeight: minimum }}>
    <View pointerEvents="none" accessible={false} style={StyleSheet.absoluteFill}>
      {topCap ? <DevotionalSlice art={art} width={width} top={top} bottom={top + topCap} onLoad={() => paintedPart('top')} onError={onError} /> : null}
      {tile ? <Tiles key={`${art}:${width}:${top}:${bottom}:${topCap}:${bottomCap}:${tile}`} art={art} width={width} top={top + topCap} bottom={bottom - bottomCap} height={middle} stretch={tile}
        testID={`${testID}-tile`} onLoad={() => paintedPart('middle')} onError={onError} />
        : <DevotionalSlice art={art} width={width} top={top + topCap} bottom={bottom - bottomCap}
          height={middle} testID={`${testID}-image`} onLoad={() => paintedPart('middle')} onError={onError} />}
      {bottomCap ? <DevotionalSlice art={art} width={width} top={bottom - bottomCap} bottom={bottom} onLoad={() => paintedPart('bottom')} onError={onError} /> : null}
    </View>
    <View style={contentStyle}>{children}</View>
  </View>;
}
/** Rows below the meaning box's 68px top cap that hold only paper and rules on every master
 * (a few above are the label dashes; below, some masters' corner curls begin, e.g. Durga +63). */
const BOX_TILE = [82, 128] as const;
export function DevotionalVerseBody({ header, onSourcePress, verse, verseRows, meaning, lang, art, verseStyle, meaningStyle, width = 540, exportMode = false, onLoad, onError }: {
  /** Explicit charan rows; each can wrap without joining the next row. */
  onSourcePress?: () => void;
  header: string; verse: string; verseRows?: readonly string[]; meaning: string; lang: Lang; art: DevotionalArt;
  verseStyle: TextStyle; meaningStyle: TextStyle; width?: number; inset?: number; exportMode?: boolean;
  onLoad?: () => void; onError?: () => void;
}) {
  const spec = devotionalFrameSpec(art), scale = width / canvas.width;
  const parts = splitDevotionalMeaning(meaning), face = devotionalFace(lang);
  const decoded = React.useRef(new Set<string>());
  // Source, verse, divider, meaning and closing divider; the explanation adds its divider and box.
  const mark = (id: string) => { decoded.current.add(id); if (decoded.current.size === (parts.commentary ? 7 : 5)) onLoad?.(); };
  // Preserve authored/charan boundaries at every size. Native Text wraps each
  // row and Panel grows vertically; no layout probe may join scripture rows.
  const shown = verseLinesForDisplay(verseRows ?? verse.trim().split('\n'), header).join('\n');
  const shortVerse = isDevanagariLang(lang) && !shown.includes('\n') && Array.from(shown).length <= 32;
  const shortMeaning = Array.from(parts.meaning).length < 55;
  // One calibrated size + one script-correct face for every header; long source
  // lines shrink-to-fit inside two lines instead of jumping size/face (which read
  // as the header flicking big↔small) or wrapping unbounded into the hero/divider.
  // Preserve the feather under the title at native height when the text wraps.
  const feather = art === 'vishvarupa' || art === 'krishna-arjuna' || art === 'krishna-sudama';
  const sourceCap = feather ? 60 : 28;
  const sourceGap = art in devotionalSceneArt ? sourceCap + 4 : 22;
  const sourceSize = spec.sourceFont * width / 540;
  const reading = { fontFamily: face, textAlign: 'center' as const, includeFontPadding: false };
  const bodyFace = isDevanagariLang(lang) ? shortMeaning ? fontFamilies.devanagari : type.bodyFace : face;
  const fontScale = exportMode ? 1 : PixelRatio.getFontScale();
  const fit = (style: StyleProp<TextStyle>, label = false): StyleProp<TextStyle> => {
    const flat = StyleSheet.flatten(style);
    const padded = withMarkHeadroom(flat, fontScale);
    if (!flat?.lineHeight || !flat.fontSize || lang === 'en') return padded;
    // Tight lines can clip marks below the baseline (notably the lower conjunct in అర్థం).
    // Reserve the lower half of the missing leading. Offset it in flow so the next
    // divider stays put. Keep the full space under labels.
    const below = Math.ceil((1.65 * flat.fontSize - flat.lineHeight) * fontScale / 2);
    if (below <= 0) return padded;
    return [padded, { paddingBottom: below, marginBottom: label ? 0 : -below }];
  };
  // The label starts in the painted gap. Keep it in normal flow so larger text
  // and below-baseline marks push the paragraph down instead of covering it.
  const boxLabel = (kind: 'meaning' | 'commentary', label: string, paragraph: StyleProp<TextStyle>) => {
    const baseSize = lang === 'en' ? 21 : art === 'vishnu' ? 30 : 42;
    // The longer commentary names must fit the same 100-unit gap between ornaments.
    const size = kind === 'meaning' ? baseSize : Math.min(baseSize, { hi: 42, mr: 42, gu: 42, kn: 32, te: 26, en: 17 }[lang]);
    const headroom = StyleSheet.flatten(paragraph)?.paddingTop;
    return <View style={{ alignItems: 'center', paddingTop: (art === 'vishnu' ? 31 : 30) * scale,
      minHeight: spec.meaningPad * scale, paddingBottom: (typeof headroom === 'number' ? headroom : 0) + 2 * scale }}>
      <Text testID={`devotional-${kind}-label`} allowFontScaling={!exportMode} adjustsFontSizeToFit minimumFontScale={0.7} numberOfLines={1}
        style={fit([reading, { width: 100 * scale, fontSize: size * scale, lineHeight: 44 * scale, color: '#7C210D' }], true)}>{label}</Text>
    </View>;
  };
  const boxContent = { paddingBottom: 22 * scale, paddingHorizontal: 86 * scale };
  const meaningText = fit([reading, meaningStyle, exportMode && { fontSize: shortMeaning ? 28 : lang === 'en' ? 23 : type.meaningSize, lineHeight: lang === 'kn' || lang === 'te' ? 38 : lang === 'gu' ? 34 : shortMeaning ? 34 : type.meaningLeading }, { color: '#602D0E', fontFamily: bodyFace }]);
  const commentaryText = fit([reading, meaningStyle, exportMode && { fontSize: shortMeaning || lang === 'en' ? 23 : type.commentarySize, lineHeight: lang === 'kn' || lang === 'te' ? 38 : lang === 'gu' ? 34 : type.commentaryLeading }, { color: '#602D0E', fontFamily: bodyFace }]);
  const linked = !exportMode && !!onSourcePress;
  const sourceLabel = <Text testID="devotional-share-source" allowFontScaling={!exportMode} adjustsFontSizeToFit numberOfLines={2} minimumFontScale={0.6} style={fit([reading, { fontSize: sourceSize, lineHeight: sourceSize * 1.3, color: '#7C210D', fontFamily: isDevanagariLang(lang) ? type.verseFace : face }])}>{linked ? header + '\u00a0›' : header}</Text>;
  return <View>
    <Panel art={art} width={width} top={spec.hero} bottom={spec.sourceEnd} bottomCap={sourceCap} testID="devotional-source-panel"
      contentStyle={{ paddingTop: spec.sourceTop * scale, paddingHorizontal: 120 * scale, paddingBottom: sourceGap * scale }} onLoad={() => mark('source')} onError={onError}>
      {linked ? <Pressable testID="daily-bhakti-source-link" accessibilityRole="link" accessibilityLabel={header}
        onPress={onSourcePress} style={{ minHeight: 44, justifyContent: 'center' }}>
        {sourceLabel}
      </Pressable> : sourceLabel}
    </Panel>
    <Panel art={art} width={width} top={spec.sourceEnd} bottom={spec.verseEnd} testID="devotional-verse-panel"
      // Use the paper inside the ornamental rules; extra inset here needlessly
      // wraps verses even when the surrounding card has room. Keep the reading
      // size and let Panel grow vertically rather than shrinking scripture.
      contentStyle={{ paddingHorizontal: 55 * scale }} onLoad={() => mark('verse')} onError={onError}>
      <Text testID="devotional-share-verse" allowFontScaling={!exportMode}
        style={fit([reading, verseStyle, exportMode && { fontSize: shortVerse ? 52 : lang === 'en' ? 27 : type.verseSize, lineHeight: shortVerse ? (spec.verseEnd - spec.sourceEnd) / 2 : lang === 'kn' || lang === 'te' ? 48 : lang === 'gu' ? 46 : type.verseLeading }, { color: '#2D1005', fontFamily: isDevanagariLang(lang) ? type.verseFace : face, transform: [{ translateY: shortVerse ? 16 * scale : 9 * scale }] }])}>{shown}</Text>
    </Panel>
    <DevotionalSlice art={art} width={width} top={spec.verseEnd} bottom={spec.meaningTop} testID="devotional-divider-image" onLoad={() => mark('divider')} onError={onError} />
    <Panel art={art} width={width} top={spec.meaningTop} bottom={spec.meaningBottom} topCap={68} bottomCap={48} testID="devotional-meaning-frame"
      onLoad={() => mark('meaning')} onError={onError} contentStyle={boxContent}>
      {boxLabel('meaning', pick(lang, { hi: 'अर्थ', en: 'Meaning', gu: 'અર્થ', kn: 'ಅರ್ಥ', mr: 'अर्थ', te: 'అర్థం' }), meaningText)}
      <Text testID="devotional-share-meaning" allowFontScaling={!exportMode}
        style={meaningText}>{parts.meaning}</Text>
    </Panel>
    {/* The explanation gets a twin of the meaning box behind the same lotus divider: its caps stay
        intact and its clean middle mirror-tiles, so any length keeps undistorted corners. Absent,
        nothing renders and the footer scenery rises to meet the reading instead of an empty band. */}
    {parts.commentary ? <>
      <DevotionalSlice art={art} width={width} top={spec.verseEnd} bottom={spec.meaningTop} testID="devotional-commentary-divider-image" onLoad={() => mark('commentLead')} onError={onError} />
      <Panel art={art} width={width} top={spec.meaningTop} bottom={spec.meaningBottom} topCap={BOX_TILE[0]} bottomCap={spec.meaningBottom - spec.meaningTop - BOX_TILE[1]} tile={3}
        testID="devotional-commentary-panel"
        onLoad={() => mark('comment')} onError={onError} contentStyle={boxContent}>
        {boxLabel('commentary', pick(lang, { hi: 'महत्त्व', en: 'Significance', gu: 'મહત્ત્વ', kn: 'ಮಹತ್ತ್ವ', mr: 'महत्त्व', te: 'మహత్త్వం' }), commentaryText)}
        <Text testID="devotional-share-commentary" allowFontScaling={!exportMode}
          style={commentaryText}>{parts.commentary}</Text>
      </Panel>
    </> : null}
    <DevotionalSlice art={art} width={width} top={spec.meaningBottom} bottom={spec.commentTop} testID="devotional-comment-divider-image" onLoad={() => mark('commentDivider')} onError={onError} />
  </View>;
}
type FooterProps = { art: DevotionalArt; width: number; onLoad?: () => void; onError?: () => void };
export function DevotionalFooter(props: FooterProps) {
  return <BrandedFooter key={props.art} {...props} />;
}
function BrandedFooter({ art, width, onLoad, onError }: FooterProps) {
  const paint = useBrandedPaint(onLoad, onError);
  return <View testID="devotional-footer" accessible accessibilityLabel="Vedansh.app">
    <DevotionalSlice art={art} width={width} top={canvas.footerTop} bottom={canvas.height}
      testID="devotional-footer-image" onLoad={() => paint.loaded('master')} onError={paint.error} />
    <DevotionalFooterBrand width={width} onLoad={() => paint.loaded('brand')} onError={paint.error} />
  </View>;
}
