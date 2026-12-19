/**
 * The person switcher — "whose chart is this" (design.md §51a).
 *
 * ONE control class for every personalised Jyotish surface: the Kundali screen,
 * the Jyotish landing and Daily Rashifal. It is deliberately a chip row rather
 * than a dropdown, because who-am-I-reading-for is a *visible* state, not a
 * setting: on a shared family phone the wrong active person is a wrong Rashifal,
 * and a collapsed picker hides that.
 *
 * Chips are controls, so they carry the §12 44 pt floor and a 1.25 font-scale cap
 * (dense navigation chrome — the same rule the Namkaran result controls follow).
 * Accessibility labels are ENGLISH and caller-supplied so Maestro can target them
 * whatever the reading language is.
 */
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';

import type { Lang } from '@/data/gita/language';
import type { PersonProfile } from '@/panchang/birthProfiles';
import { useTheme } from '@/theme/ThemeContext';
import { birthDateText } from '@/utils/regionalCalendar';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { contentByLang } from '@/utils/localize';
import { indicSafeTag, pillTextStyle, scriptTitleFont } from '@/utils/langType';
import AppIcon from './AppIcon';

const CHIP_FONT_CAP = 1.25;

// Both surfaces use the same count. Only the chart form offers removal.
export function personLimitText(lang: Lang, hi: string, en: string) {
  const count = /^Up to (\d+) people can be saved\./.exec(en)?.[1];
  if (count) {
    const shortHi = `${count} लोग तक सहेजे जा सकते हैं।`;
    const shortEn = `Up to ${count} people can be saved.`;
    if (hi === shortHi && en === shortEn) return dynamicLabel(lang, hi, en, 'capacity', count);
    if (hi === shortHi + ' नया जोड़ने के लिए किसी को हटाएँ।' && en === shortEn + ' Remove someone to add another.') {
      return dynamicLabel(lang, hi, en, 'limit', count);
    }
  }
  return contentByLang(lang, hi, en);
}

