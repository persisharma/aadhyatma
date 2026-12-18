import React from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import Svg, { Circle, Defs, LinearGradient, Path, Rect, Stop } from 'react-native-svg';
import { titleLeading } from '@/utils/langType';
import { GOCHAR_GREEN } from './gocharFormat';
import KundaliArtwork from './KundaliArtwork';
import type { ChartCell } from './KundaliChartFigures';
import type { ChartUI } from './KundaliChartViews';

// Build one compound path per layer, instead of mounting a native view per petal.
function petals(count: number, inner: number, control: number, width: number, tip: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = i * 2 * Math.PI / count;
    const point = (x: number, y: number) =>
      (x * Math.cos(angle) + y * Math.sin(angle)).toFixed(2) + ' ' +
      (x * Math.sin(angle) - y * Math.cos(angle)).toFixed(2);
    return 'M' + point(0, inner) + 'Q' + point(-width, control) + ' ' + point(0, tip) +
      'Q' + point(width, control) + ' ' + point(0, inner) + 'Z';
  }).join('');
}
function dots(count: number, radius: number, offset: number) {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i + offset) * 2 * Math.PI / count;
    return 'M' + (radius * Math.cos(angle) - 1).toFixed(2) + ' ' + (radius * Math.sin(angle)).toFixed(2) +
      'a1 1 0 1 0 2 0a1 1 0 1 0 -2 0';
  }).join('');
}
const rays = petals(12, 10, 15, 8, 22);
const flecks = dots(12, 18.5, 0.5);
const tips = dots(16, 46, 0);
const innerRays = petals(12, 13, 17, 3.2, 20);
const lotus = petals(16, 21, 30, 10, 43) + petals(16, 21, 30, 6, 38);

const CardArt = React.memo(function CardArt({ first }: { first: boolean }) {
  const id = 'house' + React.useId().replace(/[^a-zA-Z0-9]/g, '');
  return <View pointerEvents="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants" style={StyleSheet.absoluteFill}>
    <Svg width="100%" height="100%">
      <Defs>
        <LinearGradient id={id} x1="-1%" x2="101%" y1="22%" y2="78%">
          <Stop offset={first ? '0%' : '10%'} stopColor={first ? '#FFE8B6' : '#FFF2D3'} />
          <Stop offset="78%" stopColor={first ? '#FFD894' : '#FFE8BC'} />
          <Stop offset="100%" stopColor={first ? '#FFD38A' : '#FFDFA8'} />
        </LinearGradient>
      </Defs>
      <Rect width="100%" height="100%" fill={'url(#' + id + ')'} />
    </Svg>
    <Svg width={96} height={96} viewBox="-50 -50 100 100" style={styles.lotus} stroke="#B36920" fill="none">
      <Path d={lotus} />
      <Path d={tips} fill="#B36920" />
      <Circle r={20} /><Circle r={17} /><Circle r={11} />
    </Svg>
  </View>;
});

function HouseNumber({ house, factor, fontScale }: { house: number; factor: number; fontScale: number }) {
  const scale = factor * fontScale;
  const size = 22 * scale;
  return <View style={[styles.badge, { width: size, height: size }]}>
    <Svg width={32 * scale} height={32 * scale} viewBox="-24 -24 48 48" style={[styles.seal, { top: -5 * scale, left: -5 * scale }]} pointerEvents="none" accessible={false}>
      <Path d={rays} fill="#FFEBAD" stroke="#BE7825" />
      <Path d={flecks} fill="#B96D29" />
      <Path d={innerRays} fill="#E7A240" />
      <Circle r={15.4} stroke="#B25B14" strokeWidth={1.25} fill={house === 1 ? '#A83A08' : '#FFDD92'} />
    </Svg>
    <Text style={[styles.numeral, { fontSize: 13 * factor, color: house === 1 ? '#FFF9DB' : '#832D05' }]}>{house}</Text>
  </View>;
}

type Props = { ui: ChartUI; cells: ChartCell[]; onOpen: (house: number) => void };

