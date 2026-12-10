/**
 * नया दान — the 10-second entry form (PRD-26 §4b U6, design.md §73). Only
 * date (auto) + category are required; everything else optional. The गुप्त
 * switch removes the detail fields from the tree — combined with the
 * ledger-core sanitizer, a gupt entry's note/amount is never captured, not
 * merely hidden. Amounts never render outside this ledger and its export.
 */
import React, { useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, InputAccessoryView, Keyboard, Platform, Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import ReaderHeader from '@/components/ReaderHeader';
import StorageReadNotice from '@/components/StorageReadNotice';
import TextField from '@/components/TextField';
import KeyboardAwareScrollView from '@/components/KeyboardAwareScrollView';
import { parseDaanAmount } from '@/data/daan/amount';
import { useDaanLedger } from '@/contexts/DaanLedgerContext';
import { useGitaLanguage } from '@/data/gita/language';
import {
  DAAN_CATEGORIES,
  DAAN_CATEGORY_LABELS,
  makeTithiStamp,
  type DaanCategory,
  type DaanLedgerEntry,
} from '@/data/daan';
import { usePanchangCalendarSystem, useTodayPanchang } from '@/panchang/usePanchang';
import type { DaanStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { contentByLang, pick } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';

/**
 * iOS's decimal pad has no return key, so the amount field carries a Done bar
 * (InputAccessoryView): without it the keypad covers Save and nothing on the
 * form reliably dismisses it (native simulator run, Nov 2026). Android's
 * numeric keyboard has its own dismiss key, so the bar is iOS-only.
 */
export const DAAN_AMOUNT_ACCESSORY_ID = 'daan-amount-accessory';

type Props = NativeStackScreenProps<DaanStackParamList, 'DaanEntry'>;

function localIsoDate(d: Date): string {
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${mm}-${dd}`;
}

export default function DaanEntryScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const { addEntry, isLoading, storageStatus, storageUnreadable, retryLoad } = useDaanLedger();
  const titleFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);

  const [calendarSystem] = usePanchangCalendarSystem();
  const { today } = useTodayPanchang(calendarSystem);
  const stamp = makeTithiStamp(today);

  const [category, setCategory] = useState<DaanCategory>('anna');
  const [gupt, setGupt] = useState(false);
  const [note, setNote] = useState('');
  const [amountText, setAmountText] = useState('');

  const [amountTouched, setAmountTouched] = useState(false);
  const amount = gupt ? { kind: 'blank' as const } : parseDaanAmount(amountText);
  const amountError = pick(lang, {
    hi: 'राशि जाँचें। उदाहरण: 1,000 या 1,000.50। दशमलव के बाद अधिकतम 2 अंक रखें।',
    en: 'Check the amount. Use 1,000 or 1,000.50, with at most 2 decimal places.',
    gu: 'રકમ તપાસો. ઉદાહરણ: 1,000 અથવા 1,000.50. દશાંશ પછી વધુમાં વધુ 2 અંક રાખો.',
    kn: 'ಮೊತ್ತ ಪರಿಶೀಲಿಸಿ. ಉದಾಹರಣೆ: 1,000 ಅಥವಾ 1,000.50. ದಶಮಾಂಶದ ನಂತರ ಗರಿಷ್ಠ 2 ಅಂಕಿಗಳಿರಲಿ.',
    mr: 'रक्कम तपासा. उदाहरण: 1,000 किंवा 1,000.50. दशांशानंतर जास्तीत जास्त 2 अंक ठेवा.',
    te: 'మొత్తాన్ని తనిఖీ చేయండి. ఉదాహరణ: 1,000 లేదా 1,000.50. దశాంశం తర్వాత గరిష్ఠంగా 2 అంకెలు ఉండాలి.',
  });
  const amountLabel = pick(lang, {
    hi: 'राशि (₹) — वैकल्पिक · निजी', en: 'Amount (₹) — optional · private',
    gu: 'રકમ (₹) — વૈકલ્પિક · ખાનગી', kn: 'ಮೊತ್ತ (₹) — ಐಚ್ಛಿಕ · ಖಾಸಗಿ', mr: 'रक्कम (₹) — ऐच्छिक · खाजगी', te: 'మొత్తం (₹) — ఐచ్ఛికం · ప్రైవేట్',
  });
  const showAmountError = amountTouched && amount.kind === 'invalid';

  const [saving, setSaving] = useState(false);
  const [saveFailed, setSaveFailed] = useState(false);
  const savingRef = useRef(false);
  const mounted = useRef(true);
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
  const saveError = pick(lang, {
    hi: 'दान सहेजा नहीं गया। विवरण यहीं हैं — फिर से दर्ज करें।',
    en: 'Daan was not saved. Your details are still here — try Record again.',
    gu: 'દાન સચવાયું નથી. વિગતો અહીં જ છે — ફરી નોંધો.',
    kn: 'ದಾನ ಉಳಿಸಲಾಗಿಲ್ಲ. ವಿವರಗಳು ಇಲ್ಲಿಯೇ ಇವೆ — ಮತ್ತೆ ದಾಖಲಿಸಿ.',
    mr: 'दान जतन झाले नाही. तपशील इथेच आहेत — पुन्हा नोंदवा.',
    te: 'దానం సేవ్ కాలేదు. వివరాలు ఇక్కడే ఉన్నాయి — మళ్లీ నమోదు చేయండి.',
  });

  const onSave = async () => {
    if (isLoading || savingRef.current) return;
    if (amount.kind === 'invalid') {
      setAmountTouched(true);
      AccessibilityInfo.announceForAccessibility(amountError);
      return;
    }
    const now = Date.now();
    const entry: DaanLedgerEntry = {
      id: `daan-${now}`,
      isoDate: localIsoDate(new Date()),
      tithiHi: stamp.hi,
      tithiEn: stamp.en,
      category,
      gupt,
      createdAtMs: now,
      // The context sanitizer strips these when gupt — belt and braces.
      ...(gupt ? {} : {
        occasionId: route.params?.occasionId,
        note: note.trim() ? note.trim() : undefined,
        amountInr: amount.kind === 'valid' ? amount.value : undefined,
      }),
    };
    savingRef.current = true;
    setSaving(true);
    setSaveFailed(false);
    try {
      const saved = await addEntry(entry);
      if (!mounted.current) return;
      if (saved) {
        if (navigation.isFocused?.() !== false) navigation.goBack();
      } else {
        setSaveFailed(true);
        AccessibilityInfo.announceForAccessibility(saveError);
      }
    } catch {
      if (mounted.current) {
        setSaveFailed(true);
        AccessibilityInfo.announceForAccessibility(saveError);
      }
    } finally {
      savingRef.current = false;
      if (mounted.current) setSaving(false);
    }
  };

  const fieldLabelStyle = {
    fontFamily: typography.sectionLabel.fontFamily,
    fontSize: typography.sectionLabel.fontSize,
    letterSpacing: lang === 'en' ? typography.sectionLabel.letterSpacing : 0,
    color: colors.gold,
    textTransform: 'uppercase' as const,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']} testID="daan-entry-screen">
      <ReaderHeader
        title={contentByLang(lang, 'नया दान', 'New daan', 'नवीन दान')}
        variant="index"
        onBack={() => navigation.goBack()}
      />
      <KeyboardAwareScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, paddingBottom: spacing.xxl }}
        keyboardShouldPersistTaps="handled"
      >
        {storageStatus === 'error' ? (
          <View style={{ marginTop: 12 }}>
            <StorageReadNotice kind="daan" unreadable={storageUnreadable} onRetry={() => { void retryLoad(); }} />
          </View>
        ) : null}
        <Text style={fieldLabelStyle}>{contentByLang(lang, 'तिथि — स्वतः', 'Tithi — automatic', 'तिथी — आपोआप')}</Text>
        <View
          testID="daan-entry-tithi"
          style={[styles.tithiBox, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.md }]}
        >
          <Text style={{ fontFamily: bodyFont, fontSize: 13, lineHeight: 20, color: colors.inkSoft }}>
            {contentByLang(lang, stamp.hi, stamp.en)}
          </Text>
        </View>

        <Text style={fieldLabelStyle}>
          {contentByLang(lang, 'प्रकार — बस इतना अनिवार्य है', 'Category — the only required choice', 'प्रकार — फक्त एवढेच आवश्यक आहे')}
        </Text>
        <View style={styles.chips}>
          {DAAN_CATEGORIES.map((cat) => {
            const active = cat === category;
            return (
              <Pressable
                key={cat}
                testID={`daan-cat-${cat}`}
                accessibilityRole="button"
                accessibilityState={{ selected: active }}
                accessibilityLabel={`Category ${DAAN_CATEGORY_LABELS[cat].en}`}
                disabled={saving}
                onPress={() => setCategory(cat)}
                style={[
                  styles.chip,
                  {
                    borderColor: active ? colors.cardActiveBorder : colors.border,
                    backgroundColor: active ? colors.goldChipBg : colors.surface,
                    borderRadius: radii.pill,
                  },
                ]}
              >
                <Text style={{ fontFamily: titleFont, fontSize: 12.5, lineHeight: 19, color: active ? colors.saffronDeep : colors.inkSoft }}>
                  {contentByLang(lang, DAAN_CATEGORY_LABELS[cat].hi, DAAN_CATEGORY_LABELS[cat].en)}
                </Text>
              </Pressable>
            );
          })}
        </View>

        <View style={[styles.guptRow, { backgroundColor: colors.goldChipBg, borderColor: colors.divider, borderRadius: radii.lg }]}>
          <View style={{ flex: 1 }}>
            <Text style={{ fontFamily: titleFont, fontSize: 14, lineHeight: 21, color: colors.ink }}>
              {contentByLang(lang, 'गुप्त दान', 'Gupt daan')}
            </Text>
            <Text style={{ fontFamily: bodyFont, fontSize: 11.5, lineHeight: 17, color: colors.inkMuted, marginTop: 2 }}>
              {contentByLang(lang, 'केवल तिथि दर्ज होगी — राशि, विवरण कुछ नहीं', 'Only the tithi is recorded — no amount, no detail', 'फक्त तिथी नोंदवली जाईल — रक्कम, तपशील काहीही नाही')}
            </Text>
          </View>
          <Switch
            testID="daan-gupt-switch"
            value={gupt}
            onValueChange={setGupt}
            disabled={saving}
            trackColor={{ false: colors.border, true: colors.saffron }}
            thumbColor={colors.parchment}
            accessibilityLabel="Gupt daan"
          />
        </View>

        {!gupt ? (
          <View testID="daan-entry-detail-fields">
            <Text style={fieldLabelStyle}>{contentByLang(lang, 'विवरण — वैकल्पिक', 'Note — optional', 'तपशील — ऐच्छिक')}</Text>
            <TextField
              variant="form"
              testID="daan-entry-note"
              value={note}
              editable={!saving}
              onChangeText={setNote}
              placeholder={pick(lang, {
                hi: 'जैसे: खिचड़ी, मंदिर अन्नक्षेत्र में…',
                en: 'e.g. khichdi, at the temple anna-kshetra…',
                gu: 'જેમ કે: ખીચડી, મંદિર અન્નક્ષેત્રમાં…',
                kn: 'ಉದಾ: ಖಿಚಡಿ, ದೇವಸ್ಥಾನದ ಅನ್ನಕ್ಷೇತ್ರದಲ್ಲಿ…',
                mr: 'उदा: खिचडी, मंदिराच्या अन्नक्षेत्रात…',
                te: 'ఉదా: కిచిడీ, ఆలయ అన్నక్షేత్రంలో…',
              })}
            />
            <Text style={fieldLabelStyle}>
              {amountLabel}
            </Text>
            <TextField
              variant="form"
              testID="daan-entry-amount"
              value={amountText}
              editable={!saving}
              onChangeText={setAmountText}
              keyboardType="decimal-pad"
              inputAccessoryViewID={Platform.OS === 'ios' ? DAAN_AMOUNT_ACCESSORY_ID : undefined}
              onBlur={() => setAmountTouched(true)}
              accessibilityLabel={amountLabel}
              accessibilityHint={showAmountError ? amountError : undefined}
              style={{ height: 'auto', minHeight: 48, paddingVertical: 12, fontFamily: bodyFont }}
              placeholder={pick(lang, {
                hi: 'कभी किसी सूची या share card में नहीं दिखती',
                en: 'Never shown on any list or share card',
                gu: 'ક્યારેય કોઈ યાદી કે share cardમાં દેખાતી નથી',
                kn: 'ಯಾವುದೇ ಪಟ್ಟಿ ಅಥವಾ share cardನಲ್ಲಿ ಕಾಣುವುದಿಲ್ಲ',
                mr: 'कधीही कोणत्याही यादीत किंवा share card मध्ये दिसत नाही',
                te: 'ఏ జాబితాలోనూ లేదా share cardలోనూ ఎప్పుడూ కనిపించదు',
              })}
            />
            {showAmountError ? (
              <Text testID="daan-amount-error" accessibilityRole="alert" accessibilityLiveRegion="polite"
                style={{ fontFamily: bodyFont, fontSize: typography.meaning.fontSize, lineHeight: typography.meaning.lineHeight, color: colors.saffronDeep, marginTop: spacing.sm }}>
                {amountError}
              </Text>
            ) : amount.kind === 'valid' ? (
              <Text testID="daan-amount-preview"
                style={{ fontFamily: bodyFont, fontSize: typography.meaning.fontSize, lineHeight: typography.meaning.lineHeight, color: colors.inkSoft, marginTop: spacing.sm }}>
                {pick(lang, { hi: 'दर्ज होने वाली राशि', en: 'Amount to record', gu: 'નોંધવાની રકમ', kn: 'ದಾಖಲಿಸಬೇಕಾದ ಮೊತ್ತ', mr: 'नोंदवायची रक्कम', te: 'నమోదు చేయాల్సిన మొత్తం' })}: {amount.display}
              </Text>
            ) : null}
          </View>
        ) : null}

        {saveFailed ? <Text testID="daan-save-error" accessibilityRole="alert" accessibilityLiveRegion="polite"
          style={{ fontFamily: bodyFont, fontSize: typography.meaning.fontSize, lineHeight: typography.meaning.lineHeight, color: colors.saffronDeep, marginTop: spacing.sm }}>
          {saveError}
        </Text> : null}
        <Pressable
          testID="daan-entry-save"
          accessibilityRole="button"
          accessibilityLabel="Save this daan"
          onPress={onSave}
          disabled={isLoading || saving}
          accessibilityState={{ disabled: isLoading || saving, busy: saving }}
          style={[styles.saveBtn, { backgroundColor: colors.saffron, borderRadius: radii.pill }]}
        >
          <Text style={{ fontFamily: titleFont, fontSize: 13.5, color: colors.onPrimary }}>
            {contentByLang(lang, 'दर्ज करें', 'Record', 'नोंदवा')}
          </Text>
        </Pressable>

        <Text style={{ fontFamily: bodyFont, fontSize: 11.5, lineHeight: 18, color: colors.inkMuted, textAlign: 'center', marginTop: spacing.md }}>
          {contentByLang(
            lang,
            'गेट पर, हुंडी में, पड़ोस में दिया दान भी यहाँ दर्ज किया जा सकता है।',
            'Daan given at the gate, in the hundi, or to a neighbour can be recorded here too.', 'दारात, हुंडीत किंवा शेजारी दिलेले दानही येथे नोंदवता येते.'
          )}
        </Text>
      </KeyboardAwareScrollView>
      {Platform.OS === 'ios' ? (
        <InputAccessoryView nativeID={DAAN_AMOUNT_ACCESSORY_ID}>
          <View style={[styles.accessoryBar, { backgroundColor: colors.parchmentHighlight, borderTopColor: colors.divider }]}>
            <Pressable
              testID="daan-amount-done"
              accessibilityRole="button"
              accessibilityLabel="Done"
              // Dismissing blurs the field, so onBlur marks it touched and the
              // amount is validated exactly as on any other blur.
              onPress={() => Keyboard.dismiss()}
              hitSlop={8}
              style={({ pressed }) => [styles.accessoryDone, pressed && { opacity: 0.7 }]}
            >
              <Text style={{ fontFamily: titleFont, fontSize: 16, lineHeight: 26, color: colors.saffronDeep }}>
                {pick(lang, { hi: 'हो गया', en: 'Done', gu: 'થઈ ગયું', kn: 'ಆಯಿತು', mr: 'समजले', te: 'అర్థమైంది' })}
              </Text>
            </Pressable>
          </View>
        </InputAccessoryView>
      ) : null}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  accessoryBar: { flexDirection: 'row', justifyContent: 'flex-end', borderTopWidth: StyleSheet.hairlineWidth, paddingHorizontal: 12 },
  accessoryDone: { minHeight: 44, minWidth: 64, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  tithiBox: { borderWidth: 1, paddingHorizontal: 13, paddingVertical: 12 },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: 7 },
  chip: { borderWidth: 1, paddingHorizontal: 13, paddingVertical: 7 },
  guptRow: { borderWidth: 1, flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 13, paddingVertical: 11, marginTop: 16 },
  saveBtn: { minHeight: 46, alignItems: 'center', justifyContent: 'center', marginTop: 20 },
});
