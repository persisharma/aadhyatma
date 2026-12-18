import React, { useMemo, useState } from 'react';
import { Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GRAHA_REFERENCE } from '@/panchang/grahaReference';
import { BHAVA_PLAIN } from '@/panchang/grahaReadingContent';
import { computeGocharSnapshot } from '@/panchang/gochar';
import { RASHI_NAMES_EN, RASHI_NAMES_HI, type Graha, type KundaliChart } from '@/panchang/kundali';
import { signLordOf } from '@/panchang/kundaliBasis';
import { learningReadings } from '@/panchang/kundaliLearning';
import { wholeSignView, type ChartOrigin } from '@/panchang/kundaliViews';
import { titleLeading } from '@/utils/langType';
import { GOCHAR_GREEN, gocharDate, gocharDegrees, gocharLabel } from './gocharFormat';
import KundaliArtwork from './KundaliArtwork';
import { KundaliChartGlance } from './KundaliChartGlance';
import { KundaliChartGrid } from './KundaliChartGrid';
import { ChartFigure, SudarshanWheel } from './KundaliChartFigures';
import { chartCopy } from './kundaliChartCopy';
import { CalculationDetails, PersonalReading, Relationship, useReadingUI } from './KundaliLearning';

const origins = ['lagna', 'moon', 'sun'] as const;
const layouts = { north: 'picture', south: 'south', list: 'topics' } as const;
type Layout = keyof typeof layouts;
type Props = {
  chart: KundaliChart;
  at: Date;
  origin: ChartOrigin;
  onOrigin: (origin: ChartOrigin) => void;
  overlay: boolean;
  onOverlay: (overlay: boolean) => void;
  layout: Layout;
  onLayout: (layout: Layout) => void;
  onGochar: (all?: boolean) => void;
  onTransit: (graha: Graha, house?: number) => void;
  onReading: (graha: Graha) => void;
  onReference: (graha: Graha) => void;
  focused?: boolean;
  house?: number | null;
  onHouse?: (house: number | null) => void;
};

type ChakraState = { list: boolean; selected: number };
type Detail = { kind: 'house'; number: number } | { kind: 'planet'; graha: Graha };
type Sheet = Detail | { kind: 'help' } | { kind: 'chakra' };

function useChartUI() {
  const ui = useReadingUI();
  const { lang, factor, colors } = ui;
  const copy = useMemo(() => chartCopy(lang), [lang]);
  return {
    ...ui, copy, gochar: gocharLabel(lang),
    layoutLabel: lang === 'hi' ? { ...ui.label, fontFamily: ui.title.fontFamily, fontSize: 14 * factor } : ui.label,
    house: (h: number) => copy.house + ' ' + h,
    shortSign: (s: number) => ui.c(RASHI_NAMES_HI[s], RASHI_NAMES_EN[s]),
    topic: (h: number) => ui.m(BHAVA_PLAIN[h - 1].shortHi, BHAVA_PLAIN[h - 1].shortEn),
    people: (names: Graha[]) => names.map(ui.name).join(', ') || copy.empty,
    small: { ...ui.label, color: colors.inkSoft, fontSize: 12 * factor, lineHeight: 20 * factor },
    value: { ...ui.title, fontSize: 18 * factor, lineHeight: titleLeading(18 * factor) },
    card: { ...ui.card, backgroundColor: colors.cardSurface },
    divider: { borderTopWidth: 1, borderTopColor: colors.divider },
  };
}

export type ChartUI = ReturnType<typeof useChartUI>;
type UI = ChartUI;
type Views = Record<ChartOrigin, ReturnType<typeof wholeSignView>>;

