import React, { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import AutoSlideScrollView from '@/components/AutoSlideScrollView';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { verseLinesByLang, verseMeaningByLang, meaningByLang, meaningSourceLang, contentByLang, pick } from '@/utils/localize';
import { verseToken, meaningToken, scriptTitleFont, pillTextStyle } from '@/utils/langType';
import { getReaderBackground } from '@/data/backgrounds';
import BackgroundLayer from './BackgroundLayer';
import ReadingArtwork from './ReadingArtwork';
import ProseParagraph from './ProseParagraph';
import Ornament from './Ornament';
import type { SanskarVerse } from '@/data/sanskar';

type Props = {
  verse: SanskarVerse;
  sourceId: string;
  width: number;
  /** One opening banner per reading; continuation pages have no image frame. */
  showIllustration?: boolean;
  /** Per-verse actions (bookmark/share) rendered in the page header beside the pill. */
  topActions?: React.ReactNode;
};

export default function SanskarVersePage({ verse, sourceId, width, topActions, showIllustration = false }: Props) {
  const { colors, typography, radii, spacing } = useTheme();
  const { lang } = useGitaLanguage();

  const bg = useMemo(() => getReaderBackground(sourceId, verse), [sourceId, verse]);

  const isIntro = verse.type === 'intro';
  const isStep = verse.type === 'step';
  const isVidhi = verse.type === 'vidhi';

  const pillText = useMemo(() => {
    if (isIntro) {
      return pick(lang, { hi: 'परिचय', en: 'Introduction', gu: 'પરિચય', kn: 'ಪರಿಚಯ', mr: 'परिचय', te: 'పరిచయం' });
    }
    if (isVidhi) {
      return pick(lang, { hi: 'विधि', en: 'Method', gu: 'વિધિ', kn: 'ವಿಧಿ', mr: 'विधी', te: 'విధి' });
    }
    if (isStep) {
      const label = contentByLang(lang, verse.labelHi, verse.labelEn);
      const stepNum = verse.number - 1; // subtract 1 because intro is verse 1
      const prefix = dynamicLabel(lang, `चरण ${stepNum}`, `Step ${stepNum}`, 'step', stepNum);
      return `${prefix} · ${label}`;
    }
    return contentByLang(lang, verse.labelHi, verse.labelEn);
  }, [isIntro, isStep, isVidhi, lang, verse.labelHi, verse.labelEn, verse.number]);

  const verseLines = verseLinesByLang(lang, verse.lines, verse.linesEn);
  const meaning = verseMeaningByLang(lang, verse);
  const meaningLabel = pick(lang, { hi: 'भावार्थ', en: 'Meaning', gu: 'ભાવાર્થ', kn: 'ಭಾವಾರ್ಥ', mr: 'भावार्थ', te: 'భావార్థం' });
  const hasVidhi = !!(verse.vidhiHi || verse.vidhiEn);
  const vidhiContent = meaningByLang(lang, verse.vidhiHi ?? '', verse.vidhiEn ?? '', {
    gu: verse.vidhiGu, kn: verse.vidhiKn, mr: verse.vidhiMr, te: verse.vidhiTe,
  });
  const vidhiLabel = pick(lang, {
    hi: 'कैसे करें',
    en: 'How to',
    gu: 'કેવી રીતે કરવું',
    kn: 'ಹೇಗೆ ಮಾಡಬೇಕು',
    mr: 'कसे करावे',
    te: 'ఎలా చేయాలి',
  });

  const verseTok = verseToken(lang, typography);
  const verseLineStyle = useMemo(
    () => ({
      color: colors.ink,
      fontFamily: verseTok.fontFamily,
      fontSize: verseTok.fontSize,
      lineHeight: verseTok.lineHeight,
      fontStyle: (lang === 'en' ? 'italic' : 'normal') as 'italic' | 'normal',
    }),
    [lang, colors.ink, verseTok]
  );

  const meaningTok = meaningToken(meaningSourceLang(lang), typography);
  const bodyStyle = useMemo(
    () => ({
      color: meaningSourceLang(lang) === 'en' ? colors.ink : colors.inkSoft,
      fontFamily: meaningTok.fontFamily,
      fontSize: meaningTok.fontSize,
      lineHeight: meaningTok.lineHeight,
    }),
    [lang, colors.ink, colors.inkSoft, meaningTok]
  );

  const a11yLabel = [pillText, ...verseLines, meaningLabel, meaning].join('. ');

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
        {/* Pill */}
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
              numberOfLines={1}
            >
              {pillText}
            </Text>
          </View>
          {topActions ? <View style={styles.headerActions}>{topActions}</View> : null}
        </View>

        {/* Verse lines */}
        <ReadingArtwork source={showIllustration ? bg : undefined} />

        <View style={styles.verseBlock}>
          {verseLines.map((line, idx) => (
            <Text key={`l-${idx}`} style={[styles.verseLine, verseLineStyle]}>
              {line}
            </Text>
          ))}
        </View>

        <Ornament />

        {/* Meaning label */}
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
          {meaningLabel}
        </Text>

        {/* Meaning body */}
        <ProseParagraph style={[styles.body, bodyStyle]}>{meaning}</ProseParagraph>

        {/* Vidhi section (below meaning) */}
        {hasVidhi && vidhiContent ? (
          <View style={styles.vidhiSection}>
            <Text
              style={[
                styles.sectionLabel,
                {
                  color: colors.saffronDeep,
                  ...pillTextStyle(lang, typography.sectionLabel),
                },
              ]}
            >
              {vidhiLabel}
            </Text>
            <ProseParagraph style={[styles.body, bodyStyle]}>{vidhiContent}</ProseParagraph>
          </View>
        ) : null}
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
    alignSelf: 'flex-start',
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
  vidhiSection: {
    marginTop: 28,
  },
});
