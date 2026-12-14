import { useRatingShare } from '@/utils/useRatingShare';
import AppIcon from '@/components/AppIcon';
import React, { useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import BasisChain from '@/components/BasisChain';
import GrahaReadingList from '@/components/GrahaReadingList';
import JyotishShareCard from '@/components/JyotishShareCard';
import JyotishShareSheet from '@/components/JyotishShareSheet';
import JyotishStateCard from '@/components/JyotishStateCard';
import NorthIndianChart from '@/components/NorthIndianChart';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { backLabel } from '@/utils/a11yLabels';
import { library } from '@/data/texts';
import { buildEntryStartTarget } from '@/navigation/entryRoutes';
import type { PanchangStackParamList } from '@/navigation/types';
import { buildKundaliHandoffText } from '@/panchang/kundaliHandoff';
import { buildPrashnaReading } from '@/panchang/prashnaGuidance';
import { isPurposeId } from '@/panchang/prashnaPurposes';
import { grahaReadingsApproved } from '@/panchang/grahaReadingContent';
import { RASHI_NAMES_EN, RASHI_NAMES_HI } from '@/panchang/kundali';
import type { Graha } from '@/panchang/kundali';
import { buildKundaliReport } from '@/panchang/kundaliReport';
import type { KundaliReportSection } from '@/panchang/kundaliReportModel';
import { birthCity } from '@/panchang/birthProfiles';
import { useKundali } from '@/panchang/useKundali';
import { useJyotishNow } from '@/panchang/useJyotishNow';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { contentByLang, meaningByLang } from '@/utils/localize';
import { withShareLinks } from '@/data/shareLinks';
import {
  pillTextStyle,
  scriptBodyFont,
  scriptTitleFont,
} from '@/utils/langType';

type Props = NativeStackScreenProps<PanchangStackParamList, 'KundaliReport'>;

const DATE_LOCALES: Record<Lang, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  gu: 'gu-IN',
  kn: 'kn-IN',
  mr: 'mr-IN',
  te: 'te-IN',
};

