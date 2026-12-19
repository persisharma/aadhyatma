import React, { useMemo, useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Svg, { Circle, Path } from 'react-native-svg';

import { GRAHA_BEEJ_JAPA_ID } from '@/data/japam/grahaBeej';
import { library } from '@/data/texts';
import { getCurrentDasha, RASHI_NAMES_EN, RASHI_NAMES_HI, type Graha, type KundaliChart } from '@/panchang/kundali';
import { basisLabelEn, basisLabelHi, dignityOfPosition, signLordOf, signRelationOf } from '@/panchang/kundaliBasis';
import { learningReadings, placementKind, type PlacementKind } from '@/panchang/kundaliLearning';
import { dignityBucket } from '@/panchang/narrative/types';
import { BHAVA_PLAIN, narrativeReadingsApproved } from '@/panchang/grahaReadingContent';
import type { KundaliGrahaCard as Card, KundaliReportPracticeId } from '@/panchang/kundaliReportModel';
import { fontFamilies } from '@/theme/typography';
import type { PersonProfile } from '@/panchang/birthProfiles';
import { scriptTitleFont, titleLeading } from '@/utils/langType';
import { pick, verseLinesByLang } from '@/utils/localize';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { birthDateText } from '@/utils/regionalCalendar';
import { regionalGrahaBasis, regionalReason, regionalStrength } from '@/utils/regionalGrahaFacts';
import AppIcon from './AppIcon';
import KundaliArtwork from './KundaliArtwork';
import { CalculationDetails, localizedReading, Relationship, useReadingUI } from './KundaliLearning';
import { readingExamples } from './kundaliReadingExamples';
import StoryIcon from './StoryIcon';

type Context = { chart: KundaliChart; at: Date };
type Selected = Context & { graha: Graha };
type OpenGraha = (graha: Graha) => void;
type Actions = { onWhy: OpenGraha; onPractice: OpenGraha };
type Focus = 'work' | 'relationships' | 'dasha';

function useCards({ chart, at }: Context) {
  return useMemo(() => learningReadings(chart, at).map(card => {
    const position = chart.grahas.find(p => p.graha === card.graha)!;
    const bucket = dignityBucket(dignityOfPosition(position), signRelationOf(card.graha, card.rashiIndex));
    return { ...card, position, kind: placementKind(position), bucket };
  }), [chart, at]);
}

function useReadingStyles() {
  const ui = useReadingUI();
  const { factor, lang, colors } = ui;
  const { width, fontScale } = useWindowDimensions();
  const english = lang === 'en';
  const title = (size: number) => ({
    ...ui.title, fontFamily: english ? fontFamilies.latinBold : ui.title.fontFamily,
    fontSize: size * factor, lineHeight: english ? Math.ceil(size * factor * 1.35) : titleLeading(size * factor),
  });
  return {
    ...ui,
    compact: width / (factor * fontScale) < 350,
    title: title(english ? 24 : 22),
    value: title(english ? 20 : 18),
    small: { ...ui.body, fontSize: 14 * factor, lineHeight: (english ? 21 : 24) * factor },
    body: { ...ui.body, color: colors.ink, fontSize: 15 * factor, lineHeight: (english ? 23 : 26) * factor },
    micro: { ...ui.label, color: colors.inkMuted, fontSize: (english ? 12 : 13) * factor, lineHeight: (english ? 18 : 22) * factor },
    house: (n: number) => pick(lang, { en: 'House', hi: 'भाव', gu: 'ભાવ', kn: 'ಭಾವ', mr: 'भाव', te: 'భావం' }) + ' ' + n,
    signShort: (n: number) => ui.c(RASHI_NAMES_HI[n], RASHI_NAMES_EN[n]),
    why: pick(lang, { hi: 'इसका आधार क्या है?', en: 'Why this reading?', gu: 'આનો આધાર શું છે?', kn: 'ಈ ವಿವರಣೆಗೆ ಆಧಾರವೇನು?', mr: 'याचा आधार काय?', te: 'ఈ వివరణకు ఆధారం ఏమిటి?' }),
    practice: pick(lang, { hi: 'जप और सेवा', en: 'Optional practice', gu: 'જપ અને સેવા', kn: 'ಜಪ ಮತ್ತು ಸೇವೆ', mr: 'जप आणि सेवा', te: 'జపం మరియు సేవ' }),
  };
}
type UI = ReturnType<typeof useReadingStyles>;

const kinds: Record<PlacementKind, [string, string]> = {
  exalted: ['उच्च', 'Exalted · Uchcha'], debilitated: ['नीच', 'Debilitated · Neecha'],
  own: ['स्वराशि', 'Own sign'], friend: ['मित्र राशि', 'Friendly sign'], enemy: ['शत्रु राशि', 'Unfriendly sign'],
  neutral: ['सम राशि', 'Neutral sign'], node: ['छाया ग्रह', 'Lunar node'],
};

function Tone({ ui, card }: { ui: UI; card: Card }) {
  return <Text style={[ui.micro, s.badge, s[card.tone], !ui.compact && { alignSelf: 'center' }]}>{ui.c(card.toneLabelHi, card.toneLabelEn)}</Text>;
}

function Planet({ card, ui, list = false }: { card: Card & { kind: PlacementKind }; ui: UI; list?: boolean }) {
  const kind = card.kind;
  return <View style={[s.row, list && s.fill]}>
    <KundaliArtwork name={card.graha} size={list ? 42 : 53} />
    <View style={s.fill}>
      <Text style={ui.value}>{list ? [ui.name(card.graha), ui.signShort(card.rashiIndex)].join(' · ') : ui.c(card.nameHi, card.nameEn)}</Text>
      <Text style={ui.small}>{(list ? [ui.house(card.house), ui.c(...kinds[kind])] : [ui.sign(card.rashiIndex), ui.house(card.house)]).join(' · ')}</Text>
      {ui.compact && <Tone ui={ui} card={card} />}
    </View>
    {!ui.compact && <Tone ui={ui} card={card} />}
  </View>;
}

function Point({ ui, helps, title, text }: { ui: UI; helps: boolean; title: string; text: string }) {
  const color = helps ? s.supportive.color : ui.colors.saffronDeep;
  return <View accessible style={s.point}>
    <View style={[s.icon, { backgroundColor: helps ? s.supportive.backgroundColor : s.care.backgroundColor }]}>
      <Svg width={17} height={17} viewBox="0 0 20 20" stroke={color} strokeWidth={1.6} strokeLinecap="round" fill="none">
        {helps ? <Path d="M3 11l5 5L17 5" /> : <><Circle cx={10} cy={10} r={8} /><Path d="M8 7v6m4-6v6" /></>}
      </Svg>
    </View>
    <View style={s.fill}>
      <Text style={[ui.label, { color }]}>{title}</Text>
      <Text style={ui.body}>{text}</Text>
    </View>
  </View>;
}

function Highlights({ card, onWhy, onPractice, ui, reading = localizedReading(ui, card) }: Actions & {
  reading?: ReturnType<typeof localizedReading>; card: ReturnType<typeof useCards>[number]; ui: UI }) {
  const { m, lang } = ui;
  const { graha, house, rashiIndex } = card;
  const example = readingExamples[graha];
  const topic = BHAVA_PLAIN[house - 1];
  const short = example.house === house && example.bucket === card.bucket && card.narrative && narrativeReadingsApproved();
  const title = short ? m(example.titleHi, example.titleEn)
    : m(topic.shortHi, lang === 'en' ? topic.shortEn.charAt(0).toUpperCase() + topic.shortEn.slice(1) : topic.shortEn);
  const step = short ? m(example.stepHi, example.stepEn) : reading.care;
  return <View testID={`kundali-reading-${graha}`} style={[s.panel, s.reading]}>
    <LinearGradient colors={['#F4DEB5', '#FFF3D7']} start={{ x: 0, y: 0 }} end={{ x: 1, y: 0.5 }} style={[s.row, s.topline]}>
      <KundaliArtwork name={graha} size={52} />
      <View style={s.fill}>
        <Text accessibilityRole="header" style={ui.value}>{title}</Text>
        <Text style={ui.micro}>{[ui.name(graha), ui.house(house), ui.signShort(rashiIndex)].join(' · ')}</Text>
      </View>
    </LinearGradient>
    <View style={s.inset}>
      <Point ui={ui} helps title={pick(lang, { hi: 'आपकी ताकत', en: 'What helps', gu: 'તમારી શક્તિ', kn: 'ನಿಮ್ಮ ಶಕ್ತಿ', mr: 'तुमची ताकद', te: 'మీ బలం' })} text={short ? m(example.helpHi, example.helpEn) : reading.helpPoint} />
      <View style={s.divider} />
      <Point ui={ui} helps={false} title={pick(lang, { hi: 'कहाँ ध्यान दें', en: 'Where to take care', gu: 'ક્યાં ધ્યાન આપવું', kn: 'ಎಲ್ಲಿ ಗಮನ ಕೊಡಬೇಕು', mr: 'कुठे लक्ष द्यावे', te: 'ఎక్కడ శ్రద్ధ పెట్టాలి' })} text={short ? m(example.careHi, example.careEn) : reading.carePoint} />
      <View style={s.step}>
        <Text style={ui.label}>{pick(lang, { hi: 'एक छोटा कदम', en: 'One thing to try', gu: 'એક નાનું પગલું', kn: 'ಒಂದು ಸಣ್ಣ ಹೆಜ್ಜೆ', mr: 'एक छोटे पाऊल', te: 'ఒక చిన్న అడుగు' })}</Text>
        <Text style={ui.body}>{step}</Text>
      </View>
    </View>
    <View style={[s.divider, s.foot, !ui.compact && s.horizontal]}>
      <Pressable testID={`kundali-why-${graha}`} accessibilityRole="button" onPress={() => onWhy(graha)} style={[s.action, !ui.compact && s.fill]}>
        <Text style={[ui.label, s.center]}>{ui.why}</Text>
      </Pressable>
      <Pressable testID={`kundali-practice-${graha}`} accessibilityRole="button" onPress={() => onPractice(graha)} style={[s.action, ui.compact ? s.divider : [s.fill, s.split]]}>
        <Text style={[ui.label, s.center]}>{ui.practice} ›</Text>
      </Pressable>
    </View>
  </View>;
}

export function ReadingFocus({ chart, at, ...actions }: Context & Actions) {
  const ui = useReadingStyles();
  const { lang } = ui;
  const cards = useCards({ chart, at });
  const [focus, setFocus] = useState<Focus>('work');
  const period = getCurrentDasha(chart, at);
  const selected = focus === 'dasha' && !period ? 'work' : focus;
  const topics: Record<Focus, string> = {
    work: pick(lang, { hi: 'काम', en: 'Work', gu: 'કામ', kn: 'ಕೆಲಸ', mr: 'काम', te: 'పని' }),
    relationships: pick(lang, { hi: 'रिश्ते', en: 'Relationships', gu: 'સંબંધો', kn: 'ಸಂಬಂಧಗಳು', mr: 'नाती', te: 'సంబంధాలు' }),
    dasha: pick(lang, { hi: 'अभी की दशा', en: 'Current Dasha', gu: 'હાલની દશા', kn: 'ಈಗಿನ ದಶೆ', mr: 'सध्याची दशा', te: 'ప్రస్తుత దశ' }),
  };
  // Use one actual occupant in canonical order, preferring the approved
  // example when present. Read an empty house through its natal ruler.
  const house = selected === 'work' ? 10 : 7;
  const preferred = selected === 'work' ? 'sun' : 'jupiter';
  const occupant = cards.find(c => c.house === house && c.graha === preferred) ?? cards.find(c => c.house === house);
  const graha = selected === 'dasha' ? period?.maha.lord : occupant?.graha ?? signLordOf(chart.houses[house - 1]);
  const card = cards.find(c => c.graha === graha);
  if (!card) return null;
  const name = ui.name(card.graha);
  return <View style={[s.stack, { marginTop: 10, marginBottom: 16 }]}>
    <Text style={ui.title} accessibilityRole="header">{pick(lang, { hi: 'आप क्या समझना चाहते हैं?', en: 'What matters to you?', gu: 'તમે શું સમજવા માંગો છો?', kn: 'ನೀವು ಏನನ್ನು ತಿಳಿಯಲು ಬಯಸುತ್ತೀರಿ?', mr: 'तुम्हाला काय समजून घ्यायचे आहे?', te: 'మీరు ఏమి తెలుసుకోవాలనుకుంటున్నారు?' })}</Text>
    <View accessibilityRole="tablist" style={[s.segment, !ui.compact && s.horizontal]}>
      {(['work', 'relationships', 'dasha'] as const).map(id => id === 'dasha' && !period ? null :
        <Pressable key={id} testID={`kundali-focus-${id}`} accessibilityRole="tab" accessibilityState={{ selected: selected === id }} onPress={() => setFocus(id)}
          style={[s.tab, !ui.compact && s.fill, id === selected && { backgroundColor: ui.colors.saffronTint }]}>
          <Text style={[ui.label, s.center]}>{topics[id]}</Text>
        </Pressable>)}
    </View>
    {selected === 'dasha' && period && <Text style={ui.small}>
      {name} {ui.c('महादशा', 'Mahadasha')}{period.antar && ` · ${ui.name(period.antar.lord)} ${ui.c('अन्तर्दशा', 'Antardasha')}`}. {dynamicLabel(lang, `यहाँ महादशा के स्वामी ${name} की जन्म स्थिति का अर्थ है।`, `This reads your birth ${name}, the lord of the current period.`, 'periodFocus', name)}
    </Text>}
    {selected !== 'dasha' && !occupant && <Text style={ui.small}>{dynamicLabel(lang, `भाव ${house} खाली है। इसके स्वामी ${name} की स्थिति देखें।`, `House ${house} is empty. This reads its ruler, ${name}.`, 'emptyFocus', house, name)}</Text>}
    <Highlights {...actions} card={card} ui={ui} />
    <Text style={ui.micro}>{ui.m('जन्म कुंडली के एक ग्रह पर आधारित पारम्परिक संकेत।', 'One placement from your birth chart. Traditional guidance for reflection.')}</Text>
  </View>;
}

export function GrahaList({ chart, at, onGraha }: Context & { onGraha: OpenGraha }) {
  const cards = useCards({ chart, at });
  const ui = useReadingStyles();
  const { lang } = ui;
  if (!cards.length) return null;
  return <View style={s.stack}>
    <Text accessibilityRole="header" style={ui.title}>{pick(lang, { hi: 'आपके नौ ग्रह', en: 'Your nine grahas', gu: 'તમારા નવ ગ્રહો', kn: 'ನಿಮ್ಮ ಒಂಬತ್ತು ಗ್ರಹಗಳು', mr: 'तुमचे नऊ ग्रह', te: 'మీ తొమ్మిది గ్రహాలు' })}</Text>
    <Text style={ui.small}>{ui.m('हर संकेत पूरी स्थिति को ध्यान में रखता है। ग्रह चुनकर उसकी ताकत और सावधानी समझें।', 'Each label describes the overall reading. Tap to see what helps and where to take care.')}</Text>
    <View style={s.panel}>
      {cards.map((card, i) => <Pressable key={card.graha} testID={`kundali-graha-${card.graha}`} accessibilityRole="button"
        accessibilityLabel={[ui.c(card.nameHi, card.nameEn), ui.sign(card.rashiIndex), ui.house(card.house), ui.c(...kinds[card.kind]), ui.c(card.toneLabelHi, card.toneLabelEn)].join(', ')}
        onPress={() => onGraha(card.graha)} style={[s.row, s.listRow, i > 0 && s.divider]}>
        <Planet card={card} ui={ui} list />
        <Text style={s.arrow}>›</Text>
      </Pressable>)}
    </View>
  </View>;
}

type DetailProps = Selected & Actions & { onReference: OpenGraha; onBack: () => void };

export function GrahaDetail({ chart, at, graha, onReference, onBack, ...actions }: DetailProps) {
  const ui = useReadingStyles();
  const { lang, m } = ui;
  const card = useCards({ chart, at }).find(c => c.graha === graha);
  const [open, setOpen] = useState(false);
  if (!card) return null;
  const reading = localizedReading(ui, card);
  const name = ui.name(graha);
  return <View style={s.stack}>
    <Planet ui={ui} card={card} />
    <Highlights {...actions} card={card} ui={ui} reading={reading} />
    <Pressable testID="kundali-reading-full" accessibilityRole="button" accessibilityState={{ expanded: open }} onPress={() => setOpen(v => !v)} style={s.link}>
      <Text style={ui.label}>{open ? '▾' : '▸'} {pick(lang, { hi: 'विस्तार से समझें', en: 'Read the full explanation', gu: 'વિગતવાર સમજો', kn: 'ಪೂರ್ಣ ವಿವರಣೆ ಓದಿ', mr: 'सविस्तर वाचा', te: 'పూర్తి వివరణ చదవండి' })}</Text>
    </Pressable>
    {open && <View style={s.stack}>
      <Text style={ui.body}>{reading.lead}</Text>
      <Text style={ui.small}>{reading.care}</Text>
      <Text style={ui.small}>{m(card.meaningHi, card.meaningEn)}</Text>
      <Text style={ui.small}>{m(card.placeHi, card.placeEn)}</Text>
      <Relationship position={card.position} />
      <CalculationDetails position={card.position} />
      <Pressable testID="kundali-reading-reference" accessibilityRole="button" style={s.link} onPress={() => onReference(graha)}>
        <Text style={ui.label}>{pick(lang, { hi: `${name} के बारे में जानें`, en: `Know ${name}`, gu: `${name} વિશે જાણો`, kn: `${name} ಬಗ್ಗೆ ತಿಳಿಯಿರಿ`, mr: `${name} बद्दल जाणून घ्या`, te: `${name} గురించి తెలుసుకోండి` })} ›</Text>
      </Pressable>
    </View>}
    <Pressable testID="kundali-reading-back" accessibilityRole="button" style={[s.button, s.secondary]} onPress={onBack}>
      <Text style={[ui.label, s.center]}>{pick(lang, { hi: 'सभी नौ ग्रह देखें', en: 'Back to all nine grahas', gu: 'બધા નવ ગ્રહો જુઓ', kn: 'ಎಲ್ಲ ಒಂಬತ್ತು ಗ್ರಹಗಳನ್ನು ನೋಡಿ', mr: 'सर्व नऊ ग्रह पाहा', te: 'మొత్తం తొమ్మిది గ్రహాలు చూడండి' })}</Text>
    </Pressable>
  </View>;
}

type SheetProps = {
  ui: UI; icon?: React.ReactNode; kicker?: string; title: string; children: React.ReactNode;
  action?: string; onAction?: () => void; close: () => void;
};
function Sheet({ ui, icon, kicker, title, children, action, onAction, close }: SheetProps) {
  const { bottom } = useSafeAreaInsets();
  const label = pick(ui.lang, { hi: 'बंद करें', en: 'Close', gu: 'બંધ કરો', kn: 'ಮುಚ್ಚಿ', mr: 'बंद करा', te: 'మూసివేయండి' });
  return <Modal visible transparent animationType="slide" onRequestClose={close}>
    <View style={s.overlay}>
      <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={close} />
      <View accessibilityViewIsModal onAccessibilityEscape={close} style={[s.sheet, { paddingBottom: Math.max(16, bottom) }]}>
        <View style={s.handle} />
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.sheetContent}>
          <View style={s.row}>
            {icon}
            <View style={s.fill}>
              {kicker && <Text style={ui.label}>{kicker}</Text>}
              <Text accessibilityRole="header" style={ui.title}>{title}</Text>
            </View>
            <Pressable testID="kundali-sheet-close" accessibilityRole="button" accessibilityLabel={label} style={s.close} onPress={close}>
              <Text style={s.arrow}>×</Text>
            </Pressable>
          </View>
          {children}
          {action && onAction && <Pressable testID="kundali-choice-open" accessibilityRole="button" style={s.button} onPress={onAction}>
            <Text style={[ui.label, s.primary]}>{action}</Text>
          </Pressable>}
        </ScrollView>
      </View>
    </View>
  </Modal>;
}

