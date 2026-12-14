import React, { useRef, useState } from 'react';
import { Pressable, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { useFontScale } from '@/contexts/FontScaleContext';
import { fontFamilies } from '@/theme/typography';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import { contentByLang, pick } from '@/utils/localize';
import { compactOccasionRange, occasionRange } from '@/panchang/occasionTimingFormat';
import type { OccasionTiming } from '@/panchang/occasionTimings';
import { combinedRule, windowState } from '@/panchang/occasionSummary';
import { useMinuteTick } from '@/utils/useMinuteTick';
import VratOccasion, { type DaySummary } from './VratOccasion';
import FestiveCorners from './FestiveCorners';
import FestivalMotif from './FestivalMotif';

/** One light, bundled-art summary. No hero renderer, remote art or share provider.
 * Every calculated window stays visible; guidance-only entries live in Vrat. */
export default function CompactOccasionCard({ items, date, error = false, onRetry, onOpenVrat, summary }: {
  summary?: DaySummary;
  items: readonly OccasionTiming[]; date: Date; error?: boolean;
  onRetry?: () => void; onOpenVrat: () => void;
}) {
  const { colors, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const { factor } = useFontScale();
  const { width, fontScale = 1 } = useWindowDimensions();
  const [contentWidth, setContentWidth] = useState(0);
  const measuredWidth = useRef(0);
  const title = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  const body = scriptBodyFont(lang, typography.meaning.fontFamily);
  const timedItems = items.filter(item => item.windows.length > 0);
  const now = new Date(Date.now());
  const groups = timedItems.map(item => ({ item, rule: summary && combinedRule(item, date, summary.rows) }));
  const hasPainting = groups.some(group => group.rule);
  useMinuteTick(!!summary?.active && timedItems.length > 0);
  if (!items.length && !error) return null;
  const stack = contentWidth < 280 || factor > 1 || fontScale > 1.1;
  const endpointMin = Math.min(contentWidth || width, 55 * factor * fontScale);
  return <LinearGradient testID="compact-occasion-card" colors={[colors.brandIvory, colors.parchmentGradientEnd]}
    onLayout={event => {
      const next = Math.max(0, event.nativeEvent.layout.width - 30.4);
      if (Math.abs(measuredWidth.current - next) > 0.5) {
        measuredWidth.current = next;
        setContentWidth(next);
      }
    }}
    style={{ marginTop: 10, padding: 14, paddingTop: 16, borderRadius: 18, borderWidth: 1.2, borderColor: colors.gold }}>
    <FestiveCorners size={hasPainting ? 61 : 42} />
    {!hasPainting && <View style={{ paddingHorizontal: 28, paddingBottom: 6 }}>
      <Text accessibilityRole="header" style={{ fontFamily: title, fontSize: 17 * factor, lineHeight: 29 * factor, textAlign: 'center', color: colors.festivalInk }}>
        {pick(lang, { hi: 'पर्व के शुभ मुहूर्त', en: 'Occasion muhurats', gu: 'પર્વના શુભ મુહૂર્ત', kn: 'ಹಬ್ಬದ ಶುಭ ಮುಹೂರ್ತಗಳು', mr: 'सणाचे शुभ मुहूर्त', te: 'పండుగ శుభ ముహూర్తాలు' })}
      </Text>
    </View>}
    {error && <Pressable testID="compact-occasion-retry" accessibilityRole="button" onPress={onRetry} style={{ minHeight: 44, justifyContent: 'center' }}>
      <Text style={{ fontFamily: body, fontSize: 13 * factor, lineHeight: 22 * factor, color: colors.saffronDeep }}>{pick(lang, { hi: 'समय प्राप्त नहीं हुआ · फिर प्रयास करें', en: 'Timings unavailable · Retry', gu: 'સમય મળ્યો નથી · ફરી પ્રયાસ કરો', kn: 'ಸಮಯ ಲಭ್ಯವಿಲ್ಲ · ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', mr: 'वेळा उपलब्ध नाहीत · पुन्हा प्रयत्न करा', te: 'సమయాలు అందుబాటులో లేవు · మళ్లీ ప్రయత్నించండి' })}</Text>
    </Pressable>}
    {groups.map(({ item, rule }) => {
      const clocks = item.windows.map((window, index) => {
        const parts = compactOccasionRange(window, date, lang);
        const status = {
          upcoming: ['आगामी', 'Upcoming'], now: ['अभी', 'Now'], passed: ['बीत गया', 'Passed'],
          active: ['अभी चल रहा है', 'Active now'], ended: ['समाप्त', 'Ended'],
        }[windowState(window, now)];
        return <View key={index} testID={`compact-occasion-window-${item.id}-${index}`}>
          <View testID="compact-occasion-row-layout" style={{ flexDirection: stack || rule ? 'column' : 'row', alignItems: rule ? 'center' : 'flex-start', gap: 4 }}>
            <Text style={{ flex: stack || rule ? undefined : 1, minWidth: 0, fontFamily: body, fontSize: (rule ? 15 : 11) * factor, lineHeight: (rule ? 25 : 19) * factor, color: colors.inkMuted, textAlign: rule ? 'center' : 'left' }}>{contentByLang(lang, window.labelHi, window.labelEn)}</Text>
            <View testID="compact-occasion-time" accessible accessibilityLabel={occasionRange(window, date, lang)}
              style={{ width: stack || rule ? '100%' : 132, maxWidth: '100%', flexShrink: 0, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'flex-start', justifyContent: rule ? 'center' : stack ? 'flex-start' : 'flex-end', columnGap: 4, rowGap: 2 }}>
              <View style={{ minWidth: endpointMin, maxWidth: '43%' }}>
                <Text testID="compact-occasion-clock" style={{ fontFamily: fontFamilies.interSemiBold, fontSize: (rule && !stack ? 22 : 18) * factor, lineHeight: (rule && !stack ? 30 : 26) * factor, color: colors.festivalInk }}>{parts.start}</Text>
                {parts.startDate && <Text testID="compact-occasion-date" style={{ fontFamily: body, fontSize: (rule ? 15 : 11) * factor, lineHeight: (rule ? 25 : 19) * factor, color: colors.inkMuted, textAlign: rule ? 'center' : 'left' }}>{parts.startDate}</Text>}
              </View>
              {parts.end && <>
                <Text accessible={false} style={{ fontFamily: fontFamilies.interSemiBold, fontSize: (rule && !stack ? 22 : 18) * factor, lineHeight: (rule && !stack ? 30 : 26) * factor, color: colors.festivalInk }}>–</Text>
                <View style={{ minWidth: endpointMin, maxWidth: '43%' }}>
                  <Text testID="compact-occasion-clock" style={{ fontFamily: fontFamilies.interSemiBold, fontSize: (rule && !stack ? 22 : 18) * factor, lineHeight: (rule && !stack ? 30 : 26) * factor, color: colors.festivalInk }}>{parts.end}</Text>
                  {parts.endDate && <Text testID="compact-occasion-date" style={{ fontFamily: body, fontSize: (rule ? 15 : 11) * factor, lineHeight: (rule ? 25 : 19) * factor, color: colors.inkMuted, textAlign: rule ? 'center' : 'left' }}>{parts.endDate}</Text>}
                </View>
              </>}
            </View>
          </View>
          {summary && <Text testID="vrat-window-status" style={{ alignSelf: rule ? 'center' : 'flex-end',
            paddingHorizontal: 12, borderRadius: 14, overflow: 'hidden', backgroundColor: colors.goldTint,
            color: colors.inkSoft, fontFamily: title, fontSize: 13 * factor, lineHeight: 23 * factor }}>
            {contentByLang(lang, status[0], status[1])}
          </Text>}
        </View>;
      });
      if (rule && summary) {
        return <VratOccasion key={item.id + ':' + +item.date + ':' + summary.place}
          item={item} rule={rule} summary={summary} first={groups.find(group => group.rule)?.item === item}
          now={now} openVrat={onOpenVrat} stack={stack}>
          {clocks}
        </VratOccasion>;
      }
      return <View key={`${item.id}:${+item.date}`} testID={`compact-occasion-group-${item.id}`}
      style={{ borderTopWidth: 1, borderTopColor: colors.goldChipBg, paddingVertical: 8, gap: 4 }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
        <FestivalMotif motif={item.motif} size={28} />
        <Text accessibilityRole="header" style={{ flex: 1, minWidth: 0, fontFamily: title, fontSize: 14 * factor, lineHeight: 24 * factor, color: colors.festivalInk }}>{contentByLang(lang, item.nameHi, item.nameEn)}</Text>
      </View>
        {clocks}
      </View>;
    })}
    {!timedItems.length && !error && <Text style={{ fontFamily: body, fontSize: 13 * factor, lineHeight: 22 * factor, color: colors.inkMuted, paddingVertical: 10 }}>
      {pick(lang, { hi: 'इस दिन के पर्व व परंपराएँ व्रत में देखें।', en: 'See this day’s observances and traditions in Vrat.', gu: 'આ દિવસનાં પર્વ અને પરંપરાઓ વ્રતમાં જુઓ.', kn: 'ಈ ದಿನದ ಆಚರಣೆಗಳು ಮತ್ತು ಸಂಪ್ರದಾಯಗಳನ್ನು ವ್ರತದಲ್ಲಿ ನೋಡಿ.', mr: 'या दिवसाचे सण व परंपरा व्रत विभागात पाहा.', te: 'ఈ రోజు పర్వాలు మరియు సంప్రదాయాలను వ్రతంలో చూడండి.' })}
    </Text>}
    {!hasPainting && <Pressable testID="compact-occasion-open-vrat" accessibilityRole="button" onPress={onOpenVrat}
      style={{ marginTop: 3, minHeight: 44, padding: 12, borderRadius: 10, backgroundColor: colors.goldTint, flexDirection: 'row', alignItems: 'center', gap: 8 }}>
      <Text style={{ flex: 1, fontFamily: title, fontSize: 13 * factor, lineHeight: 22 * factor, color: colors.saffronDeep }}>{pick(lang, { hi: 'व्रत व पर्व में पूरे कार्ड देखें', en: 'View full cards in Vrat', gu: 'વ્રત અને પર્વમાં સંપૂર્ણ કાર્ડ જુઓ', kn: 'ವ್ರತದಲ್ಲಿ ಪೂರ್ಣ ಕಾರ್ಡ್‌ಗಳನ್ನು ನೋಡಿ', mr: 'व्रत व पर्व विभागात पूर्ण कार्ड पाहा', te: 'వ్రతంలో పూర్తి కార్డులు చూడండి' })}</Text>
      <Text accessible={false} style={{ fontSize: 20, color: colors.saffronDeep }}>›</Text>
    </Pressable>}
  </LinearGradient>;
}
