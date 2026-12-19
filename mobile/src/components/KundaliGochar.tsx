import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { useFontScale } from '@/contexts/FontScaleContext';
import { useGitaLanguage } from '@/data/gita/language';
import {
  GRAHA_NAMES_EN, GRAHA_NAMES_HI, GRAHA_ORDER, HOUSE_THEME_EN, HOUSE_THEME_HI,
  RASHI_NAMES_EN, RASHI_NAMES_HI, getCurrentDasha, indiaDateKey, type Graha, type KundaliChart,
} from '@/panchang/kundali';
import { buildGocharReading, computeGocharSnapshot, computeSadeSati, type GocharSnapshot, type GocharIngresses } from '@/panchang/gochar';
import { BHAVA_PLAIN, GRAHA_UPAY, grahaReadingsApproved } from '@/panchang/grahaReadingContent';
import { computeWeeklyOutlook } from '@/panchang/weeklyOutlook';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { contentByLang, meaningByLang, pick } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont, titleLeading } from '@/utils/langType';
import KundaliArtwork from './KundaliArtwork';
import { formatIndiaDate, gocharDate, gocharDegrees, gocharLabel, GOCHAR_GREEN } from './gocharFormat';
import { chartCopy } from './kundaliChartCopy';
import { gocharCopy } from './gocharCopy';
import { useGocharIngresses } from './useGocharIngresses';

type ChartProps = { chart: KundaliChart; at: Date };
type GocharProps = ChartProps & {
  initialView?: 'today' | 'grahas' | 'week';
  onChart: (fromMoon: boolean) => void;
  onTransit: (graha: Graha) => void;
  onPractice: (graha: Graha) => void;
  onDasha: () => void;
};
type DetailProps = ChartProps & Pick<GocharProps, 'onPractice'> & { graha: Graha; onClose: () => void; onDismiss?: () => void; visible?: boolean };
type Reading = NonNullable<ReturnType<typeof buildGocharReading>>;

function useUI() {
  const { lang } = useGitaLanguage();
  const { colors } = useTheme();
  const { factor } = useFontScale();
  const copy = useMemo(() => gocharCopy(lang), [lang]);
  const chartLabels = useMemo(() => chartCopy(lang), [lang]);
  const { width, fontScale } = useWindowDimensions();
  const c = (hi: string, en: string) => contentByLang(lang, hi, en);
  const m = (hi: string, en: string) => meaningByLang(lang, hi, en);
  const font = (size: number, face: 'body' | 'title' | 'label', color: string) => {
    const fontSize = size * factor;
    const fontFamily = face === 'body'
      ? (lang === 'en' ? fontFamilies.sanskritLatin : scriptBodyFont(lang, fontFamilies.devanagari))
      : (lang === 'en' ? (face === 'label' ? fontFamilies.interSemiBold : fontFamilies.latinBold) : scriptTitleFont(lang, fontFamilies.devanagariBold));
    return { fontFamily, fontSize, color, lineHeight: lang === 'en' ? Math.ceil(fontSize * 1.4) : titleLeading(fontSize) };
  };
  const sign = (i: number) => c(RASHI_NAMES_HI[i], RASHI_NAMES_EN[i]);
  const name = (g: Graha) => c(GRAHA_NAMES_HI[g], GRAHA_NAMES_EN[g]);
  const house = (n: number) => {
    const topic = BHAVA_PLAIN[n - 1];
    return `${chartLabels.house} ${n} · ${c(topic.shortHi, topic.shortEn)}`;
  };
  return {
    lang, colors, c, m, name, sign, house, copy, chartLabels,
    narrow: width / (factor * fontScale) < 335,
    title: font(lang === 'en' ? 24 : 22, 'title', colors.ink),
    value: font(lang === 'en' ? 20 : 18, 'title', colors.ink),
    label: font(12, 'label', colors.saffronDeep),
    small: font(11, 'label', colors.inkMuted),
    body: font(15, 'body', colors.ink),
    desc: font(14, 'body', colors.inkSoft),
    card: { backgroundColor: colors.cardSurface, borderRadius: 18, borderWidth: 1, borderColor: colors.divider, overflow: 'hidden' as const },
    border: { borderTopWidth: 1, borderColor: colors.divider },
    birthMoon: pick(lang, { en: 'Birth Moon', hi: 'जन्म चन्द्र', gu: 'જન્મ ચંદ્ર', kn: 'ಜನ್ಮ ಚಂದ್ರ', mr: 'जन्मचंद्र', te: 'జన్మ చంద్రుడు' }),
    today: pick(lang, { en: 'Today’s Gochar', hi: 'आज का गोचर', gu: 'આજનું ગોચર', kn: 'ಇಂದಿನ ಗೋಚಾರ', mr: 'आजचे गोचर', te: 'నేటి గోచారం' }),
  };
}
type UI = ReturnType<typeof useUI>;