export function ChartPeopleSheet({ people, activeId, caption, onSelect, close, error, switching }: {
  people: readonly PersonProfile[];
  error: string;
  switching: boolean;
  activeId: string;
  caption: (person: PersonProfile, includeDate: boolean) => string;
  onSelect: (id: string) => void;
  close: () => void;
}) {
  const ui = useReadingStyles();
  const title = pick(ui.lang, {
    en: 'Whose chart', hi: 'किसकी कुंडली', gu: 'કોની કુંડળી', kn: 'ಯಾರ ಕುಂಡಲಿ',
    mr: 'कोणाची कुंडली', te: 'ఎవరి జాతకం',
  });
  return <Sheet ui={ui} title={title} close={close}
    icon={<View style={[s.peopleIcon, { backgroundColor: ui.colors.saffronTint }]}>
      <AppIcon name="family" weight="duotone" color={ui.colors.saffronDeep} size={25} />
    </View>}>
    {!!error && <Text accessibilityRole="alert" style={ui.body}>{error}</Text>}
    <View style={s.panel}>
      {people.map((person, i) => {
        const selected = person.id === activeId;
        const label = person.name?.trim() || birthDateText(person.date, ui.lang);
        const detail = caption(person, !!person.name?.trim());
        return <Pressable key={person.id} accessibilityRole="button"
          accessibilityLabel={dynamicLabel(ui.lang, `Choose ${label}`, `Choose ${label}`, 'chartPerson', label)} accessibilityValue={{ text: detail }}
          disabled={switching} accessibilityState={{ selected, disabled: switching }}
          style={({ pressed }) => [s.row, s.person, i > 0 && s.divider,
            (selected || pressed) && { backgroundColor: ui.colors.saffronTint }]}
          onPress={() => selected ? close() : onSelect(person.id)}>
          <View style={s.fill}>
            <Text style={[ui.value, selected && { color: ui.colors.saffronDeep }]}>{label}</Text>
            <Text style={[ui.small, { color: ui.colors.inkMuted }]}>{detail}</Text>
          </View>
          <View style={[s.selection, { borderColor: selected ? ui.colors.saffronDeep : ui.colors.darshanBorder,
            backgroundColor: selected ? ui.colors.saffronDeep : ui.colors.cardSurface }]}>
            {selected && <AppIcon name="check" size={17} color={ui.colors.brandIvory} />}
          </View>
        </Pressable>;
      })}
    </View>
  </Sheet>;
}

