import React from 'react';
import { View, StyleSheet } from 'react-native';
import Svg, { Path, G } from 'react-native-svg';
import { useTheme } from '@/theme/ThemeContext';
import TheerthPin, { PIN_TARGET_SIZE } from './TheerthPin';
import type { DeityIconKey } from '@/data/deities';
import {
  INDIA_PROJECTION,
  INDIA_OUTLINE,
  INDIA_STATES,
} from './indiaMapPaths.generated';

const { lngMin, lngMax, latMin, latMax, width: VB_W, height: VB_H } =
  INDIA_PROJECTION;

/**
 * Equirectangular projection (design.md §28). Uses the SAME constants the
 * committed paths in indiaMapPaths.generated.ts were generated from, so a pin
 * lands exactly on the real outline. Exported for the alignment test.
 */
export function projectLatLng(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - lngMin) / (lngMax - lngMin)) * VB_W;
  const y = ((latMax - lat) / (latMax - latMin)) * VB_H;
  return { x, y };
}

function normalizeState(name: string): string {
  return name.toLowerCase().replace(/[^a-z0-9]+/g, '');
}

const STATE_BY_NORM = new Map(
  INDIA_STATES.map((s) => [normalizeState(s.nameEn), s] as const),
);

export type IndiaMapPin = {
  id: string;
  lat: number;
  lng: number;
  label: string;
  /** Presiding deity's icon key — the pin renders that deity's glyph. */
  deityKey: DeityIconKey;
};

type Props = {
  pins: IndiaMapPin[];
  width: number;
  onPinPress: (id: string) => void;
  chooser?: { label: (count: number) => string; open: (ids: string[]) => void };
  fontScale?: number;
  /** Render thin state-boundary strokes. Default true on the Theerth surface. */
  showStates?: boolean;
  /** Fill the matching state (By-State focus). Matched on a normalised name. */
  highlightStateEn?: string;
};

export default function IndiaMap({
  pins,
  width,
  onPinPress,
  chooser,
  fontScale = 1,
  showStates = true,
  highlightStateEn,
}: Props) {
  const { colors } = useTheme();
  const height = width * (VB_H / VB_W);
  const scale = width / VB_W;
  const targetSize = Math.max(PIN_TARGET_SIZE, Math.ceil(32 * fontScale + 12));
  const remaining = [...pins].sort((a, b) => a.id.localeCompare(b.id, 'en')).map(pin => {
    const point = projectLatLng(pin.lat, pin.lng);
    return { pin, x: point.x * scale, y: point.y * scale };
  });
  const markers = [];
  while (remaining.length) {
    const anchor = remaining.shift()!;
    const connected = [anchor];
    // Include chains of intersecting touch rectangles. The stable first
    // member anchors the marker at a real temple, including exact ties.
    for (let i = 0; chooser && i < connected.length; i++) {
      const point = connected[i];
      for (let j = remaining.length - 1; j >= 0; j--) {
        const other = remaining[j];
        if (Math.abs(point.x - other.x) < targetSize && Math.abs(point.y - other.y) < targetSize) {
          connected.push(...remaining.splice(j, 1));
        }
      }
    }
    markers.push({ x: anchor.x, y: anchor.y, members: connected.map(point => point.pin) });
  }
  const highlighted = highlightStateEn
    ? STATE_BY_NORM.get(normalizeState(highlightStateEn))
    : undefined;

  if (__DEV__) {
    pins.forEach((pin) => {
      if (
        pin.lat < latMin ||
        pin.lat > latMax ||
        pin.lng < lngMin ||
        pin.lng > lngMax
      ) {
        console.warn(
          `[IndiaMap] Pin "${pin.id}" coordinates out of bounds: lat=${pin.lat}, lng=${pin.lng}`,
        );
      }
    });
  }

  return (
    <View style={[styles.container, { width, height }]}>
      <Svg width={width} height={height} viewBox={`0 0 ${VB_W} ${VB_H}`}>
        {showStates ? (
          <G>
            {INDIA_STATES.map((s) => {
              const isOn = highlighted?.id === s.id;
              return (
                <Path
                  key={s.id}
                  d={s.path}
                  stroke={colors.saffron}
                  strokeOpacity={0.25}
                  strokeWidth={0.6}
                  fill={isOn ? colors.saffron : 'none'}
                  fillOpacity={isOn ? 0.12 : 0}
                  strokeLinejoin="round"
                  strokeLinecap="round"
                />
              );
            })}
          </G>
        ) : null}
        <G>
          {INDIA_OUTLINE.map((d, i) => (
            <Path
              key={`outline-${i}`}
              d={d}
              stroke={colors.saffronDeep}
              strokeOpacity={0.6}
              strokeWidth={1.2}
              fill="none"
              strokeLinejoin="round"
              strokeLinecap="round"
            />
          ))}
        </G>
      </Svg>
      <View style={[StyleSheet.absoluteFill, styles.pinLayer]} pointerEvents="box-none">
        {markers.map(({ x, y, members }) => {
          const pin = members[0];
          const grouped = members.length > 1 && chooser;
          return (
            <TheerthPin
              key={pin.id}
              x={x}
              y={y}
              targetSize={targetSize}
              count={grouped ? members.length : undefined}
              label={grouped ? `${chooser.label(members.length)}. ${pin.label}` : pin.label}
              deityKey={pin.deityKey}
              onPress={() => grouped ? chooser.open(members.map(member => member.id)) : onPinPress(pin.id)}
            />
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    alignSelf: 'center',
  },
  pinLayer: {
    overflow: 'visible',
  },
});
