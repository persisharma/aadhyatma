import { festivalStage } from '@/panchang/vratJourney';
import { useCopy } from '@/components/study/Panel';
import EkadashiJourney from '@/components/study/EkadashiJourney';

import { useObservanceScope } from '@/panchang/useObservanceScope';
import { occasionGuidance } from '@/panchang/occasionTimings';
import { useCivilToday } from '@/panchang/useCivilToday';
import OccasionTimingsCard from '@/components/OccasionTimingsCard';
import { useOccasionTimings } from '@/panchang/useOccasionTimings';
import StoryIcon from '@/components/StoryIcon';
import AppIcon from '@/components/AppIcon';
import ReaderHeader from '@/components/ReaderHeader';
import CatalogCategoryArtwork from '@/components/CatalogCategoryArtwork';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import CatalogBackground from '@/components/CatalogBackground';
import { SafeAreaView } from 'react-native-safe-area-context';
import ObservanceDetailHero from '@/components/ObservanceDetailHero';
import BhogGuidancePanel from '@/components/BhogGuidancePanel';
import ArcStrip from '@/components/ArcStrip';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { usePanchangCalendarSystem } from '@/panchang/usePanchang';
import { detailKathaId } from '@/panchang/occurrenceKatha';
import { kathaTitle, readKathaLabel } from '@/panchang/kathaLanguage';
import { getKathaContent } from '@/panchang/kathaContent';
import { getUpvasInfo } from '@/panchang/upvasContent';
import { getBhogContent } from '@/panchang/bhogContent';
import { getDaanOccasionForRule } from '@/data/daan';
import { useUpvasParana } from '@/panchang/useUpvasParana';
import { formatClock, formatRange, formatEndInstant, isSameCivilDay } from '@/panchang/muhuratFormat';
import { getNextOccurrence, getRuleById } from '@/panchang/vratCatalog';
import { getVidhiForFestival } from '@/data/vidhi';
import { usePanchangLocation } from '@/contexts/PanchangLocationContext';
import { useVratReminderAction } from '@/components/useVratReminderAction';
import { useVratFollows } from '@/contexts/VratFollowContext';
import type { PanchangStackParamList } from '@/navigation/types';
import { captionFont } from '@/utils/scriptFont';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { contentByLang, meaningByLang, isRescriptLang } from '@/utils/localize';
import { scriptTitleFont, scriptBodyFont, pillTextStyle } from '@/utils/langType';
import { transliterateDevanagari } from '@/utils/transliterate';
import type { UpvasFastType } from '@/panchang/types';
import { getObservanceAreas } from '@/panchang/observanceAreas';
import { areaName } from '@/components/AreaFilterChips';
import ShareButton from '@/components/ShareButton';
import { useShare } from '@/utils/shareVerse';
import { observanceShareable } from '@/utils/shareContent';

type Props = NativeStackScreenProps<PanchangStackParamList, 'ObservanceDetail'>;

const MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const MONTHS_HI = ['जन', 'फ़र', 'मार्च', 'अप्रै', 'मई', 'जून', 'जुल', 'अग', 'सित', 'अक्टू', 'नवं', 'दिसं'];

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

