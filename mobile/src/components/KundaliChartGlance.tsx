import React from 'react';
import { Pressable, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import type { Graha } from '@/panchang/kundali';
import type { KundaliGrahaTone } from '@/panchang/kundaliReportModel';
import { titleLeading } from '@/utils/langType';
import { GOCHAR_GREEN } from './gocharFormat';
import KundaliArtwork from './KundaliArtwork';
import type { ChartUI } from './KundaliChartViews';

type Cell = { birth: Graha[]; today: Graha[]; sign: string };
type Props = {
  ui: ChartUI;
  cells: Cell[];
  tones: ReadonlyMap<Graha, KundaliGrahaTone>;
  signals: boolean;
  onSignals: (show: boolean) => void;
  stamp: string;
  onBirth: (graha: Graha) => void;
  onTransit: (graha: Graha) => void;
};

const groups = [
  { tone: 'care', mark: '◆', color: '#744920' },
  { tone: 'mixed', mark: '◐', color: '#63422A' },
  { tone: 'supportive', mark: '●', color: '#395E44' },
] as const;

// Flatten the very same cells as the diagram and list. Never sort the source
// chart or substitute a rotated house for the birth house in a reading.
function placements(cells: Cell[], layer: 'birth' | 'today') {
  return cells.flatMap((cell, i) => cell[layer].map(graha => ({ graha, house: i + 1, sign: cell.sign })));
}
type Placement = ReturnType<typeof placements>[number];

export function KundaliChartGlance({ ui, cells, tones, signals, onSignals, stamp, onBirth, onTransit }: Props) {
  const { colors, copy, factor, lang } = ui;
  const { width, fontScale } = useWindowDimensions();
  const space = (width - 36) / (factor * fontScale);
  const compact = space < (lang === 'hi' ? 335 : 400);
  const columns = space < 220 ? 1 : space < 320 ? 2 : 3;
  const birth = placements(cells, 'birth');
  const label = { ...ui.title, fontSize: 13.5 * factor, lineHeight: titleLeading(13.5 * factor) };
  const divider = { borderColor: colors.divider };
  const panel = [ui.card, styles.panel];
  const selected = signals ? 'signals' : 'houses';

  function planet({ graha, house, sign }: Placement, index: number, kind: 'signal' | 'birth' | 'today') {
    const transit = kind === 'today';
    const position = kind !== 'signal';
    const tone = tones.get(graha);
    const source = transit ? ui.gochar + ' · ' + stamp : copy.birth;
    const description = [source, ui.name(graha), ui.house(house), sign];
    if (!transit && signals && tone) description.push(copy[tone]);
    return <Pressable key={graha} accessibilityRole="button" accessibilityLabel={description.join(', ')}
      testID={'kundali-glance-' + (transit ? 'transit-' : 'birth-') + graha}
      onPress={() => transit ? onTransit(graha) : onBirth(graha)}
      style={({ pressed }) => [styles.planet, divider, position ? {
        width: `${100 / columns}%`, borderLeftWidth: index % columns ? 1 : 0,
        borderTopWidth: index >= columns ? 1 : 0,
      } : styles.signal, pressed && { backgroundColor: colors.goldChipBg }]}>
      <KundaliArtwork name={graha} size={position ? 29 : 24} />
      <View style={styles.shrink}>
        <Text style={[label, styles.center]}>{ui.name(graha)}</Text>
        {position && <Text style={[ui.small, styles.center]}>{house} · {sign}</Text>}
      </View>
    </Pressable>;
  }

  return <View testID="kundali-glance">
    <View style={[styles.heading, compact && styles.stacked]}>
      <Text accessibilityRole="header" style={[ui.value, styles.shrink]}>{copy.glance}</Text>
      {tones.size > 0 && <View accessibilityRole="tablist" style={[styles.switch, divider, { backgroundColor: colors.cardSurface }]}>
        {(['signals', 'houses'] as const).map(mode =>
          <Pressable key={mode} testID={'kundali-glance-' + mode} accessibilityRole="tab"
            accessibilityState={{ selected: mode === selected }} onPress={() => onSignals(mode === 'signals')}
            style={[styles.tab, compact && styles.fill]}>
            <Text style={[ui.label, styles.option, mode === selected && { backgroundColor: colors.goldChipBg }]}>{copy[mode]}</Text>
          </Pressable>)}
      </View>}
    </View>
    {stamp !== '' && <Text style={ui.label}>{copy.atBirth}</Text>}
    <View style={panel}>
      {signals ? groups.map(({ tone, mark, color }) => {
        const members = birth.filter(p => tones.get(p.graha) === tone);
        if (!members.length) return null;
        return <View key={tone} testID={'kundali-glance-' + tone}
          style={[styles.group, divider, compact && styles.stacked, tone === 'care' && styles.care]}>
          <View style={[styles.caption, divider, compact && styles.wideCaption]}>
            <Text style={{ color }}>{mark}</Text>
            <Text style={[label, styles.shrink, { color }]}>{copy[tone]}</Text>
          </View>
          <View style={[styles.grid, !compact && styles.fill]}>
            {members.map((p, i) => planet(p, i, 'signal'))}
          </View>
        </View>;
      }) : <View style={styles.grid}>{birth.map((p, i) => planet(p, i, 'birth'))}</View>}
    </View>
    {stamp !== '' && <>
      <Text style={[ui.label, styles.transit]}>+ {ui.gochar} · {stamp}</Text>
      <View style={[...panel, styles.grid]}>{placements(cells, 'today').map((p, i) => planet(p, i, 'today'))}</View>
    </>}
  </View>;
}

const styles = StyleSheet.create({
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 6, marginVertical: 5 },
  switch: { flexDirection: 'row', borderWidth: 1, borderRadius: 22, paddingHorizontal: 3 },
  tab: { minWidth: 60, minHeight: 44, flexShrink: 1, justifyContent: 'center' },
  option: { textAlign: 'center', borderRadius: 18, paddingHorizontal: 9, paddingVertical: 5, overflow: 'hidden' },
  panel: { overflow: 'hidden', borderRadius: 14 },
  group: { flexDirection: 'row', alignItems: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  care: { backgroundColor: '#F6E3BF' },
  caption: { flexDirection: 'row', alignItems: 'center', gap: 6, width: '24%', paddingHorizontal: 8, borderRightWidth: 1 },
  wideCaption: { width: '100%', borderRightWidth: 0, paddingTop: 7 },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  planet: { minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 4, paddingVertical: 2 },
  signal: { minWidth: '25%', maxWidth: '100%', paddingHorizontal: 3 },
  stacked: { flexDirection: 'column', alignItems: 'stretch' },
  fill: { flex: 1 },
  shrink: { flexShrink: 1 },
  center: { textAlign: 'center' },
  transit: { color: GOCHAR_GREEN, marginTop: 9, marginBottom: 4 },
});
