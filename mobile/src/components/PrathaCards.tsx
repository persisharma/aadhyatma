/**
 * Contextual "ऐसा क्यों?" doors on the Vrat detail and the Panchang (RULEBOOK §35).
 * These hosts are outside the Sanatan section, so this file imports no Sanatan
 * primitive: only the shared listing surface, its type tokens and the registry's
 * require() thunks. A closed pilot or a host with no verified row renders nothing.
 */
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useGitaLanguage } from '@/data/gita/language';
import { getPrathaForMasa, getPrathaForRule, hasPratha, hasPrathaForMasa, type PrathaEntry } from '@/data/pratha';
import type { PanchangData } from '@/panchang/types';
import { useTheme } from '@/theme/ThemeContext';
import { isLatinLang, meaningToken, titleFontByLang } from '@/utils/langType';
import { contentByLang } from '@/utils/localize';
import { ListingCardFrame } from '@/components/ListingCard';
import AppIcon from '@/components/AppIcon';

type More = { label: string; onPress: () => void; testID: string };

function Questions({ title, entries, onOpen, more }: { title: string; entries: readonly PrathaEntry[]; onOpen: (id: string) => void; more?: More }) {
  const { colors, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const latin = isLatinLang(lang);
  const row = (key: string, testID: string, label: string, onPress: () => void) => (
    <Pressable key={key} testID={testID} accessibilityRole="button" accessibilityLabel={label} onPress={onPress}
      style={({ pressed }) => [styles.row, { borderColor: colors.divider }, pressed && { opacity: 0.7 }]}>
      <Text style={{ ...(latin ? typography.listingTitleLatin : typography.listingTitle), fontFamily: meaningToken(lang, typography).fontFamily, color: colors.saffronDeep, flex: 1, minWidth: 0 }}>{label}</Text>
      <AppIcon name="next" size={18} color={colors.saffronDeep} />
    </Pressable>
  );
  return <ListingCardFrame tone="catalog" style={styles.card}>
    <Text accessibilityRole="header" style={{ ...(latin ? typography.listingTitleLatin : typography.listingTitle), fontFamily: titleFontByLang(lang),
      fontStyle: latin ? 'italic' : 'normal', color: colors.ink, marginBottom: 8 }}>{title}</Text>
    {entries.slice(0, 3).map(entry => row(entry.id, `pratha-context-${entry.id}`, contentByLang(lang, entry.questionHi, entry.questionEn), () => onOpen(entry.id)))}
    {more ? row('more', more.testID, more.label, more.onPress) : null}
  </ListingCardFrame>;
}

export function PrathaObservanceCard({ ruleId, onOpen }: { ruleId: string; onOpen: (id: string) => void }) {
  const { lang } = useGitaLanguage();
  const entries = hasPratha() ? getPrathaForRule(ruleId) : [];
  return entries.length ? <View testID="pratha-observance-card"><Questions title={contentByLang(lang, 'यह क्यों?', 'Why this custom?')} entries={entries} onOpen={onOpen} /></View> : null;
}

export function PrathaMonthCard({ month, onOpen, onHub }: { month: PanchangData['lunarMonth']; onOpen: (id: string) => void; onHub: () => void }) {
  const { lang } = useGitaLanguage();
  if (!hasPrathaForMasa(month.index, month.isAdhik)) return null;
  return <View testID="pratha-month-card"><Questions
    title={contentByLang(lang, `इस मास की प्रथाएँ · ${month.isAdhik ? 'अधिक ' : ''}${month.nameHi}`, `Customs this month · ${month.isAdhik ? 'Adhik ' : ''}${month.nameEn}`)}
    entries={getPrathaForMasa(month.index, month.isAdhik)} onOpen={onOpen}
    more={{ testID: 'pratha-month-hub', label: contentByLang(lang, 'इस मास के सभी प्रश्न', 'All questions for this month'), onPress: onHub }} /></View>;
}

const styles = StyleSheet.create({
  card: { padding: 16, marginVertical: 12 },
  row: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
});