function Row({ ui, art, label, value, detail, onPress, id, divided }: {
  ui: UI; art: Graha | 'lagna'; label: string; value: string; detail?: string;
  onPress?: () => void; id?: string; divided?: boolean;
}) {
  const inner = <>
    <KundaliArtwork name={art} size={id?.startsWith('kundali-dasha-') ? 52 : onPress ? 41 : 36} />
    <View style={s.flex}>
      <Text style={ui.label}>{label}</Text>
      <Text style={ui.value}>{value}</Text>
      {detail && <Text style={ui.desc}>{detail}</Text>}
    </View>
    {onPress && <Text style={ui.label}>›</Text>}
  </>;
  const style = [s.line, s.pad, divided && ui.border];
  return onPress
    ? <Pressable accessibilityRole="button" style={style} testID={id} onPress={onPress}>{inner}</Pressable>
    : <View style={style}>{inner}</View>;
}

// The birth periods use the live clock. Only the Gochar destination uses the daily snapshot.
export function DashaSummary({ current, onLord, onGochar }: {
  current: NonNullable<ReturnType<typeof getCurrentDasha>>;
  onLord: (lord: Graha) => void;
  onGochar: () => void;
}) {
  const ui = useUI();
  const { lang, c, name } = ui;
  const { maha, antar } = current;
  const end = formatIndiaDate(maha.end, lang);
  return <View style={{ gap: 16, marginBottom: 32 }}>
    <View>
      <Text style={ui.title}>{pick(lang, {
        en: 'Your current Dasha', hi: 'आपकी वर्तमान दशा', gu: 'તમારી વર્તમાન દશા',
        kn: 'ನಿಮ್ಮ ಪ್ರಸ್ತುತ ದಶೆ', mr: 'तुमची सध्याची दशा', te: 'మీ ప్రస్తుత దశ',
      })}</Text>
      <Text style={ui.desc}>{pick(lang, {
        en: 'The longer period and the shorter period within it.', hi: 'महादशा और उसके भीतर चल रही अन्तर्दशा।',
        gu: 'મહાદશા અને તેની અંદર ચાલતી અંતર્દશા.', kn: 'ಮಹಾದಶೆ ಮತ್ತು ಅದರೊಳಗೆ ನಡೆಯುವ ಅಂತರ್ದಶೆ.',
        mr: 'महादशा आणि त्यात चालू असलेली अंतर्दशा.', te: 'మహాదశ, అందులో నడుస్తున్న అంతర్దశ.',
      })}</Text>
    </View>
    <View style={ui.card}>
      <Row ui={ui} art={maha.lord} label={c('महादशा', 'Mahadasha')} value={name(maha.lord)}
        detail={pick(lang, { en: 'Until ' + end, hi: 'समाप्ति · ' + end, gu: end + ' સુધી',
          kn: end + ' ವರೆಗೆ', mr: end + ' पर्यंत', te: end + ' వరకు' })}
        id="kundali-dasha-maha" onPress={() => onLord(maha.lord)} />
      {antar && <Row ui={ui} art={antar.lord} label={c('अन्तर्दशा', 'Antardasha')} value={name(antar.lord)}
        detail={pick(lang, { en: 'Within this Mahadasha', hi: 'इसी महादशा के भीतर', gu: 'આ મહાદશામાં',
          kn: 'ಈ ಮಹಾದಶೆಯೊಳಗೆ', mr: 'याच महादशेत', te: 'ఈ మహాదశలో' })}
        id="kundali-dasha-antar" onPress={() => onLord(antar.lord)} divided />}
    </View>
    <View>
      <Text style={ui.title}>{pick(lang, { en: 'What about today?', hi: 'आज क्या देखें?', gu: 'આજે શું જોવું?',
        kn: 'ಇಂದು ಏನು ನೋಡಬೇಕು?', mr: 'आज काय पाहावे?', te: 'ఈ రోజు ఏం చూడాలి?' })}</Text>
      <Text style={ui.desc}>{pick(lang, {
        en: 'Gochar compares today’s sky with your birth chart.', hi: 'गोचर आज के ग्रहों की तुलना जन्म कुंडली से करता है।',
        gu: 'ગોચરમાં આજના ગ્રહોની સ્થિતિને તમારી જન્મકુંડળી સાથે સરખાવાય છે.', kn: 'ಗೋಚಾರದಲ್ಲಿ ಇಂದಿನ ಗ್ರಹಸ್ಥಿತಿಯನ್ನು ನಿಮ್ಮ ಜನ್ಮಕುಂಡಲಿಯೊಂದಿಗೆ ಹೋಲಿಸುತ್ತಾರೆ.',
        mr: 'गोचरात ग्रहांच्या आजच्या स्थानांची तुलना तुमच्या जन्मकुंडलीशी केली जाते.', te: 'గోచారంలో గ్రహాల నేటి స్థానాలను మీ జన్మ కుండలితో పోలుస్తారు.',
      })}</Text>
    </View>
    <Action ui={ui} label={pick(lang, { en: 'Open Gochar', hi: 'गोचर देखें', gu: 'ગોચર જુઓ',
      kn: 'ಗೋಚಾರ ನೋಡಿ', mr: 'गोचर पहा', te: 'గోచారం చూడండి' })} id="kundali-dasha-gochar" onPress={onGochar} />
  </View>;
}