export default function PersonChips({
  people,
  activeId,
  lang,
  onSelect,
  onAdd,
  canAdd = true,
  chartCaption,
  labelHi = 'किसके लिए',
  labelEn = 'Showing for',
  selectAccessibilityLabel,
  addAccessibilityLabel = 'Add another person',
  fullMessageHi,
  fullMessageEn,
  onManage,
  manageAccessibilityLabel = 'Manage birth details',
}: {
  people: readonly PersonProfile[];
  activeId: string | null;
  lang: Lang;
  onSelect: (id: string) => void;
  /** Omitted where adding is not reachable from the surface (e.g. Rashifal). */
  onAdd?: () => void;
  canAdd?: boolean;
  /** Birth details for the active Kundali chip’s accessible value. */
  chartCaption?: string;
  labelHi?: string;
  labelEn?: string;
  selectAccessibilityLabel: (label: string) => string;
  addAccessibilityLabel?: string;
  fullMessageHi?: string;
  fullMessageEn?: string;
  /**
   * Opens the active person's birth-details form, where they are edited or
   * removed. Omitted where the surface already carries its own Edit (Kundali).
   */
  onManage?: () => void;
  manageAccessibilityLabel?: string;
}) {
  const { colors, typography, spacing, radii } = useTheme();
  const row = React.useRef<ScrollView>(null);
  React.useEffect(() => {
    if (chartCaption) row.current?.scrollTo?.({ x: 0, animated: false });
  }, [activeId, chartCaption]);
  if (people.length === 0) return null;
  // Bring the selected profile into view without changing the saved order.
  const current = chartCaption && people.find(person => person.id === activeId);
  const visiblePeople = current ? [current, ...people.filter(person => person.id !== activeId)] : people;

  const chips = visiblePeople.map((person) => {
    const label = person.name?.trim() || birthDateText(person.date, lang);
    const selected = person.id === activeId;
    const showPicker = selected && !!current;
    return (
      <Pressable
        key={person.id}
        onPress={() => onSelect(person.id)}
        accessibilityRole="button"
        accessibilityState={{ selected }}
        accessibilityLabel={selectAccessibilityLabel(label)}
        accessibilityHint={selected && chartCaption ? 'Choose a saved chart' : undefined}
        accessibilityValue={selected && chartCaption ? { text: chartCaption } : undefined}
        style={({ pressed }) => [
          styles.chip,
          !current && styles.bounded,
          showPicker && styles.stamp,
          {
            borderColor: selected ? colors.saffronDeep : colors.divider,
            backgroundColor: showPicker ? colors.saffronDeep : selected ? colors.saffronTint : colors.parchmentSoft,
            borderRadius: radii.pill,
          },
          pressed && { opacity: 0.7 },
        ]}
      >
        {showPicker && <View style={[styles.medallion, { backgroundColor: colors.darshanBead }]}>
          <AppIcon name="family" size={18} color={colors.saffronDeep} weight="fill" />
        </View>}
        <Text
          numberOfLines={1}
          maxFontSizeMultiplier={CHIP_FONT_CAP}
          style={{
            color: showPicker ? colors.brandIvory : selected ? colors.saffronDeep : colors.inkSoft,
            fontFamily: scriptTitleFont(lang, typography.cardHindi.fontFamily),
            fontSize: showPicker ? 16 : 14,
          }}
        >
          {label}
        </Text>
        {showPicker && <AppIcon name="caretDown" size={16} color={colors.brandIvory} />}
      </Pressable>
    );
  });
  const add = onAdd && canAdd ? (
    <Pressable
      onPress={onAdd}
      accessibilityRole="button"
      accessibilityLabel={addAccessibilityLabel}
      style={({ pressed }) => [
        styles.chip,
        styles.addChip,
        styles.bounded,
        {
          borderColor: colors.divider,
          backgroundColor: colors.cardSurface,
          borderRadius: radii.pill,
        },
        pressed && { opacity: 0.7 },
      ]}
    >
      <Text
        maxFontSizeMultiplier={CHIP_FONT_CAP}
        style={{
          color: colors.saffronDeep,
          fontFamily: scriptTitleFont(lang, typography.cardHindi.fontFamily),
          fontSize: 14,
        }}
      >
        + {contentByLang(lang, 'जोड़ें', 'Add')}
      </Text>
    </Pressable>
  ) : null;

  // Allow even one long name to scroll at its natural width. Add stays
  // beside the viewport so a large family never pushes it out of reach.
  const rail = (
    <ScrollView
      ref={row}
      horizontal
      showsHorizontalScrollIndicator={false}
      style={current ? styles.names : undefined}
      contentContainerStyle={[styles.row, !current && { paddingRight: spacing.xxl }]}
      keyboardShouldPersistTaps="handled"
    >
      {chips}
      {!current && add}
    </ScrollView>
  );

  return (
    <View style={[styles.wrap, chartCaption ? { marginBottom: 0 } : null]} accessibilityLabel="Person switcher">
      {!chartCaption && <View style={styles.labelRow}>
        <Text
          maxFontSizeMultiplier={CHIP_FONT_CAP}
          style={[
            pillTextStyle(lang, typography.sectionLabel),
            styles.label,
            { color: colors.inkMuted },
          ]}
        >
          {contentByLang(lang, labelHi, labelEn)}
        </Text>
        {onManage ? (
          <Pressable
            onPress={onManage}
            accessibilityRole="button"
            accessibilityLabel={manageAccessibilityLabel}
            // No bottom slop: the chips sit 6 dp below and must keep their taps.
            hitSlop={{ top: 12, left: 12, right: 12, bottom: 0 }}
            style={({ pressed }) => pressed && { opacity: 0.6 }}
          >
            <Text
              maxFontSizeMultiplier={CHIP_FONT_CAP}
              style={[indicSafeTag(lang, 0), styles.manage, { color: colors.saffronDeep }]}
            >
              {contentByLang(lang, 'सँभालें', 'Manage')}
            </Text>
          </Pressable>
        ) : null}
      </View>}
      {current ? (
        <View testID="kundali-stamp-row" style={styles.row}>
          {rail}
          {add}
        </View>
      ) : rail}
      {onAdd && !canAdd && fullMessageHi && fullMessageEn ? (
        <Text
          maxFontSizeMultiplier={CHIP_FONT_CAP}
          style={[styles.full, { color: colors.inkMuted }]}
        >
          {personLimitText(lang, fullMessageHi, fullMessageEn)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { marginBottom: 12 },
  labelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  label: { fontSize: 10 },
  manage: { fontSize: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: {
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 16,
    borderWidth: 1,
  },
  bounded: { maxWidth: 220 },
  names: { flexGrow: 0, flexShrink: 1 },
  stamp: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingLeft: 7, paddingRight: 13, paddingVertical: 5 },
  medallion: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  addChip: { borderStyle: 'dashed' },
  full: { fontSize: 11, lineHeight: 16, marginTop: 6 },
});
