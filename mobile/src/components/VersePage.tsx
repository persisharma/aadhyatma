import {readingFor} from './study/reading';
import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AutoSlideScrollView from '@/components/AutoSlideScrollView';
import { useTheme } from '@/theme/ThemeContext';
import { LANGUAGES, useGitaLanguage } from '@/data/gita/language';
import {
  verseLinesByLang,
  meaningSourceLang,
  contentByLang,
  pick,
} from '@/utils/localize';
import { verseToken, meaningToken, scriptTitleFont, pillTextStyle } from '@/utils/langType';
import { getReaderBackground } from '@/data/backgrounds';
import { getDiscoveryMeta } from '@/data/discoveryMeta';
import BackgroundLayer from './BackgroundLayer';
import ReadingArtwork from './ReadingArtwork';
import ProseParagraph from './ProseParagraph';
import Ornament from './Ornament';

export type VersePageVerse = {
  id: string;
  labelHi: string;
  labelEn: string;
  lines: string[];
  linesEn: string[];
  meaningHi: string;
  meaningEn: string;
  /** Authored native meaning translations (native-only; absent → transliteration fallback). */
  meaningGu?: string;
  meaningKn?: string;
  meaningMr?: string;
  meaningTe?: string;
};

type Props = {
  verse: VersePageVerse;
  sourceId: string;
  width: number;
  /** One opening banner per reading; continuation pages have no image frame. */
  showIllustration?: boolean;
  /** Per-verse actions (bookmark/share) rendered in the page header beside the pill. */
  topActions?: React.ReactNode;
  /** Extra content rendered below the meaning, used only for first-page reader metadata. */
  belowContent?: React.ReactNode;
};

export default function VersePage({ verse, sourceId, width, topActions, belowContent, showIllustration = false }: Props) {
  const { colors, typography, radii, spacing } = useTheme();
  const { lang,reading } = useGitaLanguage();
  const {script,actual,meaning,substituted}=readingFor(verse,lang,reading);

  const bg = useMemo(() => getReaderBackground(sourceId, verse), [sourceId, verse]);

  const verseLines = verseLinesByLang(script, verse.lines, verse.linesEn, verse.labelHi);
  const meaningLabel = pick(lang, { hi: 'भावार्थ', en: 'Meaning', gu: 'ભાવાર્થ', kn: 'ಭಾವಾರ್ಥ', mr: 'भावार्थ', te: 'భావార్థం' });
  const pillText = contentByLang(lang, verse.labelHi, verse.labelEn);
  const verseTok = verseToken(script, typography);

  const meaningTok = meaningToken(meaningSourceLang(actual), typography);
  const bodyStyle = {
    color: meaningSourceLang(actual) === 'en' ? colors.ink : colors.inkSoft,
    fontFamily: meaningTok.fontFamily,
    fontSize: meaningTok.fontSize,
    lineHeight: meaningTok.lineHeight,
  } as const;

  const discoveryMeta = belowContent ? getDiscoveryMeta(sourceId) : null;
  const discoveryA11y = discoveryMeta
    ? [
        contentByLang(lang, 'कब पाठ करें', 'When to Recite'),
        discoveryMeta.bestDays?.length ? contentByLang(lang, 'श्रेष्ठ दिन', 'Best Days') : null,
        discoveryMeta.bestTime ? contentByLang(lang, 'समय', 'Best Time') : null,
        discoveryMeta.viniyog ? contentByLang(lang, 'विनियोग', 'Viniyog') : null,
      ].filter(Boolean)
    : [];
  const a11yLabel = [pillText, ...verseLines, meaningLabel, meaning, ...discoveryA11y].join('. ');

  return (
    <View style={[styles.page, { width, backgroundColor: colors.parchment }]}>
      <BackgroundLayer source={bg} />

      <AutoSlideScrollView
        style={styles.scroll}
        contentContainerStyle={[
          styles.scrollContent,
          { paddingHorizontal: spacing.screenGutter },
        ]}
        showsVerticalScrollIndicator={false}
        accessible={false}
      >
        <View style={styles.headerRow}>
          <View
            accessible
            accessibilityLabel={a11yLabel}
            style={[
              styles.pill,
              { backgroundColor: colors.saffronTint, borderRadius: radii.pill },
            ]}
          >
            <Text
              style={[
                styles.pillText,
                pillTextStyle(lang, typography.versePill),
                { color: colors.saffronDeep },
              ]}
            >
              {pillText}
            </Text>
          </View>
          {topActions ? <View style={styles.headerActions}>{topActions}</View> : null}
        </View>

        <ReadingArtwork source={showIllustration ? bg : undefined} />

        <View style={styles.verseBlock}>
          {verseLines.map((line, idx) => (
            <Text
              key={`l-${idx}`}
              style={[
                styles.verseLine,
                {
                  color: colors.ink,
                  fontFamily: verseTok.fontFamily,
                  fontSize: verseTok.fontSize,
                  lineHeight: verseTok.lineHeight,
                  fontStyle: lang === 'en' ? 'italic' : 'normal',
                },
              ]}
            >
              {line}
            </Text>
          ))}
        </View>

        <Ornament />

        <Text
          style={[
            styles.sectionLabel,
            {
              color: colors.saffronDeep,
              fontFamily: lang === 'en' ? typography.meaningLabel.fontFamily : scriptTitleFont(lang, typography.readerTitle.fontFamily),
              fontSize: typography.meaningLabel.fontSize,
              letterSpacing: lang === 'en' ? typography.meaningLabel.letterSpacing : 0,
            },
          ]}
        >
          {meaningLabel}{substituted?' · '+LANGUAGES.find(o=>o.value===actual)?.nativeLabel:''}
        </Text>
        <ProseParagraph style={[styles.body, bodyStyle]}>{meaning}</ProseParagraph>
        {belowContent}
      </AutoSlideScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    overflow: 'hidden',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 16,
    // Clears the pager-dots overlay and the screen/tab-bar seam so the last
    // meaning line never reads as tucked under the bar (design.md B2).
    paddingBottom: 64,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 18,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    alignSelf: 'center',
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pillText: {
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  verseBlock: {
    gap: 6,
  },
  verseLine: {
    // Devanagari verse body — keep Android's font padding (no top-matra clip).
  },
  sectionLabel: {
    textTransform: 'uppercase',
    marginBottom: 12,
    alignSelf: 'center',
  },
  body: {
    // Devanagari meaning prose — keep Android's font padding (no matra clip).
  },
});
