import { DateExplanation } from './study/CalendarPanels';
import React, { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { useFontScale } from '@/contexts/FontScaleContext';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import { contentByLang } from '@/utils/localize';
import type { ObservanceRule, PanchangData, ResolvedObservance } from '@/panchang/types';
import type { OccasionTiming } from '@/panchang/occasionTimings';
import { occasionReason } from '@/panchang/occasionSummary';
import { prevailingTithi } from '@/panchang/prevailingTithi';
import { isOnCivilDay } from '@/panchang/civilTime';
import ObservanceArtwork from './ObservanceArtwork';

export type DaySummary = {
  p: PanchangData;
  rows: ResolvedObservance[];
  place: string;
  active: boolean;
  onKatha: (rule: ObservanceRule, date: Date) => void;
  onDetail: (id: string, date: Date) => void;
};

/** Option A. Use the offline square painting already registered for this observance. */
export default function VratOccasion({ rule, item, summary, stack, now, children, openVrat, first }: {
  rule: ObservanceRule; item: OccasionTiming; summary: DaySummary; stack: boolean; now: Date;
  children: React.ReactNode; openVrat: () => void; first: boolean;
}) {
  const { lang } = useGitaLanguage();
  const { colors, typography } = useTheme();
  const { factor } = useFontScale();
  const [expanded, setExpanded] = useState(false);
  const title = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  const body = scriptBodyFont(lang, typography.meaning.fontFamily);
  const t = (hi: string, en: string) => contentByLang(lang, hi, en);
  const { p, onDetail, onKatha, place } = summary;
  const live = isOnCivilDay(now, item.date) && now >= p.sunrise;
  const tithi = live ? prevailingTithi(p, now) : p.tithi;
  const reason = occasionReason(rule, p, lang);
  const detail = () => onDetail(rule.id, item.date);
  const canRead = !!rule.kathaId;
  const label = t(item.nameHi, item.nameEn);
  const button = (id: string, text: string, onPress: () => void, primary: boolean) => (
    <Pressable accessibilityRole="button" testID={id + '-' + item.id} onPress={onPress}
      accessibilityState={!primary && reason ? { expanded } : undefined}
      style={({ pressed }) => ({ minHeight: 46, flexGrow: 1, flexBasis: 138, borderRadius: 12,
        borderWidth: 1, borderColor: primary ? colors.festivalInk : colors.gold, padding: 8,
        backgroundColor: primary ? colors.festivalInk : colors.parchmentSoft, opacity: pressed ? 0.75 : 1,
        justifyContent: 'center', alignItems: 'center' })}>
      <Text style={{ fontFamily: title, fontSize: 14 * factor, lineHeight: 24 * factor,
        color: primary ? colors.brandIvory : colors.saffronDeep, textAlign: 'center' }}>{text}</Text>
    </Pressable>
  );
  return <View testID={'compact-occasion-group-' + item.id} style={{ gap: 10, paddingTop: first ? 0 : 12 }}>
    <Pressable accessibilityRole="button" testID={first ? 'compact-occasion-open-vrat' : 'open-vrat-' + item.id}
      accessibilityHint={t('व्रत और पर्व देखें', 'Open Vrat and Parv')} onPress={openVrat}
      style={{ minHeight: 48, justifyContent: 'center', paddingHorizontal: 31 }}>
      <Text style={{ fontFamily: title, fontSize: 20 * factor, lineHeight: 32 * factor, color: colors.festivalInk, textAlign: 'center' }}>{label}</Text>
      <Text style={{ fontFamily: body, fontSize: 14 * factor, lineHeight: 23 * factor, color: colors.inkSoft, textAlign: 'center' }}>
        {[t(rule.deityHi, rule.deityEn), place].filter(Boolean).join(' · ')}
      </Text>
      <Text accessible={false} style={{ position: 'absolute', right: 14, bottom: 0, color: colors.saffronDeep, fontSize: 22 }}>›</Text>
    </Pressable>
    <View style={{ flexDirection: stack ? 'column' : 'row', alignItems: 'center', gap: 12 }}>
      <View style={{ padding: 2, borderRadius: 12, borderWidth: 1, borderColor: colors.gold }}>
        <ObservanceArtwork rule={rule} size={112} variant="today" />
      </View>
      <View style={{ width: stack ? '100%' : undefined, flex: stack ? undefined : 1, gap: 6 }}>
        {children}
        <Text style={{ borderTopWidth: 1, borderTopColor: colors.goldChipBg, paddingTop: 5, fontFamily: body,
          fontSize: 13 * factor, lineHeight: 22 * factor, color: colors.inkSoft, textAlign: 'center' }}>
          {live ? t('अभी की तिथि', 'Tithi now') : t('सूर्योदय की तिथि', 'At sunrise')} · {t(tithi.nameHi, tithi.nameEn)}
        </Text>
      </View>
    </View>
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 8 }}>
      {reason && button('vrat-why', t('यह दिन क्यों?', 'Why this date?'), () => setExpanded(v => !v), false)}
      {!reason && canRead && button('vrat-details', t('विवरण', 'Details'), detail, false)}
      {canRead ? button('vrat-katha', t('कथा पढ़ें', 'Read katha'), () => onKatha(rule, item.date), true)
        : button('vrat-details', t('विवरण', 'Details'), detail, true)}
    </View>
    {expanded && reason && <DateExplanation {...{rule,item,p,place}} close={()=>setExpanded(false)}
      label={canRead?t('कथा पढ़ें','Read katha'):t('विवरण','Details')}
      open={()=>{setExpanded(false); if(canRead) onKatha(rule,item.date); else detail()}}/>}
  </View>;
}
