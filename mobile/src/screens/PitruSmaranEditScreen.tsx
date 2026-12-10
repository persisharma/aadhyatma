import React, { useEffect, useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';

import ReaderHeader from '@/components/ReaderHeader';
import CalendarDatePicker from '@/components/CalendarDatePicker';
import TextField from '@/components/TextField';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { usePitruSmaran } from '@/contexts/PitruSmaranContext';
import { useNotificationPreferences } from '@/contexts/NotificationPreferencesContext';
import {
  deriveTithiRuleFromDate,
  isValidTithiRule,
  SMARAN_RELATIONS,
  tithiName,
  tithiRuleLabel,
  type SmaranEntry,
  type SmaranRelation,
  type TithiRule,
} from '@/panchang/pitruSmaran';
import { useSmaranRulePreview } from '@/panchang/useSmaranRulePreview';
import { fullDate } from '@/panchang/pitruSmaranDisplay';
import { usePanchangCalendarSystem } from '@/panchang/usePanchang';
import { LUNAR_MONTH_NAMES_EN, LUNAR_MONTH_NAMES_HI, PAKSHA_NAMES_EN, PAKSHA_NAMES_HI } from '@/panchang/names';
import { useTheme } from '@/theme/ThemeContext';
import KeyboardAwareScrollView from '@/components/KeyboardAwareScrollView';
import { useDiscardGuard } from '@/screens/_useDiscardGuard';
import { fontFamilies } from '@/theme/typography';
import { contentByLang } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import { transliterateDevanagari } from '@/utils/transliterate';
import type { Paksha } from '@/panchang/types';
import type { MoreStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'PitruSmaranEdit'>;

type EntryMode = 'tithi' | 'date';

// The shared calendar emits a strict civil date; this parser remains defensive
// about impossible dates and anything outside 1800..today.
function parseCivilDate(text: string): Date | null {
  const match = /^(\d{1,2})[/\-.](\d{1,2})[/\-.](\d{4})$/.exec(text.trim());
  if (!match) return null;
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  if (year < 1800 || month < 1 || month > 12 || day < 1 || day > 31) return null;
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return null;
  if (date.getTime() > Date.now()) return null;
  return date;
}

function civilDateTextFromKey(key: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  return match ? `${match[3]}/${match[2]}/${match[1]}` : '';
}

function dateKey(date: Date): string {
  return [
    String(date.getFullYear()).padStart(4, '0'),
    String(date.getMonth() + 1).padStart(2, '0'),
    String(date.getDate()).padStart(2, '0'),
  ].join('-');
}

function localizedHi(text: string, lang: Lang): string {
  return lang === 'hi' || lang === 'mr' || lang === 'en' ? text : transliterateDevanagari(text, lang);
}

/**
 * स्मरण जोड़ें / सम्पादन (PRD-17) — two ways in, one confirmation:
 *  • "तिथि ज्ञात है" — month/paksha/tithi pickers built from the engine's own
 *    name enumerations (names.ts), plus the सर्वपितृ अमावस्या unknown-tithi option.
 *  • "केवल तारीख़ ज्ञात है" — Gregorian date in, computed tithi shown back IN WORDS
 *    in a confirmation card the user must accept. A silent conversion is never
 *    persisted; "तिथि स्वयं चुनें" switches to the manual pickers pre-filled.
 */
export default function PitruSmaranEditScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const { getEntry, addEntry, updateEntry } = usePitruSmaran();
  const { permissionStatus, requestPermission } = useNotificationPreferences();

  const editingId = route.params?.entryId;
  const existing = editingId ? getEntry(editingId) : null;

  const [relation, setRelation] = useState<SmaranRelation>(existing?.relation ?? 'pitaji');
  const [name, setName] = useState(existing?.name ?? '');
  const [mode, setMode] = useState<EntryMode>('tithi');
  const [unknownTithi, setUnknownTithi] = useState(existing?.tithiRule === 'sarvapitri');
  const existingRule = existing && existing.tithiRule !== 'sarvapitri' ? existing.tithiRule : null;
  const [lunarMonth, setLunarMonth] = useState<number | null>(existingRule?.lunarMonth ?? null);
  const [paksha, setPaksha] = useState<Paksha>(existingRule?.paksha ?? 'shukla');
  const [tithi, setTithi] = useState<number | null>(existingRule?.tithi ?? null);
  const [dateText, setDateText] = useState('');
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [isSaving, setIsSaving] = useState(false);
  // The confirmed conversion: rule + the exact date it was derived from. Cleared
  // the moment the selected date changes, so a stale tithi can never be saved.
  const [derived, setDerived] = useState<{ rule: TithiRule; forMs: number } | null>(null);

  const parsedDate = useMemo(() => parseCivilDate(dateText), [dateText]);

  // Unsaved-changes guard: what the form opened with, against what it holds now.
  const [opened] = useState({ relation, name, unknownTithi, lunarMonth, paksha, tithi });
  const dirty =
    relation !== opened.relation || name !== opened.name || unknownTithi !== opened.unknownTithi ||
    lunarMonth !== opened.lunarMonth || paksha !== opened.paksha || tithi !== opened.tithi || dateText !== '';
  const { allowLeave, discardDialog } = useDiscardGuard(navigation, dirty);

  // Deriving the tithi is an astronomy solve — run it off the render path.
  useEffect(() => {
    if (mode !== 'date' || !parsedDate) {
      setDerived(null);
      return undefined;
    }
    let cancelled = false;
    const forMs = parsedDate.getTime();
    const handle = setTimeout(() => {
      try {
        const rule = deriveTithiRuleFromDate(new Date(forMs));
        if (!cancelled) setDerived({ rule, forMs });
      } catch {
        if (!cancelled) setDerived(null);
      }
    }, 0);
    return () => {
      cancelled = true;
      clearTimeout(handle);
    };
  }, [mode, parsedDate]);

  const manualRule: TithiRule | null =
    lunarMonth !== null && tithi !== null ? { lunarMonth, paksha, tithi } : null;

  // W24 — the date this rule will actually be observed on, shown before Save.
  // Solved off the render path by the existing bounded scan; see the hook.
  const previewRule: SmaranEntry['tithiRule'] | null =
    mode === 'tithi'
      ? unknownTithi
        ? 'sarvapitri'
        : manualRule
      : derived !== null && parsedDate !== null && derived.forMs === parsedDate.getTime()
        ? derived.rule
        : null;
  const preview = useSmaranRulePreview(previewRule);
  const [calendarSystem] = usePanchangCalendarSystem();

  const canSave =
    mode === 'tithi'
      ? unknownTithi || (manualRule !== null && isValidTithiRule(manualRule))
      : derived !== null && parsedDate !== null && derived.forMs === parsedDate.getTime();

  const save = async () => {
    if (!canSave || isSaving) return;
    setIsSaving(true);
    const tithiRule: SmaranEntry['tithiRule'] =
      mode === 'tithi'
        ? unknownTithi
          ? 'sarvapitri'
          : (manualRule as TithiRule)
        : (derived as { rule: TithiRule; forMs: number }).rule;
    const derivedFromDateMs = mode === 'date' ? derived?.forMs : undefined;
    const trimmed = name.trim();
    try {
      if (existing) {
        updateEntry(existing.id, {
          relation,
          name: trimmed.length > 0 ? trimmed : undefined,
          tithiRule,
          derivedFromDateMs,
        });
      } else {
        // New remembrances default ON, but never claim an undeliverable switch:
        // request the shared OS grant when needed and persist true only when the
        // device can actually schedule the day-before/day-of pair.
        const reminderPermission = permissionStatus === 'granted'
          ? 'granted'
          : await requestPermission().catch(() => 'denied' as const);
        addEntry({
          id: `smaran-${Date.now()}`,
          relation,
          name: trimmed.length > 0 ? trimmed : undefined,
          tithiRule,
          derivedFromDateMs,
          reminderEnabled: reminderPermission === 'granted',
          createdAtMs: Date.now(),
        });
      }
    } finally {
      setIsSaving(false);
    }
    allowLeave();
    navigation.goBack();
  };

  const chooseTithiMyself = () => {
    if (derived) {
      setLunarMonth(derived.rule.lunarMonth);
      setPaksha(derived.rule.paksha);
      setTithi(derived.rule.tithi);
    }
    setUnknownTithi(false);
    setMode('tithi');
  };

  const labelFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);
  const monthNames = lang === 'en' ? LUNAR_MONTH_NAMES_EN : LUNAR_MONTH_NAMES_HI;

  const chip = (selected: boolean) => [
    styles.chip,
    {
      borderRadius: radii.pill,
      backgroundColor: selected ? colors.saffronTint : colors.parchmentSoft,
      borderColor: selected ? colors.saffron : colors.divider,
    },
  ];
  const chipText = (selected: boolean) => ({
    fontFamily: bodyFont,
    fontSize: 13,
    color: selected ? colors.saffronDeep : colors.inkSoft,
  });

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.parchmentHighlight, colors.parchmentGradientEnd]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <ReaderHeader
          variant="index"
          title={existing
            ? contentByLang(lang, 'स्मरण सम्पादन', 'Edit Smaran')
            : contentByLang(lang, 'स्मरण जोड़ें', 'Add Smaran')}
          onBack={() => navigation.goBack()}
        />
        <KeyboardAwareScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: spacing.xxl }]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {/* सम्बन्ध */}
          <Text style={[styles.fieldLabel, { color: colors.inkMuted }]}>
            {contentByLang(lang, 'सम्बन्ध', 'RELATION')}
          </Text>
          <View style={styles.chipWrap}>
            {SMARAN_RELATIONS.map((r) => {
              const selected = relation === r.id;
              return (
                <Pressable
                  key={r.id}
                  onPress={() => setRelation(r.id)}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Relation ${r.labelEn}`}
                  style={({ pressed }) => [...chip(selected), pressed && { opacity: 0.7 }]}
                >
                  <Text style={chipText(selected)}>
                    {lang === 'en' ? r.labelEn : localizedHi(r.labelHi, lang)}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {/* नाम (वैकल्पिक) */}
          <Text style={[styles.fieldLabel, { color: colors.inkMuted, marginTop: 14 }]}>
            {contentByLang(lang, 'नाम (वैकल्पिक)', 'NAME (OPTIONAL)')}
          </Text>
          <TextField
            variant="form"
            value={name}
            onChangeText={setName}
            maxLength={60}
            placeholder={contentByLang(lang, 'केवल आपके लिए — कहीं और नहीं दिखेगा', 'Only for you — shown nowhere else')}
            accessibilityLabel="Name, optional"
          />

          {/* Mode toggle */}
          <View
            accessibilityRole="radiogroup"
            style={[
              styles.modeSeg,
              {
                backgroundColor: colors.parchmentSoft,
                borderColor: colors.gold,
                borderRadius: radii.md,
              },
            ]}
          >
            {(
              [
                ['tithi', contentByLang(lang, 'तिथि ज्ञात है', 'Tithi known')],
                ['date', contentByLang(lang, 'केवल तारीख़ ज्ञात है', 'Only date known')],
              ] as const
            ).map(([value, label]) => {
              const active = mode === value;
              return (
                <Pressable
                  key={value}
                  onPress={() => setMode(value)}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: active }}
                  accessibilityLabel={value === 'tithi' ? 'Tithi known' : 'Only date known'}
                  style={({ pressed }) => [
                    styles.seg,
                    {
                      borderColor: active ? colors.gold : 'transparent',
                      borderRadius: radii.sm,
                      backgroundColor: active ? colors.saffronTint : 'transparent',
                    },
                    pressed && { opacity: 0.7 },
                  ]}
                >
                  <Text
                    style={{
                      fontFamily: active ? labelFont : bodyFont,
                      fontSize: 13,
                      color: active ? colors.saffronDeep : colors.inkSoft,
                    }}
                  >
                    {label}
                  </Text>
                </Pressable>
              );
            })}
          </View>

          {mode === 'tithi' ? (
            <>
              {/* सर्वपितृ अमावस्या fallback for unknown tithis */}
              <Pressable
                onPress={() => setUnknownTithi((v) => !v)}
                accessibilityRole="button"
                accessibilityState={{ selected: unknownTithi }}
                accessibilityLabel="Tithi unknown, save on Sarvapitri Amavasya"
                style={({ pressed }) => [
                  styles.unknownRow,
                  {
                    borderColor: unknownTithi ? colors.gold : colors.divider,
                    backgroundColor: unknownTithi ? colors.goldTint : colors.parchmentSoft,
                    borderRadius: radii.md,
                  },
                  pressed && { opacity: 0.8 },
                ]}
              >
                <Text style={{ fontFamily: bodyFont, fontSize: 13, color: colors.inkSoft, flex: 1 }}>
                  {contentByLang(lang, 'तिथि अज्ञात — सर्वपितृ अमावस्या पर स्मरण', 'Tithi unknown — remember on Sarvapitri Amavasya')}
                </Text>
                <Text style={{ fontSize: 15, color: unknownTithi ? colors.saffronDeep : colors.inkMuted }}>
                  {unknownTithi ? '✓' : '○'}
                </Text>
              </Pressable>

              {!unknownTithi && (
                <>
                  <Text style={[styles.fieldLabel, { color: colors.inkMuted, marginTop: 12 }]}>
                    {contentByLang(lang, 'मास', 'LUNAR MONTH')}
                  </Text>
                  {/* W24 — the rule is stored and solved in the purnimant month
                      convention (pitruSmaran.ts); say so where the month is chosen. */}
                  <Text testID="smaran-convention-note" style={[styles.conventionNote, { fontFamily: bodyFont, color: colors.inkMuted }]}>
                    {contentByLang(
                      lang,
                      'मास पूर्णिमान्त गणना में चुनें (उज्जैन · पूर्णिमान्त)। अमान्त गणना में कृष्ण पक्ष के मास का नाम भिन्न होता है — पूर्णिमान्त का आश्विन कृष्ण पक्ष अमान्त में भाद्रपद कृष्ण पक्ष है; शुक्ल पक्ष का मास दोनों में एक ही है। सहेजने से पहले नीचे अगली तारीख़ मिला लें।',
                      'Choose the month in the purnimant reckoning (Ujjain · purnimant). In the amanta reckoning a Krishna-paksha month carries a different name — purnimant Ashwin Krishna paksha is amanta Bhadrapada Krishna paksha; a Shukla-paksha month is the same in both. Check the next date below before saving.'
                    )}
                    {calendarSystem === 'amanta'
                      ? ` ${contentByLang(
                          lang,
                          'आपका पंचांग अमान्त पर है; यह प्रविष्टि फिर भी पूर्णिमान्त मास से सहेजी जाती है।',
                          'Your Panchang is set to amanta; this entry is still saved by its purnimant month.'
                        )}`
                      : ''}
                  </Text>
                  <View style={styles.chipWrap}>
                    {monthNames.map((m, i) => {
                      const selected = lunarMonth === i + 1;
                      return (
                        <Pressable
                          key={m}
                          onPress={() => setLunarMonth(i + 1)}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Month ${LUNAR_MONTH_NAMES_EN[i]}`}
                          style={({ pressed }) => [...chip(selected), pressed && { opacity: 0.7 }]}
                        >
                          <Text style={chipText(selected)}>{lang === 'en' ? m : localizedHi(m, lang)}</Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={[styles.fieldLabel, { color: colors.inkMuted, marginTop: 12 }]}>
                    {contentByLang(lang, 'पक्ष', 'PAKSHA')}
                  </Text>
                  <View style={styles.chipWrap}>
                    {(['shukla', 'krishna'] as const).map((p) => {
                      const selected = paksha === p;
                      const labelHi = PAKSHA_NAMES_HI[p];
                      return (
                        <Pressable
                          key={p}
                          onPress={() => setPaksha(p)}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Paksha ${PAKSHA_NAMES_EN[p]}`}
                          style={({ pressed }) => [...chip(selected), pressed && { opacity: 0.7 }]}
                        >
                          <Text style={chipText(selected)}>
                            {lang === 'en' ? PAKSHA_NAMES_EN[p] : localizedHi(labelHi, lang)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>

                  <Text style={[styles.fieldLabel, { color: colors.inkMuted, marginTop: 12 }]}>
                    {contentByLang(lang, 'तिथि', 'TITHI')}
                  </Text>
                  <View style={styles.chipWrap}>
                    {Array.from({ length: 15 }, (_, i) => i + 1).map((t) => {
                      const selected = tithi === t;
                      const nameForChip = tithiName({ paksha, tithi: t }, lang === 'en' ? 'en' : 'hi');
                      return (
                        <Pressable
                          key={t}
                          onPress={() => setTithi(t)}
                          accessibilityRole="button"
                          accessibilityState={{ selected }}
                          accessibilityLabel={`Tithi ${tithiName({ paksha, tithi: t }, 'en')}`}
                          style={({ pressed }) => [...chip(selected), pressed && { opacity: 0.7 }]}
                        >
                          <Text style={chipText(selected)}>
                            {lang === 'en' ? nameForChip : localizedHi(nameForChip, lang)}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                </>
              )}
            </>
          ) : (
            <>
              <Text style={[styles.fieldLabel, { color: colors.inkMuted }]}>
                {contentByLang(lang, 'देहावसान तिथि (अंग्रेज़ी)', 'DATE OF PASSING (GREGORIAN)')}
              </Text>
              <Pressable
                onPress={() => setDatePickerVisible(true)}
                accessibilityRole="button"
                accessibilityLabel="Date of passing"
                style={({ pressed }) => [
                  styles.dateField,
                  { borderColor: colors.divider, backgroundColor: colors.parchmentSoft, borderRadius: radii.md },
                  pressed && { opacity: 0.75 },
                ]}
              >
                <Text style={{ fontFamily: bodyFont, fontSize: 15, color: dateText ? colors.ink : colors.inkMuted }}>
                  {dateText || contentByLang(lang, 'कैलेंडर से तारीख़ चुनें', 'Choose a date from the calendar')}
                </Text>
                <Text style={{ fontFamily: fontFamilies.interSemiBold, fontSize: 18, color: colors.saffronDeep }}>›</Text>
              </Pressable>

              {derived && parsedDate && derived.forMs === parsedDate.getTime() ? (
                <View style={[styles.confirmCard, { borderColor: colors.gold, backgroundColor: colors.parchmentHighlight, borderRadius: radii.md }]}>
                  <Text style={[styles.fieldLabel, { color: colors.inkMuted, marginBottom: 0 }]}>
                    {contentByLang(lang, 'पंचांग से निकली तिथि — पुष्टि करें', 'TITHI FROM THE PANCHANG — CONFIRM')}
                  </Text>
                  <Text style={{ fontFamily: labelFont, fontSize: 16, color: colors.ink, marginTop: 4 }}>
                    {lang === 'en'
                      ? tithiRuleLabel(derived.rule, 'en')
                      : localizedHi(tithiRuleLabel(derived.rule, 'hi'), lang)}
                  </Text>
                  <Text style={{ fontFamily: fontFamilies.latinItalic, fontSize: 12, lineHeight: 18, color: colors.inkMuted, marginTop: 3 }}>
                    {contentByLang(
                      lang,
                      `सूर्योदय-तिथि, ${dateText.trim()} — यही तिथि प्रत्येक वर्ष दोहराई जाएगी`,
                      `sunrise-tithi of ${dateText.trim()} · this is what repeats every year`
                    )}
                  </Text>
                </View>
              ) : parsedDate ? (
                <Text style={{ fontFamily: bodyFont, fontSize: 12, color: colors.inkMuted, marginTop: 8 }}>
                  {contentByLang(lang, 'तिथि निकाली जा रही है…', 'Deriving the tithi…')}
                </Text>
              ) : dateText.trim().length > 0 ? (
                <Text style={{ fontFamily: bodyFont, fontSize: 12, color: colors.inkMuted, marginTop: 8 }}>
                  {contentByLang(lang, 'पूरी तारीख़ लिखें — दिन/माह/वर्ष', 'Enter a full date — DD/MM/YYYY')}
                </Text>
              ) : null}
            </>
          )}

          {/* W24 — next date for the rule as entered, before anything is saved. */}
          {preview.status !== 'idle' && (
            <View
              testID="smaran-next-date"
              accessible
              accessibilityLiveRegion="polite"
              style={[styles.nextDate, { borderColor: colors.divider, backgroundColor: colors.parchmentSoft, borderRadius: radii.md }]}
            >
              <Text style={[styles.fieldLabel, { color: colors.inkMuted, marginBottom: 0 }]}>
                {contentByLang(lang, 'अगली तारीख़', 'NEXT DATE')}
              </Text>
              <Text style={{ fontFamily: preview.status === 'ready' ? labelFont : bodyFont, fontSize: preview.status === 'ready' ? 16 : 13, color: preview.status === 'ready' ? colors.ink : colors.inkMuted, marginTop: 4 }}>
                {preview.status === 'ready'
                  ? fullDate(preview.date, lang)
                  : preview.status === 'pending'
                    ? contentByLang(lang, 'तारीख़ निकाली जा रही है…', 'Working out the date…')
                    : contentByLang(lang, 'इस तिथि की तारीख़ नहीं निकल सकी', 'The date for this tithi could not be worked out')}
              </Text>
            </View>
          )}

          {/* Save */}
          {!existing && (
            <View style={[styles.reminderDefault, { backgroundColor: colors.goldTint, borderRadius: radii.md }]}>
              <Text style={{ fontFamily: bodyFont, fontSize: 12, lineHeight: 19, color: colors.inkSoft }}>
                {contentByLang(
                  lang,
                  'अनुस्मारक डिफ़ॉल्ट रूप से चालू — एक दिन पहले और उसी दिन',
                  'Reminder on by default — day before and day of'
                )}
              </Text>
            </View>
          )}
          <Pressable
            onPress={() => { void save(); }}
            disabled={!canSave || isSaving}
            accessibilityRole="button"
            accessibilityState={{ disabled: !canSave || isSaving }}
            accessibilityLabel="Save smaran"
            style={({ pressed }) => [
              styles.saveBtn,
              { backgroundColor: colors.saffron, borderRadius: radii.md },
              (!canSave || isSaving) && { opacity: 0.4 },
              pressed && canSave && !isSaving && { opacity: 0.85 },
            ]}
          >
            <Text style={{ fontFamily: labelFont, fontSize: 15, color: colors.onPrimary }}>
              {contentByLang(lang, 'सहेजें', 'Save')}
            </Text>
          </Pressable>

          {mode === 'date' && (
            <Pressable
              onPress={chooseTithiMyself}
              accessibilityRole="button"
              accessibilityLabel="Choose the tithi myself"
              style={({ pressed }) => [
                styles.ghostBtn,
                { borderColor: colors.goldTint, borderRadius: radii.md },
                pressed && { opacity: 0.7 },
              ]}
            >
              <Text style={{ fontFamily: labelFont, fontSize: 14, color: colors.saffron }}>
                {contentByLang(lang, 'तिथि स्वयं चुनें', 'Choose the tithi myself')}
              </Text>
            </Pressable>
          )}

          <Text style={{ fontFamily: fontFamilies.latinItalic, fontSize: 12, lineHeight: 19, color: colors.inkMuted, textAlign: 'center', marginTop: 12 }}>
            {contentByLang(
              lang,
              'तिथि अज्ञात हो तो प्रविष्टि सर्वपितृ अमावस्या पर सहेजी जा सकती है',
              'If the tithi is unknown, the entry can be saved on Sarvapitri Amavasya'
            )}
          </Text>
        </KeyboardAwareScrollView>
        <CalendarDatePicker
          visible={datePickerVisible}
          value={parsedDate ? dateKey(parsedDate) : ''}
          lang={lang}
          title={contentByLang(lang, 'देहावसान तिथि चुनें', 'Choose date of passing')}
          minDate="1800-01-01"
          onSelect={(key) => setDateText(civilDateTextFromKey(key))}
          onClose={() => setDatePickerVisible(false)}
        />
        {discardDialog}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  scroll: { paddingTop: 4, paddingBottom: 40 },
  fieldLabel: {
    fontFamily: fontFamilies.interSemiBold,
    fontSize: 11,
    letterSpacing: 0.5,
    marginBottom: 6,
  },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { borderWidth: 1, paddingHorizontal: 12, minHeight: 34, justifyContent: 'center' },
  modeSeg: { flexDirection: 'row', gap: 3, borderWidth: 1, padding: 3, marginTop: 16, marginBottom: 14 },
  seg: { flex: 1, minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  unknownRow: { flexDirection: 'row', alignItems: 'center', gap: 10, borderWidth: 1, paddingHorizontal: 13, paddingVertical: 12, minHeight: 44 },
  confirmCard: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13, marginTop: 12 },
  dateField: { minHeight: 52, borderWidth: 1, paddingHorizontal: 14, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 12 },
  conventionNote: { fontSize: 12, lineHeight: 19, marginBottom: 8 },
  nextDate: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 11, marginTop: 14 },
  reminderDefault: { paddingHorizontal: 13, paddingVertical: 9, marginTop: 14 },
  saveBtn: { minHeight: 48, alignItems: 'center', justifyContent: 'center', marginTop: 10 },
  ghostBtn: { minHeight: 44, alignItems: 'center', justifyContent: 'center', borderWidth: 1, marginTop: 8 },
});
