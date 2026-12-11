import React, { useMemo, useState } from 'react';
import { FlatList, ScrollView, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import LanguageToggle from '@/components/LanguageToggle';
import ReaderHeader from '@/components/ReaderHeader';
import { ListingScope } from '@/components/ListingCard';
import { Copy, FilterChip, LinkRow, ListingSearchField, useSanatanText } from '@/components/sanatan/Primitives';
import { getAllPratha, getPrathaForMasa, hasPratha, hasPrathaForMasa, type PrathaAxis } from '@/data/pratha';
import { matchesPratha } from '@/data/pratha/presentation';
import type { PrathaStackParamList } from '@/navigation/types';
import { usePanchangCalendarSystem, usePanchangForSelection } from '@/panchang/usePanchang';
import { useTheme } from '@/theme/ThemeContext';

type Props = NativeStackScreenProps<PrathaStackParamList, 'Pratha'>;
type Tab = 'all' | 'current' | Exclude<PrathaAxis, 'bodh'>;
const AXES: readonly [Exclude<Tab, 'all' | 'current'>, string, string][] = [
  ['masa', 'पर्व', 'Festivals'], ['vaar', 'वार', 'Weekdays'], ['nitya', 'घर-आँगन', 'At home'],
  ['puja-niyam', 'पूजा-नियम', 'Puja customs'], ['prakriti', 'प्रकृति', 'Nature'],
  ['sanskar', 'संस्कार', 'Life stages'], ['tirth', 'तीर्थ', 'Pilgrimage'],
];
const MONTHS = [
  ['चैत्र', 'Chaitra'], ['वैशाख', 'Vaishakh'], ['ज्येष्ठ', 'Jyeshtha'], ['आषाढ़', 'Ashadha'],
  ['श्रावण', 'Shravan'], ['भाद्रपद', 'Bhadrapad'], ['आश्विन', 'Ashwin'], ['कार्तिक', 'Kartik'],
  ['मार्गशीर्ष', 'Margashirsha'], ['पौष', 'Paush'], ['माघ', 'Magh'], ['फाल्गुन', 'Phalgun'], ['अधिक मास', 'Adhik month'],
] as const;

/** The customs hub inside Sanatan Parichay: the shared listing frame over the verified questions (RULEBOOK §35). */
export default function PrathaScreen({ route, navigation }: Props) {
  const { colors, spacing } = useTheme();
  const t = useSanatanText();
  const [calendar] = usePanchangCalendarSystem();
  const [today] = useState(() => new Date());
  const { panchang } = usePanchangForSelection(today, calendar);
  // Sanatan opens the complete reviewed selection year-round; a month card
  // explicitly opens its own month. Never default to an empty seasonal tab.
  const [tab, setTab] = useState<Tab>(route.params?.masa ? 'current' : 'all');
  const [chosen, setChosen] = useState<{ masa: number; isAdhik: boolean } | null>(null);
  const [query, setQuery] = useState('');
  const masa = chosen?.masa ?? route.params?.masa ?? panchang?.lunarMonth.index;
  const adhik = chosen?.isAdhik ?? route.params?.isAdhik ?? panchang?.lunarMonth.isAdhik ?? false;
  const ready = hasPratha();
  const all = useMemo(() => ready ? getAllPratha() : [], [ready]);
  const entries = useMemo(() => {
    if (!ready) return [];
    if (query.trim()) return all.filter(entry => matchesPratha(entry, query));
    if (tab === 'current') return masa && hasPrathaForMasa(masa, adhik) ? getPrathaForMasa(masa, adhik) : [];
    if (tab === 'all') return all;
    return all.filter(entry => tab === 'nitya' ? entry.axis === 'nitya' || entry.axis === 'bodh' : entry.axis === tab);
  }, [ready, all, query, tab, masa, adhik]);
  const availableAxes = AXES.filter(([axis]) => all.some(entry => entry.axis === axis || (axis === 'nitya' && entry.axis === 'bodh')));
  const tabs: readonly (readonly [Tab, string, string])[] = [
    ['all', 'सभी प्रश्न', 'All questions'],
    ...(masa && hasPrathaForMasa(masa, adhik) ? [['current', 'इस मास', 'This month'] as const] : []),
    // An identical festival-only filter adds no value to this initial selection.
    ...(availableAxes.length > 1 ? availableAxes : []),
  ];
  const chips = (children: React.ReactNode) => <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled"
    style={{ flexGrow: 0, marginHorizontal: -spacing.readingGutter }}
    contentContainerStyle={{ flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: spacing.readingGutter }}>{children}</ScrollView>;
  const header = <View style={{ gap: spacing.md }}>
    <ListingScope testID="pratha-scope">
      {t([`${all.length} प्रश्न · परम्परा के पीछे की कथा और भाव`, `${all.length} questions · the story and meaning behind a custom`])}
    </ListingScope>
    {ready && <>
      <ListingSearchField testID="pratha-search" accessibilityLabel={t(['प्रथा खोजें', 'Search customs'])}
        placeholder={t(['दीपदान, तुलसी…', 'Deepdaan, Tulasi…'])} value={query} onChangeText={setQuery} />
      {chips(tabs.map(([id, hi, en]) => <FilterChip key={id} testID={`pratha-filter-${id}`} label={t([hi, en])} selected={tab === id} onPress={() => setTab(id)} />))}
      {tab === 'current' && !query.trim() && chips(MONTHS.map(([hi, en], i) => {
        const isAdhik = i === 12;
        const month = isAdhik ? panchang?.lunarMonth.index : i + 1;
        return month && hasPrathaForMasa(month, isAdhik) ? <FilterChip key={i} testID={`pratha-filter-masa-${i + 1}`}
          label={t([hi, en])} selected={isAdhik ? adhik : !adhik && masa === month}
          onPress={() => setChosen({ masa: month, isAdhik })} /> : null;
      }))}
    </>}
  </View>;
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.parchment }} edges={['top', 'left', 'right']} testID="pratha-hub">
    <ReaderHeader title={t(['ऐसा क्यों?', 'Why do we do this?'])} onBack={() => navigation.goBack()} variant="index" />
    <View style={{ paddingBottom: spacing.md }}><LanguageToggle /></View>
    <FlatList testID="pratha-index" data={entries} keyExtractor={entry => entry.id} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}
      contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, paddingBottom: 40, gap: spacing.md }}
      ListHeaderComponent={header} initialNumToRender={6} windowSize={5}
      ListEmptyComponent={<Copy testID="pratha-empty">{t(query.trim()
        ? ['इस प्रश्न का परिचय अभी उपलब्ध नहीं है।', 'No introduction matches this question yet.']
        : ['इस वर्ग के परिचय अभी उपलब्ध नहीं हैं।', 'Introductions in this category are not available yet.'])}</Copy>}
      renderItem={({ item }) => <LinkRow testID={`pratha-question-${item.id}`} label={t([item.questionHi, item.questionEn])}
        description={t([item.practiceHi, item.practiceEn])} onPress={() => navigation.navigate('PrathaReader', { prathaId: item.id })} />} />
  </SafeAreaView>;
}
