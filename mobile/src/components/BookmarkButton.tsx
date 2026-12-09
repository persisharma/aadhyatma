import React, { useEffect, useRef } from 'react';
import { Animated, Pressable, StyleSheet, View } from 'react-native';
import AppIcon from './AppIcon';
import * as Haptics from 'expo-haptics';
import { useTheme } from '@/theme/ThemeContext';
import { useReducedMotion } from '@/utils/useReducedMotion';

type Props = {
  isBookmarked: boolean;
  onToggle: () => void;
  /** Defaults to the reader's "Add bookmark" / "Remove bookmark"; override where the heart saves something else. */
  accessibilityLabel?: string;
  testID?: string;
};

export default function BookmarkButton({ isBookmarked, onToggle, accessibilityLabel, testID }: Props) {
  const { colors } = useTheme();
  const reduceMotion = useReducedMotion();
  const scale = useRef(new Animated.Value(1)).current;

  const pendingSave = useRef(false);

  useEffect(() => {
    // Pulse only on save (design.md §25); removal stays quiet. Collapses to the
    // final frame under reduce-motion.
    if (pendingSave.current && isBookmarked && !reduceMotion) {
      Animated.sequence([
        Animated.timing(scale, { toValue: 1.15, duration: 100, useNativeDriver: true }),
        Animated.timing(scale, { toValue: 1, duration: 100, useNativeDriver: true }),
      ]).start();
    }
    pendingSave.current = false;
  }, [isBookmarked, reduceMotion, scale]);

  const handleToggle = () => {
    pendingSave.current = !isBookmarked;
    Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
    onToggle();
  };

  return (
    <Pressable
      onPress={handleToggle}
      style={styles.target}
      accessibilityRole="button"
      testID={testID}
      accessibilityLabel={accessibilityLabel ?? (isBookmarked ? 'Remove bookmark' : 'Add bookmark')}
      accessibilityState={{ selected: isBookmarked }}
    >
      <View style={[styles.circle, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider }]}>
        <Animated.View style={{ transform: [{ scale }] }}>
          <AppIcon name="heart" size={21} color={isBookmarked ? colors.iconAccent : colors.iconInk} weight={isBookmarked ? 'fill' : 'regular'} />
        </Animated.View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  target: { width: 48, height: 48, alignItems: 'center', justifyContent: 'center' },
  circle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