export function ReadingReasons({ chart, at, graha, onGraha }: Selected & { onGraha: OpenGraha }) {
  const ui = useReadingStyles();
  const { c, lang, m } = ui;
  const card = useCards({ chart, at }).find(item => item.graha === graha);
  const [terms, setTerms] = useState(false);
  if (!card) return null;
  const close = () => setTerms(false);
  const support = pick(lang, { hi: 'सहारा', en: 'Support', gu: 'સહારો', kn: 'ಬೆಂಬಲ', mr: 'आधार', te: 'తోడ్పాటు' });
  const attention = pick(lang, { hi: 'ध्यान दें', en: 'Needs attention', gu: 'ધ્યાન આપો', kn: 'ಗಮನ ಕೊಡಿ', mr: 'लक्ष द्या', te: 'శ్రద్ధ పెట్టండి' });
  return <View style={s.stack}>
    <View style={[s.panel, s.hero]}><Planet card={card} ui={ui} /></View>
    <Text accessibilityRole="header" style={ui.title}>{pick(lang, { hi: 'राशि से क्या पता चलता है', en: 'What the sign tells us', gu: 'રાશિ શું કહે છે', kn: 'ರಾಶಿ ಏನು ಹೇಳುತ್ತದೆ', mr: 'राशी काय सांगते', te: 'రాశి ఏమి చెబుతుంది' })}</Text>
    <Text style={ui.body}>{regionalStrength(lang, graha, card.rashiIndex, card.strengthHi, card.strengthEn) ?? m(card.strengthHi, card.strengthEn)}</Text>
    <Text style={[ui.micro, s.badge, s.care]}>{c(...kinds[card.kind])}</Text>
    <View style={[s.note, s[card.tone], card.tone === 'mixed' && { backgroundColor: '#F6E5C6' }]}>
      <Text style={[ui.value, { color: s[card.tone].color }]}>{c(card.toneLabelHi, card.toneLabelEn)}</Text>
      <Text style={[ui.body, { color: s[card.tone].color }]}>{m(card.toneLineHi, card.toneLineEn)}</Text>
    </View>
    <Text accessibilityRole="header" style={ui.title}>{pick(lang, { hi: 'बाकी संकेतों का अर्थ', en: 'How it fits together', gu: 'બધા સંકેતોનો અર્થ', kn: 'ಇತರ ಸೂಚನೆಗಳ ಅರ್ಥ', mr: 'इतर संकेतांचा अर्थ', te: 'ఇతర సూచనల అర్థం' })}</Text>
    <View style={[s.panel, s.inset]}>
      {card.reasons.map((r, i) => <View key={r.id} style={i > 0 && s.divider}>
        <Point ui={ui} helps={r.vote === 'supports'} title={r.vote === 'supports' ? support : attention} text={regionalReason(lang, card, r) ?? m(r.textHi, r.textEn)} />
      </View>)}
      {!card.reasons.length && <Text style={[ui.small, s.empty]}>{m('यहाँ और कोई संकेत नहीं गिना गया है।', 'No additional factors are counted here.')}</Text>}
    </View>
    <Text style={ui.small}>{m('राशि बल एक संकेत है। भाव, भावों का स्वामित्व और जहाँ लागू हो सूर्य से निकटता भी देखी जाती है।', 'Sign strength is one factor. The full reading considers the house, houses ruled and closeness to the Sun where applicable.')}</Text>
    <Pressable testID="kundali-reasons-details" accessibilityRole="button" style={s.button} onPress={() => onGraha(graha)}>
      <Text style={[ui.label, s.primary]}>{pick(lang, { hi: 'एक व्यावहारिक कदम देखें', en: 'See a practical step', gu: 'એક વ્યવહારુ પગલું જુઓ', kn: 'ಒಂದು ಪ್ರಾಯೋಗಿಕ ಹೆಜ್ಜೆ ನೋಡಿ', mr: 'एक व्यावहारिक पाऊल पाहा', te: 'ఆచరణలో ఒక అడుగు చూడండి' })}</Text>
    </Pressable>
    <Pressable testID="kundali-terms" accessibilityRole="button" style={s.link} onPress={() => setTerms(true)}>
      <Text style={ui.label}>{pick(lang, { hi: 'इन शब्दों का क्या अर्थ है?', en: 'What do these terms mean?', gu: 'આ શબ્દોનો અર્થ શું છે?', kn: 'ಈ ಪದಗಳ ಅರ್ಥವೇನು?', mr: 'या शब्दांचा अर्थ काय?', te: 'ఈ పదాల అర్థం ఏమిటి?' })}</Text>
    </Pressable>
    <Text style={ui.micro}>{c('निरयण देशान्तर', 'Sidereal longitude')} · {card.position.siderealLongitude.toFixed(6)}°</Text>
    <Text style={ui.label}>{c('आधार', 'Basis')}</Text>
    {card.basis.map((node, i) => <Text key={i} style={ui.small}>{regionalGrahaBasis(lang, node) ?? c(basisLabelHi(node), basisLabelEn(node))}</Text>)}
    {terms && <Sheet ui={ui} close={close} onAction={close}
      title={pick(lang, { hi: 'राशि बल समझें', en: 'Reading sign strength', gu: 'રાશિબળ સમજો', kn: 'ರಾಶಿಬಲ ತಿಳಿಯಿರಿ', mr: 'राशीबळ समजून घ्या', te: 'రాశి బలం తెలుసుకోండి' })}
      action={pick(lang, { hi: 'समझ गए', en: 'Done', gu: 'સમજાયું', kn: 'ಆಯಿತು', mr: 'समजले', te: 'అర్థమైంది' })}>
      <Text style={ui.body}>{m('उच्च राशि में ग्रह का राशि बल सबसे अधिक और नीच में सबसे कम माना जाता है। इससे अकेले किसी जीवन क्षेत्र का पूरा परिणाम तय नहीं होता।', 'Uchcha means the graha occupies its sign of greatest strength. Neecha means the sign of least strength. Neither determines how a whole area of life will unfold.')}</Text>
      <Text style={ui.body}>{m('स्वराशि में ग्रह अपनी ही राशि में होता है। अन्य राशियों में ग्रह और राशि स्वामी का संबंध देखते हैं। राहु और केतु को यहाँ राशि बल का दर्जा नहीं दिया जाता।', 'Own sign means the graha rules this sign. For other signs we consider how the graha relates to the sign’s ruler. Rahu and Ketu have no sign-strength grade here.')}</Text>
      <Text style={ui.body}>{m('कुल संकेत इन बातों को मिलाकर बनता है। कोई स्पष्ट संकेत न हो तो भी मिश्रित दिखता है।', 'The overall label brings these factors together. Mixed can also mean that no clear factor stands out.')}</Text>
    </Sheet>}
  </View>;
}

