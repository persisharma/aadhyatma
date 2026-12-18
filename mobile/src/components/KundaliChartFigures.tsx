import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { G, Path, Rect, Text as SvgText } from 'react-native-svg';

import type { Lang } from '@/data/gita/language';
import { GRAHA_NAMES_EN, GRAHA_NAMES_HI, type Graha } from '@/panchang/kundali';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { scriptTitleFont } from '@/utils/langType';
import { contentByLang } from '@/utils/localize';
import { chartGrahaAbbreviation } from './NorthIndianChart';
import { GOCHAR_GREEN } from './gocharFormat';

const NORTH = [
  [150, 73, '150 0L225 75 150 150 75 75'],
  [75, 25, '0 0L150 0 75 75'],
  [26, 75, '0 0L75 75 0 150'],
  [75, 150, '0 150L75 75 150 150 75 225'],
  [26, 225, '0 150L75 225 0 300'],
  [75, 274, '0 300L75 225 150 300'],
  [150, 226, '150 150L225 225 150 300 75 225'],
  [225, 274, '150 300L225 225 300 300'],
  [274, 225, '225 225L300 150 300 300'],
  [225, 150, '150 150L225 75 300 150 225 225'],
  [274, 75, '225 75L300 0 300 150'],
  [225, 25, '150 0L300 0 225 75'],
] as const;

// South keeps the signs fixed, starting at Mesha. North keeps the houses fixed.
const SOUTH = [[1, 0], [2, 0], [3, 0], [3, 1], [3, 2], [3, 3], [2, 3], [1, 3], [0, 3], [0, 2], [0, 1], [0, 0]];

const figureFont = (lang: Lang) => lang === 'en'
  ? fontFamilies.interSemiBold : scriptTitleFont(lang, fontFamilies.devanagariBold);

type FigureLabel = { x: number; y: number; fontSize: number; fill: string; value: string };

// Each Android SVG text span builds a glyph path on the UI thread. Let Android
// shape the labels as native text instead. The viewBox still defines their
// centres, including the two-unit inset of the square chart. Only the diagram
// uses compact lettering. The focus targets and scalable List carry full names.
function AndroidLabels({ labels, lang, side, inset = 0, id }: {
  labels: FigureLabel[]; lang: Lang; side: number; inset?: number; id: string;
}) {
  const [width, setWidth] = React.useState(side);
  const family = figureFont(lang);
  return <View pointerEvents="none" importantForAccessibility="no-hide-descendants" testID={id}
    style={StyleSheet.absoluteFill} onLayout={event => setWidth(event.nativeEvent.layout.width)}>
    {labels.map(({ x, y, fontSize, fill, value }, i) => <Text key={i}
      maxFontSizeMultiplier={1.1}
      style={[styles.mark, {
        fontFamily: family, fontSize: fontSize * width / side, color: fill,
        left: `${100 * (x + inset) / side - 25}%`,
        top: `${100 * (y + inset - fontSize * 0.36) / side}%`,
      }]}>{value}</Text>)}
  </View>;
}

function SvgLabels({ labels, lang }: { labels: FigureLabel[]; lang: Lang }) {
  return <G fontFamily={figureFont(lang)} textAnchor="middle" pointerEvents="none">
    {labels.map(({ value, ...position }, i) => <SvgText key={i} {...position}>{value}</SvgText>)}
  </G>;
}

// SVG group accessibility frames can span the entire diagram on iOS. Give each
// house a native focus target centred on its label as well as the painted area.
function Target({ x, y, label, id, onPress, selected }: {
  x: number; y: number; label: string; id: string; onPress: () => void; selected?: boolean;
}) {
  return <Pressable testID={id} accessible accessibilityRole="button" accessibilityLabel={label}
    accessibilityState={selected === undefined ? undefined : { selected }} onPress={onPress}
    style={[styles.target, { left: `${100 * x}%`, top: `${100 * y}%` }]} />;
}

export type ChartCell = {
  index: number;
  sign: string;
  label: string;
  birth: Graha[];
  care: Graha[];
  today: Graha[];
};

function compactNames(names: string[], room: number) {
  if (names.length <= room) return names.join(' ');
  return [...names.slice(0, room - 1), '+' + (names.length - room + 1)].join(' ');
}