function headline(ui: UI, reading: Reading) {
  if (reading.example === 'conversation') {
    return pick(ui.lang, {
      en: 'Speak clearly, give it time', hi: 'बात साफ़ रखें, थोड़ा समय दें', gu: 'સ્પષ્ટ રીતે કહો, થોડો સમય આપો',
      kn: 'ಸ್ಪಷ್ಟವಾಗಿ ಮಾತನಾಡಿ, ಸ್ವಲ್ಪ ಸಮಯ ಕೊಡಿ', mr: 'स्पष्ट बोला, थोडा वेळ द्या', te: 'స్పష్టంగా మాట్లాడండి, కాస్త సమయం ఇవ్వండి',
    });
  }
  const index = reading.guidance.favourHouse - 1;
  const theme = ui.c(HOUSE_THEME_HI[index], HOUSE_THEME_EN[index]);
  return theme[0].toUpperCase() + theme.slice(1);
}

export function GocharTeaser({ chart, at, onPress }: ChartProps & { onPress: () => void }) {
  const ui = useUI();
  const reading = useMemo(() => buildGocharReading(chart, at), [chart, at]);
  return <View style={ui.card}>
    <Row ui={ui} art="moon" label={`${ui.today} · ${formatIndiaDate(at, ui.lang, false)}`}
      value={reading ? headline(ui, reading) : ui.c('ग्रहों की स्थिति', 'Graha positions')}
      detail={reading ? ui.copy.teaser : undefined}
      id="gochar-teaser" onPress={onPress} />
  </View>;
}

function Sheet({ ui, art, title, onClose, onDismiss, visible = true, children, detail = false }: React.PropsWithChildren<{
  ui: UI; art: Graha; title: string; onClose: () => void; onDismiss?: () => void; visible?: boolean; detail?: boolean;
}>) {
  const { lang, colors } = ui;
  return <Modal visible={visible} transparent animationType="fade" onRequestClose={onClose} onDismiss={onDismiss}>
    <View style={s.scrim}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
      <SafeAreaView edges={['bottom', 'left', 'right']} style={[s.sheet, { backgroundColor: colors.parchmentSoft }]}>
        <View style={[s.grip, { backgroundColor: colors.divider }]} />
        <View style={[s.line, s.spread]}>
          <KundaliArtwork name={art} size={54} />
          <Pressable testID={detail ? 'transit-close' : 'gochar-close'} accessibilityRole="button"
            accessibilityLabel={pick(lang, { en: 'Close', hi: 'बंद करें', gu: 'બંધ કરો', kn: 'ಮುಚ್ಚಿ', mr: 'बंद करा', te: 'మూసివేయండి' })}
            onPress={onClose} style={[s.button, ui.card, s.round]}><Text style={ui.title}>×</Text></Pressable>
        </View>
        <ScrollView key={title} contentContainerStyle={s.stack}>
          <Text accessibilityRole="header" style={ui.title}>{title}</Text>
          {children}
          <Pressable accessibilityRole="button" style={[s.button, { backgroundColor: colors.goldTint, marginTop: 14 }]} onPress={onClose}>
            <Text style={ui.label}>{detail ? ui.chartLabels.back : ui.chartLabels.done}</Text>
          </Pressable>
        </ScrollView>
      </SafeAreaView>
    </View>
  </Modal>;
}

function Action({ ui, label, onPress, id }: { ui: UI; label: string; onPress: () => void; id: string }) {
  return <Pressable testID={id} accessibilityRole="button" style={[s.button, { backgroundColor: ui.colors.saffronDeep }]} onPress={onPress}>
    <Text style={[ui.label, { color: ui.colors.cardActiveFrom }]}>{label}</Text>
  </Pressable>;
}

export function TransitDetails({ onClose, onDismiss, visible = true, ...props }: DetailProps) {
  const ui = useUI();
  if (!useIsFocused()) return null;
  return <Sheet ui={ui} art={props.graha} title={`${ui.name(props.graha)} · ${gocharLabel(ui.lang)}`}
    onClose={onClose} onDismiss={onDismiss} visible={visible} detail>
    {visible && <TransitContent {...props} ui={ui} />}
  </Sheet>;
}