const practiceIcons = { japam: 'japam', paath: 'granth', daan: 'daan', seva: 'practice' } as const;
type Choice = keyof typeof practiceIcons | 'clothing';
type PracticeProps = Selected & { onEntry: (id: string) => void; onDaan: () => void };

// Each preview loads just the selected reader's own JSON on demand. Loading a
// whole category here would parse every Chalisa on the first Paath tap.
const paathTexts: Record<Exclude<KundaliReportPracticeId, 'vishnu-sahasranama'>, () => {
  verses: readonly { lines: readonly string[] }[];
}> = {
  'surya-ashtakam': () => require('@/data/ashtakam/surya-ashtakam.json'),
  'mahalakshmi-ashtakam': () => require('@/data/ashtakam/mahalakshmi-ashtakam.json'),
  'shani-ashtakam': () => require('@/data/ashtakam/shani-ashtakam.json'),
  'shiv-chalisa': () => require('@/data/shiv-chalisa/shiv-chalisa.json'),
  'hanuman-chalisa': () => require('@/data/hanuman-chalisa/hanuman-chalisa.json'),
  'ganesh-chalisa': () => require('@/data/ganesh-chalisa/ganesh-chalisa.json'),
  'durga-chalisa': () => require('@/data/durga-chalisa/durga-chalisa.json'),
  'ganesha-kavacham': () => require('@/data/kavacham/ganesha-kavacham.json'),
  'navagraha-stotram': () => require('@/data/stuti/navagraha-stotram.json'),
};

