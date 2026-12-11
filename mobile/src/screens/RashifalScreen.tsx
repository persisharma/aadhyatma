import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import RashifalLifeAreas from '@/components/RashifalLifeAreas';
import { computeDetailedRashifal } from '@/panchang/rashifalReading';
import { useRashifalDay } from '@/panchang/useRashifalDay';
import JyotishGuidanceRows from '@/components/JyotishGuidanceRows';
import JyotishPracticeCard from '@/components/JyotishPracticeCard';
import JyotishShareCard from '@/components/JyotishShareCard';
import JyotishShareSheet from '@/components/JyotishShareSheet';
import JyotishStateCard from '@/components/JyotishStateCard';
import PersonChips from '@/components/PersonChips';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { backLabel } from '@/utils/a11yLabels';
import { library } from '@/data/texts';
import { buildEntryStartTarget } from '@/navigation/entryRoutes';
import type { PanchangStackParamList } from '@/navigation/types';
import { computePersonalGuidance, type PersonalGuidance } from '@/panchang/gochar';
import {
  computeRashifal,
  RASHI_NAMES_EN,
  RASHI_NAMES_HI,
  RASHI_NAMES_WESTERN,
  type RashifalGuidance,
} from '@/panchang/kundali';
import { useKundali } from '@/panchang/useKundali';
import { radii } from '@/theme/spacing';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { contentByLang, meaningByLang } from '@/utils/localize';
import {
  meaningToken,
  pillTextStyle,
  scriptBodyFont,
  scriptTitleFont,
} from '@/utils/langType';

type RashifalStackProps = NativeStackScreenProps<PanchangStackParamList, 'Rashifal'>;
type Props = {
  navigation: Pick<RashifalStackProps['navigation'], 'goBack'>;
  route: RashifalStackProps['route'];
};

const DATE_LOCALES: Record<Lang, string> = {
  en: 'en-IN',
  hi: 'hi-IN',
  gu: 'gu-IN',
  kn: 'kn-IN',
  mr: 'mr-IN',
  te: 'te-IN',
};

