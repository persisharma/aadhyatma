import React, { useState } from 'react';
import { Pressable, StyleSheet, View, type StyleProp, type ViewStyle } from 'react-native';

import AppIcon from '@/components/AppIcon';
import { useGitaLanguage } from '@/data/gita/language';
import type { PanchangTermId } from '@/panchang/panchangTermIds';
import { useTheme } from '@/theme/ThemeContext';
import { pick } from '@/utils/localize';

// The sheet pulls the lesson content it quotes; keep both off the static graph
// of whatever renders a tile (the Panchang stack, and Muhurat detail).
// eslint-disable-next-line @typescript-eslint/no-require-imports -- Evaluate the explainer only after a tile is tapped.
const PanchangTermSheet = React.lazy<React.ComponentType<{ term: PanchangTermId; onClose: () => void }>>(async () => ({ default: require('@/components/PanchangTermSheet').default }));

/**
 * Tap-to-explain for a Panchang term (W23, design.md §33).
 *
 *  • `overlay` (default) — fills its positioned parent (an anga tile), so the
 *    tile's own layout and testID are untouched; a small `?` mark sits at the
 *    bottom-right as the visible cue.
 *  • `inline` — wraps a label (a row key in the Muhurat card) and appends the mark.
 *
 * The control owns its sheet, so a host adds one element and no state. The
 * sheet mounts only while open and unmounts on close; nothing is computed here.
 */
export default function PanchangTermExplainer({ term, label, variant = 'overlay', children, style }: {
  term: PanchangTermId;
  /** The term as the host already prints it, e.g. `तिथि` / `Tithi`. */
  label: string;
  variant?: 'overlay' | 'inline';
  children?: React.ReactNode;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const { lang } = useGitaLanguage();
  const [open, setOpen] = useState(false);
  const a11y = pick(lang, {
    hi: `${label} क्या है? समझें`,
    en: `What is ${label}? Explain`,
    gu: `${label} શું છે? સમજો`,
    kn: `${label} ಎಂದರೇನು? ತಿಳಿಯಿರಿ`,
    mr: `${label} म्हणजे काय? समजून घ्या`,
    te: `${label} అంటే ఏమిటి? తెలుసుకోండి`,
  });
  const mark = (
    <View accessible={false} importantForAccessibility="no-hide-descendants" accessibilityElementsHidden style={styles.mark}>
      <AppIcon name="question" size={13} color={colors.inkMuted} />
    </View>
  );
  return (
    <>
      <Pressable
        testID={`panchang-term-${term}`}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={a11y}
        hitSlop={variant === 'inline' ? 10 : undefined}
        style={({ pressed }) => [variant === 'overlay' ? styles.overlay : styles.inline, style, pressed && { opacity: 0.6 }]}
      >
        {children}
        {mark}
      </Pressable>
      {open && (
        <React.Suspense fallback={null}>
          <PanchangTermSheet term={term} onClose={() => setOpen(false)} />
        </React.Suspense>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  overlay: { ...StyleSheet.absoluteFillObject, alignItems: 'flex-end', justifyContent: 'flex-end', padding: 8 },
  inline: { flexDirection: 'row', alignItems: 'center', gap: 5, minHeight: 28 },
  mark: { width: 13, height: 13 },
});