function birthDateLabel(dateIso: string, locale: string): string {
  const [year, month, day] = dateIso.split('-').map(Number);
  return new Intl.DateTimeFormat(locale, {
    timeZone: 'UTC',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

function birthTimeLabel(time: string | undefined): string | null {
  if (!time) return null;
  const [hour, minute] = time.split(':').map(Number);
  return `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;
}

export default function KundaliReportScreen({ navigation, route }: Props) {
  const shareWithRating = useRatingShare();
  const { colors, typography, spacing, radii, elevation } = useTheme();
  const { lang } = useGitaLanguage();
  const rootNav = useNavigation<any>();
  const { chart, profile, loadState } = useKundali();
  const [shareVisible, setShareVisible] = useState(false);
  const now = useJyotishNow(chart);
  const city = profile ? birthCity(profile) : null;

  const report = useMemo(() => {
    if (!chart || !profile || !city) return null;
    return buildKundaliReport(
      chart,
      {
        name: profile.name || null,
        birthDateLabelHi: birthDateLabel(profile.date, DATE_LOCALES.hi),
        birthDateLabelEn: birthDateLabel(profile.date, DATE_LOCALES.en),
        birthTimeLabel: birthTimeLabel(profile.time),
        cityNameHi: city.nameHi,
        cityNameEn: city.nameEn,
      },
      now,
      // The graha cards show once the review record carries a dated sign-off
      // (RULEBOOK §14.7.7 — approved 7 Oct 2026); development builds always
      // show them, so an edit set back to draft can be reviewed in place.
      { includeGrahaReadings: __DEV__ || grahaReadingsApproved() }
    );
  }, [chart, city, now, profile]);

  const questionContext = route?.params?.prashnaContext;
  const questionReading = useMemo(() => chart && questionContext && isPurposeId(questionContext.purposeId)
    ? buildPrashnaReading(chart, questionContext.purposeId, now, { questionId: questionContext.questionId }) : undefined,
  [chart, now, questionContext]);

  const openPractice = (sourceId: string) => {
    const entry = library.find((candidate) => candidate.id === sourceId);
    const target = entry ? buildEntryStartTarget(entry) : null;
    if (target) rootNav.navigate('HomeTab', target);
  };

  // The "Know this graha" link opens the generic reference, focused on the graha.
  const openGrahaReference = (graha: Graha) => navigation.navigate('GrahaReference', { focusGraha: graha });

  // The complete text export (chart table, dasha dates, every section, JSON
  // model) — for the user's notes or an AI assistant of their choice. It is
  // offered only inside the warned share sheet, whose privacy line names the
  // birth details both actions carry; the app itself never contacts a service.
  const shareFullText = () => {
    if (!chart || !report) return;
    void shareWithRating({ message: withShareLinks(buildKundaliHandoffText(chart, report, questionReading), lang) });
  };

  const disclaimer = report && (
    <View
      style={[
        styles.disclaimer,
        {
          borderColor: colors.divider,
          backgroundColor: colors.goldTint,
          borderRadius: radii.md,
        },
      ]}
    >
      <Text
        style={{
          color: colors.inkSoft,
          fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
          fontSize: 11,
          lineHeight: 17,
        }}
      >
        {meaningByLang(lang, report.disclaimerHi, report.disclaimerEn)}
      </Text>
    </View>
  );

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.parchmentHighlight, colors.parchmentGradientEnd]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <View style={[styles.topBar, { paddingHorizontal: spacing.xxl }]}>
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel={backLabel(lang)}
            style={({ pressed }) => [
              styles.backButton,
              { borderColor: colors.divider, backgroundColor: colors.parchmentSoft },
              pressed && { opacity: 0.6 },
            ]}
          >
            <Text style={{ color: colors.inkSoft, fontSize: 20 }}>‹</Text>
          </Pressable>
          <View style={styles.headerCopy}>
            <Text
              accessibilityLabel="Full Kundali reading"
              style={{
                color: colors.ink,
                fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily),
                fontSize: 18,
              }}
            >
              {contentByLang(lang, 'पूर्ण कुंडली विवेचन', 'Full Kundali reading')}
            </Text>
            {report && (
              <Text style={[styles.caption, { color: colors.inkMuted }]}>
                {report.name ?? contentByLang(lang, 'आपकी जन्म कुंडली', 'Your birth chart', 'तुमची जन्म कुंडली')}
              </Text>
            )}
          </View>
          {report && (
            <Pressable
              onPress={() => setShareVisible(true)}
              accessibilityRole="button"
              accessibilityLabel="Share chart summary"
              style={({ pressed }) => [
                styles.sharePill,
                {
                  borderColor: colors.divider,
                  backgroundColor: colors.parchmentSoft,
                  borderRadius: radii.pill,
                },
                pressed && { opacity: 0.65 },
              ]}
            >
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 5 }}>
                <AppIcon name="share" size={15} />
                <Text style={[styles.shareText, { color: colors.saffronDeep }]}>{contentByLang(lang, 'साझा करें', 'Share', 'शेअर करा')}</Text>
              </View>
            </Pressable>
          )}
        </View>

        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.xxl,
            paddingBottom: spacing.xxl * 2,
          }}
          showsVerticalScrollIndicator={false}
        >
          {loadState === 'loading' && (
            <JyotishStateCard
              kind="loading"
              lang={lang}
              titleHi="विवेचन तैयार हो रहा है"
              titleEn="Preparing your reading"
              titleMr="विवेचन तयार होत आहे"
              bodyHi="सहेजी गई कुंडली से पूर्ण विवेचन बन रहा है।"
              bodyEn="Compiling the full reading from your saved chart."
              bodyMr="जतन केलेल्या कुंडलीवरून पूर्ण विवेचन तयार होत आहे."
            />
          )}
          {loadState === 'error' && (
            <JyotishStateCard
              kind="error"
              lang={lang}
              titleHi="जन्म विवरण पढ़े नहीं जा सके"
              titleEn="We couldn’t read your birth details"
              titleMr="जन्म तपशील वाचता आले नाहीत"
              bodyHi="कुछ हटाया नहीं गया। विवेचन के लिए कुंडली फिर बनाएँ।"
              bodyEn="Nothing was deleted. Rebuild your Kundali for the reading."
              bodyMr="काहीही काढलेले नाही. विवेचनासाठी कुंडली पुन्हा तयार करा."
              actionHi="जन्म विवरण फिर भरें"
              actionEn="Re-enter birth details"
              actionMr="जन्म तपशील पुन्हा भरा"
              actionAccessibilityLabel="Re-enter birth details"
              onAction={() => rootNav.navigate('Kundali')}
            />
          )}
          {loadState === 'guest' && (
            <>
              <View
                style={[
                  styles.empty,
                  {
                    borderColor: colors.divider,
                    backgroundColor: colors.cardSurface,
                    borderRadius: radii.lg,
                  },
                ]}
              >
                <Text
                  style={{
                    color: colors.inkMuted,
                    fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
                    fontSize: 12,
                    lineHeight: 18,
                    textAlign: 'center',
                  }}
                >
                  {meaningByLang(
                    lang,
                    'पूर्ण विवेचन आपकी जन्म कुंडली से बनता है। एक बार कुंडली बनाएँ।',
                    'The full reading is compiled from your birth chart. Create your Kundali once.',
                    { mr: 'पूर्ण विवेचन तुमच्या जन्म कुंडलीवरून तयार होते. एकदा कुंडली तयार करा.' }
                  )}
                </Text>
              </View>
              <Pressable
                onPress={() => rootNav.navigate('Kundali')}
                accessibilityRole="button"
                accessibilityLabel="Create Kundali"
                style={({ pressed }) => [
                  styles.createButton,
                  {
                    borderColor: colors.divider,
                    backgroundColor: colors.parchmentSoft,
                    borderRadius: radii.pill,
                  },
                  pressed && { opacity: 0.72 },
                ]}
              >
                <Text style={[styles.createText, { color: colors.saffronDeep }]}>
                  {contentByLang(lang, 'जन्म कुंडली बनाएँ', 'Create Kundali', 'जन्म कुंडली तयार करा')}
                </Text>
              </Pressable>
            </>
          )}

          {report && chart && (
            <>
              <Text
                accessibilityLabel={`As of ${report.asOfLabelEn}`}
                style={[
                  styles.asOf,
                  {
                    color: colors.inkMuted,
                    fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
                  },
                ]}
              >
                {meaningByLang(
                  lang,
                  `${report.asOfLabelHi} की स्थिति · पारम्परिक मार्गदर्शन, निश्चित भविष्यवाणी नहीं · हर खंड अपना आधार दिखाता है`,
                  `As of ${report.asOfLabelEn} · traditional guidance, not a certain prediction · every section shows its basis`,
                  { mr: `${report.asOfLabelHi} रोजीची स्थिती · पारंपरिक मार्गदर्शन, निश्चित भविष्यवाणी नाही · प्रत्येक विभाग आपला आधार दाखवतो` }
                )}
              </Text>
              <View
                style={[
                  styles.chartCard,
                  {
                    borderColor: colors.divider,
                    backgroundColor: colors.parchmentSoft,
                    borderRadius: radii.lg,
                  },
                  elevation.card,
                ]}
              >
                <NorthIndianChart chart={chart} size={224} />
                {/* The box numbers are rashis, not houses — say so, with this
                    chart's own Lagna number, before anyone counts boxes. */}
                <Text
                  style={[
                    styles.chartKey,
                    { color: colors.inkMuted, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily) },
                  ]}
                >
                  {meaningByLang(
                    lang,
                    `ऊपर बीच का रंगीन खाना = पहला भाव (लग्न); बाकी भाव उल्टी घड़ी की दिशा में। छोटे अंक राशि हैं, भाव नहीं — यहाँ ${chart.lagnaRashiIndex + 1} यानी ${RASHI_NAMES_HI[chart.lagnaRashiIndex]}।`,
                    `Top middle box (tinted) = 1st house, your Lagna; the other houses follow anticlockwise. The small numbers are signs, not houses — ${chart.lagnaRashiIndex + 1} here is ${RASHI_NAMES_EN[chart.lagnaRashiIndex]}.`,
                    { mr: `वरचे मधले रंगीत घर = पहिला भाव (लग्न); बाकीचे भाव घड्याळाच्या उलट दिशेने. लहान अंक राशींचे आहेत, भावांचे नाहीत — येथे ${chart.lagnaRashiIndex + 1} म्हणजे ${RASHI_NAMES_HI[chart.lagnaRashiIndex]}.` }
                  )}
                </Text>
              </View>
              {report.sections.map((section) => (
                <ReportSectionCard
                  key={section.id}
                  section={section}
                  lang={lang}
                  colors={colors}
                  typography={typography}
                  radii={radii}
                  onPractice={openPractice}
                  onLearnGraha={openGrahaReference}
                />
              ))}
              {disclaimer}
            </>
          )}
        </ScrollView>
      </SafeAreaView>

      {report && chart && profile && city && (
        <JyotishShareSheet
          visible={shareVisible}
          lang={lang}
          titleHi="कुंडली सार साझा करें"
          titleEn="Share the chart summary"
          titleMr="कुंडली सार शेअर करा"
          captionHi="कुंडली सार"
          captionEn="Kundali summary"
          privacyHi="कार्ड और पूर्ण पाठ में नाम, जन्म तिथि, समय और नगर हैं। पूर्ण पाठ में चुना हुआ प्रश्न और मार्गदर्शन भी होगा। साझा करने से पहले जाँच लें।"
          privacyEn="Both the card and the full text include the chart name, birth date, time, and city. The full text also includes any selected question and guidance. Review before sharing."
          privacyMr="कार्ड आणि पूर्ण मजकुरात नाव, जन्मतारीख, वेळ आणि शहर आहेत. पूर्ण मजकुरात निवडलेला प्रश्न आणि मार्गदर्शनही असेल. शेअर करण्यापूर्वी तपासून घ्या."
          detailTitleHi="पूर्ण पाठ साझा करें"
          detailTitleEn="Share full text"
          detailTitleMr="पूर्ण मजकूर शेअर करा"
          detailSubtitleHi="पूरा विवेचन, ग्रह-सारणी व दशा-क्रम पाठ रूप में — नोट्स या AI सहायक के लिए।"
          detailSubtitleEn="The whole reading, graha table, and dasha sequence as text — for notes or an AI assistant."
          detailSubtitleMr="संपूर्ण विवेचन, ग्रह-तक्ता व दशा-क्रम मजकूर स्वरूपात — नोंदी किंवा AI सहायकासाठी."
          onShareDetail={shareFullText}
          onClose={() => setShareVisible(false)}
          renderCard={(width) => (
            <JyotishShareCard
              kind="kundali"
              width={width}
              lang={lang}
              chart={chart}
              profile={profile}
              city={city}
            />
          )}
        />
      )}
    </View>
  );
}

function ReportSectionCard({
  section,
  lang,
  colors,
  typography,
  radii,
  onPractice,
  onLearnGraha,
}: {
  section: KundaliReportSection;
  lang: Lang;
  colors: any;
  typography: any;
  radii: any;
  onPractice: (sourceId: string) => void;
  onLearnGraha: (graha: Graha) => void;
}) {
  const practice = section.practiceSourceId
    ? library.find((entry) => entry.id === section.practiceSourceId)
    : undefined;
  return (
    <View
      // The graha section is NOT one grouped element: each of its nine rows
      // must stay reachable (and tappable) on its own.
      accessible={!section.grahaCards}
      accessibilityLabel={section.grahaCards ? undefined : [
        section.titleEn,
        ...section.facts.map((fact) => `${fact.labelEn}: ${fact.valueEn}`),
        ...section.bodyEn,
      ].join('. ')}
      style={[
        styles.sectionCard,
        {
          borderColor: colors.divider,
          backgroundColor: colors.parchmentSoft,
          borderRadius: radii.lg,
        },
      ]}
    >
      <Text
        style={[
          pillTextStyle(lang, typography.sectionLabel),
          { color: colors.saffronDeep, fontSize: 10 },
        ]}
      >
        {contentByLang(lang, section.eyebrowHi, section.eyebrowEn)}
      </Text>
      <Text
        style={{
          color: colors.ink,
          fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily),
          fontSize: 16,
          marginTop: 4,
        }}
      >
        {contentByLang(lang, section.titleHi, section.titleEn)}
      </Text>
      {section.facts.length > 0 && !section.grahaCards && (
        <View style={styles.factList}>
          {section.facts.map((factEntry) => (
            <View
              key={factEntry.id}
              style={[styles.factRow, { borderBottomColor: colors.divider }]}
            >
              <Text
                maxFontSizeMultiplier={1.25}
                style={[
                  pillTextStyle(lang, typography.sectionLabel),
                  styles.factLabel,
                  { color: colors.inkMuted },
                ]}
              >
                {contentByLang(lang, factEntry.labelHi, factEntry.labelEn)}
              </Text>
              <Text
                maxFontSizeMultiplier={1.25}
                style={{
                  flex: 1,
                  textAlign: 'right',
                  color: colors.ink,
                  fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
                  fontSize: 12,
                  lineHeight: 18,
                }}
              >
                {contentByLang(lang, factEntry.valueHi, factEntry.valueEn)}
              </Text>
            </View>
          ))}
        </View>
      )}
      {/* The graha section's intro is bullets, rendered by its list. */}
      {!section.grahaCards && section.bodyHi.map((paragraphHi, index) => (
        <Text
          key={`${section.id}-p${index}`}
          style={{
            color: colors.inkSoft,
            fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
            fontSize: 12,
            lineHeight: 19,
            marginTop: index === 0 ? 8 : 6,
          }}
        >
          {meaningByLang(lang, paragraphHi, section.bodyEn[index])}
        </Text>
      ))}
      {section.grahaCards ? (
        // Each card carries its own आधार chain behind a toggle.
        <GrahaReadingList
          cards={section.grahaCards}
          introHi={section.bodyHi}
          introEn={section.bodyEn}
          emptyHouses={section.emptyHouses}
          lang={lang}
          onPractice={onPractice}
          onLearnGraha={onLearnGraha}
        />
      ) : (
        section.basis && section.basis.length > 0 && (
          <BasisChain basis={section.basis} lang={lang} testID={`basis-${section.id}`} />
        )
      )}
      {practice && (
        <Pressable
          onPress={() => onPractice(practice.id)}
          accessibilityRole="button"
          accessibilityLabel={`Open ${practice.nameEn} practice`}
          style={({ pressed }) => [
            styles.practiceLink,
            {
              borderColor: colors.divider,
              backgroundColor: colors.cardSurface,
              borderRadius: radii.pill,
            },
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text style={[styles.practiceLinkText, { color: colors.saffronDeep }]}>
            {contentByLang(lang, `${practice.nameHi} पढ़ें`, `Read ${practice.nameEn}`, `${practice.nameHi} वाचा`)} ›
          </Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  topBar: {
    minHeight: 64,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  backButton: {
    // 44 to match every other back control (design.md §12).
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: { flex: 1 },
  caption: {
    fontFamily: fontFamilies.inter,
    fontSize: 12,
    lineHeight: 18,
  },
  sharePill: {
    minHeight: 36,
    paddingHorizontal: 10,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  shareText: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: 10,
  },
  disclaimer: {
    padding: 11,
    borderWidth: 1,
    marginTop: 4,
    marginBottom: 10,
  },
  asOf: {
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
    marginBottom: 10,
  },
  empty: {
    padding: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  createButton: {
    minHeight: 44,
    marginTop: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
  createText: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: 10,
  },
  chartKey: { fontSize: 11, lineHeight: 17, marginTop: 10, textAlign: 'center' },
  chartCard: {
    padding: 14,
    borderWidth: 1,
    alignItems: 'center',
    marginBottom: 10,
  },
  sectionCard: {
    padding: 14,
    borderWidth: 1,
    marginBottom: 10,
  },
  factList: {
    marginTop: 8,
  },
  factRow: {
    minHeight: 32,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingVertical: 4,
  },
  factLabel: {
    fontSize: 12,
  },
  practiceLink: {
    minHeight: 38,
    marginTop: 10,
    paddingHorizontal: 13,
    borderWidth: 1,
    alignSelf: 'flex-start',
    alignItems: 'center',
    justifyContent: 'center',
  },
  practiceLinkText: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: 10,
  },
});