export function ChartFigure({ cells, lang, south, overlay, origin, legend, onOpen }: {
  cells: ChartCell[]; lang: Lang; south: boolean; overlay: boolean; origin: string; legend: string;
  onOpen: (house: number) => void;
}) {
  const { colors, radii } = useTheme();
  const boxes = cells.map((cell, i) => {
    const [col, row] = SOUTH[cell.index];
    const [northX, northY, shape] = NORTH[i];
    const x = south ? col * 75 + 37.5 : northX;
    const y = south ? row * 75 + 37.5 : northY;
    const thin = !south && [2, 4, 8, 10].includes(i);
    // The narrow side triangles have room for two stacked names without
    // Gochar. With both layers visible reserve a separate line for transits.
    const stacked = thin && cell.birth.length === 2 && !overlay && lang !== 'en';
    const full = cell.birth.length === 1 || stacked ||
      (cell.birth.length === 2 && !thin && !overlay && (lang === 'hi' || lang === 'mr'));
    const natal = cell.birth.map(g => {
      const name = full ? contentByLang(lang, GRAHA_NAMES_HI[g], GRAHA_NAMES_EN[g]) : chartGrahaAbbreviation(g, lang);
      return (!full && cell.care.includes(g) ? '◆' : '') + name;
    });
    const moving = cell.today.map(g => chartGrahaAbbreviation(g, lang));
    return { ...cell, x, y, shape, thin, stacked, full, natal, moving };
  });
  const diamonds: { x: number; y: number }[] = [];
  const marks = boxes.flatMap(({ x, y, sign, thin, stacked, full, natal, moving, care, birth }, i) => {
    const title = (i + 1) + (south ? ' · ' : ' ') + sign;
    const devanagari = lang === 'hi' || lang === 'mr';
    const names = compactNames(natal, thin ? 3 : 4);
    const lines: FigureLabel[] = [
      { x, y: y - (stacked ? 13 : overlay ? 9 : 4), fill: colors.saffronDeep,
        fontSize: thin && title.length > 9 ? 8 : devanagari && !overlay ? 10.5 : 9.5, value: title },
    ];
    if (full) {
      natal.forEach((value, row) => {
        const pair = !stacked && natal.length === 2;
        const marked = care.includes(birth[row]);
        const center = x + (pair ? (row ? 19 : -19) : 0);
        const baseline = y + (stacked ? 3 + row * 16 : overlay ? 4 : 12);
        const fontSize = devanagari && !overlay ? 13 : thin && (marked || value.length > 6) ? 9 : 10.6;
        // Draw the mark independently of the script font so its shape, colour
        // and alignment are identical for Android native text and SVG labels.
        const offset = devanagari ? (value.length >= 4 ? 16 : 13) : thin ? 19 : 23;
        if (marked) diamonds.push({ x: center - offset, y: baseline - fontSize * 0.36 });
        lines.push({ x: center + (marked ? 4 : 0), y: baseline, fill: colors.ink, fontSize, value });
      });
    } else {
      const dense = names.length > 8 || (thin && names.includes('◆'));
      lines.push({ x, y: y + (overlay ? 4 : 12), fill: colors.ink,
        fontSize: dense ? 8 : 10.6, value: names || '–' });
    }
    const transit = compactNames(moving, thin ? 2 : 3);
    if (overlay && transit) lines.push({
      x, y: y + 17, fill: GOCHAR_GREEN, fontSize: transit.length > 5 ? 9 : 10, value: '+ ' + transit,
    });
    return lines;
  });
  if (south) marks.push(
    { x: 150, y: 132, fontSize: 14, fill: colors.saffronDeep, value: origin },
    { x: 150, y: 155, fontSize: 12, fill: colors.ink, value: cells[0].sign },
    { x: 150, y: 178, fontSize: 10, fill: GOCHAR_GREEN, value: legend },
  );
  return <View style={[styles.frame, { backgroundColor: colors.brandIvory, borderColor: colors.cardActiveBorder, borderRadius: radii.md }]}>
    <View style={[styles.square, !south && styles.north]} testID={south ? 'south-indian-chart' : 'north-indian-chart'}>
      <Svg width="100%" height="100%" viewBox="-2 -2 304 304" preserveAspectRatio="none" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
        {boxes.map(({ x, y, shape }, i) => {
          const paint = { fill: i ? colors.cardSurface : colors.skyDayUpper, stroke: colors.saffron, strokeWidth: 0.9 };
          return <G key={i} onPress={() => onOpen(i + 1)}>
            {south ? <Rect {...paint} x={x - 37.5} y={y - 37.5} width={75} height={75} /> : <Path {...paint} d={'M' + shape + 'Z'} />}
          </G>;
        })}
        {diamonds.map(({ x, y }, i) =>
          <Path key={'care-' + i} pointerEvents="none" fill={colors.saffronDeep} d={`M${x} ${y - 3.5}l3.5 3.5-3.5 3.5-3.5-3.5Z`} />)}
        {Platform.OS !== 'android' && <SvgLabels labels={marks} lang={lang} />}
      </Svg>
      {Platform.OS === 'android' && <AndroidLabels labels={marks} lang={lang} side={304} inset={2} id="kundali-diagram-labels" />}
      {boxes.map(({ x, y, label }, i) => <Target key={i} x={(x + 2) / 304} y={(y + 2) / 304}
        label={label} id={'kundali-house-' + (i + 1)} onPress={() => onOpen(i + 1)} />)}
    </View>
  </View>;
}