function Row({ ui, id, label, art, heading, title, detail, line, onPress }: {
  ui: UI; id?: string; label?: string; art?: Graha | 'lagna'; heading?: string; title: string;
  detail: string; line?: boolean; onPress: () => void;
}) {
  return <Pressable testID={id} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
    style={({ pressed }) => [styles.row, line && ui.divider, pressed && { backgroundColor: ui.colors.goldTint }]}>
    {art && <KundaliArtwork name={art} size={38} />}
    <View style={styles.flex}>
      {!!heading && <Text style={ui.label}>{heading}</Text>}
      <Text style={ui.value}>{title}</Text>
      <Text style={ui.body}>{detail}</Text>
    </View>
    <Text style={[ui.title, { color: ui.colors.saffronDeep }]}>›</Text>
  </Pressable>;
}

function Segment({ ui, id, title, selected, onPress, vertical, chartLayout }: {
  ui: UI; id: string; title: string; selected: boolean; onPress: () => void; vertical?: boolean; chartLayout?: boolean;
}) {
  return <Pressable accessibilityRole="tab" accessibilityState={{ selected }} testID={id} onPress={onPress}
    style={[styles.segment, vertical && styles.full, selected && { backgroundColor: ui.colors.goldChipBg }]}>
    <Text style={[chartLayout ? ui.layoutLabel : ui.label, styles.center]}>{title}</Text>
  </Pressable>;
}

function Controls({ ui, views, props, onCompare }: { ui: UI; views: Views; props: Props; onCompare: () => void }) {
  const { width, fontScale } = useWindowDimensions();
  const { origin, onOrigin, overlay, onOverlay, layout, onLayout } = props;
  const { copy, colors } = ui;
  const space = width / (fontScale * ui.factor);
  const wrapToggle = space < (ui.lang === 'hi' ? 360 : 425);
  const vertical = space < 280;
  const stacked = space < 360 || ui.factor > 1;
  return <>
    <View style={[styles.origins, space < 255 && styles.column]}>
      {origins.map(id => {
        const selected = origin === id;
        const sign = views[id].houses[0];
        return <Pressable key={id} testID={'kundali-origin-' + id} accessibilityRole="button"
          accessibilityLabel={copy[id] + ' · ' + ui.house(1) + ' · ' + ui.sign(sign)}
          accessibilityState={{ selected }} onPress={() => onOrigin(id)}
          style={[ui.card, styles.origin, stacked && styles.column, space < 255 && styles.full,
            selected && { borderColor: colors.saffron, backgroundColor: colors.brandIvory }]}>
          <KundaliArtwork name={id} size={stacked ? 36 : 29} />
          <View style={styles.shrink}>
            <Text style={[ui.label, stacked && styles.center]}>{copy[id]}</Text>
            <Text style={[ui.body, stacked && styles.center]}>{ui.shortSign(sign)}</Text>
          </View>
        </Pressable>;
      })}
    </View>
    <View style={[styles.controls, wrapToggle && styles.column]}>
      <View accessibilityRole="tablist" style={[ui.card, styles.segments, wrapToggle ? styles.full : styles.flex, vertical && styles.column]}>
        {(Object.keys(layouts) as Layout[]).map(id => <Segment key={id} ui={ui} title={copy[id]}
          chartLayout vertical={vertical} id={'kundali-view-' + layouts[id]} selected={layout === id} onPress={() => onLayout(id)} />)}
        <Pressable testID="kundali-chakra" accessibilityRole="button" accessibilityLabel={copy.chakra}
          accessibilityHint={copy.compare} onPress={onCompare}
          style={[styles.segment, !vertical && styles.compare, vertical && styles.full]}>
          <Text style={[ui.layoutLabel, styles.center]}>{copy.sudarshan}</Text>
        </Pressable>
      </View>
      <Pressable testID="kundali-gochar-overlay" accessibilityRole="switch" accessibilityState={{ checked: overlay }}
        accessibilityLabel={ui.gochar} onPress={() => onOverlay(!overlay)} style={styles.toggle}>
        <Text style={ui.small}>{ui.gochar}</Text>
        <View style={[styles.track, { backgroundColor: overlay ? GOCHAR_GREEN : colors.inkMuted, alignItems: overlay ? 'flex-end' : 'flex-start' }]}>
          <View style={[styles.knob, { backgroundColor: colors.brandIvory }]} />
        </View>
      </Pressable>
    </View>
  </>;
}

