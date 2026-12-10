import React from 'react';
import { Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { pick } from '@/utils/localize';
import { titleFontByLang } from '@/utils/langType';
import { useRoutineSheet } from '@/contexts/RoutineSheetContext';

const A11Y = { hi: 'साधना में जोड़ें', en: 'Add to routine', gu: 'સાધનામાં ઉમેરો', kn: 'ಸಾಧನೆಗೆ ಸೇರಿಸಿ', mr: 'साधनेत जोडा', te: 'సాధనకు జోడించండి' };

/**
 * Reader top-bar affordance: opens the add-to-routine sheet for the current
 * source, pre-selecting the chapter being read (when provided). The "＋" carries
 * a visible word (design.md §45): a bare plus did not say what it adds to.
 */
export default function AddToRoutineButton({
  sourceId,
  chapter,
  style,
  compact = false,
}: {
  sourceId: string;
  chapter?: number;
  /** Icon-only, for a slot with no room for the word (a listing card's action, a header). */
  compact?: boolean;
  style?: StyleProp<ViewStyle>;
}) {
  const { colors } = useTheme();
  const { lang } = useGitaLanguage();
  const { openAddToRoutine } = useRoutineSheet();
  const a11yLabel = pick(lang, A11Y);
  if (compact) {
    return (
      <Pressable
        onPress={() => openAddToRoutine(sourceId, chapter)}
        accessibilityRole="button"
        accessibilityLabel={a11yLabel}
        hitSlop={12}
        style={style}
      >
        <Text style={{ color: colors.saffron, fontSize: 22, lineHeight: 24 }}>＋</Text>
      </Pressable>
    );
  }
  return (
    <Pressable
      onPress={() => openAddToRoutine(sourceId, chapter)}
      accessibilityRole="button"
      accessibilityLabel={a11yLabel}
      testID="add-to-routine-button"
      hitSlop={{ top: 8, bottom: 8, left: 6, right: 6 }}
      style={({ pressed }) => [
        styles.pill,
        { backgroundColor: colors.parchmentSoft, borderColor: colors.cardActiveBorder },
        pressed && { opacity: 0.6 },
        style,
      ]}
    >
      <Text style={[styles.plus, { color: colors.saffron }]}>＋</Text>
      <Text
        numberOfLines={1}
        style={[styles.label, { color: colors.saffronDeep, fontFamily: titleFontByLang(lang), fontStyle: lang === 'en' ? 'italic' : 'normal' }]}
      >
        {pick(lang, { hi: 'साधना', en: 'Routine', gu: 'સાધના', kn: 'ಸಾಧನೆ', mr: 'साधना', te: 'సాధన' })}
      </Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 32pt tall; hitSlop brings the target to 48pt (design.md §12).
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    minHeight: 32,
    paddingHorizontal: 10,
    borderRadius: 999,
    borderWidth: 1,
  },
  plus: { fontSize: 16, lineHeight: 20, includeFontPadding: false },
  label: { fontSize: 13, includeFontPadding: false },
});
