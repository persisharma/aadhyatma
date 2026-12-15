import {readingFor} from './study/reading';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AutoSlideScrollView from '@/components/AutoSlideScrollView';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { LANGUAGES, useGitaLanguage } from '@/data/gita/language';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { verseLinesByLang, commentaryByLang, meaningSourceLang, pick } from '@/utils/localize';
import { verseToken, meaningToken, scriptBodyFont, scriptTitleFont, pillTextStyle } from '@/utils/langType';
import type { GitaVerse } from '@/data/gita';
import { getReaderBackground } from '@/data/backgrounds';
import BackgroundLayer from './BackgroundLayer';
import ReadingArtwork from './ReadingArtwork';
import ProseParagraph from './ProseParagraph';
import Ornament from './Ornament';

type Props = {
  continuous?: boolean;
  verse: GitaVerse;
  sourceId: string;
  width: number;
  /** One opening banner per chapter; continuation pages have no image frame. */
  showIllustration?: boolean;
  topActions?: React.ReactNode;
};

export default function GitaVersePage({ continuous=false, verse, sourceId, width, topActions, showIllustration = false }: Props) {
  const { colors, typography, radii, spacing } = useTheme();
  const { lang,reading } = useGitaLanguage();
  const {script,actual,meaning,substituted}=readingFor(verse,lang,reading);
  const bg = getReaderBackground(sourceId, verse);

  const commentary = commentaryByLang(actual, verse.commentaryHi, verse.commentaryEn);
  // The fallback source is the language the meaning is NOT drawn from: hi/gu read the
  // Devanagari source, so their fallback is English; en/kn read English, fallback is Hindi.
  const otherCommentary =
    meaningSourceLang(actual) === 'en' ? verse.commentaryHi : verse.commentaryEn;
  const hasCommentary = commentary.length > 0;
  const commentaryFallbackNote =
    !hasCommentary && otherCommentary.length > 0
      ? pick(lang, {
          hi: 'इस श्लोक की विस्तृत व्याख्या केवल अंग्रेज़ी में उपलब्ध है।',
          en: 'Extended commentary is available in Hindi only for this verse.',
          gu: 'આ શ્લોકની વિગતવાર વ્યાખ્યા ફક્ત અંગ્રેજીમાં ઉપલબ્ધ છે.',
          kn: 'ಈ ಶ್ಲೋಕದ ವಿವರವಾದ ವ್ಯಾಖ್ಯಾನ ಇಂಗ್ಲಿಷ್‌ನಲ್ಲಿ ಮಾತ್ರ ಲಭ್ಯವಿದೆ.',
          mr: 'या श्लोकाचे सविस्तर विवेचन फक्त इंग्रजीत उपलब्ध आहे.',
          te: 'ఈ శ్లోకం యొక్క విస్తృత వ్యాఖ్యానం ఆంగ్లంలో మాత్రమే అందుబాటులో ఉంది.',
        })
      : null;

  // Single-language section labels — unified with VersePage's भावार्थ pattern
  // across all readers (design.md §9).
  const meaningLabel = pick(lang, {
    hi: 'भावार्थ',
    en: 'Meaning',
    gu: 'ભાવાર્થ',
    kn: 'ಭಾವಾರ್ಥ',
    mr: 'भावार्थ',
    te: 'భావార్థం',
  });
  const commentaryLabel = pick(lang, {
    hi: 'व्याख्या',
    en: 'Commentary',
    gu: 'વ્યાખ્યા',
    kn: 'ವ್ಯಾಖ್ಯಾನ',
    mr: 'व्याख्या',
    te: 'వ్యాఖ్యానం',
  });

  const reference = verse.scriptureRef ?? `${verse.chapter}.${verse.number}`;
  const pillText = dynamicLabel(
    lang,
    `श्लोक · ${reference}`,
    `Shloka · ${reference}`, 'verseLabel', reference);

  // Meaning body styling follows the meaning's SOURCE language (kn meaning is English),
  // while verse lines below follow the display script. inkSoft for Devanagari-origin
  // prose (hi/gu), ink for Latin (en/kn) — preserving the original hi/en split exactly.
  const meaningTok = meaningToken(meaningSourceLang(actual), typography);
  const bodyStyle = {
    color: meaningSourceLang(actual) === 'en' ? colors.ink : colors.inkSoft,
    fontFamily: meaningTok.fontFamily,
    fontSize: meaningTok.fontSize,
    lineHeight: meaningTok.lineHeight,
  } as const;

  const displayedLines = verseLinesByLang(script, verse.sanskrit, verse.transliteration, reference);
  const a11yLabel = [
    `Verse ${reference}`,
    ...displayedLines,
    ...(meaning ? [meaningLabel, meaning] : []),
    ...(hasCommentary ? [commentaryLabel, ...commentary] : []),
  ].join('. ');

  const body = <>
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
          {displayedLines.map((line, idx) => {
            const tok = verseToken(script, typography);
            return (
              <Text
                key={`v-${idx}`}
                style={[
                  styles.verseLine,
                  {
                    color: colors.ink,
                    fontFamily: tok.fontFamily,
                    fontSize: tok.fontSize,
                    lineHeight: tok.lineHeight,
                  },
                ]}
              >
                {line}
              </Text>
            );
          })}
        </View>

        {!!meaning && (
          <>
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
          </>
        )}

        {hasCommentary || commentaryFallbackNote ? (
          <>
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
              {commentaryLabel}
            </Text>
            {hasCommentary ? (
              <View style={styles.paragraphs}>
                {commentary.map((paragraph, idx) => (
                  <ProseParagraph key={`c-${idx}`} style={[styles.body, bodyStyle]}>
                    {paragraph}
                  </ProseParagraph>
                ))}
              </View>
            ) : (
              <Text
                style={[
                  styles.fallbackNote,
                  {
                    color: colors.inkMuted,
                    fontFamily: lang === 'en' ? fontFamilies.latinItalic : scriptBodyFont(lang, typography.meaning.fontFamily),
                    fontSize: 14,
                    lineHeight: 22,
                  },
                ]}
              >
                {commentaryFallbackNote}
              </Text>
            )}
          </>
        ) : null}
  </>;
  if (continuous) return <View style={{ width, paddingHorizontal:spacing.screenGutter,paddingVertical:spacing.lg, borderBottomWidth:1, borderColor:colors.gold }}>{body}</View>;
  return (
    <View style={[styles.page, { width, backgroundColor: colors.parchment }]}>
      <BackgroundLayer source={bg} />
      <AutoSlideScrollView style={styles.scroll}
        contentContainerStyle={[styles.scrollContent,{paddingHorizontal:spacing.screenGutter}]}
        showsVerticalScrollIndicator={false} accessible={false}>
        {body}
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
    paddingHorizontal: 12,
    paddingVertical: 4,
  },
  pillText: {
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  verseBlock: {
    gap: 4,
  },
  verseLine: {
    // Devanagari verse body — keep Android's font padding so the first line's
    // top matras/shirorekha aren't clipped (the reported Japam-style clip).
  },
  translitBlock: {
    marginTop: 14,
    gap: 2,
  },
  translitLine: {
    // Latin romanization — includeFontPadding:false is safe (no matras).
    includeFontPadding: false,
  },
  sectionLabel: {
    textTransform: 'uppercase',
    marginBottom: 12,
    alignSelf: 'center',
  },
  body: {
    // Devanagari meaning prose — keep Android's font padding (no matra clip).
  },
  paragraphs: {
    gap: 14,
  },
  fallbackNote: {
    textAlign: 'center',
    fontStyle: 'italic',
    opacity: 0.8,
  },
});