const SHORT_EN = ['Ari', 'Tau', 'Gem', 'Can', 'Leo', 'Vir', 'Lib', 'Sco', 'Sag', 'Cap', 'Aqu', 'Pis'];
const SHORT_HI = ['मेष', 'वृष', 'मिथु', 'कर्क', 'सिं', 'कन्', 'तुला', 'वृश्चि', 'धनु', 'मक', 'कुं', 'मीन'];
const point = (angle: number, r: number) => [180 + Math.sin(angle) * r, 180 - Math.cos(angle) * r];
const half = Math.PI / 12;
const rings = [49, 83, 117, 151, 178];
const sectors = NORTH.map((_, i) => {
  const angle = -2 * half * i;
  const [cx, cy] = point(angle, 142);
  const arcs = rings.slice(0, -1).map((r, j) => {
    const R = rings[j + 1];
    const [x, y] = point(angle, (r + R) / 2);
    const a = (radius: number) => point(angle - half, radius).join(' ');
    const b = (radius: number) => point(angle + half, radius).join(' ');
    return { x, y, d: `M${a(r)} L${a(R)} A${R} ${R} 0 0 1 ${b(R)} L${b(r)} A${r} ${r} 0 0 0 ${a(r)}Z` };
  });
  return { cx, cy, arcs };
});

export function SudarshanWheel({ lang, signs, labels, houseLabel, selected, onSelect }: {
  lang: Lang; signs: readonly (readonly number[])[]; labels: string[]; houseLabel: string;
  selected: number; onSelect: (house: number) => void;
}) {
  const { colors } = useTheme();
  const active = [colors.skyDayUpper, '#bbd4c5', colors.skyDayTop, colors.saffronDeep];
  const muted = [colors.brandIvory, '#e2ebdc', colors.parchmentHighlight, colors.cardSurface];
  const inks = [colors.saffronDeep, GOCHAR_GREEN, colors.inkMuted, colors.inkSoft];
  const marks = sectors.flatMap(({ arcs }, i) => arcs.map(({ x, y }, j) => {
    const sign = j === 3 ? null : signs[j][i];
    return {
      x, y: y + 4, fontSize: j === 3 ? 12 : 11,
      fill: j === 3 && selected === i + 1 ? colors.brandIvory : inks[j],
      value: sign === null ? String(i + 1) : contentByLang(lang, SHORT_HI[sign], SHORT_EN[sign]),
    };
  }));
  marks.push(
    { x: 180, y: 174, fontSize: 14, fill: colors.saffronDeep, value: houseLabel },
    { x: 180, y: 204, fontSize: 29, fill: colors.saffronDeep, value: String(selected) },
  );
  return <View style={styles.square}>
    <Svg width="100%" height="100%" viewBox="0 0 360 360" accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
      {sectors.map(({ arcs }, i) => <G key={i} onPress={() => onSelect(i + 1)}>
        {arcs.map(({ d }, j) => <Path key={j} d={d} fill={(selected === i + 1 ? active : muted)[j]}
          stroke={colors.darshanBorder} strokeWidth={0.8} />)}
      </G>)}
      {Platform.OS !== 'android' && <SvgLabels labels={marks} lang={lang} />}
    </Svg>
    {Platform.OS === 'android' && <AndroidLabels labels={marks} lang={lang} side={360} id="kundali-wheel-labels" />}
    {sectors.map(({ cx, cy }, i) => <Target key={i} x={cx / 360} y={cy / 360} selected={selected === i + 1}
      label={labels[i]} id={'kundali-chakra-house-' + (i + 1)} onPress={() => onSelect(i + 1)} />)}
  </View>;
}

const styles = StyleSheet.create({
  mark: { position: 'absolute', width: '50%', textAlign: 'center', includeFontPadding: false, transform: [{ translateY: '-50%' }] },
  frame: { padding: 6, borderWidth: 1 },
  north: { aspectRatio: 338 / 310 },
  square: { aspectRatio: 1, width: '100%', maxWidth: 480, alignSelf: 'center' },
  target: { position: 'absolute', width: 44, height: 44, marginLeft: -22, marginTop: -22 },
});