function practiceSheet(ui: UI, card: Card, choice: Choice, japa: string, paath: string) {
  const { lang, m } = ui;
  const u = card.upay;
  const verseStyle = {
    ...ui.value, color: ui.colors.iconInk, fontFamily: scriptTitleFont(lang, fontFamilies.devanagariBold),
  };
  const verses = (lines: readonly string[]) => verseLinesByLang(lang === 'en' ? 'hi' : lang, lines, []).join('\n');
  const back = pick(lang, { hi: 'अभ्यास पर लौटें', en: 'Back to practices', gu: 'અભ્યાસ પર પાછા જાઓ', kn: 'ಅಭ್ಯಾಸಗಳಿಗೆ ಹಿಂತಿರುಗಿ', mr: 'सरावाकडे परत जा', te: 'సాధనలకు తిరిగి వెళ్ళండి' });
  switch (choice) {
    case 'japam':
      return {
        body: <>
          <Text style={[ui.label, s.center]}>{japa}</Text>
          <Text style={[verseStyle, s.center]}>{verses([u.mantraHi])}</Text>
          {lang === 'en' && <Text style={[ui.small, s.center]}>{u.mantraEn}</Text>}
        </>,
        help: m('हर बार मंत्र बोलकर गिनती के लिए एक बार छुएँ। १०८ जप से एक माला पूरी होती है।', 'Chant once, then tap the counter. One mala is 108 repetitions.'),
        action: pick(lang, { hi: 'जप शुरू करें', en: 'Start Japam', gu: 'જપ શરૂ કરો', kn: 'ಜಪ ಆರಂಭಿಸಿ', mr: 'जप सुरू करा', te: 'జపం మొదలుపెట్టండి' }),
      };
    case 'paath': {
      const id = u.practiceSourceId;
      const chapters = id === 'vishnu-sahasranama';
      const preview = chapters
        ? (require('@/data/vishnu-sahasranama/chapters-manifest.json') as unknown[]).length + ' ' + ui.c('अध्याय', 'chapters')
        : verses(paathTexts[id]().verses[0].lines);
      return {
        body: <>
          <Text style={[ui.label, s.center]}>{paath}</Text>
          <Text style={[chapters ? ui.value : verseStyle, s.center]}>{preview}</Text>
        </>,
        help: chapters ? m('श्लोक और अर्थ पढ़ने के लिए एक अध्याय चुनें।', 'Choose a chapter to read the verses and their meaning.')
          : m('हर पद का अर्थ जानने के लिए पूरा पाठ खोलें।', 'Open the full text to read each verse with its meaning.'),
        action: chapters
          ? pick(lang, { hi: 'अध्याय चुनें', en: 'Choose a chapter', gu: 'અધ્યાય પસંદ કરો', kn: 'ಅಧ್ಯಾಯ ಆರಿಸಿ', mr: 'अध्याय निवडा', te: 'అధ్యాయాన్ని ఎంచుకోండి' })
          : pick(lang, { hi: `${paath} पढ़ें`, en: `Read ${paath}`, gu: `${paath} વાંચો`, kn: `${paath} ಓದಿ`, mr: `${paath} वाचा`, te: `${paath} చదవండి` }),
      };
    }
    case 'daan':
      return {
        body: <>
          <Text style={[ui.label, s.center]}>{pick(lang, { hi: 'पारम्परिक सुझाव', en: 'Traditional suggestions', gu: 'પરંપરાગત સૂચનો', kn: 'ಪಾರಂಪರಿಕ ಸಲಹೆಗಳು', mr: 'पारंपरिक सूचना', te: 'సాంప్రదాయ సూచనలు' })}</Text>
          <Text style={[ui.value, s.center]}>{m(u.daanHi, u.daanEn)}</Text>
        </>,
        help: m('जो आपके पास है और किसी के काम आ सके, वही चुनें। दान-पुण्य में जानें कि अपनी क्षमता के अनुसार कैसे दें।', 'Choose something you have and someone can use. Daan Punya explains how to give within your means.'),
        action: pick(lang, { hi: 'दान-पुण्य खोलें', en: 'Open Daan Punya', gu: 'દાન પુણ્ય ખોલો', kn: 'ದಾನ ಪುಣ್ಯ ತೆರೆಯಿರಿ', mr: 'दान पुण्य उघडा', te: 'దాన పుణ్యం తెరవండి' }),
      };
    case 'seva':
      return {
        body: <Text style={ui.body}>{m(u.sevaHi, u.sevaEn)}</Text>,
        help: m('अपनी सुविधा से करें। इसे दर्ज करने की ज़रूरत नहीं है।', 'Do what you can in your own time. There’s nothing to record.'),
        action: back,
      };
    case 'clothing':
      return {
        body: <Text style={ui.body}>{m('अपने साफ़ और आरामदायक कपड़े पहनें। चाहें तो अपने परिवार की परम्परा अपनाएँ।', 'Wear clean, comfortable clothes you already own. You can follow your family’s custom.')}</Text>,
        help: m('नए कपड़े या रत्न खरीदने की ज़रूरत नहीं है।', 'You don’t need to buy special clothing or a gemstone.'),
        action: back,
      };
  }
}