export function KundaliChartViews(props: Props) {
  const { chart, at, origin, overlay, layout, onGochar, onTransit, onReference } = props;
  const ui = useChartUI();
  const { copy, colors } = ui;
  const views = useMemo(() => ({
    lagna: wholeSignView(chart, 'lagna'), moon: wholeSignView(chart, 'moon'), sun: wholeSignView(chart, 'sun'),
  }), [chart]);
  const snapshot = useMemo(() => overlay ? computeGocharSnapshot(chart, at) : null, [overlay, chart, at]);
  const stamp = snapshot ? gocharDate(at, ui.lang) : '';
  // The host may restore this house after a transit detour. Other sheets are local.
  const [localHouse, setLocalHouse] = useState<number | null>(null);
  const house = props.house === undefined ? localHouse : props.house;
  const setHouse = props.onHouse ?? setLocalHouse;
  const [panel, setPanel] = useState<'help' | 'chakra' | null>(null);
  const [pendingTransit, setPendingTransit] = useState<{ graha: Graha; house: number } | null>(null);
  const [trail, setTrail] = useState<Detail[]>([]);
  const [chakra, setChakra] = useState<ChakraState>({ list: false, selected: 1 });
  const comparisonOffset = React.useRef(0);
  const [comparison, setComparison] = useState<ChartOrigin | null>(null);
  const activeOrigin = comparison ?? origin;
  const selected = views[activeOrigin];
  const close = () => {
    setHouse(null);
    setPendingTransit(null);
    setTrail([]);
    setPanel(null);
    setComparison(null);
  };
  // UIKit can only present the next Modal once the previous one has dismissed.
  // Android does not emit onDismiss, so close and switch in one state update.
  const handoff = (graha: Graha, number: number) => {
    // Removing the host house suspends the local trail. Restoring that same
    // house on Back reveals the nested planet/house the reader left.
    setPendingTransit(null);
    setHouse(null);
    onTransit(graha, house ?? number);
  };
  const openTransit = (graha: Graha, number: number) => {
    if (Platform.OS === 'ios') setPendingTransit({ graha, house: number });
    else handoff(graha, number);
  };
  const push = (item: Detail) => setTrail(previous => [...previous, item]);
  const leaveComparison = () => {
    setComparison(null);
    setTrail([]);
  };
  const back = () => {
    if (!trail.length) close();
    else if (panel === 'chakra' && trail.length === 1) leaveComparison();
    else setTrail(previous => previous.slice(0, -1));
  };
  const root: Sheet | null = panel ? { kind: panel } : house ? { kind: 'house', number: house } : null;
  const sheet: Sheet | null = props.focused === false || !root ? null : trail.length ? trail[trail.length - 1] : root;
  const [showSignals, setShowSignals] = useState(true);
  const tones = useMemo(() => new Map(learningReadings(chart, at).map(card => [card.graha, card.tone])), [chart, at]);
  const signals = showSignals && tones.size > 0;
  const cells = views[origin].houses.map((index, i) => {
    const birth = chart.grahas.filter(p => p.rashiIndex === index).map(p => p.graha);
    const today = snapshot?.transits.filter(p => p.transitRashiIndex === index).map(p => p.graha) ?? [];
    const caption = ui.house(i + 1) + ' · ' + ui.sign(index);
    const care = signals ? birth.filter(g => tones.get(g) === 'care') : [];
    const hint = care.length ? '\n◆ ' + copy.care + ' · ' + ui.people(care) : '';
    const detail = copy.birth + ' · ' + ui.people(birth) + hint + (overlay ? '\n+ ' + ui.gochar + ' · ' + ui.people(today) : '');
    return { index, birth, today, care, sign: ui.shortSign(index), label: [caption, ui.topic(i + 1), detail].join(' · ') };
  });
  const legend = copy.birth + (overlay ? ' + ' + ui.gochar : '');
  return <View>
    <Controls ui={ui} views={views} props={props} onCompare={() => {
      comparisonOffset.current = 0;
      setChakra({ list: false, selected: 1 });
      setPanel('chakra');
    }} />
    <View style={styles.key}>
      <Text style={[ui.small, { color: colors.ink }]}>{copy.birth}</Text>
      {overlay && <Text style={[ui.small, { color: GOCHAR_GREEN }]}>{'+ ' + ui.gochar}</Text>}
      <Text style={[ui.small, styles.right]}>{overlay ? stamp : [copy[origin], ui.house(1), cells[0].sign].join(' · ')}</Text>
    </View>
    {layout === 'list' ? <KundaliChartGrid cells={cells} ui={ui} onOpen={setHouse} /> : <ChartFigure cells={cells} lang={ui.lang} south={layout === 'south'} overlay={overlay}
      origin={copy[origin]} legend={legend} onOpen={setHouse} />}
    <KundaliChartGlance ui={ui} cells={cells} tones={tones} signals={signals} onSignals={setShowSignals}
      stamp={stamp} onBirth={tones.size ? props.onReading : props.onReference} onTransit={onTransit} />
    <View style={styles.between}>
      <Pressable accessibilityRole="button" testID="kundali-chart-help" onPress={() => setPanel('help')} style={styles.link}>
        <Text style={ui.label}>{copy.help} ⓘ</Text>
      </Pressable>
      <Pressable accessibilityRole="button" testID="kundali-explore-gochar" onPress={() => onGochar()} style={styles.link}>
        <Text style={ui.label}>{copy.explore} ›</Text>
      </Pressable>
    </View>
    <Text style={[ui.small, styles.note]}>{copy.sharing}</Text>
    {sheet && <ChartSheet ui={ui} sheet={sheet} comparisonOffset={comparisonOffset} nested={trail.length > 0} onBack={back}
      visible={!pendingTransit} onDismiss={() => pendingTransit && handoff(pendingTransit.graha, pendingTransit.house)}
      onClose={close} origin={activeOrigin}>
      {sheet.kind === 'chakra' && <Comparison ui={ui} views={views} state={chakra} onChange={setChakra}
        onOpen={(id, number) => {
          setComparison(id);
          push({ kind: 'house', number });
        }} />}
      {sheet.kind === 'help' && <>
        <Text style={ui.body}>{copy[`${layout}Help`]}</Text>
        <Text style={ui.body}>{copy.legend}</Text>
        <Text style={ui.small}>{copy.fixed}</Text>
      </>}
      {sheet.kind === 'house' && <HouseDetail key={sheet.number} ui={ui} chart={chart} view={selected}
        number={sheet.number} snapshot={panel ? null : snapshot} stamp={stamp} onPlanet={graha => push({ kind: 'planet', graha })}
        onGochar={() => { close(); onGochar(true); }} onTransit={graha => openTransit(graha, sheet.number)} />}
      {sheet.kind === 'planet' && <PlanetDetail key={sheet.graha} ui={ui} chart={chart} at={at} view={selected} graha={sheet.graha}
        onHouse={number => push({ kind: 'house', number })} onReference={() => {
          if (props.focused === undefined) close();
          onReference(sheet.graha);
        }} />}
    </ChartSheet>}
  </View>;
}