function formatDate(date: Date, lang: Lang): string {
  const months =
    lang === 'en' ? MONTHS_EN : isRescriptLang(lang) ? MONTHS_HI.map((m) => transliterateDevanagari(m, lang)) : MONTHS_HI;
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

function relativeLabel(date: Date, from: Date, lang: Lang): string {
  const days = Math.round((startOfLocalDay(date).getTime() - startOfLocalDay(from).getTime()) / 86400000);
  if (days < 0) return '';
  if (days === 0) return contentByLang(lang, 'आज', 'Today');
  if (days === 1) return contentByLang(lang, 'कल', 'Tomorrow');
  return dynamicLabel(lang, `${days} दिन में`, `in ${days} days`, 'inDays', days);
}

function categoryLabel(category: string, lang: Lang): string {
  if (category === 'vrat') return contentByLang(lang, 'व्रत', 'Vrat');
  if (category === 'upavas') return contentByLang(lang, 'उपवास', 'Upvas');
  return contentByLang(lang, 'पर्व', 'Festival');
}

/** The fast-type chip's label (design.md — saffron pill language, Devanagari-safe). */
function fastTypeLabel(fastType: UpvasFastType, lang: Lang): string {
  switch (fastType) {
    case 'nirjala':
      return contentByLang(lang, 'निर्जला', 'Nirjala');
    case 'phalahar':
      return contentByLang(lang, 'फलाहार', 'Phalahar');
    case 'one-meal':
      return contentByLang(lang, 'एक समय भोजन', 'One meal');
    case 'night-vigil':
      return contentByLang(lang, 'रात्रि जागरण', 'Night vigil');
  }
}

export default function ObservanceDetailScreen({ route, navigation }: Props) {
  const { colors, typography, spacing, radii, elevation } = useTheme();
  const { lang } = useGitaLanguage();
  const rootNav = useNavigation<any>();
  const { share, busy: shareBusy } = useShare();
  const [calendarSystem] = usePanchangCalendarSystem();
  const { city, revision } = useObservanceScope();

  const rule = getRuleById(route.params.ruleId);
  // India's current date, rolled over at midnight and on foreground — a `new Date()`
  // read once at mount left "Today / Tomorrow" a day off after a night in the background.
  const today = useCivilToday();
  const t = useCopy();
  const next = useMemo(
    () => {
      if (!rule || !city) return null;
      const anchor = route.params.dateMs;
      if (anchor === undefined || !Number.isFinite(anchor)) return getNextOccurrence(rule.id, today, calendarSystem, city);
      // Preserve the occurrence the user opened, including past dates, if a city switch moves it.
      const start = new Date(anchor);
      start.setDate(start.getDate() - 1);
      const next = getNextOccurrence(rule.id, start, calendarSystem, city);
      const end = new Date(anchor);
      end.setDate(end.getDate() + 1);
      return next && next.date <= end ? next : null;
    },
    // The observance year store publishes independently of the location object.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [rule, today, calendarSystem, route.params.dateMs, city, revision]
  );
  const stage = next && rule ? festivalStage(rule.id, next.date, today) : undefined;
  const occurrenceLabel = next && (() => {
    const date = formatDate(next.date, lang);
    if (stage === 'prepare') return [t('prepare'), date, t('tomorrow')].join(' · ');
    if (stage === 'today' || stage === 'yesterday') return date + ' · ' + t(stage);
    if (next.date < today) return date;
    return [contentByLang(lang, 'अगला', 'Next'), date, relativeLabel(next.date, today, lang)].join(' · ');
  })();
  const kathaId = useMemo(() => rule && detailKathaId(rule, next?.date, route.params.dateMs, calendarSystem, city),
    [rule, next, route.params.dateMs, calendarSystem, city]);
  const katha = kathaId ? getKathaContent(kathaId) : null;
  const readings = katha ? [katha] : [];
  for (const id of rule?.alternateKathaIds ?? []) {
    const alternate = getKathaContent(id);
    if (alternate) readings.push(alternate);
  }
  const vidhi = rule ? getVidhiForFestival(rule.id) : null;
  // Verified fasting facts only — a draft entry resolves to null, so the
  // section stays absent with zero status logic here (PRD-09/P4 §8).
  const upvas = rule?.upvasId ? getUpvasInfo(rule.upvasId) : null;
  // PRD-23 follows the same verified-only contract as upvas content. Draft
  // food guidance never produces a placeholder or review-status UI.
  const bhog = rule?.bhogId ? getBhogContent(rule.bhogId) : null;
  // क्षेत्र pill — display only; pan-India rules carry none (panchang/observanceAreas.ts).
  const areaLabel = rule ? getObservanceAreas(rule).map((id) => areaName(id, lang)).join(' · ') : '';
  // PRD-26: the daan door renders only where an attested daan tradition exists
  // for this rule id — absent otherwise, never a placeholder (§10.1).
  const daan = rule ? getDaanOccasionForRule(rule.id) : null;
  const { location } = usePanchangLocation();
  // The derived parana date/time line (null for text-only kinds, while the
  // solve is in flight, or on an honest derivation miss — text renders alone).
  const occasion = useOccasionTimings(next?.date ?? null, calendarSystem, rule?.id);
  const paranaDisplay = useUpvasParana(upvas?.parana ?? null, next?.date ?? null);

  const { isFollowing } = useVratFollows();
  const { toggleReminder, reminderSheet, reminderOnFor } = useVratReminderAction();
  const scroll=React.useRef<ScrollView>(null);
  const guideOffset=React.useRef(0);
  const timing=rule&&next&&rule.dayRule==='ekadashi'&&rule.category==='vrat' ? occasion.items.find(i=>i.ruleId===rule.id && +i.date===+next.date && i.windows.length>0) : undefined;
  const following = rule ? isFollowing(rule.id) : false;
  const [justAdded, setJustAdded] = useState(false);

  // The "Added — View in My Vrat" confirmation auto-dismisses.
  useEffect(() => {
    if (!justAdded) return undefined;
    const t = setTimeout(() => setJustAdded(false), 3500);
    return () => clearTimeout(t);
  }, [justAdded]);

  const toggleFollow = () => {
    if (!rule) return;
    setJustAdded(false);
    toggleReminder(rule, () => setJustAdded(true));
  };

  const openKatha = (kathaId: string) => {
    rootNav.navigate('HomeTab', { screen: 'VratKathaReader', params: { kathaId } });
  };

  return (
    <View style={styles.root}>
      <CatalogBackground />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <ReaderHeader title={contentByLang(lang, 'व्रत विवरण', 'Observance')} onBack={() => navigation.goBack()} sideWidth={48}
          right={rule ? (
            <ShareButton
              onPress={() =>
                void share(
                  observanceShareable({
                    rule,
                    date: next ? { hi: formatDate(next.date, 'hi'), en: formatDate(next.date, 'en') } : null,
                    katha,
                    upvas,
                    bhog,
                  }),
                  lang
                )
              }
              busy={shareBusy}
              accessibilityLabel="Share this day"
              accessibilityHint="Opens share options for this festival or vrat"
            />
          ) : (
            <View style={{ width: 36 }} />
          )} />

        {!rule ? (
          <View style={styles.centered}>
            <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 14, color: colors.inkMuted }}>
              {contentByLang(lang, 'यह व्रत नहीं मिला।', 'Observance not found.')}
            </Text>
          </View>
        ) : (
          <ScrollView ref={scroll}
            contentContainerStyle={[styles.scroll, { paddingHorizontal: spacing.xxl }]}
            showsVerticalScrollIndicator={false}
          >
            {timing&&next ? <EkadashiJourney rule={rule} date={next.date} today={today} place={contentByLang(lang,location.labelHi,location.labelEn)} item={timing}
              read={katha?()=>openKatha(katha.id):undefined} enabled={following&&reminderOnFor(rule.id)}
              guide={upvas||vidhi?()=>scroll.current?.scrollTo({y:guideOffset.current}):undefined}/> : <>
            <ObservanceDetailHero
              leading={(
                <View style={styles.heroTags}>
                  <View style={[styles.pill, { backgroundColor: rule.category === 'festival' ? colors.saffronTint : colors.goldTint, borderRadius: radii.pill }]}>
                    <Text style={{ fontFamily: fontFamilies.interSemiBold, fontSize: 11, color: colors.saffronDeep }}>
                      {categoryLabel(rule.category, lang)}
                    </Text>
                  </View>
                  <Text style={{ fontFamily: fontFamilies.latin, fontSize: 13, color: colors.inkMuted }}>
                    {contentByLang(lang, rule.deityHi, rule.deityEn)}
                  </Text>
                  {areaLabel ? (
                    <View
                      accessibilityLabel={`Area: ${getObservanceAreas(rule).map((id) => areaName(id, 'en')).join(', ')}`}
                      style={[styles.pill, { borderWidth: 1, borderColor: colors.divider, borderRadius: radii.pill }]}
                    >
                      <Text style={{ fontFamily: captionFont(areaLabel).fontFamily, fontSize: 11, color: colors.saffronDeep }}>
                        {areaLabel}
                      </Text>
                    </View>
                  ) : null}
                </View>
              )}
              title={contentByLang(lang, rule.nameHi, rule.nameEn)}
              caption={(
                <Text style={{ ...captionFont(lang === 'en' ? rule.nameHi : rule.nameEn), fontSize: 15, color: colors.inkMuted, textAlign: 'center' }}>
                  {lang === 'en' ? rule.nameHi : rule.nameEn}
                </Text>
              )}
              nextLabel={occurrenceLabel}
            />

            <OccasionTimingsCard items={occasion.items.length ? occasion.items : rule && !occasion.loading && !occasion.error ? [occasionGuidance(rule, next?.date ?? today)] : []} dated={!!next} date={next?.date ?? today} place={location.labelHi} placeEn={location.labelEn} error={occasion.error} onRetry={occasion.retry} /></>}

            {/* Actions (P2: Follow + Read Katha; Remind arrives in P3) */}
            <View style={styles.actionRow}>
              <Pressable
                onPress={toggleFollow}
                accessibilityRole="button"
                accessibilityState={{ selected: following }}
                accessibilityLabel={following ? `Remove saved ${rule.nameEn}` : `Save and remind ${rule.nameEn}`}
                style={({ pressed }) => [
                  styles.actionBtn,
                  {
                    borderRadius: radii.pill,
                    backgroundColor: following ? colors.saffron : 'transparent',
                    borderColor: colors.saffron,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6, paddingVertical: 6 }}>
                  <AppIcon name={following && !reminderOnFor(rule.id) ? "bell-off" : "bell"} size={18} color={following ? colors.parchment : colors.saffronDeep} weight={following ? "fill" : "regular"} />
                  <Text style={{ fontFamily: fontFamilies.interSemiBold, fontSize: 13, flexShrink: 1, color: following ? colors.parchment : colors.saffronDeep }}>
                    {contentByLang(lang, following ? 'मेरे व्रत में सहेजा' : 'स्मरण जोड़ें', following ? 'Saved to My Vrat' : 'Add reminder')}
                  </Text>
                </View>
              </Pressable>
              {!timing && katha && (
                <Pressable
                  onPress={() => openKatha(katha.id)}
                  accessibilityRole="button"
                  accessibilityLabel={readKathaLabel(lang, katha)}
                  style={({ pressed }) => [
                    styles.actionBtn,
                    { borderRadius: radii.pill, backgroundColor: colors.saffron, borderColor: colors.saffron },
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
                    <AppIcon name="book" size={18} color={colors.parchment} />
                    <Text style={{ flexShrink: 1, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 13, lineHeight: 20, color: colors.parchment }}>{rule.id === 'purnima-vrat' ? contentByLang(lang, 'वैकल्पिक कथा पढ़ें', 'Read optional katha') : contentByLang(lang, 'कथा पढ़ें', 'Read Katha')}</Text>
                  </View>
                </Pressable>
              )}
            </View>
            {/* जिज्ञासा ask-from-context (PRD-41 Phase 3): the question box opens
                seeded with THIS observance, so "iska bhog kya hai" / "kaise kare"
                resolve against it without the user naming it again. Search lives
                on the Home stack, hence the cross-tab hand-off. */}
            <Pressable
              onPress={() =>
                rootNav.navigate('HomeTab', {
                  screen: 'Search',
                  params: { seed: { type: 'observance', id: rule.id } },
                })
              }
              accessibilityRole="button"
              accessibilityLabel={`Ask about ${rule.nameEn}`}
              style={({ pressed }) => [
                styles.askRow,
                { borderColor: colors.divider, borderRadius: radii.pill, backgroundColor: colors.parchmentSoft },
                pressed && { opacity: 0.8 },
              ]}
            >
              <AppIcon name="search" size={18} color={colors.saffron} />
              <Text style={{ flex: 1, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 13, color: colors.inkSoft }}>
                {contentByLang(lang, 'इस व्रत के बारे में पूछें — कैसे करें, क्या खाएँ, कथा…', 'Ask about this observance — how, what to eat, katha…')}
              </Text>
              <Text style={{ fontFamily: fontFamilies.interSemiBold, fontSize: 12, color: colors.saffronDeep }}>
                {contentByLang(lang, 'पूछें', 'Ask')}
              </Text>
            </Pressable>
            {justAdded && (
              <Pressable
                onPress={() => navigation.navigate('MyVrat')}
                accessibilityRole="button"
                accessibilityLabel="Added — View in My Vrat"
                style={[styles.confirmBar, { backgroundColor: colors.goldTint, borderColor: colors.gold, borderRadius: radii.md }]}
              >
                <Text style={{ flex: 1, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 13, color: colors.inkSoft }}>
                  {contentByLang(lang, 'मेरा व्रत में जोड़ा', 'Added to My Vrat')}
                </Text>
                <Text style={{ fontFamily: fontFamilies.interSemiBold, fontSize: 12, color: colors.saffronDeep }}>
                  {contentByLang(lang, 'देखें →', 'View →')}
                </Text>
              </Pressable>
            )}

            {/* पर्व-अर्क (PRD-28): renders only for rules inside a festival
                arc — where today sits, the family's duration choice and solved
                visarjan, the Kanya-Pujan preparation hand-off, the visarjan
                vidhi door. Null for every other rule. */}
            <ArcStrip today={today} occurrenceDate={route.params.dateMs === undefined ? undefined : next?.date} city={city} revision={revision}
              rule={rule}
              calendarSystem={calendarSystem}
              onOpenRule={(ruleId, dateMs) => navigation.push('ObservanceDetail', { ruleId, dateMs })}
              onOpenVidhi={(vidhiId, dateMs) => navigation.navigate('VidhiDetail', { vidhiId, dateMs })}
            />

            {timing&&next&&<OccasionTimingsCard shareOnly items={[timing]} date={next.date} place={location.labelHi} placeEn={location.labelEn}/>}
            {/* About */}
            <View style={styles.block}>
              <Text style={[styles.blockHeading, { color: colors.ink, fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily) }]}>
                {contentByLang(lang, 'महत्व', 'About')}
              </Text>
              <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 14, lineHeight: 22, color: colors.inkSoft }}>
                {meaningByLang(lang, rule.shortDescriptionHi, rule.shortDescriptionEn)}
              </Text>
            </View>

            {/* Story / Katha */}
            {katha && (
              <View style={styles.block}>
                <Text style={[styles.blockHeading, { color: colors.ink, fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily) }]}>
                  {rule.id === 'purnima-vrat' ? contentByLang(lang, 'पूर्णिमा पर वैकल्पिक पाठ', 'Optional Purnima reading') : contentByLang(lang, 'कथा', 'Story')}
                </Text>
                {readings.map(reading => (
                  <Pressable
                    key={reading.id}
                    onPress={() => openKatha(reading.id)}
                    accessibilityRole="button"
                    accessibilityLabel={readKathaLabel(lang, reading)}
                    style={({ pressed }) => [styles.kathaCard, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg }, elevation.card, pressed && { opacity: 0.8 }]}
                  >
                    <View style={{ marginRight: 12 }}><CatalogCategoryArtwork name="granth" /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 15, color: colors.ink }}>
                        {kathaTitle(lang, reading)}
                      </Text>
                      <Text style={{ ...captionFont(lang === 'en' ? reading.titleHi : reading.titleEn), fontSize: 13, color: colors.inkMuted, marginTop: 2 }}>
                        {lang === 'en' ? reading.titleHi : reading.titleEn} · {reading.sections.length} {contentByLang(lang, 'खंड', 'sections')}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 20, color: colors.inkMuted }}>›</Text>
                  </Pressable>
                ))}
              </View>
            )}
            {/* "How to observe" — ONE home, four states (PRD-09/P4 §6.3):
                (1) verified upvas facts only, (2) vidhi only — exactly the
                shipped PRD-19 Phase 2B block, (3) both — facts frame the
                procedure, vidhi card beneath them inside the same section,
                (4) neither — no section at all. Never a placeholder, never
                "coming soon" (the parent PRD's §6.2 slot is retired). */}
            {(upvas || vidhi) && (
              <View onLayout={e=>{guideOffset.current=e.nativeEvent.layout.y}} style={styles.block}>
                <Text style={[styles.blockHeading, { color: colors.ink, fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily) }]}>
                  {contentByLang(lang, upvas ? 'उपवास विधि' : 'पूजा विधि', 'How to observe')}
                </Text>
                {upvas && (
                  <View
                    testID="observance-upvas-panel"
                    style={[styles.upvasPanel, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg }, elevation.card]}
                  >
                    {/* Fast-type chip + one-line note — the two facts scanned first. */}
                    <View style={[styles.upvasChipRow, { borderBottomColor: colors.divider }]}>
                      <View style={[styles.upvasChip, { backgroundColor: colors.saffron, borderRadius: radii.pill }]}>
                        <Text
                          maxFontSizeMultiplier={1.15}
                          style={[pillTextStyle(lang, { fontFamily: fontFamilies.interSemiBold, fontSize: 12, letterSpacing: 0.4 }), { color: colors.parchment }]}
                        >
                          {fastTypeLabel(upvas.fastType, lang)}
                        </Text>
                      </View>
                      <Text style={{ flex: 1, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 12, lineHeight: 18, color: colors.inkMuted }}>
                        {contentByLang(lang, upvas.fastTypeNoteHi, upvas.fastTypeNoteEn)}
                      </Text>
                    </View>

                    {/* उपवास काल — quiet fact row, non-interactive, no chevron. */}
                    <View style={[styles.upvasRow, styles.upvasRowDivided, { borderBottomColor: colors.divider }]}>
                      <Text
                        maxFontSizeMultiplier={1.25}
                        style={[styles.upvasRowLabel, pillTextStyle(lang, { fontFamily: fontFamilies.interSemiBold, fontSize: 11, letterSpacing: 0.6 }), { color: colors.saffronDeep }]}
                      >
                        {contentByLang(lang, 'उपवास काल', 'Window')}
                      </Text>
                      <Text style={[styles.upvasRowValueText, { fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), color: colors.inkSoft }]}>
                        {meaningByLang(lang, upvas.window.textHi, upvas.window.textEn)}
                      </Text>
                    </View>

                    {/* पारण — the verified rule TEXT always renders; the computed
                        date/time line beneath it only when derivable (§5.2). */}
                    {upvas.parana && (
                      <View style={styles.upvasRow}>
                        <Text
                          maxFontSizeMultiplier={1.25}
                          style={[styles.upvasRowLabel, pillTextStyle(lang, { fontFamily: fontFamilies.interSemiBold, fontSize: 11, letterSpacing: 0.6 }), { color: colors.saffronDeep }]}
                        >
                          {contentByLang(lang, 'पारण', 'Parana')}
                        </Text>
                        <View style={styles.upvasRowValueCol}>
                          <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 13, lineHeight: 20, color: colors.inkSoft }}>
                            {meaningByLang(lang, upvas.parana.textHi, upvas.parana.textEn)}
                          </Text>
                          {paranaDisplay && rule.dayRule !== 'ekadashi' && rule.dayRule !== 'ekadashi-vaishnava' && (
                            <View
                              testID="observance-upvas-parana-computed"
                              style={[styles.upvasComputed, { backgroundColor: colors.goldTint, borderRadius: radii.md }]}
                            >
                              <Text maxFontSizeMultiplier={1.25} style={{ fontFamily: fontFamilies.interSemiBold, fontSize: 12, color: colors.saffronDeep }}>
                                {paranaDisplay.kind === 'window'
                                  ? `${contentByLang(lang, 'पारण', 'Parana')} · ${formatDate(paranaDisplay.date, lang)} · ${
                                      isSameCivilDay(paranaDisplay.start, paranaDisplay.end)
                                        ? formatRange(paranaDisplay.start, paranaDisplay.end)
                                        : `${formatClock(paranaDisplay.start)} – ${formatEndInstant(paranaDisplay.end, paranaDisplay.date, lang)}`
                                    }`
                                  : `${contentByLang(lang, 'चंद्रोदय', 'Moonrise')} · ${formatDate(paranaDisplay.date, lang)} · ${formatClock(paranaDisplay.at)}`}
                              </Text>
                              <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 10, lineHeight: 15, color: colors.inkMuted, marginTop: 1 }}>
                                {paranaDisplay.kind === 'window'
                                  ? dynamicLabel(
                                      lang,
                                      `आपके पंचांग स्थान (${location.labelHi}) के सूर्योदय व तिथि-समाप्ति से परिकलित`,
                                      `Computed from sunrise and tithi end at your Panchang location (${location.labelEn})`,
                                    'fromSunrise', contentByLang(lang, location.labelHi, location.labelEn))
                                  : dynamicLabel(
                                      lang,
                                      `आपके पंचांग स्थान (${location.labelHi}) के चंद्रोदय से परिकलित`,
                                      `Computed from moonrise at your Panchang location (${location.labelEn})`,
                                    'fromMoonrise', contentByLang(lang, location.labelHi, location.labelEn))}
                              </Text>
                            </View>
                          )}
                        </View>
                      </View>
                    )}

                    {/* Strictness/variants footnote, then optional who-observes. */}
                    <Text style={[styles.upvasFootnote, { fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), color: colors.inkMuted }]}>
                      {meaningByLang(lang, upvas.strictnessHi, upvas.strictnessEn)}
                    </Text>
                    {upvas.whoObservesHi && upvas.whoObservesEn && (
                      <Text style={[styles.upvasFootnote, { fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), color: colors.inkMuted }]}>
                        {meaningByLang(lang, upvas.whoObservesHi, upvas.whoObservesEn)}
                      </Text>
                    )}

                    {/* §6.3 state 3 — the shipped vidhi card, inside the same
                        "How to observe" home, beneath the fast facts, keeping
                        its own ॥ पूजा विधि identity in the subtitle. */}
                    {vidhi && (
                      <View style={styles.upvasVidhiInner}>
                        <Pressable
                          onPress={() =>
                            navigation.navigate('VidhiDetail', {
                              vidhiId: vidhi.id,
                              ...(next ? { dateMs: next.date.getTime() } : {}),
                            })
                          }
                          testID="observance-vidhi-card"
                          accessibilityRole="button"
                          accessibilityLabel={dynamicLabel(
                            lang,
                            `${vidhi.titleHi} पूजा विधि खोलें`,
                            `Open ${vidhi.titleEn} puja vidhi`,
                            'openPuja', contentByLang(lang, vidhi.titleHi, vidhi.titleEn))}
                          style={({ pressed }) => [styles.kathaCard, { backgroundColor: colors.parchment, borderColor: colors.divider, borderRadius: radii.lg }, pressed && { opacity: 0.8 }]}
                        >
                          <View style={{ marginRight: 12 }}><CatalogCategoryArtwork name="vrat" /></View>
                          <View style={{ flex: 1 }}>
                            <Text style={{ fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 15, color: colors.ink }}>
                              {contentByLang(lang, vidhi.titleHi, vidhi.titleEn)}
                            </Text>
                            <Text style={{ ...captionFont(lang === 'en' ? vidhi.titleHi : vidhi.titleEn), fontSize: 13, color: colors.inkMuted, marginTop: 2 }}>
                              {dynamicLabel(
                                lang,
                                `पूजा विधि · ${vidhi.steps.length} चरण · लगभग ${vidhi.durationHintMin} मिनट`,
                                `Puja vidhi · ${vidhi.steps.length} steps · About ${vidhi.durationHintMin} min`,
                                'pujaTime', vidhi.steps.length, vidhi.durationHintMin)}
                            </Text>
                          </View>
                          <Text style={{ fontSize: 20, color: colors.inkMuted }}>›</Text>
                        </Pressable>
                      </View>
                    )}
                  </View>
                )}
                {/* §6.3 state 2 — no verified upvas entry: exactly the shipped
                    PRD-19 Phase 2B block, unchanged. Zero regression for the
                    six current festivals. */}
                {!upvas && vidhi && (
                  <Pressable
                    onPress={() =>
                      navigation.navigate('VidhiDetail', {
                        vidhiId: vidhi.id,
                        ...(next ? { dateMs: next.date.getTime() } : {}),
                      })
                    }
                    testID="observance-vidhi-card"
                    accessibilityRole="button"
                    accessibilityLabel={dynamicLabel(
                      lang,
                      `${vidhi.titleHi} पूजा विधि खोलें`,
                      `Open ${vidhi.titleEn} puja vidhi`,
                      'openPuja', contentByLang(lang, vidhi.titleHi, vidhi.titleEn))}
                    style={({ pressed }) => [styles.kathaCard, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg }, elevation.card, pressed && { opacity: 0.8 }]}
                  >
                    <View style={{ marginRight: 12 }}><CatalogCategoryArtwork name="vrat" /></View>
                    <View style={{ flex: 1 }}>
                      <Text style={{ fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 15, color: colors.ink }}>
                        {contentByLang(lang, vidhi.titleHi, vidhi.titleEn)}
                      </Text>
                      <Text style={{ ...captionFont(lang === 'en' ? vidhi.titleHi : vidhi.titleEn), fontSize: 13, color: colors.inkMuted, marginTop: 2 }}>
                        {dynamicLabel(
                          lang,
                          `${vidhi.steps.length} चरण · लगभग ${vidhi.durationHintMin} मिनट`,
                          `${vidhi.steps.length} steps · About ${vidhi.durationHintMin} min`,
                          'stepsTime', vidhi.steps.length, vidhi.durationHintMin)}
                      </Text>
                    </View>
                    <Text style={{ fontSize: 20, color: colors.inkMuted }}>›</Text>
                  </Pressable>
                )}
              </View>
            )}
            {bhog && (
              <View style={styles.block}>
                <Text style={[styles.blockHeading, { color: colors.ink, fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily) }]}>
                  {contentByLang(lang, 'भोग · नैवेद्य · भोजन', 'Offerings & food')}
                </Text>
                <BhogGuidancePanel entry={bhog} testID="observance-bhog-panel" />
              </View>
            )}
            {/* PRD-26: इस दिन का दान — always the LAST section (§2.7: educate
                door, never a give button; opens the journey at step 1). */}
            {daan && (
              <View style={styles.block}>
                <Text style={[styles.blockHeading, { color: colors.ink, fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily) }]}>
                  {contentByLang(lang, 'इस दिन का दान', "This day's daan")}
                </Text>
                <Pressable
                  onPress={() => navigation.navigate('DaanJourney', { occasionId: daan.id })}
                  testID="observance-daan-door"
                  accessibilityRole="button"
                  accessibilityLabel={dynamicLabel(lang, `${daan.titleHi} — दान-यात्रा खोलें`, `Open the daan journey: ${daan.titleEn}`,
                    'openCharity', contentByLang(lang, daan.titleHi, daan.titleEn))}
                  style={({ pressed }) => [
                    styles.kathaCard,
                    { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg },
                    elevation.card,
                    pressed && { opacity: 0.8 },
                  ]}
                >
                  <View style={{ marginRight: 12 }}><StoryIcon name="daan" size={36} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={{ fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 15, color: colors.ink }}>
                      {contentByLang(lang, daan.titleHi, daan.titleEn)}
                    </Text>
                    <Text style={{ ...captionFont(lang === 'en' ? daan.titleHi : daan.titleEn), fontSize: 13, color: colors.inkMuted, marginTop: 2 }}>
                      {contentByLang(lang, 'महत्व से आरम्भ — दान-यात्रा', 'Begins with why — the daan journey')}
                    </Text>
                  </View>
                  <Text style={{ fontSize: 20, color: colors.inkMuted }}>›</Text>
                </Pressable>
              </View>
            )}
          </ScrollView>
        )}
      </SafeAreaView>
      {reminderSheet}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  scroll: { paddingTop: 8, paddingBottom: 32 },
  heroTags: { flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center', alignItems: 'center', gap: 8 },
  pill: { paddingHorizontal: 10, paddingVertical: 4 },
  actionRow: { flexDirection: 'row', gap: 8, marginTop: 4, marginBottom: 4 },
  askRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginTop: 8, marginBottom: 4, paddingHorizontal: 14, minHeight: 40, borderWidth: 1 },
  actionBtn: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 14, borderWidth: 1.5 },
  confirmBar: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, paddingHorizontal: 12, paddingVertical: 9, marginTop: 8 },
  block: { marginTop: 18 },
  blockHeading: { fontSize: 15, marginBottom: 8 },
  kathaCard: { flexDirection: 'row', alignItems: 'center', borderWidth: 1, padding: 13 },
  // उपवास विधि facts panel (PRD-09/P4 §6.2) — a non-interactive information
  // panel in the Pitru-detail fact-row language: no chevron, no navigation.
  upvasPanel: { borderWidth: 1, paddingHorizontal: 14, paddingTop: 14, paddingBottom: 12 },
  upvasChipRow: { flexDirection: 'row', alignItems: 'center', gap: 9, flexWrap: 'wrap', paddingBottom: 11, borderBottomWidth: 1 },
  upvasChip: { paddingHorizontal: 12, paddingVertical: 4, minHeight: 24, justifyContent: 'center' },
  upvasRow: { flexDirection: 'row', gap: 10, paddingVertical: 10 },
  upvasRowDivided: { borderBottomWidth: 1 },
  upvasRowLabel: { width: 84, paddingTop: 2 },
  upvasRowValueText: { flex: 1, fontSize: 13, lineHeight: 20 },
  upvasRowValueCol: { flex: 1 },
  upvasComputed: { marginTop: 6, paddingHorizontal: 10, paddingVertical: 7 },
  upvasFootnote: { marginTop: 9, fontSize: 12, lineHeight: 18 },
  upvasVidhiInner: { marginTop: 12 },
});