function TransitContent({ ui, chart, at, graha, onPractice, saturnScan }: Omit<DetailProps, 'onClose'> & {
  ui: UI;
  saturnScan?: GocharIngresses | null;
}) {
  const { lang, m, name, sign } = ui;
  const snapshot = useMemo(() => computeGocharSnapshot(chart, at), [chart, at]);
  const guide = useMemo(() => buildGocharReading(chart, at)?.guidance, [chart, at]);
  // Sade Sati owns its Saturn scan while this nested sheet is open.
  const standalone = useGocharIngresses(chart, at, saturnScan === undefined && graha !== 'moon' && graha !== 'ketu', false, graha);
  const upcoming = saturnScan === undefined ? standalone : saturnScan;
  const birth = chart.grahas.find(p => p.graha === graha)!;
  const x = snapshot.transits.find(t => t.graha === graha)!;
  const event = upcoming?.ingresses.find(e => e.graha === graha);
  const line = guide?.favourGraha === graha ? m(guide.favourHi, guide.favourEn)
    : guide?.pauseGraha === graha ? m(guide.pauseHi, guide.pauseEn) : null;
  return <>
    <Text style={ui.small}>{gocharDate(at, lang)}{x.retrograde && ` · ${ui.copy.retrograde}`}</Text>
    <View style={[s.pair, ui.narrow && s.column]}>
      {[
        [ui.chartLabels.atBirth, sign(birth.rashiIndex), gocharDegrees(birth.degreeInRashi)],
        [gocharLabel(lang), sign(x.transitRashiIndex), gocharDegrees(x.degreeInRashi)],
      ].map(([label, value, angle]) => <View key={label} style={[ui.card, s.pad, s.grow]}>
        <Text style={ui.label}>{label}</Text><Text style={ui.value}>{value}</Text><Text style={ui.body}>{angle}</Text>
      </View>)}
    </View>
    <Text style={ui.label}>{ui.copy.countedFrom}</Text>
    <View style={ui.card}>
      <Row ui={ui} art="moon" label={`${ui.chartLabels.moon} · ${sign(snapshot.janmaRashiIndex)}`} value={ui.house(x.houseFromMoon)} />
      <Row ui={ui} art="lagna" label={`${ui.chartLabels.lagna} · ${sign(chart.lagnaRashiIndex)}`} value={ui.house(x.houseFromLagna)} divided />
    </View>
    {line && <Text style={[ui.body, s.note, guide?.pauseGraha === graha && { backgroundColor: ui.colors.goldTint }]}>{line}</Text>}
    {event && <Text style={ui.desc}>{ui.copy.nextChange} · {formatIndiaDate(event.at, lang)} → {sign(event.toRashiIndex)}</Text>}
    {guide && grahaReadingsApproved() && <Action ui={ui} id="transit-practice" onPress={() => onPractice(graha)}
      label={`${pick(lang, { en: 'Explore practices', hi: 'अभ्यास देखें', gu: 'અભ્યાસ જુઓ', kn: 'ಅಭ್ಯಾಸಗಳನ್ನು ನೋಡಿ', mr: 'साधना पहा', te: 'సాధనలు చూడండి' })} · ${name(graha)}`} />}
  </>;
}

function NineGrahas({ ui, snapshot, adult, onTransit }: {
  ui: UI; snapshot: GocharSnapshot; adult: boolean; onTransit: (graha: Graha) => void;
}) {
  const { c, colors, name, sign, narrow } = ui;
  const moon = c('चन्द्र', 'Moon');
  const lagna = ui.chartLabels.lagna;
  const headers = [c('ग्रह', 'Graha'), c('राशि', 'Sign'), moon, lagna];
  return <>
    <View style={[s.pair, narrow && s.column]}>
      {(['moon', 'lagna'] as const).map(art => <View style={[ui.card, s.grow, s.line, s.pad]} key={art}>
        <KundaliArtwork name={art} size={30} />
        <View style={s.flex}>
          <Text style={ui.label}>{art === 'moon' ? ui.birthMoon : lagna}</Text>
          <Text style={ui.value}>{sign(art === 'moon' ? snapshot.janmaRashiIndex : snapshot.lagnaRashiIndex)}</Text>
        </View>
      </View>)}
    </View>
    <Text style={ui.desc}>{pick(ui.lang, {
      en: 'Count houses from your birth Moon or Lagna. Tap a graha to compare its two positions.',
      hi: 'जन्म चन्द्र या लग्न से भाव गिनें। जन्म और गोचर की तुलना के लिए ग्रह चुनें।',
      gu: 'જન્મ ચંદ્ર કે લગ્નથી ભાવ ગણો. જન્મ સમયે અને આજે ગ્રહ ક્યાં છે તે સરખાવવા માટે ગ્રહ પસંદ કરો.',
      kn: 'ಜನ್ಮ ಚಂದ್ರ ಅಥವಾ ಲಗ್ನದಿಂದ ಭಾವಗಳನ್ನು ಎಣಿಸಿ. ಜನ್ಮ ಮತ್ತು ಗೋಚಾರದ ಸ್ಥಾನಗಳನ್ನು ಹೋಲಿಸಲು ಗ್ರಹವನ್ನು ಆರಿಸಿ.',
      mr: 'जन्मचंद्र किंवा लग्नापासून भाव मोजा. जन्मवेळचे आणि आजचे स्थान पाहण्यासाठी ग्रह निवडा.',
      te: 'జన్మ చంద్రుడు లేదా లగ్నం నుంచి భావాలను లెక్కించండి. జన్మ, గోచార స్థానాలను పోల్చడానికి గ్రహాన్ని ఎంచుకోండి.',
    })}</Text>
    <View style={ui.card}>
      {!narrow && <View style={[s.table, { backgroundColor: colors.goldTint }]}>
        {headers.map((h, i) => <Text key={h} style={[ui.small, i === 0 ? s.first : i === 1 ? s.second : s.cell]}>{h}</Text>)}
      </View>}
      {snapshot.transits.map(x => {
        const supportive = adult && x.supportive;
        const label = name(x.graha) + (x.retrograde ? ' ℞' : '');
        const rashi = sign(x.transitRashiIndex);
        const fromMoon = `${supportive ? '✦ ' : ''}${x.houseFromMoon}`;
        const facts = `${moon} · ${fromMoon}    ${lagna} · ${x.houseFromLagna}`;
        return <Pressable key={x.graha} accessibilityRole="button" testID={`gochar-transit-${x.graha}`}
          accessibilityLabel={`${name(x.graha)}, ${rashi}, ${facts}${x.retrograde ? `, ${ui.copy.retrograde}` : ''}${supportive ? `, ${ui.copy.support}` : ''}`}
          onPress={() => onTransit(x.graha)} style={[s.table, ui.border]}>
          {narrow ? <>
            <KundaliArtwork name={x.graha} size={33} />
            <View style={s.flex}><Text style={ui.value}>{label} · {rashi}</Text><Text style={ui.desc}>{facts}</Text></View>
          </> : <>
            <View style={[s.first, s.graha]}>
              <KundaliArtwork name={x.graha} size={24} />
              <Text style={[ui.label, s.flex, { color: colors.ink }]}>{label}</Text>
            </View>
            <Text style={[ui.label, s.second, { color: colors.ink }]}>{rashi}</Text>
            <View style={[s.cell, supportive && s.support]}><Text style={[ui.label, s.center, { color: supportive ? GOCHAR_GREEN : colors.ink }]}>{fromMoon}</Text></View>
            <Text style={[ui.label, s.cell, { color: colors.ink }]}>{x.houseFromLagna}</Text>
          </>}
        </Pressable>;
      })}
    </View>
    <Text style={ui.small}>{adult ? `✦ ${ui.copy.support} · ℞ ${ui.copy.retrograde}` : `℞ ${ui.copy.retrograde}`}</Text>
  </>;
}