function ChartSheet({ ui, sheet, comparisonOffset, nested, onBack, onClose, origin, visible, onDismiss, children }: React.PropsWithChildren<{
  ui: UI; sheet: Sheet; nested: boolean; onBack: () => void; onClose: () => void; origin: ChartOrigin;
  visible: boolean; onDismiss: () => void; comparisonOffset: React.RefObject<number>;
}>) {
  const insets = useSafeAreaInsets();
  const { colors, copy } = ui;
  const title = sheet.kind === 'house' ? ui.house(sheet.number) + ' · ' + ui.topic(sheet.number)
    : sheet.kind === 'planet' ? ui.name(sheet.graha) : sheet.kind === 'chakra' ? copy.chakra : copy.reading;
  const closeLabel = ui.lang === 'en' ? 'Close Kundali explanation' : copy.close;
  const backLabel = ui.lang === 'en' ? 'Back in Kundali explanation' : copy.back;
  const doneLabel = ui.lang === 'en' ? 'Done with Kundali explanation' : copy.done;
  const scroll = React.useRef<ScrollView>(null);
  React.useLayoutEffect(() => {
    scroll.current?.scrollTo({ y: sheet.kind === 'chakra' ? comparisonOffset.current : 0, animated: false });
  }, [title, sheet.kind, comparisonOffset]);
  return <Modal visible={visible} onDismiss={onDismiss} transparent animationType="slide" onRequestClose={onBack}>
    <View style={[styles.scrim, { backgroundColor: colors.modalBackdrop, paddingTop: insets.top }]}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
      <View accessibilityViewIsModal style={[styles.sheet, { backgroundColor: colors.parchmentSoft, paddingBottom: Math.max(insets.bottom, 12) }]}>
        <View style={[styles.handle, { backgroundColor: colors.cardActiveBorder }]} />
        <View style={styles.between}>
          {sheet.kind === 'help' ? <View /> : <KundaliArtwork name={sheet.kind === 'planet' ? sheet.graha : origin} size={56} />}
          <Pressable accessibilityRole="button" accessibilityLabel={closeLabel} style={[ui.card, styles.close]} onPress={onClose}>
            <Text style={[ui.title, { color: colors.saffronDeep }]}>×</Text>
          </Pressable>
        </View>
        <ScrollView ref={scroll} contentContainerStyle={styles.sheetBody}
          onScroll={sheet.kind === 'chakra' ? event => { comparisonOffset.current = event.nativeEvent.contentOffset.y; } : undefined}
          scrollEventThrottle={32}>
          <Text accessibilityRole="header" style={ui.title}>{title}</Text>
          {children}
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel={nested ? backLabel : doneLabel}
          onPress={onBack} style={[styles.button, { backgroundColor: colors.saffronTint }]}>
          <Text style={ui.label}>{nested ? copy.back : copy.done}</Text>
        </Pressable>
      </View>
    </View>
  </Modal>;
}

