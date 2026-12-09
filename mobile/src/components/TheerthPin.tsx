import React, { useState } from 'react';
import {
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/theme/ThemeContext';
import DeityIcon from './DeityIcon';
import type { DeityIconKey } from '@/data/deities';

const PIN_GLYPH_SIZE = 22;
export const PIN_TARGET_SIZE = PIN_GLYPH_SIZE + 2 * 16;

type Props = {
  x: number;
  y: number;
  label: string;
  deityKey: DeityIconKey;
  count?: number;
  targetSize?: number;
  onPress: () => void;
};

export default function TheerthPin({ x, y, label, deityKey, count, targetSize = PIN_TARGET_SIZE, onPress }: Props) {
  const { colors, typography } = useTheme();
  const [showTooltip, setShowTooltip] = useState(false);

  const handlePress = () => {
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => {});
    onPress();
  };

  return (
    <View
      style={[
        styles.anchor,
        {
          width: targetSize,
          height: targetSize,
          left: x - targetSize / 2,
          top: y - targetSize / 2,
        },
      ]}
      pointerEvents="box-none"
    >
      {showTooltip ? (
        <View
          style={[
            styles.tooltip,
            {
              backgroundColor: colors.parchmentSoft,
              borderColor: colors.divider,
            },
          ]}
        >
          <Text
            style={[
              styles.tooltipText,
              {
                color: colors.ink,
                fontFamily: typography.cardHindi.fontFamily,
                fontSize: 13,
              },
            ]}
            numberOfLines={1}
          >
            {label}
          </Text>
        </View>
      ) : null}
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={label}
        style={styles.touchTarget}
        onPress={handlePress}
        onLongPress={() => setShowTooltip(true)}
        onPressOut={() => setShowTooltip(false)}
        delayLongPress={250}
      >
        {/* Presiding-deity glyph replaces the old ॥ marker, matching the
            pilgrimage cards' per-temple deity icons (design.md §29). */}
        {count ? (
          <Text style={[styles.count, { color: colors.ink, backgroundColor: colors.parchmentSoft, borderColor: colors.saffronDeep }]}>
            {count}
          </Text>
        ) : <DeityIcon iconKey={deityKey} size={PIN_GLYPH_SIZE} />}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  anchor: {
    position: 'absolute',
    width: PIN_GLYPH_SIZE,
    height: PIN_GLYPH_SIZE,
    alignItems: 'center',
    justifyContent: 'center',
  },
  touchTarget: { width: '100%', height: '100%', alignItems: 'center', justifyContent: 'center' },
  count: { borderWidth: 1, borderRadius: 20, minWidth: 26, paddingHorizontal: 4, textAlign: 'center', fontWeight: '600', fontSize: 16 },
  tooltip: {
    position: 'absolute',
    bottom: PIN_GLYPH_SIZE + 6,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    borderWidth: 1,
    minWidth: 80,
    maxWidth: 160,
    alignItems: 'center',
  },
  tooltipText: {
    includeFontPadding: false,
    textAlign: 'center',
  },
});