function Week({ ui, chart, at, adult, onTransit }: ChartProps & { ui: UI; adult: boolean } & Pick<GocharProps, 'onTransit'>) {
  const { c, m, lang, colors, sign } = ui;
  const weekly = useMemo(() => computeWeeklyOutlook(chart, at), [chart, at]);
  const upcoming = useGocharIngresses(chart, at, true, false);
  const [index, setIndex] = useState(0);
  const day = weekly.days[index];
  const regional = useMemo(() => {
    if (!adult || lang === 'hi' || lang === 'en') return;
    const { regionalTransitLabels }: typeof import('@/utils/regionalRashifal') = require('@/utils/regionalRashifal');
    return regionalTransitLabels(lang);
  }, [adult, lang]);
  const tone = { favourable: c('अनुकूल', 'Favourable'), reflective: c('मनन', 'Reflective'), steady: c('संतुलित', 'Steady') };
  const weekdays = new Intl.DateTimeFormat(`${lang}-IN`, { weekday: 'short', timeZone: 'Asia/Kolkata' });
  return <>
    <View style={s.week}>
      {weekly.days.map((d, i) => {
        const selected = index === i;
        const color = selected ? colors.cardActiveFrom : colors.ink;
        return <Pressable key={d.dateKey} accessibilityRole="button" testID={`gochar-day-${i}`}
          accessibilityLabel={formatIndiaDate(d.anchor, lang)} accessibilityState={{ selected }} onPress={() => setIndex(i)}
          style={[ui.card, s.day, ui.narrow && s.wideDay, selected && { backgroundColor: colors.saffronDeep }]}>
          <Text style={[ui.small, s.center, { color }]}>{weekdays.format(d.anchor)}</Text>
          <Text style={[ui.label, s.center, { color }]}>{d.dateKey.slice(-2)}</Text>
        </Pressable>;
      })}
    </View>
    <View style={[ui.card, s.pad]}>
      <Text style={ui.label}>{formatIndiaDate(day.anchor, lang, false)} · {sign(day.moonRashiIndex)}</Text>
      {adult ? <>
        <Text style={ui.title}>{tone[day.tone]}</Text>
        <Text style={ui.body}>{regional?.day(day) ?? m(day.lineHi, day.lineEn)}</Text>
      </> : <Text style={ui.body}>{ui.birthMoon} · {ui.house(day.chandraBalaHouse)}</Text>}
    </View>
    {adult && <Text style={ui.small}>{ui.copy.weeklyBasis}</Text>}
    <Text style={ui.title}>{ui.copy.signChanges}</Text>
    <View style={ui.card}>
      {upcoming ? upcoming.ingresses.map((e, i) => <Row key={e.graha} ui={ui} art={e.graha}
        label={formatIndiaDate(e.at, lang)} value={ui.name(e.graha)} detail={`${sign(e.fromRashiIndex)} → ${sign(e.toRashiIndex)}`}
        divided={i > 0} id={`gochar-ingress-${e.graha}`} onPress={() => onTransit(e.graha)} />)
        : <Text style={[ui.desc, s.pad]}>{ui.copy.pending}</Text>}
    </View>
  </>;
}