function HouseDetail({ ui, chart, view, number, snapshot, stamp, onPlanet, onGochar, onTransit }: {
  ui: UI; chart: KundaliChart; view: Views[ChartOrigin]; number: number;
  snapshot: ReturnType<typeof computeGocharSnapshot> | null; stamp: string;
  onPlanet: (graha: Graha) => void; onGochar: () => void; onTransit: (graha: Graha) => void;
}) {
  const { copy, colors } = ui;
  const sign = view.houses[number - 1];
  const origin = copy[view.origin];
  const meaning = BHAVA_PLAIN[number - 1];
  const natal = chart.grahas.filter(p => p.rashiIndex === sign);
  const today = snapshot?.transits.filter(p => p.transitRashiIndex === sign) ?? [];
  const ruler = view.placements.find(p => p.graha === signLordOf(sign))!;
  const rows = (positions: readonly { graha: Graha; degreeInRashi: number }[], transit: boolean) =>
    <View style={ui.card}>{positions.length ? positions.map(({ graha, degreeInRashi }, i) =>
      <Row key={graha} ui={ui} id={(transit ? 'kundali-transit-' : 'kundali-birth-') + graha}
        art={graha} title={ui.name(graha)} detail={ui.shortSign(sign) + ' · ' + gocharDegrees(degreeInRashi)}
        line={i > 0} onPress={() => transit ? onTransit(graha) : onPlanet(graha)} />
    ) : <Text testID={transit ? 'kundali-empty-transits' : 'kundali-empty-house'} style={[ui.body, styles.pad]}>
      {transit || snapshot ? copy.empty : copy.emptyHelp}
    </Text>}</View>;
  return <>
    <Text style={ui.body}>{origin} · {ui.sign(sign)}</Text>
    <Text style={[ui.body, { color: colors.ink }]}>{ui.m(meaning.hi, meaning.en)}</Text>
    <Text style={ui.label}>{copy.atBirth}</Text>
    {rows(natal, false)}
    {snapshot ? <>
      <Text style={ui.label}>{ui.gochar} · {stamp}</Text>
      {rows(today, true)}
      <Pressable accessibilityRole="button" testID="kundali-see-transits" onPress={onGochar}
        style={[styles.button, { backgroundColor: colors.saffronDeep }]}>
        <Text style={[ui.label, { color: colors.brandIvory }]}>{copy.seeAll}</Text>
      </Pressable>
    </> : <>
      <Text style={ui.label}>{copy.ruler}</Text>
      <View style={ui.card}>
        <Row ui={ui} id="kundali-house-ruler" art={ruler.graha}
          label={ui.lang === 'en' ? 'Follow house ruler ' + ui.name(ruler.graha) : undefined}
          title={ui.name(ruler.graha) + ' · ' + ui.house(ruler.house)}
          detail={origin + ' · ' + ui.shortSign(ruler.rashiIndex)} onPress={() => onPlanet(ruler.graha)} />
      </View>
    </>}
  </>;
}

