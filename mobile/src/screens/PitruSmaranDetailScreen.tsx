import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { useNavigation, type NavigationProp } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

import ReaderHeader from '@/components/ReaderHeader';
import ObservanceDetailHero from '@/components/ObservanceDetailHero';
import { useGitaLanguage } from '@/data/gita/language';
import { usePitruSmaran } from '@/contexts/PitruSmaranContext';
import { useNotificationPreferences } from '@/contexts/NotificationPreferencesContext';
import { getVidhiById } from '@/data/vidhi';
import { tithiName } from '@/panchang/pitruSmaran';
import { useSmaranDetailSolve } from '@/panchang/usePitruSmaranSolves';
import {
  entryCaption,
  entryDisplayName,
  followingObservanceLabel,
  observanceDateWithYearCue,
  nextObservanceLabel,
  inDaysLabel,
  shortDateWithYear,
  startOfLocalDay,
} from '@/panchang/pitruSmaranDisplay';
import { VARA_NAMES_EN, VARA_NAMES_HI } from '@/panchang/names';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { contentByLang } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import type { MoreStackParamList, TabParamList } from '@/navigation/types';
import { VARA_NAMES_MR } from '@/utils/dateNamesMr';

type Props = NativeStackScreenProps<MoreStackParamList, 'PitruSmaranDetail'>;

// गीता पाठ deep links: Adhyaya 15 (Purushottama Yoga) and Adhyaya 2 are the
// traditional shraddha-paath chapters; both ship in the Gita reader already.
const GITA_PAATH_CHAPTERS = [
  { chapter: 15, labelHi: 'गीता — पंचदश अध्याय', labelEn: 'Gita — Adhyaya 15' },
  { chapter: 2, labelHi: 'गीता — द्वितीय अध्याय', labelEn: 'Gita — Adhyaya 2' },
] as const;

/**
 * Person detail (PRD-17) — the §33 ObservanceDetail hero pattern: name 24 pt
 * centred, tithi caption, the saffron-tint "अगला · date · in N days" pill; then
 * the following observance, this year's Pitru Paksha day, and गीता पाठ links. Delete is
 * a full confirm sheet. No share surface, no celebration.
 */