function Today({ ui, chart, at, reading, snapshot, onDasha, onTransit, onPractice, onChart }: GocharProps & { ui: UI; reading: Reading; snapshot: GocharSnapshot }) {
  const { c, m, name, sign, lang, colors } = ui;
  const { guidance: g, basis, promptBasis } = reading;
  const conversation = reading.example === 'conversation';
  const [sheet, setSheet] = useState<'why' | 'sati' | null>(null);
  const [nested, setNested] = useState<Graha | null>(null);
  const focused = useIsFocused();
  const dasha = getCurrentDasha(chart, at);
  const sati = useMemo(() => computeSadeSati(chart, at, { boundaryScanDays: 0 }), [chart, at]);
  const upcoming = useGocharIngresses(chart, at, sheet === 'sati', true, 'saturn');
  // As in the approved Today card, a shared Navagraha source has no single-graha practice.
  const practice = GRAHA_ORDER.find(id => GRAHA_UPAY[id].practiceSourceId === g.sourceId);
  const why = pick(lang, { en: 'Why this reading?', hi: 'इसका आधार', gu: 'આનો આધાર શું છે?', kn: 'ಇದರ ಆಧಾರವೇನು?', mr: 'याचा आधार काय?', te: 'దీనికి ఆధారం ఏమిటి?' });
  const satiTitle = c(sati.headlineHi, sati.headlineEn);
  const moonLabel = `${ui.birthMoon} · ${sign(g.rashiIndex)}`;
  const signals = [m(g.favourHi, g.favourEn), m(g.pauseHi, g.pauseEn)];
  const labels = [
    pick(lang, { en: 'What helps', hi: 'सहायक संकेत', gu: 'મદદરૂપ સંકેત', kn: 'ಸಹಾಯಕ ಸೂಚನೆ', mr: 'उपयुक्त संकेत', te: 'సహాయక సూచన' }),
    pick(lang, { en: 'Where to pause', hi: 'कहाँ ठहरें', gu: 'ક્યાં થોભવું', kn: 'ಎಲ್ಲಿ ನಿಲ್ಲಬೇಕು', mr: 'कुठे थांबावे', te: 'ఎక్కడ ఆగాలి' }),
  ];
  const cues = conversation ? [
    pick(lang, {
      en: 'Take the lead on a conversation you’ve been putting off.', hi: 'जिस बातचीत को टाल रहे थे, उसकी शुरुआत कर सकते हैं।',
      gu: 'જે વાતચીત ટાળી રહ્યા હતા તે શરૂ કરી શકો છો.', kn: 'ಮುಂದೂಡಿದ್ದ ಮಾತುಕತೆಯನ್ನು ಆರಂಭಿಸಬಹುದು.',
      mr: 'पुढे ढकललेली चर्चा सुरू करू शकता.', te: 'వాయిదా వేసిన సంభాషణను ప్రారంభించవచ్చు.',
    }),
    pick(lang, {
      en: 'Give the other person room to respond before you decide.', hi: 'फ़ैसला करने से पहले सामने वाले को जवाब देने का समय दें।',
      gu: 'નિર્ણય લેતાં પહેલાં સામેવાળાને જવાબ આપવા માટે સમય આપો.', kn: 'ನಿರ್ಧಾರ ತೆಗೆದುಕೊಳ್ಳುವ ಮೊದಲು ಎದುರಿನವರಿಗೆ ಉತ್ತರಿಸಲು ಸಮಯ ಕೊಡಿ.',
      mr: 'निर्णय घेण्याआधी समोरच्याला उत्तर देण्यासाठी वेळ द्या.', te: 'నిర్ణయం తీసుకునే ముందు ఎదుటివారికి స్పందించడానికి సమయం ఇవ్వండి.',
    }),
  ] : signals;
  return <>
    <View style={[ui.card, { borderColor: colors.cardActiveBorder, backgroundColor: '#FFF9E9' }]}>
      <LinearGradient colors={['#F1D399', '#FFF3D5']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.3 }} style={[s.line, s.pad]}>
        <KundaliArtwork name="moon" size={48} />
        <View style={s.flex}><Text style={ui.label}>{moonLabel}</Text><Text style={ui.value}>{headline(ui, reading)}</Text></View>
      </LinearGradient>
      <View style={s.inset}>
        {basis.map(({ graha }, i) => <Pressable key={i} testID={i ? 'gochar-pause' : 'gochar-favour'} accessibilityRole="button"
          onPress={() => onTransit(graha)} style={[s.line, s.signal, i > 0 && ui.border]}>
          <KundaliArtwork name={graha} size={35} />
          <View style={s.flex}>
            <Text style={[ui.label, i === 0 && s.green]}>{labels[i]} · {name(graha)}</Text>
            <Text style={ui.body}>{cues[i]}</Text>
          </View><Text style={ui.label}>›</Text>
        </Pressable>)}
        <View style={[s.note, s.try]}>
          <Text style={[ui.label, s.green]}>{pick(lang, { en: 'One thing to try', hi: 'एक छोटा कदम', gu: 'એક નાનું પગલું', kn: 'ಒಂದು ಸಣ್ಣ ಹೆಜ್ಜೆ', mr: 'एक छोटे पाऊल', te: 'ఒక చిన్న అడుగు' })}</Text>
          <Text style={[ui.body, s.green]}>{conversation ? pick(lang, {
            en: 'Before replying, ask “Have I understood you correctly?”', hi: 'जवाब देने से पहले पूछें, “क्या मैंने आपकी बात सही समझी?”',
            gu: 'જવાબ આપતાં પહેલાં પૂછો, “મને તમારી વાત બરાબર સમજાઈ છે ને?”', kn: 'ಉತ್ತರಿಸುವ ಮೊದಲು “ನಿಮ್ಮ ಮಾತನ್ನು ಸರಿಯಾಗಿ ಅರ್ಥಮಾಡಿಕೊಂಡಿದ್ದೇನೆಯೇ?” ಎಂದು ಕೇಳಿ.',
            mr: 'उत्तर देण्याआधी विचारा, “तुमचे म्हणणे मी नीट समजून घेतले का?”', te: 'జవాబిచ్చే ముందు “మీ మాటను సరిగ్గా అర్థం చేసుకున్నానా?” అని అడగండి.',
          }) : m(g.reflectionHi, g.reflectionEn)}</Text>
        </View>
      </View>
      <View style={[s.pair, ui.border, { gap: 0, backgroundColor: colors.cardActiveFrom }]}>
        <Pressable testID="gochar-why" accessibilityRole="button" style={[s.button, s.flex]} onPress={() => setSheet('why')}>
          <Text style={[ui.label, s.center]}>{why}</Text>
        </Pressable>
        {practice && grahaReadingsApproved() && <Pressable testID="gochar-practice" accessibilityRole="button" onPress={() => onPractice(practice)}
          style={[s.button, s.flex, { borderRadius: 0, borderLeftWidth: 1, borderColor: colors.divider }]}>
          <Text style={[ui.label, s.center]}>{pick(lang, { en: 'Optional practice', hi: 'इच्छानुसार अभ्यास', gu: 'વૈકલ્પિક અભ્યાસ', kn: 'ಐಚ್ಛಿಕ ಅಭ್ಯಾಸ', mr: 'ऐच्छिक साधना', te: 'ఐచ్ఛిక సాధన' })}</Text>
        </Pressable>}
      </View>
    </View>
    <Text style={ui.small}>{ui.copy.dailyBasis}</Text>
    <View style={ui.card}>
      {dasha && <Row ui={ui} art={dasha.maha.lord} label={ui.copy.dasha}
        value={[name(dasha.maha.lord), dasha.antar && name(dasha.antar.lord)].filter(Boolean).join(' · ')}
        detail={ui.copy.seeDasha} id="gochar-dasha" onPress={onDasha} />}
      <Row ui={ui} art="saturn" label={ui.copy.saturn} value={satiTitle}
        detail={ui.copy.houseAndDates} id="gochar-sati" onPress={() => setSheet('sati')} divided={!!dasha} />
    </View>
    {focused && sheet && (
      <Sheet ui={ui} art={nested ?? (sheet === 'why' ? 'moon' : 'saturn')} detail={!!nested}
        title={nested ? `${name(nested)} · ${gocharLabel(lang)}` : sheet === 'why' ? (lang === 'hi' ? 'इसका आधार क्या है?' : why) : satiTitle}
        onClose={() => nested ? setNested(null) : setSheet(null)}>
        {nested ? <TransitContent ui={ui} chart={chart} at={at} graha={nested} onPractice={onPractice} saturnScan={sheet === 'sati' ? upcoming : undefined} /> : <>
        <Text style={ui.small}>{gocharDate(at, lang)}</Text>
        {sheet === 'why' ? <>
          <Text style={ui.body}>{ui.copy.explanation(sign(g.rashiIndex))}</Text>
          <View style={ui.card}>
            {(conversation ? basis : [...basis, ...promptBasis]).map(({ graha, fromMoonHouse }, i) => {
              const x = snapshot.transits.find(t => t.graha === graha)!;
              return <Row key={i} ui={ui} art={graha} label={`${name(graha)} · ${sign(x.transitRashiIndex)}`} value={ui.house(fromMoonHouse)}
                detail={signals[i] ?? m(g.reflectionHi, g.reflectionEn)} id={`gochar-basis-${i}`} onPress={() => setNested(graha)} divided={i > 0} />;
            })}
          </View>
          <Text style={ui.desc}>{conversation && `${ui.copy.example} `}{ui.copy.layout}</Text>
          <Action ui={ui} label={pick(lang, { en: 'Compare on chart', hi: 'कुंडली में तुलना करें', gu: 'કુંડળીમાં સરખાવો', kn: 'ಕುಂಡಲಿಯಲ್ಲಿ ಹೋಲಿಸಿ', mr: 'कुंडलीत तुलना करा', te: 'కుండలిలో పోల్చండి' })}
            id="gochar-compare" onPress={() => { setSheet(null); onChart(true); }} />
        </> : <>
          <Text style={ui.body}>{m(sati.bodyHi, sati.bodyEn)}</Text>
          <View style={ui.card}>
            <Row ui={ui} art="saturn" label={moonLabel} value={`${sign(sati.saturnRashiIndex)} · ${ui.chartLabels.house} ${sati.houseFromMoon}`}
              detail={upcoming?.nextTransitionAt ? `${ui.copy.nextSign} · ${formatIndiaDate(upcoming.nextTransitionAt, lang)}` : upcoming ? undefined : ui.copy.pending}
              id="gochar-sati-transit" onPress={() => setNested('saturn')} />
          </View>
        </>}
        </>}
      </Sheet>)}
  </>;
}

