import RoutineStorageBoundary from '@/components/RoutineStorageBoundary';
import { confirmRoutineRemoval } from '@/components/confirmRoutineRemoval';
import { findPractice, itemRunsOn, type RoutineItem } from '@/data/routine/types';
import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang, pick } from '@/utils/localize';
import { pillTextStyle, scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import { MAX_ROUTINE_ROUNDS, useRoutines } from '@/contexts/RoutineContext';
import { SafeAreaView } from 'react-native-safe-area-context';
import { library, type ContentCategory, type LibraryEntry } from '@/data/texts';
import { categories } from '@/data/categories';
import { deityForWeekday, WEEKDAY_LABELS, weekdayShort } from '@/data/routine/vaar';
import { filterAddable } from '@/data/routine/addableSearch';
import { RoutineShell, RoutineButton } from '@/components/RoutineShell';
import TextField from '@/components/TextField';
import DeityIcon from '@/components/DeityIcon';
import CategoryIcon from '@/components/CategoryIcon';
import { deityIconKey } from '@/data/deities';
import type { HomeStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<HomeStackParamList, 'RoutineAddItems'>;

// Theerth (pilgrimage) entries open a map + per-temple detail, not a verse
// reader — they can't be practised as a daily-routine item, so they're excluded
// from the "Add Content" list (no Add button for theerth).
const addable: LibraryEntry[] = library.filter(
  (e) => e.status === 'active' && !e.hidden && e.category !== 'theerth',
);

// Filter chips in Home launcher rank, only for categories that have addable entries.
const chipCategories = categories.filter((c) => addable.some((e) => e.category === c.id));
const CHIP_FONT_CAP = 1.25;

export default function RoutineAddItemsScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const { listStatus, routines, togglePractice, setItemRounds } = useRoutines();

  const routine = routines.find((r) => r.id === route.params.routineId);
  const isWeekday = routine?.mode === 'weekday';
  const [day, setDay] = useState<number>(new Date().getDay());
  const [query, setQuery] = useState('');
  const matching = useMemo(
    () => filterAddable(addable, query, (e) => contentByLang(lang, e.nameHi, e.nameEn)),
    [query, lang],
  );
  const [category, setCategory] = useState<ContentCategory | 'all'>('all');
  const shown = category === 'all' ? matching : matching.filter((e) => e.category === category);
  const suggestedDeity = deityForWeekday(day);
  const isFocused = useIsFocused();

  // If the routine vanishes (e.g. deleted from RoutineDetail while this screen is
  // still mounted underneath in the stack), pop back — but only while focused and
  // from an effect. Deleting a routine updates context and re-renders every
  // mounted routine screen; a render-time goBack() here fired "Cannot update a
  // component during render" and popped an extra screen, stranding the user on the
  // empty Today screen. The focus + effect guard makes delete a single clean pop.
  useEffect(() => {
    if (isFocused && listStatus === 'ready' && !routine) {
      navigation.goBack();
    }
  }, [isFocused, listStatus, routine, navigation]);

  if (!routine) {
    return <RoutineShell titleHi="साधना" titleEn="Routine" onBack={() => navigation.goBack()}>
      <RoutineStorageBoundary>{null}</RoutineStorageBoundary>
    </RoutineShell>;
  }

  const practiceFor = (entry: LibraryEntry): Omit<RoutineItem, 'id'> => ({
    sourceId: entry.id,
    ...(entry.category === 'japam' ? { kind: 'japam', targetRounds: 1 } : { kind: 'section' }),
  });

  // Suggested (deity-of-day) first when building a weekday routine.
  const ordered = isWeekday
    ? [...shown].sort((a, b) => {
        const as = a.deities.includes(suggestedDeity) ? 0 : 1;
        const bs = b.deities.includes(suggestedDeity) ? 0 : 1;
        return as - bs;
      })
    : shown;

  const addedCount = routine.items.filter((i) => itemRunsOn(routine, i, day)).length;

  const chipOptions: { id: ContentCategory | 'all'; label: string; a11y: string }[] = [
    { id: 'all', label: contentByLang(lang, 'सभी', 'All'), a11y: 'all' },
    ...chipCategories.map((c) => ({
      id: c.id,
      label: contentByLang(lang, c.nameHi, c.shortNameEn ?? c.nameEn),
      a11y: c.nameEn,
    })),
  ];

  return (
    <RoutineShell
      titleHi="सामग्री जोड़ें"
      titleEn="Add Content"
      onBack={() => navigation.goBack()}
    >
      <RoutineStorageBoundary>
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.xxl, paddingTop: 8, paddingBottom: 24 }}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
      >
        {isWeekday && (
          <View style={{ marginBottom: spacing.md }}>
            <Text style={{ ...pillTextStyle(lang, typography.sectionLabel), color: colors.inkMuted, marginBottom: 8 }}>
              {pick(lang, { hi: 'किस दिन के लिए', en: 'For which day', gu: 'કયા દિવસ માટે', kn: 'ಯಾವ ದಿನಕ್ಕಾಗಿ', mr: 'कोणत्या दिवसासाठी', te: 'ఏ రోజు కోసం' })}
            </Text>
            <View style={styles.dayStrip}>
              {WEEKDAY_LABELS.map((w, i) => (
                <Pressable
                  key={w.short}
                  accessibilityRole="button"
                  accessibilityState={{ selected: i === day }}
                  accessibilityLabel={w[lang]}
                  onPress={() => setDay(i)}
                  style={{
                    flex: 1,
                    minHeight: 44,
                    justifyContent: 'center',
                    borderRadius: radii.sm,
                    borderWidth: i === day ? 1.5 : 1,
                    borderColor: i === day ? colors.saffron : colors.divider,
                    backgroundColor: i === day ? colors.parchmentHighlight : colors.parchmentSoft,
                    alignItems: 'center',
                  }}
                >
                  <Text
                    numberOfLines={1}
                    maxFontSizeMultiplier={CHIP_FONT_CAP}
                    style={{ fontFamily: scriptTitleFont(lang, typography.cardLatin.fontFamily), fontSize: 12, color: i === day ? colors.saffronDeep : colors.inkMuted }}
                  >
                    {weekdayShort(i, lang)}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        )}

        <TextField
          value={query}
          onChangeText={setQuery}
          placeholder={pick(lang, { hi: 'पाठ या मंत्र खोजें…', en: 'Search texts or mantras…', gu: 'પાઠ કે મંત્ર શોધો…', kn: 'ಪಠ್ಯ ಅಥವಾ ಮಂತ್ರ ಹುಡುಕಿ…', mr: 'पाठ किंवा मंत्र शोधा…', te: 'పాఠం లేదా మంత్రం వెతకండి…' })}
          accessibilityLabel={pick(lang, { hi: 'सामग्री खोजें', en: 'Search content', gu: 'સામગ્રી શોધો', kn: 'ವಿಷಯ ಹುಡುಕಿ', mr: 'सामग्री शोधा', te: 'విషయం వెతకండి' })}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          clearButtonMode="while-editing"
          style={styles.search}
        />
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          style={styles.chipWrap}
          contentContainerStyle={styles.chipRow}
          keyboardShouldPersistTaps="handled"
          accessibilityLabel="Category filter"
        >
          {chipOptions.map((option) => {
            const selected = option.id === category;
            const count = option.id === 'all'
              ? matching.length
              : matching.filter((e) => e.category === option.id).length;
            return (
              <Pressable
                key={option.id}
                onPress={() => setCategory(option.id)}
                accessibilityRole="button"
                accessibilityState={{ selected }}
                accessibilityLabel={`Category: ${option.a11y}`}
                style={({ pressed }) => [
                  styles.chip,
                  {
                    borderColor: selected ? colors.saffronDeep : colors.divider,
                    backgroundColor: selected ? colors.saffronTint : colors.parchmentSoft,
                    borderRadius: radii.pill,
                  },
                  pressed && { opacity: 0.7 },
                ]}
              >
                <Text
                  numberOfLines={1}
                  maxFontSizeMultiplier={CHIP_FONT_CAP}
                  style={{
                    color: selected ? colors.saffronDeep : colors.inkSoft,
                    fontFamily: scriptTitleFont(lang, typography.cardHindi.fontFamily),
                    fontSize: 14,
                  }}
                >
                  {option.label}
                  <Text style={{ color: colors.inkMuted, fontSize: 12 }}>{`  ${count}`}</Text>
                </Text>
              </Pressable>
            );
          })}
        </ScrollView>

        {ordered.map((entry) => {
          const unit = practiceFor(entry);
          const item = findPractice(routine, unit);
          const added = !!item && itemRunsOn(routine, item, day);
          const suggested = isWeekday && entry.deities.includes(suggestedDeity);
          const rounds = item?.kind === 'japam' ? item.targetRounds ?? 1 : 1;
          const name = contentByLang(lang, entry.nameHi, entry.nameEn);
          const roundStep = (delta: -1 | 1, glyph: string, label: string) => (
            <Pressable
              onPress={() => item && setItemRounds(routine.id, item.id, rounds + delta)}
              disabled={delta < 0 ? rounds <= 1 : rounds >= MAX_ROUTINE_ROUNDS}
              accessibilityRole="button"
              accessibilityLabel={`${label} ${name}`}
              testID={`routine-rounds-${delta < 0 ? 'minus' : 'plus'}-${entry.id}`}
              hitSlop={{ top: 8, bottom: 8, left: 4, right: 4 }}
              style={({ pressed }) => [
                styles.roundBtn,
                { borderColor: colors.cardActiveBorder, backgroundColor: colors.parchmentSoft },
                (delta < 0 ? rounds <= 1 : rounds >= MAX_ROUTINE_ROUNDS) && { opacity: 0.35 },
                pressed && { opacity: 0.6 },
              ]}
            >
              <Text style={{ color: colors.saffronDeep, fontSize: 18, lineHeight: 20 }}>{glyph}</Text>
            </Pressable>
          );
          return (
            <View key={entry.id} style={[styles.row, { borderBottomColor: colors.divider }]}>
              <View style={[styles.thumb, { backgroundColor: colors.saffronTint, borderRadius: radii.sm }]}>
                {/* Same art as the entry's library card: first deity, else its category. */}
                {entry.deities[0]
                  ? <DeityIcon iconKey={deityIconKey(entry.deities[0])} size={28} />
                  : <CategoryIcon iconKey={entry.category} size={30} />}
              </View>
              <View style={styles.info}>
                <View style={styles.nameRow}>
                  <Text style={{ fontFamily: typography.cardHindi.fontFamily, fontSize: 14, color: colors.ink, flexShrink: 1 }}>
                    {contentByLang(lang, entry.nameHi, entry.nameEn)}
                  </Text>
                  {suggested && (
                    <View style={{ backgroundColor: colors.goldTint, borderRadius: radii.pill, paddingHorizontal: 6, paddingVertical: 1 }}>
                      <Text style={{ ...pillTextStyle(lang, typography.versePill), color: colors.saffronDeep }}>
                        {pick(lang, { hi: 'सुझाव', en: 'SUGGESTED', gu: 'સૂચન', kn: 'ಸೂಚನೆ', mr: 'सूचना', te: 'సూచన' })}
                      </Text>
                    </View>
                  )}
                </View>
                <Text style={{ fontFamily: typography.cardLatin.fontFamily, fontSize: 11, color: colors.inkMuted, marginTop: 1 }}>
                  {entry.category === 'japam'
                    ? pick(lang, { hi: `${rounds} माला · ${rounds * 108}`, en: `${rounds} mala · ${rounds * 108}`, gu: `${rounds} માળા · ${rounds * 108}`, kn: `${rounds} ಮಾಲಾ · ${rounds * 108}`, mr: `${rounds} माळ · ${rounds * 108}`, te: `${rounds} మాల · ${rounds * 108}` })
                    : pick(lang, { hi: 'पूरा पाठ', en: 'Whole text', gu: 'આખો પાઠ', kn: 'ಸಂಪೂರ್ಣ ಪಠ್ಯ', mr: 'संपूर्ण पाठ', te: 'పూర్తి పాఠం' })}
                </Text>
              </View>
              {added && item?.kind === 'japam' ? (
                <View style={styles.rounds} accessibilityLabel={`${rounds}`}>
                  {roundStep(-1, '−', pick(lang, { hi: 'एक माला कम', en: 'One mala fewer for', gu: 'એક માળા ઓછી', kn: 'ಒಂದು ಮಾಲಾ ಕಡಿಮೆ', mr: 'एक माळ कमी', te: 'ఒక మాల తక్కువ' }))}
                  <Text testID={`routine-rounds-${entry.id}`} style={{ minWidth: 22, textAlign: 'center', fontFamily: typography.cardLatin.fontFamily, fontSize: 15, color: colors.ink }}>
                    {rounds}
                  </Text>
                  {roundStep(1, '＋', pick(lang, { hi: 'एक माला अधिक', en: 'One mala more for', gu: 'એક માળા વધુ', kn: 'ಒಂದು ಮಾಲಾ ಹೆಚ್ಚು', mr: 'एक माळ अधिक', te: 'ఒక మాల ఎక్కువ' }))}
                </View>
              ) : null}
              <Pressable
                accessibilityState={{ selected: added }}
                onPress={() => confirmRoutineRemoval(lang, togglePractice(routine.id, unit, day))}
                hitSlop={10}
                accessibilityRole="button"
                accessibilityLabel={`${added ? pick(lang, { hi: 'हटाएँ', en: 'Remove', gu: 'દૂર કરો', kn: 'ತೆಗೆದುಹಾಕಿ', mr: 'काढा', te: 'తొలగించండి' }) : pick(lang, { hi: 'जोड़ें', en: 'Add', gu: 'ઉમેરો', kn: 'ಸೇರಿಸಿ', mr: 'जोडा', te: 'జోడించండి' })} ${contentByLang(lang, entry.nameHi, entry.nameEn)}`}
              >
                <Text style={{ color: added ? colors.gold : colors.saffron, fontSize: 22 }}>{added ? '✓' : '＋'}</Text>
              </Pressable>
            </View>
          );
        })}
        {ordered.length === 0 && (
          <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 13, lineHeight: 20, color: colors.inkMuted, marginVertical: 24, textAlign: 'center' }}>
            {pick(lang, { hi: 'कोई सामग्री नहीं मिली।', en: 'Nothing matches.', gu: 'કોઈ સામગ્રી મળી નથી.', kn: 'ಯಾವುದೇ ವಿಷಯ ಸಿಗಲಿಲ್ಲ.', mr: 'काहीही सापडले नाही.', te: 'ఏమీ దొరకలేదు.' })}
          </Text>
        )}

        <Text
          style={{
            fontFamily: typography.cardLatin.fontFamily,
            fontSize: 11,
            color: colors.inkMuted,
            marginTop: spacing.md,
            lineHeight: 16,
          }}
        >
          {pick(lang, {
            hi: 'पूरे पाठ या जप जोड़ें। अध्याय-स्तर पर चयन शीघ्र आ रहा है।',
            en: 'Add whole texts or japa. Chapter-level selection is coming soon.',
            gu: 'આખા પાઠ કે જપ ઉમેરો. અધ્યાય-સ્તરની પસંદગી ટૂંક સમયમાં આવી રહી છે.',
            kn: 'ಸಂಪೂರ್ಣ ಪಠ್ಯ ಅಥವಾ ಜಪ ಸೇರಿಸಿ. ಅಧ್ಯಾಯ-ಮಟ್ಟದ ಆಯ್ಕೆ ಶೀಘ್ರದಲ್ಲೇ ಬರಲಿದೆ.',
            mr: 'संपूर्ण पाठ किंवा जप जोडा. अध्याय-स्तरावरील निवड लवकरच येत आहे.',
            te: 'పూర్తి పాఠాలు లేదా జపం జోడించండి. అధ్యాయ-స్థాయి ఎంపిక త్వరలో వస్తుంది.',
          })}
        </Text>
      </ScrollView>
      {/* Pinned: Done stays in view however long the library list is (W16), with the
          number of items this routine has — for the chosen day in a weekday routine. */}
      <SafeAreaView
        edges={['bottom']}
        testID="routine-add-footer"
        style={[styles.footer, {
          paddingHorizontal: spacing.xxl,
          backgroundColor: colors.parchmentHighlight, borderTopColor: colors.divider,
        }]}
      >
        <RoutineButton
          testID="routine-add-done"
          label={`${pick(lang, { hi: 'पूर्ण', en: 'Done', gu: 'પૂર્ણ', kn: 'ಮುಗಿದಿದೆ', mr: 'झाले', te: 'పూర్తయింది' })} · ${addedCount}`}
          accessibilityLabel={pick(lang, {
            hi: `पूर्ण, ${addedCount} जोड़े गए`, en: `Done, ${addedCount} added`, gu: `પૂર્ણ, ${addedCount} ઉમેર્યા`,
            kn: `ಮುಗಿದಿದೆ, ${addedCount} ಸೇರಿಸಲಾಗಿದೆ`, mr: `झाले, ${addedCount} जोडले`, te: `పూర్తయింది, ${addedCount} జోడించబడ్డాయి`,
          })}
          onPress={() => navigation.navigate('RoutineToday')}
        />
      </SafeAreaView>
      </RoutineStorageBoundary>
    </RoutineShell>
  );
}

const styles = StyleSheet.create({
  dayStrip: { flexDirection: 'row', gap: 6 },
  search: { marginBottom: 8 },
  chipWrap: { marginBottom: 4, flexGrow: 0 },
  chipRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  chip: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, borderWidth: 1 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 11, borderBottomWidth: 1 },
  thumb: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
  info: { flex: 1, minWidth: 0 },
  rounds: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // 30pt visual, 46pt tall target with hitSlop (design.md §12).
  roundBtn: { width: 36, height: 30, borderRadius: 15, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  footer: { borderTopWidth: 1, paddingBottom: 12 },
  nameRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
});