export default function PitruSmaranDetailScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii, elevation } = useTheme();
  const { lang } = useGitaLanguage();
  const rootNav = useNavigation<NavigationProp<TabParamList>>();
  const { getEntry, removeEntry, updateEntry } = usePitruSmaran();
  const { permissionStatus, requestPermission } = useNotificationPreferences();

  const entry = getEntry(route.params.entryId);
  const today = startOfLocalDay(new Date());
  const todayMs = today.getTime();

  const [confirmDelete, setConfirmDelete] = useState(false);

  // Warm-first and published in two stages: the hero pill lands as soon as the
  // next occurrence is known, without waiting on the following solve or the
  // fortnight mapping below it. See `usePitruSmaranSolves`.
  const solved = useSmaranDetailSolve(entry?.tithiRule, todayMs);
  const shraddhaVidhi = getVidhiById('shraddha-tarpan-vidhi');
  const vidhiOccurrence = [solved.next, solved.pakshaDay]
    .filter((date): date is Date => date instanceof Date && date.getTime() >= todayMs)
    .sort((a, b) => a.getTime() - b.getTime())[0] ?? null;

  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);
  const titleFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);

  const openGitaChapter = (chapter: number) => {
    rootNav.navigate('HomeTab', { screen: 'GitaReader', params: { chapter } });
  };

  const deleteEntry = () => {
    if (!entry) return;
    setConfirmDelete(false);
    removeEntry(entry.id);
    navigation.goBack();
  };

  const setReminderEnabled = async (enabled: boolean) => {
    if (!entry) return;
    if (!enabled) {
      updateEntry(entry.id, { reminderEnabled: false });
      return;
    }
    const status = permissionStatus === 'granted' ? 'granted' : await requestPermission();
    updateEntry(entry.id, { reminderEnabled: status === 'granted' });
  };

  const weekdayName = (d: Date): string =>
    contentByLang(lang, VARA_NAMES_HI[d.getDay()], VARA_NAMES_EN[d.getDay()], VARA_NAMES_MR[d.getDay()]);

  const pakshaDayLabel = (): string => {
    if (!solved.pakshaDay || !entry) return '';
    const dateLabel = shortDateWithYear(solved.pakshaDay, lang);
    if (entry.tithiRule === 'sarvapitri') {
      return `${contentByLang(lang, 'सर्वपितृ अमावस्या', 'Sarvapitri Amavasya', 'सर्वपित्री अमावास्या')} — ${dateLabel}`;
    }
    const shraddha = contentByLang(
      lang,
      `${tithiName(entry.tithiRule, 'hi')} श्राद्ध`,
      `${tithiName(entry.tithiRule, 'en')} Shraddha`
    );
    return `${shraddha} — ${dateLabel}`;
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.parchmentHighlight, colors.parchmentGradientEnd]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <ReaderHeader
          variant="index"
          title={contentByLang(lang, 'पितृ स्मरण', 'Pitru Smaran')}
          onBack={() => navigation.goBack()}
          right={
            entry ? (
              <Pressable
                onPress={() => navigation.navigate('PitruSmaranEdit', { entryId: entry.id })}
                accessibilityRole="button"
                accessibilityLabel="Edit smaran"
                hitSlop={12}
                style={({ pressed }) => pressed && { opacity: 0.6 }}
              >
                <Text style={{ fontFamily: fontFamilies.interSemiBold, fontSize: 12, color: colors.saffron }}>
                  {contentByLang(lang, 'सम्पादन', 'Edit', 'संपादन')}
                </Text>
              </Pressable>
            ) : undefined
          }
          sideWidth={64}
        />

        {!entry ? (
          <View style={styles.centered}>
            <Text style={{ fontFamily: bodyFont, fontSize: 14, color: colors.inkMuted }}>
              {contentByLang(lang, 'यह प्रविष्टि नहीं मिली।', 'Entry not found.', 'ही नोंद सापडली नाही.')}
            </Text>
          </View>
        ) : (
          <ScrollView
            contentContainerStyle={[styles.scroll, { paddingHorizontal: spacing.xxl }]}
            showsVerticalScrollIndicator={false}
          >
            <ObservanceDetailHero
              style={styles.hero}
              layout="smaran"
              leading={(
                <Text style={{ fontFamily: typography.readerTitle.fontFamily, fontSize: 14, color: colors.gold, letterSpacing: 6 }}>
                  ॥ ॐ ॥
                </Text>
              )}
              title={entryDisplayName(entry, lang)}
              caption={(
                <Text style={{ fontFamily: bodyFont, fontSize: 13, color: colors.inkSoft, textAlign: 'center' }}>
                  {contentByLang(lang, 'श्राद्ध तिथि:', 'Shraddha tithi:', 'श्राद्ध तिथी:')} {entryCaption(entry, lang)}
                </Text>
              )}
              nextLabel={solved.next
                ? `${nextObservanceLabel(lang)} · ${observanceDateWithYearCue(solved.next, today, lang)} · ${inDaysLabel(solved.next, today, lang)}`
                : null}
            />

            {/* Following observance */}
            {solved.following && (
              <View style={[styles.row, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.md }]}>
                <View style={styles.rowMain}>
                  <Text style={[styles.rowLabel, { color: colors.inkMuted }]}>
                    {followingObservanceLabel(lang)}
                  </Text>
                  <Text style={{ fontFamily: bodyFont, fontSize: 14, color: colors.ink, marginTop: 2 }}>
                    {weekdayName(solved.following)}, {observanceDateWithYearCue(solved.following, today, lang)}
                  </Text>
                </View>
              </View>
            )}

            {/* Pitru Paksha mapping */}
            {solved.pakshaDay && (
              <View style={[styles.row, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.md }]}>
                <View style={styles.rowMain}>
                  <Text style={[styles.rowLabel, { color: colors.inkMuted }]}>
                    {contentByLang(lang, `पितृ पक्ष ${solved.pakshaYear} में`, `IN PITRU PAKSHA ${solved.pakshaYear}`, `पितृ पक्ष ${solved.pakshaYear} मध्ये`)}
                  </Text>
                  <Text style={{ fontFamily: bodyFont, fontSize: 14, color: colors.ink, marginTop: 2 }}>
                    {pakshaDayLabel()}
                  </Text>
                </View>
              </View>
            )}

            {/* New entries arrive enabled after an OS grant; this remains the
                per-person control and old omitted preferences remain off. */}
            <View style={[styles.row, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.md }]}>
              <View style={styles.rowMain}>
                <Text style={[styles.rowLabel, { color: colors.inkMuted }]}>
                  {contentByLang(lang, 'स्मरण अनुस्मारक', 'SMARAN REMINDER', 'स्मरणपत्र')}
                </Text>
                <Text style={{ fontFamily: bodyFont, fontSize: 13, lineHeight: 19, color: colors.inkSoft, marginTop: 3 }}>
                  {contentByLang(lang, 'एक दिन पहले और उसी दिन', 'Day before and day of', 'एक दिवस आधी आणि त्याच दिवशी')}
                </Text>
              </View>
              <Switch
                value={entry.reminderEnabled === true}
                onValueChange={setReminderEnabled}
                trackColor={{ false: colors.divider, true: colors.gold }}
                thumbColor={colors.parchmentHighlight}
                accessibilityRole="switch"
                accessibilityLabel="Smaran reminder"
                accessibilityValue={{ text: entry.reminderEnabled === true ? 'On' : 'Off' }}
                accessibilityHint="Notifies the day before and the day of this remembrance"
              />
            </View>

            {/* The personal-tithi vidhi knows only the solved date — never the
                person id/name/relation. Back works because More owns the flow. */}
            {shraddhaVidhi && vidhiOccurrence && (
              <Pressable
                onPress={() => navigation.navigate('VidhiDetail', {
                  vidhiId: shraddhaVidhi.id,
                  dateMs: vidhiOccurrence.getTime(),
                })}
                testID="pitru-smaran-vidhi-door"
                accessibilityRole="button"
                accessibilityLabel="Open Tila-Tarpana remembrance guide"
                style={({ pressed }) => [
                  styles.row,
                  { backgroundColor: colors.goldTint, borderColor: colors.gold, borderRadius: radii.md },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <View style={styles.rowMain}>
                  <Text style={[styles.rowLabel, { color: colors.inkMuted }]}>
                    {contentByLang(lang, 'उस दिन की विधि', 'GUIDE FOR THE DAY', 'त्या दिवसाचा विधी')}
                  </Text>
                  <Text style={{ fontFamily: bodyFont, fontSize: 14, color: colors.ink, marginTop: 2 }}>
                    ॥ {contentByLang(lang, 'पितृ तिल-तर्पण स्मरण', 'Pitru Tila-Tarpana Remembrance')}
                  </Text>
                  <Text style={{ fontFamily: bodyFont, fontSize: 12, lineHeight: 18, color: colors.inkMuted, marginTop: 2 }}>
                    {shortDateWithYear(vidhiOccurrence, lang)} · {contentByLang(lang, 'सीमित गृहस्थ मार्गदर्शिका', 'Limited household guide', 'मर्यादित गृहस्थ मार्गदर्शिका')}
                  </Text>
                </View>
                <Text style={{ fontSize: 17, color: colors.inkSoft }}>›</Text>
              </Pressable>
            )}

            {/* गीता पाठ deep links */}
            {GITA_PAATH_CHAPTERS.map(({ chapter, labelHi, labelEn }, i) => (
              <Pressable
                key={chapter}
                onPress={() => openGitaChapter(chapter)}
                accessibilityRole="button"
                accessibilityLabel={`Open ${labelEn}`}
                style={({ pressed }) => [
                  styles.row,
                  { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.md },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <View style={styles.rowMain}>
                  <Text style={[styles.rowLabel, { color: colors.inkMuted }]}>
                    {i === 0
                      ? contentByLang(lang, 'उस दिन पाठ', 'PAATH FOR THE DAY', 'त्या दिवशी पाठ')
                      : contentByLang(lang, 'पाठ', 'PAATH')}
                  </Text>
                  <Text style={{ fontFamily: bodyFont, fontSize: 14, color: colors.ink, marginTop: 2 }}>
                    {contentByLang(lang, labelHi, labelEn)}
                  </Text>
                </View>
                <Text style={{ fontSize: 17, color: colors.saffron }}>›</Text>
              </Pressable>
            ))}

            {/* Delete */}
            <Pressable
              onPress={() => setConfirmDelete(true)}
              accessibilityRole="button"
              accessibilityLabel="Delete smaran entry"
              style={({ pressed }) => [styles.deleteLink, pressed && { opacity: 0.6 }]}
            >
              <Text style={{ fontFamily: bodyFont, fontSize: 13, color: colors.inkMuted, textDecorationLine: 'underline' }}>
                {contentByLang(lang, 'प्रविष्टि हटाएँ', 'Delete entry', 'नोंद काढा')}
              </Text>
            </Pressable>
          </ScrollView>
        )}
      </SafeAreaView>

      {/* Delete confirm — a full modal card (never a swipe-only gesture, §12). */}
      <Modal visible={confirmDelete} transparent animationType="fade" onRequestClose={() => setConfirmDelete(false)}>
        <View style={[styles.modalBackdrop, { backgroundColor: colors.modalBackdrop }]}>
          <View style={[styles.confirmCard, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg }, elevation.raised]}>
            <Text style={{ fontFamily: titleFont, fontSize: 16, color: colors.ink, textAlign: 'center' }}>
              {contentByLang(lang, 'प्रविष्टि हटाएँ?', 'Delete this entry?', 'नोंद काढायची?')}
            </Text>
            <Text style={{ fontFamily: bodyFont, fontSize: 13, lineHeight: 21, color: colors.inkSoft, textAlign: 'center', marginTop: 8 }}>
              {contentByLang(
                lang,
                'यह स्मरण इस फ़ोन से हट जाएगा। यह क्रिया वापस नहीं होगी।',
                'This remembrance will be removed from this phone. This cannot be undone.', 'हे स्मरण या फोनमधून काढले जाईल. ही क्रिया परत घेता येणार नाही.'
              )}
            </Text>
            <Pressable
              onPress={deleteEntry}
              accessibilityRole="button"
              accessibilityLabel="Confirm delete"
              style={({ pressed }) => [styles.confirmBtn, { backgroundColor: colors.saffron, borderRadius: radii.md }, pressed && { opacity: 0.85 }]}
            >
              <Text style={{ fontFamily: titleFont, fontSize: 14, color: colors.onPrimary }}>
                {contentByLang(lang, 'हटाएँ', 'Delete', 'काढा')}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setConfirmDelete(false)}
              accessibilityRole="button"
              accessibilityLabel="Cancel delete"
              style={({ pressed }) => [styles.cancelBtn, pressed && { opacity: 0.6 }]}
            >
              <Text style={{ fontFamily: bodyFont, fontSize: 13, color: colors.inkMuted }}>
                {contentByLang(lang, 'रहने दें', 'Keep it', 'राहू द्या')}
              </Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { paddingTop: 4, paddingBottom: 40 },
  hero: { marginTop: 4, marginBottom: 16 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 13,
    marginBottom: 10,
    minHeight: 44,
  },
  rowMain: { flex: 1 },
  rowLabel: { fontFamily: fontFamilies.interSemiBold, fontSize: 11, letterSpacing: 0.5 },
  deleteLink: { alignItems: 'center', marginTop: 14, minHeight: 44, justifyContent: 'center' },
  modalBackdrop: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 32 },
  confirmCard: { width: '100%', maxWidth: 340, borderWidth: 1, padding: 20 },
  confirmBtn: { minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 16 },
  cancelBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center', marginTop: 4 },
});