export function KundaliGochar(props: GocharProps) {
  const { date, latitude, longitude, elevation } = props.chart.input;
  const key = [date.getTime(), latitude, longitude, elevation, indiaDateKey(props.at), props.initialView].join('/');
  return <GocharViews key={key} {...props} />;
}

function GocharViews(props: GocharProps) {
  const { chart, at, onChart, onTransit, initialView = 'today' } = props;
  const ui = useUI();
  const { lang, colors } = ui;
  const [view, setView] = useState(initialView);
  const reading = useMemo(() => buildGocharReading(chart, at), [chart, at]);
  const snapshot = useMemo(() => computeGocharSnapshot(chart, at), [chart, at]);
  const labels = {
    today: pick(lang, { en: 'Today', hi: 'आज', gu: 'આજે', kn: 'ಇಂದು', mr: 'आज', te: 'నేడు' }),
    grahas: pick(lang, { en: '9 grahas', hi: '९ ग्रह', gu: '૯ ગ્રહો', kn: '೯ ಗ್ರಹಗಳು', mr: '९ ग्रह', te: '౯ గ్రహాలు' }),
    week: pick(lang, { en: '7 days', hi: '७ दिन', gu: '૭ દિવસ', kn: '೭ ದಿನಗಳು', mr: '७ दिवस', te: '౭ రోజులు' }),
  };
  return <View style={s.stack}>
    <View style={[s.line, ui.narrow && s.column]}>
      <View style={s.grow}>
        <Text style={ui.title} accessibilityRole="header">{ui.today}</Text>
        <Text style={ui.small}>{gocharDate(at, lang)}</Text>
      </View>
      <Pressable testID="gochar-chart" accessibilityRole="button" style={[ui.card, s.button, { borderRadius: 23 }]} onPress={() => onChart(false)}>
        <Text style={ui.label}>{pick(lang, { en: 'View on chart', hi: 'कुंडली में देखें', gu: 'કુંડળીમાં જુઓ', kn: 'ಕುಂಡಲಿಯಲ್ಲಿ ನೋಡಿ', mr: 'कुंडलीत पहा', te: 'కుండలిలో చూడండి' })} ›</Text>
      </Pressable>
    </View>
    <View style={[ui.card, s.tabs, { backgroundColor: colors.parchmentHighlight }]}>
      {(['today', 'grahas', 'week'] as const).map(key => <Pressable key={key} testID={`gochar-${key}`}
        accessibilityRole="tab" accessibilityState={{ selected: view === key }} onPress={() => setView(key)}
        style={[s.flex, s.button, key === view && { backgroundColor: colors.goldTint }]}>
        <Text style={[ui.label, s.center]}>{labels[key]}</Text>
      </Pressable>)}
    </View>
    {view === 'week' ? <Week ui={ui} chart={chart} at={at} adult={!!reading} onTransit={onTransit} />
      : view === 'today' && reading ? <Today ui={ui} reading={reading} snapshot={snapshot} {...props} />
        : <>
          {view === 'today' && <Text style={ui.value}>{ui.copy.withParent}</Text>}
          <NineGrahas ui={ui} snapshot={snapshot} adult={!!reading} onTransit={onTransit} />
        </>}
  </View>;
}

