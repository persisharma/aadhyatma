import DeityIcon from './DeityIcon';
import { deityIconKey } from '@/data/deities';
import CategoryIcon from './CategoryIcon';
import StoryIcon from './StoryIcon';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { useTilePress } from '@/contexts/TilePressContext';
import { contentByLang, pick } from '@/utils/localize';
import { pillTextStyle, titleLeading } from '@/utils/langType';
import { useTodayKey } from '@/utils/useTodayKey';
import {
  getTodayRecommendationDetails,
  type TodayRecommendation,
} from '@/data/discoveryMeta';
import FeatureCard, { type FeatureSpotlight } from '@/components/FeatureCard';
import { useEntryDoor } from '@/components/useEntryDoor';
import { useTodayAbujh } from '@/panchang/useMuhuratFinder';
import { usePanchangCalendarSystem, useObservancesForDate } from '@/panchang/usePanchang';
import { getDaanOccasionForRule } from '@/data/daan';
import type { HomeStackParamList } from '@/navigation/types';

type Nav = NativeStackNavigationProp<HomeStackParamList>;

/** Height of the header row: the "All" link is a full-size touch target. */
const HEADER_TARGET = 44;
/** The 12pt the section keeps above its label. */
const LABEL_TOP_GAP = 12;

export default function TodayRecommendationsRow({ horizontalGutter }: { horizontalGutter?: number } = {}) {
  const { colors, typography, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const { width, fontScale } = useWindowDimensions();
  const gutter = horizontalGutter ?? spacing.lg;
  const cardWidth = fontScale > 1.2 ? Math.min(width - 2 * gutter, 196 * fontScale) : 196;
  const navigation = useNavigation<Nav>();
  const { openEntry, resumeSheet } = useEntryDoor(navigation);
  const { beginTilePress, markTileDrag, finishTilePress, activateTile } = useTilePress();
  const todayKey = useTodayKey();
  const today = React.useMemo(() => new Date(todayKey), [todayKey]);
  const [calendarSystem] = usePanchangCalendarSystem();
  const observances = useObservancesForDate(today, calendarSystem);
  // The row is the day's own picks: the vaar deity's texts and, on a festival
  // day, the festival's reading. गीता सार was pinned to the lead until 11 Dec
  // 2026; it now has a permanent tile in the readings grid just below
  // (FeaturedReadings), so the pin would show it twice on one screen.
  const recommendations = React.useMemo(
    () => getTodayRecommendationDetails(today, observances),
    [today, observances]
  );
  // अबूझ मुहूर्त (PRD-16 §4.2) — resolved off the render path, null on an
  // ordinary day. It rides the ROW rather than `getTodayRecommendationDetails`
  // because that function returns LibraryEntry recommendations and is asserted
  // on by festiveReminders.test.ts; keeping it entry-only leaves the notification
  // ⇄ FOR TODAY contract exactly as it is.
  const abujh = useTodayAbujh(today);
  // अबूझ leads the row on an ordinary day and follows the festival card when
  // one holds slot 0 (Guru/Ravi Pushya are not festival days, so it leads there).
  const abujhIndex = React.useMemo(() => {
    if (!abujh) return -1;
    return recommendations[0]?.festivalHi ? 1 : 0;
  }, [abujh, recommendations]);

  // दान-पुण्य (PRD-26) FOR-TODAY card — on a day whose observance carries a daan
  // occasion, offer the day's दान-यात्रा. Resolved off the same panchang path as
  // DaanPunyaScreen; null (no card) on an ordinary day, so the festival card
  // still leads and the strip is unchanged when there's no covered occasion.
  const daanOccasion = React.useMemo(
    () => observances.map((o) => getDaanOccasionForRule(o.rule.id)).find((occ) => occ != null) ?? null,
    [observances]
  );

  if (recommendations.length === 0) return null;

  const openLibrary = () => navigation.navigate('ReadingLibrary');
  const allLabel = pick(lang, { hi: 'सभी', en: 'All', gu: 'બધું', kn: 'ಎಲ್ಲಾ', mr: 'सर्व', te: 'అన్నీ' });
  // sectionLabel is a Latin token (Inter + 2.4 tracking + uppercase). On
  // hi/gu/kn that face has no glyphs (silent system fallback) and the
  // tracking splits the shirorekha, so route through pillTextStyle to
  // swap to the script serif and drop tracking/case. (design.md §3)
  const labelType = pillTextStyle(lang, typography.sectionLabel);
  const labelSize = typography.sectionLabel.fontSize;
  const labelLeading = titleLeading(labelSize);
  const linkLeading = titleLeading(labelSize + 1);
  // The header row is 44pt tall so "All" is a full touch target, yet the section
  // is no taller than its label alone: the row takes over the gap above the
  // label and the card band slides up under the row's lower half. The row sits
  // above that band (zIndex) and passes every touch except "All" through to it.
  const rowHeight = Math.max(HEADER_TARGET, linkLeading * fontScale);
  const labelInset = Math.max(0, (rowHeight - labelLeading * fontScale) / 2);

  return (
    <View style={[styles.wrap, { marginTop: Math.max(0, LABEL_TOP_GAP - labelInset) }]}>
      <View style={[styles.headRow, { minHeight: HEADER_TARGET }]} pointerEvents="box-none">
        <Text style={[styles.sectionLabel, { color: colors.inkMuted, lineHeight: labelLeading }, labelType]}>
          {contentByLang(lang, 'आज के लिए', 'FOR TODAY', 'आजसाठी')}
        </Text>
        <Pressable
          testID="home-today-all"
          accessibilityRole="button"
          accessibilityLabel={`${allLabel} · ${pick(lang, { hi: 'पुस्तकालय', en: 'Library', gu: 'પુસ્તકાલય', kn: 'ಗ್ರಂಥಾಲಯ', mr: 'ग्रंथालय', te: 'గ్రంథాలయం' })}`}
          onPress={() => activateTile(openLibrary)}
          onPressIn={() => beginTilePress(openLibrary)}
          onPressOut={finishTilePress}
          style={({ pressed }) => [styles.allLink, { minHeight: HEADER_TARGET }, pressed && styles.allLinkPressed]}
        >
          <Text style={[labelType, { color: colors.saffronDeep, fontSize: labelSize + 1, lineHeight: linkLeading }]}>
            {allLabel} ›
          </Text>
        </Pressable>
      </View>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        decelerationRate="fast"
        style={{ marginHorizontal: -gutter, marginTop: -labelInset }}
        contentContainerStyle={{
          paddingHorizontal: gutter,
          gap: spacing.sm,
          // The compact strip is only ~56pt tall. In a band that thin, a natural
          // (slightly-arced) horizontal flick starts near the band edge and the
          // horizontal ScrollView loses the first-pixel gesture negotiation to
          // the card Pressable / outer vertical page-scroll — so onScrollBeginDrag
          // never fires, markTileDrag never suppresses the tap-fallback, and the
          // swipe randomly opens a card or stalls (#276 regression). Padding the
          // band top+bottom enlarges the scrollable frame and the arc tolerance
          // so the horizontal scroll reliably wins the drag. It grows the touch
          // target, not the visible card (still ~56pt).
          paddingVertical: 10,
        }}
        // A horizontal swipe here is a scroll, not a tap — suppress the shared
        // first-tap fallback so a swipe never opens a card.
        onScrollBeginDrag={markTileDrag}
      >
        {recommendations.slice(0, 6).flatMap((recommendation, i) => {
          const { entry } = recommendation;
          const open = () => openEntry(entry);
          const card = (
            <View key={entry.id} style={{ width: cardWidth }}>
              <FeatureCard
                compact
                item={spotlightForEntry(recommendation)}
                width={cardWidth}
                onPress={() => activateTile(open)}
                onPressIn={() => beginTilePress(open)}
                onPressOut={finishTilePress}
              />
            </View>
          );
          if (i !== abujhIndex || !abujh) return [card];
          // Sibling tab — dispatch through the parent, same as TodayStrip's
          // Panchang hand-off. `initial: false` so a cold tap cannot make
          // AbujhDays the lazily-mounted Panchang stack's initial route.
          const openAbujh = () =>
            (navigation as unknown as { navigate: (n: string, p?: object) => void }).navigate(
              'PanchangTab',
              { screen: 'AbujhDays', initial: false }
            );
          const abujhCard = (
            <View key="abujh-today" style={{ width: cardWidth }} testID="for-today-abujh">
              <FeatureCard
                compact
                item={{
                  key: 'abujh-today',
                  titleHi: abujh.nameHi,
                  titleEn: abujh.nameEn,
                  descHi: 'अबूझ मुहूर्त — कोई भी समय शुभ',
                  descEn: 'Auspicious all day — no shuddhi needed',
                  descMr: 'अबूझ मुहूर्त — कोणतीही वेळ शुभ',
                  ctaHi: 'देखें',
                  ctaEn: 'View',
                  ctaMr: 'पाहा',
                  icon: (
                    <StoryIcon name="muhurat" size={31} />
                  ),
                }}
                width={cardWidth}
                onPress={() => activateTile(openAbujh)}
                onPressIn={() => beginTilePress(openAbujh)}
                onPressOut={finishTilePress}
              />
            </View>
          );
          // Index 0 => abujh leads; index 1 => it follows the festival card.
          return abujhIndex === 0 ? [abujhCard, card] : [card, abujhCard];
        })}
        {daanOccasion
          ? (() => {
              const openDaan = () =>
                navigation.navigate('DaanJourney', { occasionId: daanOccasion.id });
              return (
                <View key="daan-today" style={{ width: cardWidth }} testID="for-today-daan">
                  <FeatureCard
                    compact
                    item={{
                      key: 'daan-today',
                      titleHi: daanOccasion.titleHi,
                      titleEn: daanOccasion.titleEn,
                      descHi: 'आज का दान',
                      descEn: "Today's daan",
                      descMr: 'आजचे दान',
                      ctaHi: 'खोलें',
                      ctaEn: 'Open',
                      ctaMr: 'उघडा',
                      icon: (
                        <StoryIcon name="daan" size={31} />
                      ),
                    }}
                    width={cardWidth}
                    onPress={() => activateTile(openDaan)}
                    onPressIn={() => beginTilePress(openDaan)}
                    onPressOut={finishTilePress}
                  />
                </View>
              );
            })()
          : null}
      </ScrollView>
      {resumeSheet}
    </View>
  );
}

function spotlightForEntry(
  { entry, festivalHi, festivalEn }: TodayRecommendation
): FeatureSpotlight {
  // A festival card names the occasion instead of the generic line, so a reader
  // arriving from the morning's festive reminder lands on the same festival the
  // notification greeted them with (design.md §38 / §50).
  const isFestival = Boolean(festivalHi && festivalEn);
  return {
    key: entry.id,
    titleHi: entry.nameHi,
    titleEn: entry.nameEn,
    descHi: isFestival ? `आज ${festivalHi} है` : 'आज के लिए अनुशंसित',
    descEn: isFestival ? `Today is ${festivalEn}` : 'Recommended for today',
    descMr: isFestival ? `आज ${festivalHi} आहे` : 'आजसाठी सुचवलेले',
    ctaHi: 'पढ़ें',
    ctaEn: 'Read',
    ctaMr: 'वाचा',
    icon: (
      entry.deities?.[0]
        ? <DeityIcon iconKey={deityIconKey(entry.deities[0])} size={32} />
        : <CategoryIcon iconKey={entry.category} />
    ),
  };
}

const styles = StyleSheet.create({
  wrap: {
    // marginTop is set inline: the header row owns most of the gap above the label.
    gap: 0,
  },
  headRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    zIndex: 1,
  },
  sectionLabel: {
    // textTransform/letterSpacing/fontFamily are owned by pillTextStyle (script-aware).
    flexShrink: 1,
    paddingHorizontal: 4,
  },
  allLink: {
    minWidth: 44,
    paddingLeft: 16,
    paddingRight: 4,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  allLinkPressed: { opacity: 0.6 },
});