export function KundaliChartGrid({ ui, cells, onOpen }: Props) {
  const { width, fontScale } = useWindowDimensions();
  const { factor, copy } = ui;
  const space = (width - 36) / (factor * fontScale);
  const columns = space < 290 ? 1 : 2;
  const compact = columns === 2 && space < 334;
  const topicSize = (compact ? 14 : 15.5) * factor;
  const planetSize = (compact ? 13 : 14) * factor;
  function card(cell: ChartCell, house: number) {
    // Retain both the Sanskrit and Western names shown by the English list.
    const sign = ui.lang === 'en' ? ui.sign(cell.index) : cell.sign + copy.signSuffix;
    // Keep the conjunction with the second half of longer Hindi topics.
    const topic = ui.topic(house);
    const heading = ui.lang === 'hi' && columns === 2
      ? topic.replace(/ और (\S+) (\S+)$/u, ' और\u00a0$1\u00a0$2') : topic;
    return <Pressable key={house} testID={'kundali-house-topic-' + house} accessibilityRole="button"
      accessibilityLabel={cell.label} onPress={() => onOpen(house)}
      style={({ pressed }) => [styles.card, compact && styles.compact, house === 1 && styles.first, pressed && styles.pressed]}>
      <CardArt first={house === 1} />
      <View style={styles.top}>
        <HouseNumber house={house} factor={factor} fontScale={fontScale} />
        <Text style={[ui.label, styles.sign]}>{sign}</Text>
        <Text style={styles.arrow}>›</Text>
      </View>
      <Text textBreakStrategy="balanced" lineBreakStrategyIOS="standard"
        style={[ui.title, styles.title, { fontSize: topicSize, lineHeight: titleLeading(topicSize) }]}>
        {heading}
      </Text>
      <View style={[styles.planets, compact && styles.tight]}>
        {cell.birth.length === 0 && <Text style={styles.empty}>—</Text>}
        {cell.birth.map(graha => <View key={graha} style={styles.planet}>
          <KundaliArtwork name={graha} size={compact ? 21 : 24} />
          <Text style={[ui.title, styles.name, { fontSize: planetSize, lineHeight: titleLeading(planetSize) }]}>
            {cell.care.includes(graha) ? '◆ ' : ''}{ui.name(graha)}
          </Text>
        </View>)}
      </View>
      {cell.today.length > 0 && <Text style={[ui.label, styles.gochar]}>+ {ui.people(cell.today)}</Text>}
    </Pressable>;
  }
  return <View style={styles.grid} testID="kundali-house-grid">
    {cells.map((_, i) => i % columns === 0 && <View key={i} style={styles.pair}>
      {cells.slice(i, i + columns).map((cell, j) => card(cell, i + j + 1))}
    </View>)}
  </View>;
}

const styles = StyleSheet.create({
  grid: { gap: 8 },
  pair: { flexDirection: 'row', gap: 8 },
  card: {
    flex: 1, minWidth: 0, borderWidth: 1, borderColor: '#DEB16B', borderRadius: 15, overflow: 'hidden',
    backgroundColor: '#FFE8BC', paddingHorizontal: 12, paddingTop: 10, paddingBottom: 8,
  },
  compact: { paddingHorizontal: 9 },
  first: { borderColor: '#C77D2E' },
  pressed: { opacity: 0.75 },
  lotus: { position: 'absolute', right: -36, bottom: -36, opacity: 0.19 },
  top: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  badge: { alignItems: 'center', justifyContent: 'center' },
  seal: { position: 'absolute' },
  numeral: { fontWeight: '600' },
  sign: { color: '#87450D', flexShrink: 1 },
  arrow: { marginLeft: 'auto', color: '#A1561E', fontSize: 22, lineHeight: 22 },
  title: { color: '#472009', marginTop: 6 },
  planets: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', marginTop: 'auto', minHeight: 24, rowGap: 4, columnGap: 12 },
  tight: { columnGap: 7 },
  planet: { flexDirection: 'row', alignItems: 'center', gap: 4, maxWidth: '100%' },
  name: { color: '#693209', flexShrink: 1 },
  empty: { color: '#A56B35', fontSize: 17 },
  gochar: { color: GOCHAR_GREEN, marginTop: 2 },
});