const s = StyleSheet.create({
  stack: { gap: 10, paddingVertical: 6 },
  flex: { flex: 1 },
  grow: { flexGrow: 1, flexShrink: 1, flexBasis: 'auto' },
  line: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  pair: { flexDirection: 'row', gap: 8 },
  column: { flexDirection: 'column', alignItems: 'stretch' },
  spread: { justifyContent: 'space-between' },
  pad: { paddingHorizontal: 13, paddingVertical: 10 },
  inset: { paddingHorizontal: 14 },
  signal: { paddingVertical: 10, minHeight: 44 },
  center: { textAlign: 'center' },
  green: { color: GOCHAR_GREEN },
  note: { padding: 12, borderRadius: 13, backgroundColor: '#E6EDDD' },
  try: { marginTop: 4, marginBottom: 12 },
  button: { minHeight: 44, borderRadius: 12, paddingHorizontal: 9, paddingVertical: 6, justifyContent: 'center', alignItems: 'center' },
  tabs: { flexDirection: 'row', padding: 3, borderRadius: 15 },
  week: { flexDirection: 'row', gap: 3, flexWrap: 'wrap' },
  day: { flex: 1, minWidth: 40, paddingVertical: 9, borderRadius: 12, justifyContent: 'center' },
  wideDay: { flexBasis: '22%' },
  table: { flexDirection: 'row', alignItems: 'center', minHeight: 48, paddingHorizontal: 6, paddingVertical: 6, gap: 2 },
  first: { flex: 1.3 },
  second: { flex: 1, textAlign: 'center' },
  cell: { flex: 0.75, textAlign: 'center' },
  graha: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  support: { backgroundColor: '#E0EBDA', borderRadius: 8, paddingVertical: 4 },
  scrim: { flex: 1, justifyContent: 'flex-end', backgroundColor: 'rgba(42,24,10,0.4)' },
  sheet: { maxHeight: '90%', borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 18, paddingBottom: 14 },
  grip: { height: 4, width: 42, borderRadius: 2, alignSelf: 'center', marginVertical: 9 },
  round: { width: 44, borderRadius: 22 },
});