export function PracticeChoices({ chart, at, graha, onEntry, onDaan }: PracticeProps) {
  const ui = useReadingStyles();
  const card = useCards({ chart, at }).find(item => item.graha === graha);
  const [choice, setChoice] = useState<Choice | null>(null);
  if (!card) return null;
  const { lang, m, c } = ui;
  const { upay } = card;
  const japa = library.find(entry => entry.id === GRAHA_BEEJ_JAPA_ID[graha] && entry.status === 'active');
  const paath = library.find(entry => entry.id === upay.practiceSourceId && entry.status === 'active');
  const day = c(upay.vaarHi, upay.vaarEn);
  const titles = {
    japam: pick(lang, { hi: 'जप', en: 'Japam', gu: 'જપ', kn: 'ಜಪ', mr: 'जप', te: 'జపం' }),
    paath: pick(lang, { hi: 'पाठ', en: 'Paath', gu: 'પાઠ', kn: 'ಪಠಣ', mr: 'पठण', te: 'పారాయణం' }),
    daan: pick(lang, { hi: 'दान', en: 'Daan', gu: 'દાન', kn: 'ದಾನ', mr: 'दान', te: 'దానం' }),
    seva: pick(lang, { hi: 'सेवा', en: 'Seva', gu: 'સેવા', kn: 'ಸೇವೆ', mr: 'सेवा', te: 'సేవ' }),
    clothing: pick(lang, { hi: 'क्या पहनूँ?', en: 'What should I wear?', gu: 'શું પહેરું?', kn: 'ಏನು ಧರಿಸಲಿ?', mr: 'काय घालावे?', te: 'ఏమి ధరించాలి?' }),
  };
  const mantra = japa ? c(japa.nameHi, japa.nameEn) : '';
  const descriptions = {
    japam: japa && `${mantra} · ${c('१०८ बार', '108')}`,
    paath: paath && c(paath.nameHi, paath.nameEn),
    daan: pick(lang, { hi: 'क्या दें और कैसे दें', en: 'What you can give and how', gu: 'શું આપવું અને કેવી રીતે', kn: 'ಏನು ಮತ್ತು ಹೇಗೆ ಕೊಡಬೇಕು', mr: 'काय आणि कसे द्यावे', te: 'ఏమి, ఎలా ఇవ్వాలి' }),
    seva: pick(lang, { hi: 'सेवा का एक सरल तरीका', en: 'A small act of service', gu: 'સેવાની એક સરળ રીત', kn: 'ಸೇವೆಗೆ ಸರಳ ಮಾರ್ಗ', mr: 'सेवेचा एक सोपा मार्ग', te: 'సేవ చేయడానికి ఒక చిన్న మార్గం' }),
  };
  const close = () => setChoice(null);
  const open = () => {
    close();
    if (choice === 'japam' && japa) onEntry(japa.id);
    if (choice === 'paath' && paath) onEntry(paath.id);
    if (choice === 'daan') onDaan();
  };
  const sheet = choice && practiceSheet(ui, card, choice, mantra, descriptions.paath ?? '');
  return <View style={s.stack}>
    <View style={[s.row, s.vow]}>
      <KundaliArtwork name={graha} size={78} />
      <View style={s.fill}>
        <Text style={ui.label}>{day} · {pick(lang, { hi: 'पारम्परिक दिन', en: 'Traditional day', gu: 'પરંપરાગત દિવસ', kn: 'ಪಾರಂಪರಿಕ ದಿನ', mr: 'पारंपरिक दिवस', te: 'సాంప్రదాయ రోజు' })}</Text>
        <Text style={ui.title}>{c(card.nameHi, card.nameEn)}</Text>
        <Text style={ui.small}>{ui.sign(card.rashiIndex)} · {ui.house(card.house)}</Text>
      </View>
    </View>
    <View>
      <Text style={ui.title} accessibilityRole="header">{pick(lang, { hi: 'एक अभ्यास चुनें', en: 'Choose one practice', gu: 'એક અભ્યાસ પસંદ કરો', kn: 'ಒಂದು ಅಭ್ಯಾಸ ಆರಿಸಿ', mr: 'एक सराव निवडा', te: 'ఒక సాధన ఎంచుకోండి' })}</Text>
      <Text style={ui.small}>{m('जो सहज लगे, वही चुनें। चाहें तो अभी छोड़ दें।', 'Choose what fits your day, or skip for now.')}</Text>
    </View>
    <View style={[s.panel, s.choices]}>
      {(['japam', 'paath', 'daan', 'seva'] as const).map((id, i) => descriptions[id] &&
        <Pressable key={id} testID={`kundali-choice-${id}`} accessibilityRole="button" onPress={() => setChoice(id)} style={[s.row, s.choice, i > 0 && s.divider]}>
          <StoryIcon name={practiceIcons[id]} size={52} />
          <View style={s.fill}>
            <Text style={[ui.value, { color: ui.colors.iconInk }]}>{titles[id]}</Text>
            <Text style={ui.small}>{descriptions[id]}</Text>
          </View>
          <Text style={s.arrow}>›</Text>
        </Pressable>)}
    </View>
    <Pressable testID="kundali-choice-clothing" accessibilityRole="button" style={s.action} onPress={() => setChoice('clothing')}>
      <Text style={ui.label}>{titles.clothing}  ›</Text>
    </Pressable>
    {choice && sheet && <Sheet ui={ui} title={titles[choice]} kicker={`${ui.name(graha)} · ${day}`} close={close} onAction={open}
      icon={choice === 'clothing' ? <KundaliArtwork name={graha} size={52} /> : <StoryIcon name={practiceIcons[choice]} size={52} />}
      action={['seva', 'clothing'].includes(choice) ? sheet.action : `${sheet.action}  →`}>
      <View style={[s.panel, s.preview]}>{sheet.body}</View>
      <Text style={ui.small}>{sheet.help}</Text>
    </Sheet>}
  </View>;
}

