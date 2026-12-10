/**
 * पितृ-कथा reader (PRD-44 §5.4) — renders one teaching-katha from
 * data/pitru/kathas.ts: story paragraphs (meaning-policy language selection),
 * the शिक्षा panel, the rendered canon line, and — when the katha is drawn from
 * a bundled text — a hand-off into that reader. Mirrors DaanKathaScreen so the
 * teaching-kathas never enter the festival katha library.
 */
import React, { useMemo, useRef } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, type FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import ReaderHeader from '@/components/ReaderHeader';
import BackgroundLayer from '@/components/BackgroundLayer';
import { readingParchment } from '@/data/backgroundAsset';
import ProseReadingCard from '@/components/ProseReadingCard';
import { getPitruReadingBackground } from '@/data/kathaBackgrounds';
import LanguageToggle from '@/components/LanguageToggle';
import ReadAloudButton from '@/components/readAloud/ReadAloudButton';
import { useReaderReadAloud } from '@/screens/_useReaderReadAloud';
import { useGitaLanguage } from '@/data/gita/language';
import { getPitruKatha } from '@/data/pitru';
import type { MoreStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { commentaryByLang, contentByLang, meaningByLang } from '@/utils/localize';
import { meaningToken, scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import ProseParagraph from '@/components/ProseParagraph';

type Props = NativeStackScreenProps<MoreStackParamList, 'PitruKatha'>;

export default function PitruKathaScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const rootNav = useNavigation<any>();
  const titleFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);

  const katha = getPitruKatha(route.params.kathaId);
  const background = getPitruReadingBackground(route.params.kathaId);

  // Read-aloud over the story prose — same hook every reader uses (RULEBOOK §3).
  // The katha section carries `paragraphs*`; map it to the adapter's prose shape
  // (`body*`). Short single-section stories read as one scroll: `currentIndex`
  // pinned to 0, the unattached `listRef` never scrolled (one page, no advance).
  const readAloudData = useMemo(
    () => (katha?.sections ?? []).map((s) => ({ bodyHi: s.paragraphsHi, bodyEn: s.paragraphsEn })),
    [katha]
  );
  const listRef = useRef<FlatList<{ bodyHi: readonly string[]; bodyEn: readonly string[] }>>(null);
  const readAloud = useReaderReadAloud({
    sourceId: `pitru-katha-${route.params.kathaId}`,
    data: readAloudData,
    offset: 0,
    verseCount: readAloudData.length,
    currentIndex: 0,
    listRef,
  });

  // Story prose uses the shared reading token, matching every other katha reader.
  const meaning = meaningToken(lang, typography);
  const storyBodyStyle = {
    color: lang === 'en' ? colors.ink : colors.inkSoft,
    fontFamily: meaning.fontFamily,
    fontSize: meaning.fontSize,
    lineHeight: meaning.lineHeight,
  };

  const openRef = () => {
    if (!katha?.ref) return;
    if (katha.ref.kind === 'gita') {
      navigation.navigate('GitaReader', { chapter: katha.ref.chapter, initialIndex: katha.ref.verseIndex });
      return;
    }
    rootNav.navigate('HomeTab', {
      screen: 'ValmikiRamayanReader',
      params: { chapter: katha.ref.chapter, initialIndex: katha.ref.verseIndex },
    });
  };

  return (
    <View style={styles.root} testID="pitru-katha-screen">
      <BackgroundLayer source={readingParchment} />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <ReaderHeader
          variant="index"
          title={katha ? contentByLang(lang, katha.titleHi, katha.titleEn) : contentByLang(lang, 'कथा', 'Katha')}
          onBack={() => navigation.goBack()}
        />
        {katha && (
          <>
            <View style={styles.toggleRow}>
              <LanguageToggle />
              {/* Pinned right so the toggle stays centred (design.md §56.2). */}
              <View style={styles.readAloudSlot}>
                <ReadAloudButton control={readAloud} />
              </View>
            </View>
            <ScrollView contentContainerStyle={[styles.scroll, { paddingHorizontal: spacing.xxl }]} showsVerticalScrollIndicator={false}>
              <ProseParagraph style={{ fontFamily: bodyFont, fontSize: 12.5, lineHeight: 19, color: colors.inkMuted, textAlign: 'center', marginTop: spacing.sm }}>
                {contentByLang(lang, katha.subtitleHi, katha.subtitleEn)}
              </ProseParagraph>

              <ProseReadingCard illustration={background}>
                {katha.sections.map((section) => (
                  <View key={section.id}>
                    {commentaryByLang(lang, section.paragraphsHi, section.paragraphsEn).map((paragraph, idx) => (
                      <ProseParagraph
                        key={`${section.id}-${idx}`}
                        style={[storyBodyStyle, { marginBottom: spacing.md }]}
                      >
                        {paragraph}
                      </ProseParagraph>
                    ))}
                  </View>
                ))}
              </ProseReadingCard>

            <View
              testID="pitru-katha-teaching"
              style={[styles.teaching, { backgroundColor: colors.goldTint, borderColor: colors.gold, borderRadius: radii.lg }]}
            >
              <Text
                style={{
                  fontFamily: typography.sectionLabel.fontFamily,
                  fontSize: typography.sectionLabel.fontSize,
                  letterSpacing: lang === 'en' ? typography.sectionLabel.letterSpacing : 0,
                  color: colors.gold,
                  textTransform: 'uppercase',
                  marginBottom: 6,
                }}
              >
                {contentByLang(lang, 'शिक्षा', 'The teaching', 'शिकवण')}
              </Text>
              <ProseParagraph style={{ fontFamily: titleFont, fontSize: 14, lineHeight: 23, color: colors.saffronDeep }}>
                {meaningByLang(lang, katha.teachingHi, katha.teachingEn)}
              </ProseParagraph>
            </View>

            <ProseParagraph style={{ fontFamily: bodyFont, fontSize: 11.5, lineHeight: 17, color: colors.inkMuted, textAlign: 'center', marginTop: spacing.md }}>
              {contentByLang(lang, katha.canonHi, katha.canonEn)}
            </ProseParagraph>

            {katha.ref && (
              <Pressable
                onPress={openRef}
                accessibilityRole="button"
                accessibilityLabel={`Open ${katha.ref.kind} reader for ${katha.id}`}
                testID="pitru-katha-ref"
                style={[styles.refPill, { borderColor: colors.gold, borderRadius: radii.pill }]}
              >
                <Text style={{ fontFamily: titleFont, fontSize: 12.5, color: colors.saffronDeep }}>
                  {katha.ref.kind === 'gita'
                    ? contentByLang(lang, 'मूल श्लोक गीता में पढ़ें ›', 'Read the verses in the Gita ›', 'मूळ श्लोक गीतेत वाचा ›')
                    : contentByLang(lang, 'मूल श्लोक रामायण में पढ़ें ›', 'Read the verses in the Ramayana ›', 'मूळ श्लोक रामायणात वाचा ›')}
                </Text>
              </Pressable>
            )}

            <Text style={{ fontFamily: titleFont, fontSize: 15, color: colors.gold, textAlign: 'center', marginTop: spacing.lg, opacity: 0.7 }}>
              ॥ ॐ ॥
            </Text>
            </ScrollView>
          </>
        )}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  toggleRow: { flexDirection: 'row', justifyContent: 'center', paddingTop: 6, paddingBottom: 6, alignItems: 'center' },
  readAloudSlot: { position: 'absolute', right: 16, top: 6, bottom: 6, justifyContent: 'center' },
  scroll: { paddingTop: 4, paddingBottom: 40 },
  teaching: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, marginTop: 6 },
  refPill: { alignSelf: 'center', borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, marginTop: 14, minHeight: 36, justifyContent: 'center' },
});