function formatToday(date: Date, lang: Lang): string {
  return new Intl.DateTimeFormat(DATE_LOCALES[lang], {
    timeZone: 'Asia/Kolkata',
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date);
}

function signPair(lang: Lang, index: number): { primary: string; secondary: string } {
  return {
    primary: contentByLang(lang, RASHI_NAMES_HI[index], RASHI_NAMES_EN[index]),
    secondary: lang === 'en' ? RASHI_NAMES_WESTERN[index] : RASHI_NAMES_EN[index],
  };
}

export default function RashifalScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii, elevation } = useTheme();
  const { lang } = useGitaLanguage();
  const rootNav = useNavigation<any>();
  const { chart, loadState, profile, people, activeId, selectPerson } = useKundali();
  const natalMoon = chart?.grahas.find((position) => position.graha === 'moon')?.rashiIndex;
  const routeSelection = route.params?.rashiIndex;
  const activeName = people.length > 1 ? profile?.name?.trim() : undefined;
  const [rashiIndex, setRashiIndex] = useState<number | null>(routeSelection ?? null);
  const [signPickerOpen, setSignPickerOpen] = useState(routeSelection === undefined);
  const [userSelected, setUserSelected] = useState(routeSelection !== undefined);
  const [shareVisible, setShareVisible] = useState(false);
  const { date: today, offset, setOffset } = useRashifalDay();
  const [summaryOpen, setSummaryOpen] = useState(false);
  const selectedDateKey = today.toISOString();
  useEffect(() => {
    setShareVisible(false);
    setSummaryOpen(false);
  }, [selectedDateKey, rashiIndex, activeId]);

  useEffect(() => {
    if (!userSelected && routeSelection === undefined && natalMoon !== undefined) {
      setRashiIndex(natalMoon);
      setSignPickerOpen(false);
    }
  }, [natalMoon, routeSelection, userSelected]);

  const isNatalSelection =
    loadState === 'saved' && rashiIndex !== null && rashiIndex === natalMoon;
  // The base favour/pause/reflect fields are identical either way (superset
  // lock in gochar.engine.test.ts); the natal path only layers personal
  // context, so a manually chosen sign never reads birth-derived extras.
  const guidance = useMemo<RashifalGuidance | PersonalGuidance | null>(() => {
    if (rashiIndex === null) return null;
    if (isNatalSelection && chart) return computePersonalGuidance(chart, today);
    return computeRashifal(today, rashiIndex);
  }, [chart, isNatalSelection, rashiIndex, today]);
  const personal = guidance && 'taraBala' in guidance ? guidance : null;
  const detailed = useMemo(() => rashiIndex === null ? null
    : computeDetailedRashifal(today, rashiIndex, isNatalSelection ? chart : null),
  [today, rashiIndex, isNatalSelection, chart]);
  // Never hand birth-derived data to the public share surface.
  const shareGuidance = useMemo(() => rashiIndex === null ? null
    : computeRashifal(today, rashiIndex), [today, rashiIndex]);
  const source = guidance
    ? library.find((entry) => entry.id === guidance.sourceId)
    : undefined;
  const selectedSign = rashiIndex === null ? null : signPair(lang, rashiIndex);

  const openPractice = () => {
    const target = source ? buildEntryStartTarget(source) : null;
    if (target) rootNav.navigate('HomeTab', target);
  };

  const chooseSign = (index: number) => {
    setUserSelected(true);
    setRashiIndex(index);
    setSignPickerOpen(false);
  };

  /**
   * Switching person is a fresh natal selection, not a manual one: clearing
   * `userSelected` lets the effect above adopt THAT person's Moon sign, so the
   * card can honestly say whose Kundali it came from.
   */
  const choosePerson = (id: string) => {
    if (id === activeId) return;
    setUserSelected(false);
    setSignPickerOpen(false);
    void selectPerson(id);
  };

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
              accessibilityLabel="Daily Rashifal"
              style={{
                color: colors.ink,
                fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily),
                fontSize: 18,
              }}
            >
              {contentByLang(lang, offset === 0 ? 'आज का राशिफल' : 'दैनिक राशिफल', 'Daily Rashifal', offset === 0 ? 'आजचे राशीभविष्य' : 'दैनिक राशीभविष्य')}
            </Text>
            <Text style={[styles.caption, { color: colors.inkMuted }]}>
              {formatToday(today, lang)} · {contentByLang(lang, 'चन्द्र राशि', 'Moon sign', 'चंद्र राशी')}
            </Text>
          </View>
          {guidance ? (
            <Pressable
              onPress={() => setShareVisible(true)}
              accessibilityRole="button"
              accessibilityLabel={offset === 0 ? 'Share today’s Rashifal' : 'Share selected day’s Rashifal'}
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
              <Text style={[styles.shareText, { color: colors.saffronDeep }]}>
                ↗ {contentByLang(lang, 'साझा करें', 'Share', 'शेअर करा')}
              </Text>
            </Pressable>
          ) : (
            <View style={styles.headerSpacer} />
          )}
        </View>

        <ScrollView
          contentContainerStyle={{
            paddingHorizontal: spacing.xxl,
            paddingBottom: spacing.xxl * 2,
          }}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.reflectionNote}>
            <View
              style={[
                styles.infoMark,
                { borderColor: colors.divider, borderRadius: radii.pill },
              ]}
            >
              <Text style={[styles.infoText, { color: colors.saffronDeep }]}>i</Text>
            </View>
            <Text
              style={{
                flex: 1,
                color: colors.inkMuted,
                fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
                fontSize: 13,
                // Devanagari needs ~1.6× or top (चंद्रबिंदु on नहीं) / bottom matras clip.
                lineHeight: 21,
              }}
            >
              {meaningByLang(
                lang,
                'पारम्परिक गोचर-आधारित मार्गदर्शन—निश्चित भविष्यवाणी नहीं।',
                'Traditional transit-based guidance—not a certain prediction.',
                { mr: 'पारंपरिक गोचर-आधारित मार्गदर्शन—निश्चित भविष्यवाणी नाही.' }
              )}
            </Text>
          </View>

          {loadState === 'loading' ? (
            <JyotishStateCard
              kind="loading"
              lang={lang}
              titleHi="चन्द्र राशि खोजी जा रही है"
              titleEn="Finding your Moon sign"
              titleMr="चंद्र राशी शोधली जात आहे"
              bodyHi="आज का मार्गदर्शन दिखाने से पहले सुरक्षित कुंडली पढ़ी जा रही है।"
              bodyEn="Reading the saved Kundali before showing today’s guidance."
              bodyMr="आजचे मार्गदर्शन दाखवण्यापूर्वी जतन केलेली कुंडली वाचली जात आहे."
            />
          ) : (
            <>
              {loadState === 'error' && (
                <View
                  accessibilityRole="alert"
                  style={[
                    styles.recoveryNote,
                    {
                      backgroundColor: colors.goldTint,
                      borderColor: colors.divider,
                      borderRadius: radii.md,
                    },
                  ]}
                >
                  <Text style={[styles.recoveryMark, { color: colors.avoidDeep }]}>!</Text>
                  <Text
                    style={{
                      flex: 1,
                      color: colors.inkSoft,
                      fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
                      fontSize: 11,
                      lineHeight: 16,
                    }}
                  >
                    {meaningByLang(
                      lang,
                      'सुरक्षित चन्द्र राशि नहीं मिली। आज के लिए स्वयं चुनें।',
                      'Your saved Moon sign couldn’t be loaded. Choose one manually for today.',
                      { mr: 'जतन केलेली चंद्र राशी सापडली नाही. आजसाठी स्वतः निवडा.' }
                    )}
                  </Text>
                </View>
              )}

              {/* Only with more than one person saved, and only when the screen
                  was not opened for an explicit sign — with `rashiIndex` in the
                  route the shown sign is that request, not a person's chart. */}
              {people.length > 1 && routeSelection === undefined ? (
                <PersonChips
                  people={people}
                  activeId={activeId}
                  lang={lang}
                  onSelect={choosePerson}
                  labelHi="किसका राशिफल"
                  labelEn="Whose Rashifal"
                  selectAccessibilityLabel={(label) => `Show Rashifal for ${label}`}
                />
              ) : null}

              {selectedSign && rashiIndex !== null ? (
                <View
                  style={[
                    styles.signSource,
                    {
                      backgroundColor: colors.parchmentSoft,
                      borderColor: colors.divider,
                      borderRadius: radii.lg,
                    },
                    elevation.card,
                  ]}
                >
                  <View style={styles.signSourceCopy}>
                    <Text
                      style={[
                        pillTextStyle(lang, typography.sectionLabel),
                        styles.eyebrow,
                        { color: colors.saffronDeep },
                      ]}
                    >
                      {isNatalSelection
                        ? activeName
                          ? contentByLang(lang, `${activeName} की कुंडली से`, `From ${activeName}’s Kundali`, `${activeName} यांच्या कुंडलीवरून`)
                          : contentByLang(lang, 'आपकी कुंडली से', 'From your Kundali', 'तुमच्या कुंडलीवरून')
                        : contentByLang(lang, 'चुनी हुई चन्द्र राशि', 'Selected Moon sign', 'निवडलेली चंद्र राशी')}
                    </Text>
                    <Text
                      style={{
                        color: colors.ink,
                        fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily),
                        fontSize: 20,
                        marginTop: 3,
                      }}
                    >
                      {selectedSign.primary}
                      <Text style={[styles.signTranslation, { color: colors.inkMuted }]}>
                        {' '}· {selectedSign.secondary}
                      </Text>
                    </Text>
                    <Text
                      style={{
                        color: colors.inkMuted,
                        fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
                        fontSize: 10,
                        lineHeight: 15,
                        marginTop: 2,
                      }}
                    >
                      {isNatalSelection
                        ? activeName
                          ? meaningByLang(
                            lang,
                            `${activeName} की जन्म चन्द्र राशि प्रतिदिन अपने-आप चुनी जाती है।`,
                            `${activeName}’s natal Moon sign is selected automatically each day.`,
                            { mr: `${activeName} यांची जन्म चंद्र राशी दररोज आपोआप निवडली जाते.` }
                          )
                          : meaningByLang(
                            lang,
                            'आपकी जन्म चन्द्र राशि प्रतिदिन अपने-आप चुनी जाती है।',
                            'Your natal Moon sign is selected automatically each day.',
                            { mr: 'तुमची जन्म चंद्र राशी दररोज आपोआप निवडली जाते.' }
                          )
                        : meaningByLang(
                          lang,
                          'आज के पाठ के लिए चुनी गई। स्वतः चयन के लिए एक बार कुंडली बनाएँ।',
                          'Selected for today. Create a Kundali once for automatic daily selection.',
                          { mr: 'आजच्या वाचनासाठी निवडली आहे. आपोआप निवड होण्यासाठी एकदा कुंडली तयार करा.' }
                        )}
                    </Text>
                  </View>
                  <Pressable
                    onPress={() => setSignPickerOpen((current) => !current)}
                    accessibilityRole="button"
                    accessibilityLabel={signPickerOpen ? 'Done choosing Moon sign' : 'Change Moon sign'}
                    style={({ pressed }) => [
                      styles.changeButton,
                      {
                        borderColor: colors.divider,
                        backgroundColor: colors.parchmentSoft,
                        borderRadius: radii.pill,
                      },
                      pressed && { opacity: 0.65 },
                    ]}
                  >
                    <Text style={[styles.changeText, { color: colors.saffronDeep }]}>
                      {signPickerOpen
                        ? contentByLang(lang, 'हो गया', 'Done', 'झाले')
                        : contentByLang(lang, 'बदलें', 'Change', 'बदला')}
                    </Text>
                  </Pressable>
                </View>
              ) : (
                <View style={styles.chooseIntro}>
                  <Text
                    style={[
                      pillTextStyle(lang, typography.sectionLabel),
                      styles.eyebrow,
                      { color: colors.saffronDeep },
                    ]}
                  >
                    {contentByLang(lang, 'अपनी चन्द्र राशि चुनें', 'Choose your Moon sign', 'तुमची चंद्र राशी निवडा')}
                  </Text>
                  <Text
                    style={{
                      color: colors.inkMuted,
                      fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
                      fontSize: 14,
                      marginTop: 4,
                    }}
                  >
                    {meaningByLang(
                      lang,
                      'पारम्परिक नाम · सरल अंग्रेज़ी अर्थ',
                      'Traditional name · plain-English equivalent',
                      { mr: 'पारंपरिक नाव · सोपा इंग्रजी अर्थ' }
                    )}
                  </Text>
                </View>
              )}

              {(rashiIndex === null || signPickerOpen) && (
                <View
                  accessibilityRole="radiogroup"
                  accessibilityLabel="Choose your Moon sign"
                  style={styles.signGrid}
                >
                  {RASHI_NAMES_EN.map((name, index) => {
                    const selected = index === rashiIndex;
                    const sign = signPair(lang, index);
                    const natal = loadState === 'saved' && index === natalMoon;
                    return (
                      <Pressable
                        key={name}
                        testID={`rashifal-sign-${index}`}
                        onPress={() => chooseSign(index)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected }}
                        accessibilityLabel={`${sign.primary}, ${sign.secondary} Moon sign`}
                        style={({ pressed }) => [
                          styles.signOption,
                          {
                            borderColor: selected ? colors.saffron : colors.divider,
                            backgroundColor: selected
                              ? colors.saffronTint
                              : colors.parchmentSoft,
                            borderRadius: radii.md,
                          },
                          pressed && { opacity: 0.7 },
                        ]}
                      >
                        <View style={styles.signNameRow}>
                          <Text
                            style={{
                              color: selected ? colors.saffronDeep : colors.ink,
                              fontFamily: scriptTitleFont(
                                lang,
                                typography.readerTitle.fontFamily
                              ),
                              fontSize: 16,
                            }}
                          >
                            {sign.primary}
                          </Text>
                          {natal && (
                            <View
                              accessibilityLabel="Your Moon sign"
                              style={[
                                styles.natalDot,
                                { backgroundColor: colors.saffron },
                              ]}
                            />
                          )}
                        </View>
                        <Text style={[styles.signSecondary, { color: colors.inkMuted }]}>
                          {sign.secondary}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              )}

              {guidance && (
                <View style={{ flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md }}>
                  {([
                    { value: -1, hi: 'बीता कल', en: 'Yesterday', mr: 'काल' },
                    { value: 0, hi: 'आज', en: 'Today', mr: 'आज' },
                    { value: 1, hi: 'आने वाला कल', en: 'Tomorrow', mr: 'उद्या' },
                  ] as const).map((day) => (
                    <Pressable
                      key={day.value}
                      testID={`rashifal-day-${day.value}`}
                      accessibilityRole="button"
                      accessibilityLabel={`${day.en} Rashifal`}
                      accessibilityState={{ selected: offset === day.value }}
                      onPress={() => setOffset(day.value)}
                      style={{ flex: 1, minHeight: 44, padding: spacing.sm, alignItems: 'center', justifyContent: 'center', borderWidth: 1,
                        borderRadius: radii.pill, borderColor: offset === day.value ? colors.saffron : colors.divider,
                        backgroundColor: offset === day.value ? colors.goldTint : colors.parchmentSoft }}
                    >
                      <Text style={{ ...pillTextStyle(lang, typography.sectionLabel), color: colors.saffronDeep, textAlign: 'center' }}>
                        {contentByLang(lang, day.hi, day.en, day.mr)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {guidance && rashiIndex !== null && selectedSign ? (
                <>
                  <View
                    style={[
                      styles.guidanceBlock,
                      {
                        borderColor: colors.cardActiveBorder,
                        backgroundColor: colors.cardActiveFrom,
                        borderRadius: radii.lg,
                      },
                      elevation.card,
                    ]}
                  >
                    <View
                      style={[
                        styles.guidanceHead,
                        {
                          backgroundColor: colors.cardActiveFrom,
                          borderBottomColor: colors.divider,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          pillTextStyle(lang, typography.sectionLabel),
                          styles.eyebrow,
                          { color: colors.saffronDeep },
                        ]}
                      >
                        {isNatalSelection
                          ? activeName
                            ? contentByLang(
                              lang,
                              `चन्द्र राशि · ${activeName} की कुंडली से`,
                              `Moon sign · From ${activeName}’s Kundali`, `चंद्र राशी · ${activeName} यांच्या कुंडलीवरून`
                            )
                            : contentByLang(
                              lang,
                              'चन्द्र राशि · आपकी कुंडली से',
                              'Moon sign · From your Kundali', 'चंद्र राशी · तुमच्या कुंडलीवरून'
                            )
                          : contentByLang(
                            lang,
                            'आज का मार्गदर्शन · चन्द्र राशि',
                            'Today’s guidance · Moon sign', 'आजचे मार्गदर्शन · चंद्र राशी'
                          )}
                      </Text>
                      <Text
                        style={{
                          color: colors.ink,
                          fontFamily: scriptTitleFont(
                            lang,
                            typography.readerTitle.fontFamily
                          ),
                          fontSize: 21,
                          marginTop: 3,
                        }}
                      >
                        {selectedSign.primary}
                        <Text style={[styles.signTranslation, { color: colors.inkMuted }]}>
                          {' '}· {selectedSign.secondary}
                        </Text>
                      </Text>
                      <Text style={[styles.caption, { color: colors.inkMuted, marginTop: 2 }]}>
                        {formatToday(today, lang)}
                      </Text>
                      {personal && (
                        <View style={styles.personalPillRow}>
                          <View
                            accessibilityLabel={`Personal reading from your Kundali. Tara bala ${personal.taraBala.nameEn}`}
                            style={[
                              styles.personalPill,
                              {
                                borderColor: colors.divider,
                                backgroundColor:
                                  personal.taraBala.tone === 'favourable'
                                    ? colors.goldTint
                                    : personal.taraBala.tone === 'reflective'
                                      ? colors.saffronTint
                                      : colors.cardSurface,
                                borderRadius: radii.pill,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                pillTextStyle(lang, typography.sectionLabel),
                                styles.personalPillText,
                                { color: colors.inkSoft },
                              ]}
                            >
                              {contentByLang(
                                lang,
                                `तारा बल · ${personal.taraBala.nameHi}`,
                                `Tara bala · ${personal.taraBala.nameEn}`
                              )}
                            </Text>
                          </View>
                          <View
                            style={[
                              styles.personalPill,
                              {
                                borderColor: colors.divider,
                                backgroundColor: colors.cardSurface,
                                borderRadius: radii.pill,
                              },
                            ]}
                          >
                            <Text
                              style={[
                                pillTextStyle(lang, typography.sectionLabel),
                                styles.personalPillText,
                                { color: colors.inkSoft },
                              ]}
                            >
                              {contentByLang(lang, 'व्यक्तिगत पाठ', 'Personal reading', 'वैयक्तिक वाचन')}
                            </Text>
                          </View>
                        </View>
                      )}
                    </View>
                    {detailed && (
                      <View style={{ padding: spacing.md, gap: spacing.sm }}>
                        <Text testID="rashifal-headline" style={{ ...meaningToken(lang, typography), color: colors.ink }}>
                          {contentByLang(lang, detailed.headline.hi, detailed.headline.en)}
                        </Text>
                        <Text style={{ ...meaningToken(lang, typography), color: colors.inkSoft }}>
                          {meaningByLang(lang, detailed.summary.hi, detailed.summary.en)}
                        </Text>
                      </View>
                    )}
                    <Pressable
                      testID="rashifal-summary-toggle"
                      accessibilityRole="button"
                      accessibilityLabel="Favour, Pause and Reflect summary"
                      accessibilityState={{ expanded: summaryOpen }}
                      onPress={() => setSummaryOpen((open) => !open)}
                      style={{ minHeight: 44, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.divider }}
                    >
                      <Text style={{ ...pillTextStyle(lang, typography.sectionLabel), color: colors.saffronDeep }}>
                        {contentByLang(lang, 'जिसे स्थान दें · जहाँ ठहरें · चिंतन प्रश्न', 'Favour · Pause · Reflect', 'ज्याला स्थान द्यावे · जेथे थांबावे · चिंतन प्रश्न')} {summaryOpen ? '−' : '+'}
                      </Text>
                    </Pressable>
                    {summaryOpen && <JyotishGuidanceRows guidance={guidance} lang={lang} showContext />}
                  </View>
                  {detailed && <RashifalLifeAreas
                    key={`${selectedDateKey}-${rashiIndex}-${activeId}-${isNatalSelection}`}
                    reading={detailed}
                    lang={lang}
                  />}
                  <Text
                    style={[
                      pillTextStyle(lang, typography.sectionLabel),
                      styles.sectionLabel,
                      { color: colors.inkMuted },
                    ]}
                  >
                    {contentByLang(lang, 'साधना', 'Practice')}
                  </Text>
                  <JyotishPracticeCard
                    titleHi={source?.nameHi}
                    titleEn={source?.nameEn}
                    subtitleHi="चन्द्र-राशि मार्गदर्शन के साथ"
                    subtitleEn="Suggested alongside this Moon-sign guidance"
                    subtitleMr="चंद्र-राशी मार्गदर्शनासोबत"
                    accessibilityLabel={`Open ${source?.nameEn ?? 'traditional'} practice`}
                    onPress={openPractice}
                  />
                </>
              ) : (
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
                        'आज जिसे स्थान दें, जहाँ ठहरें और चिंतन प्रश्न देखने के लिए चन्द्र राशि चुनें।',
                        'Choose a Moon sign to see today’s Favour, Pause, and Reflect guidance.',
                        { mr: 'आज ज्याला स्थान द्यावे, जेथे थांबावे आणि चिंतन प्रश्न पाहण्यासाठी चंद्र राशी निवडा.' }
                      )}
                      {'\n\n'}
                      {meaningByLang(
                        lang,
                        'एक बार कुंडली बनाने पर यह प्रतिदिन अपने-आप चुनी जाएगी।',
                        'Create your Kundali once for automatic daily selection.',
                        { mr: 'एकदा कुंडली तयार केल्यावर ती दररोज आपोआप निवडली जाईल.' }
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
                    <Text style={[styles.changeText, { color: colors.saffronDeep }]}>
                      {contentByLang(lang, 'जन्म कुंडली बनाएँ', 'Create Kundali', 'जन्म कुंडली तयार करा')}
                    </Text>
                  </Pressable>
                </>
              )}
            </>
          )}
        </ScrollView>
      </SafeAreaView>

      {shareGuidance && rashiIndex !== null && source && (
        <JyotishShareSheet
          visible={shareVisible}
          lang={lang}
          titleHi={`${RASHI_NAMES_HI[rashiIndex]} राशिफल साझा करें`}
          titleEn={`Share ${RASHI_NAMES_EN[rashiIndex]} Rashifal`}
          titleMr={`${RASHI_NAMES_HI[rashiIndex]} राशीभविष्य शेअर करा`}
          captionHi={`${RASHI_NAMES_HI[rashiIndex]} राशिफल`}
          captionEn={`${RASHI_NAMES_EN[rashiIndex]} Rashifal`}
          captionMr={`${RASHI_NAMES_HI[rashiIndex]} राशीभविष्य`}
          privacyHi="केवल चन्द्र-राशि मार्गदर्शन साझा होगा। नाम या जन्म विवरण शामिल नहीं हैं।"
          privacyEn="Only Moon-sign guidance is shared. No name or birth details are included."
          privacyMr="फक्त चंद्र-राशी मार्गदर्शन शेअर होईल. नाव किंवा जन्म तपशील यांचा समावेश नाही."
          onClose={() => setShareVisible(false)}
          renderCard={(width) => (
            <JyotishShareCard
              kind="rashifal"
              width={width}
              lang={lang}
              guidance={shareGuidance}
              rashiIndex={rashiIndex}
              practiceHi={source.nameHi}
              practiceEn={source.nameEn}
              date={today}
            />
          )}
        />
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
    borderRadius: radii.xl,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerCopy: { flex: 1 },
  headerSpacer: { width: 48 },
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
  reflectionNote: {
    marginTop: 3,
    marginBottom: 11,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 9,
  },
  infoMark: {
    width: 18,
    height: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  infoText: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: 10,
  },
  recoveryNote: {
    padding: 11,
    borderWidth: 1,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 9,
  },
  recoveryMark: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: 12,
  },
  signSource: {
    padding: 13,
    borderWidth: 1,
    marginBottom: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  signSourceCopy: { flex: 1 },
  eyebrow: { fontSize: 15 },
  signTranslation: {
    fontFamily: fontFamilies.inter,
    fontSize: 12,
  },
  changeButton: {
    minHeight: 38,
    paddingHorizontal: 13,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  changeText: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: 10,
  },
  chooseIntro: { marginHorizontal: 2, marginBottom: 8 },
  signGrid: {
    marginBottom: 11,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 7,
  },
  signOption: {
    width: '31.8%',
    minHeight: 64,
    padding: 8,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  signNameRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  signSecondary: {
    marginTop: 1,
    fontFamily: fontFamilies.inter,
    fontSize: 14,
  },
  natalDot: {
    width: 5,
    height: 5,
    borderRadius: 2.5,
  },
  guidanceBlock: {
    borderWidth: 1,
    overflow: 'hidden',
  },
  personalPillRow: {
    marginTop: 7,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  personalPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderWidth: 1,
  },
  personalPillText: {
    fontSize: 12,
  },
  guidanceHead: {
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  sectionLabel: {
    fontSize: 12,
    marginTop: 18,
    marginBottom: 8,
  },
  empty: {
    padding: 18,
    borderWidth: 1,
    borderStyle: 'dashed',
  },
  createButton: {
    minHeight: 42,
    marginTop: 12,
    paddingHorizontal: 16,
    borderWidth: 1,
    alignSelf: 'center',
    alignItems: 'center',
    justifyContent: 'center',
  },
});