function PlanetDetail({ ui, chart, at, view, graha, onHouse, onReference }: {
  ui: UI; chart: KundaliChart; at: Date; view: Views[ChartOrigin]; graha: Graha;
  onHouse: (number: number) => void; onReference: () => void;
}) {
  const { copy } = ui;
  const natal = chart.grahas.find(p => p.graha === graha)!;
  const placed = view.placements.find(p => p.graha === graha)!;
  const reference = GRAHA_REFERENCE[graha];
  // Only this position label rotates. Personal meaning, degree and basis stay natal.
  const card = useMemo(() => learningReadings(chart, at).find(c => c.graha === graha), [chart, at, graha]);
  return <>
    <Text style={ui.body}>{ui.sign(natal.rashiIndex)} · {gocharDegrees(natal.degreeInRashi)}</Text>
    <Text style={ui.body}>{copy.longitude} · {natal.siderealLongitude.toFixed(6)}°</Text>
    <Pressable testID="kundali-planet-house" accessibilityRole="button" style={[ui.card, styles.pad]} onPress={() => onHouse(placed.house)}>
      <Text style={ui.label}>{copy[view.origin]} · {ui.house(placed.house)} ›</Text>
    </Pressable>
    {view.origin !== 'lagna' && <Text style={ui.label}>{copy.natal} · {ui.house(natal.house)}</Text>}
    <Text style={ui.body}>{ui.m(reference.signifiesHi, reference.signifiesEn)}</Text>
    <PersonalReading card={card} />
    <Relationship position={natal} />
    <Text style={ui.body}>{ui.m(reference.natureHi, reference.natureEn)}</Text>
    <CalculationDetails position={natal} />
    <Pressable testID="kundali-chart-reference" accessibilityRole="button" style={styles.link} onPress={onReference}>
      <Text style={ui.label}>{copy.reference} ›</Text>
    </Pressable>
  </>;
}