const border = '#E6CDA6';
const s = StyleSheet.create({
  stack: { gap: 10 },
  horizontal: { flexDirection: 'row' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  fill: { flex: 1, minWidth: 0 },
  center: { textAlign: 'center' },
  listRow: { paddingVertical: 12, paddingHorizontal: 11, gap: 8 },
  arrow: { color: '#913E06', fontSize: 24 },
  badge: { alignSelf: 'flex-start', borderRadius: 9, paddingVertical: 4, paddingHorizontal: 8, overflow: 'hidden' },
  mixed: { color: '#63422A', backgroundColor: '#EEE4D4' },
  supportive: { color: '#395E44', backgroundColor: '#DFEDDA' },
  care: { color: '#744920', backgroundColor: '#F6E3BF' },
  panel: { borderColor: border, borderWidth: 1, borderRadius: 19, backgroundColor: 'rgba(255,247,227,0.74)', overflow: 'hidden' },
  divider: { borderTopWidth: 1, borderTopColor: border },
  split: { borderLeftWidth: 1, borderLeftColor: border },
  reading: { backgroundColor: '#FFFAEB' },
  topline: { paddingVertical: 12, paddingHorizontal: 15 },
  point: { flexDirection: 'row', alignItems: 'flex-start', gap: 11, paddingVertical: 11 },
  icon: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  inset: { paddingHorizontal: 16, paddingVertical: 4 },
  step: { borderWidth: 1, borderColor: '#EADBB8', borderRadius: 13, padding: 12, marginTop: 3, marginBottom: 12, backgroundColor: '#F4ECD8', gap: 4 },
  foot: { backgroundColor: '#FFF5E2' },
  action: { justifyContent: 'center', alignItems: 'center', minHeight: 48, paddingVertical: 9, paddingHorizontal: 6 },
  segment: { borderColor: border, borderWidth: 1, borderRadius: 14, padding: 4 },
  tab: { minHeight: 44, borderRadius: 10, padding: 4, justifyContent: 'center' },
  link: { minHeight: 44, justifyContent: 'center' },
  button: { borderRadius: 15, backgroundColor: '#913E06', minHeight: 50, padding: 12, justifyContent: 'center' },
  secondary: { backgroundColor: '#F6DFB9' },
  primary: { color: '#FFFFFF', textAlign: 'center' },
  hero: { padding: 16, backgroundColor: '#FFF2D2CC' },
  note: { borderRadius: 16, padding: 15 },
  empty: { paddingVertical: 12 },
  vow: { marginVertical: 10, gap: 13 },
  choices: { marginTop: 6 },
  peopleIcon: { width: 44, height: 44, borderRadius: 22, alignItems: 'center', justifyContent: 'center' },
  person: { paddingHorizontal: 15, paddingVertical: 12, minHeight: 56 },
  selection: { width: 24, height: 24, borderRadius: 12, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  choice: { paddingHorizontal: 15, paddingVertical: 16, gap: 12 },
  overlay: { flex: 1, backgroundColor: 'rgba(46,26,12,0.45)', justifyContent: 'flex-end' },
  sheet: { maxHeight: '88%', backgroundColor: '#FBF0D1', borderTopLeftRadius: 28, borderTopRightRadius: 28 },
  sheetContent: { paddingHorizontal: 20, paddingTop: 10, paddingBottom: 8, gap: 16 },
  handle: { width: 43, height: 4, borderRadius: 4, marginTop: 10, backgroundColor: '#D9C49D', alignSelf: 'center' },
  close: { width: 44, height: 44, borderRadius: 22, borderColor: border, borderWidth: 1, justifyContent: 'center', alignItems: 'center' },
  preview: { paddingHorizontal: 14, paddingVertical: 19, gap: 8, backgroundColor: '#FFF8E7' },
});