function Comparison({ ui, views, onOpen, state, onChange }: {
  ui: UI; views: Views; onOpen: (id: ChartOrigin, number: number) => void;
  state: ChakraState; onChange: (state: ChakraState) => void;
}) {
  const { list, selected } = state;
  const { copy, colors } = ui;
  const houses = views.lagna.houses.map((_, i) => i + 1);
  const signs = origins.map(id => views[id].houses);
  const inks = [colors.saffronDeep, GOCHAR_GREEN, colors.inkMuted];
  const label = (id: ChartOrigin, h: number) => copy[id] + ' · ' + ui.sign(views[id].houses[h - 1]);
  return <View style={styles.block}>
    <View accessibilityRole="tablist" style={[ui.card, styles.segments]}>
      <Segment id="kundali-chakra-wheel" ui={ui} selected={!list} title={copy.wheel} onPress={() => onChange({ ...state, list: false })} />
      <Segment id="kundali-chakra-list" ui={ui} selected={list} title={copy.all} onPress={() => onChange({ ...state, list: true })} />
    </View>
    {!list && <>
      <View style={styles.between}>
        {origins.map((id, i) => <Text key={id} style={ui.small}>
          <Text style={{ color: inks[i] }}>● </Text>{copy.rings[i]} · {copy[id]}
        </Text>)}
      </View>
      <SudarshanWheel lang={ui.lang} signs={signs} selected={selected} onSelect={selected => onChange({ ...state, selected })} houseLabel={copy.house}
        labels={houses.map(h => [ui.house(h), ...origins.map(id => label(id, h))].join(' · '))} />
      <Text style={[ui.body, styles.center]}>{copy.selectHouse}</Text>
    </>}
    {(list ? houses : [selected]).map(h => <View key={h} style={ui.card}>
      <Text accessibilityRole="header" style={[ui.value, styles.pad]}>{ui.house(h)} · {ui.topic(h)}</Text>
      {origins.map(id => {
        const view = views[id];
        const names = ui.people(view.placements.filter(p => p.house === h).map(p => p.graha));
        return <Row key={id} ui={ui} id={'kundali-compare-' + id + '-' + h} line
          label={[ui.house(h), label(id, h), names].join(' · ')} art={id} heading={copy[id]}
          title={ui.sign(view.houses[h - 1])} detail={names} onPress={() => onOpen(id, h)} />;
      })}
    </View>)}
    <Text style={ui.body}>{copy.sameSign}</Text>
  </View>;
}

const styles = StyleSheet.create({
  flex: { flex: 1, minWidth: 0 },
  shrink: { flexShrink: 1 },
  full: { flex: 0, width: '100%' },
  column: { flexDirection: 'column' },
  center: { textAlign: 'center' },
  right: { marginLeft: 'auto', flexShrink: 1 },
  pad: { padding: 14 },
  row: { flexDirection: 'row', gap: 12, alignItems: 'center', paddingHorizontal: 14, paddingVertical: 12, minHeight: 56 },
  block: { gap: 12 },
  origins: { flexDirection: 'row', alignItems: 'stretch', gap: 7, marginBottom: 14 },
  origin: { borderRadius: 15, flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 6, paddingHorizontal: 2, paddingVertical: 5, minHeight: 48 },
  controls: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  segments: { flexDirection: 'row', padding: 3, gap: 2, borderRadius: 14 },
  compare: { flexGrow: 1.18 },
  segment: { flex: 1, minHeight: 44, padding: 1, alignItems: 'center', justifyContent: 'center', borderRadius: 10 },
  toggle: { flexDirection: 'row', gap: 6, alignItems: 'center', minHeight: 44 },
  track: { height: 24, width: 40, borderRadius: 20, padding: 3 },
  knob: { width: 18, height: 18, borderRadius: 9 },
  key: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 12, marginVertical: 8 },
  between: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', columnGap: 8 },
  link: { justifyContent: 'center', minHeight: 44, paddingVertical: 8 },
  note: { marginVertical: 12 },
  scrim: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20 },
  handle: { height: 4, width: 43, alignSelf: 'center', marginTop: 10, marginBottom: 6, borderRadius: 4 },
  close: { minHeight: 44, minWidth: 44, alignItems: 'center', justifyContent: 'center', borderRadius: 24 },
  sheetBody: { paddingVertical: 12, gap: 10 },
  button: { minHeight: 46, padding: 12, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginTop: 8 },
});
