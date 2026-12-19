import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Linking,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { spacing } from '@/theme/spacing';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { backLabel } from '@/utils/a11yLabels';
import { contentByLang, pick } from '@/utils/localize';
import { isLatinLang, scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import { useJapamAlarms, type AlarmDraft, type AlarmPatch } from '@/contexts/JapamAlarmsContext';
import { japamMantras, findJapamMantra } from '@/data/japam';
import { getJapamAlarmSoundName } from '@assets/japam-alarm-sounds';
import { useTourTarget, scrollNodeIntoView } from '@/components/tour/tourTargets';
import TimeStepper from '@/components/TimeStepper';
import {
  ALL_WEEKDAYS,
  MAX_JAPAM_ALARMS,
  dayLetters as dayLettersFor,
  describeUntilFire,
  formatTimeLabel,
  localDateKey,
  nextAlarmFireTimestamp,
  normalizeRepeatDays,
  repeatSummary,
  type JapamAlarm,
} from '@/notifications/japamAlarms';
import type { TimeOfDay } from '@/notifications/pure';
import type { MoreStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<MoreStackParamList, 'JapamAlarms'>;

const DEFAULT_TIME: TimeOfDay = { hour: 6, minute: 0 };

// Tracking/uppercase are Latin-only affordances — on Indic scripts they split the
// shirorekha ("शि व"), so hi/gu/kn labels reset both and take their script face.
const INDIC_LABEL_RESET = { letterSpacing: 0, textTransform: 'none' } as const;

/** "Mon, 6 Jul" — the short date used by skip-next copy. Locale-formatted
 *  with a plain fallback when Intl data is unavailable. */
const DATE_LOCALE: Record<Lang, string> = { hi: 'hi-IN', en: 'en-IN', gu: 'gu-IN', kn: 'kn-IN', mr: 'mr-IN', te: 'te-IN' };

function shortDateLabel(ts: number, lang: Lang): string {
  const d = new Date(ts);
  try {
    return d.toLocaleDateString(DATE_LOCALE[lang], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  } catch {
    return localDateKey(d);
  }
}

/** Re-render dependency that advances every `ms` — keeps "rings in …"
 *  countdowns fresh while a screen or sheet is on screen. `enabled: false`
 *  stops the interval (e.g. while the editor modal is closed). */
function useNowTick(ms: number, enabled = true): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!enabled) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), ms);
    return () => clearInterval(id);
  }, [ms, enabled]);
  return now;
}

type EditorState =
  | { kind: 'new' }
  | { kind: 'edit'; alarm: JapamAlarm }
  | null;

export default function JapamAlarmsScreen({ navigation }: Props) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const {
    alarms,
    permissionStatus,
    exactAlarmStatus,
    canAdd,
    addAlarm,
    updateAlarm,
    toggleAlarm,
    removeAlarm,
    openExactAlarmSettings,
  } = useJapamAlarms();

  // Feature-tour anchor (design.md §47): the "+ Add alarm" button — the last
  // scroll child, so scroll it into view before the tour measures it.
  const alarmsScrollRef = React.useRef<ScrollView>(null);
  const japamAddRef = useTourTarget('japamAdd', (ref) => scrollNodeIntoView(alarmsScrollRef, ref));

  const [editor, setEditor] = useState<EditorState>(null);
  const latin = isLatinLang(lang);
  const labelFont = latin ? typography.cardLatin.fontFamily : scriptBodyFont(lang, typography.meaning.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);
  const titleFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  // Countdowns only render on enabled rows — no interval when nothing ticks.
  const nowMs = useNowTick(30_000, alarms.some((a) => a.enabled));

  const onOpenSystemSettings = useCallback(() => {
    Linking.openSettings().catch(() => undefined);
  }, []);
  const onOpenExactAlarmSettings = useCallback(() => {
    openExactAlarmSettings().catch(() => undefined);
  }, [openExactAlarmSettings]);

  const titleHi = 'जप स्मरण';
  const titleEn = 'Japam Alarms';
  const title = pick(lang, { hi: titleHi, en: titleEn, gu: 'જપ સ્મરણ', kn: 'ಜಪ ಸ್ಮರಣ', mr: 'जप स्मरण', te: 'జప స్మరణ' });
  // The second title line is the bilingual companion: Hindi under English, English under the rest.
  const titleCompanion = latin ? titleHi : titleEn;

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.parchmentHighlight, colors.parchmentGradientEnd]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <View style={styles.topBar}>
          <Pressable
            onPress={() => navigation.goBack()}
            accessibilityRole="button"
            accessibilityLabel={backLabel(lang)}
            hitSlop={16}
            style={({ pressed }) => [
              styles.back,
              {
                backgroundColor: colors.parchmentSoft,
                borderColor: colors.divider,
              },
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.backGlyph, { color: colors.inkSoft }]}>‹</Text>
          </Pressable>
          <View style={styles.titleBlock}>
            <Text
              style={[
                styles.titleHi,
                { color: colors.ink, fontFamily: titleFont },
              ]}
            >
              {title}
            </Text>
            <Text
              style={[
                styles.titleEn,
                {
                  color: colors.inkMuted,
                  fontFamily: fontFamilies.latinItalic,
                },
              ]}
            >
              {titleCompanion}
            </Text>
          </View>
          <View style={styles.backSpacer} />
        </View>

        <ScrollView
          ref={alarmsScrollRef}
          contentContainerStyle={[
            styles.scroll,
            { paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxl * 2 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          <Text
            style={[
              styles.intro,
              { color: colors.inkMuted, fontFamily: bodyFont },
            ]}
          >
            {pick(lang, {
              hi: 'चुने हुए समय पर मंत्र-ध्वनि शुरू हो जायेगी।',
              en: 'Wake to the mantra you chose, at the time you chose.',
              gu: 'પસંદ કરેલા સમયે મંત્ર-ધ્વનિ શરૂ થશે.',
              kn: 'ಆಯ್ಕೆ ಮಾಡಿದ ಸಮಯದಲ್ಲಿ ಮಂತ್ರ-ಧ್ವನಿ ಆರಂಭವಾಗುತ್ತದೆ.', mr: 'निवडलेल्या वेळी मंत्र-ध्वनी सुरू होईल.', te: 'ఎంచుకున్న సమయంలో మంత్ర-ధ్వని ప్రారంభమవుతుంది.',
            })}
          </Text>

          {permissionStatus === 'denied' && (
            <Pressable
              onPress={onOpenSystemSettings}
              accessibilityRole="button"
              accessibilityLabel="Open system settings"
              style={({ pressed }) => [
                styles.permissionBanner,
                {
                  backgroundColor: colors.parchmentDeep,
                  borderColor: colors.divider,
                  borderRadius: radii.sm,
                  opacity: pressed ? 0.85 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.permissionText,
                  { color: colors.inkSoft, fontFamily: bodyFont },
                ]}
              >
                {pick(lang, {
                  hi: 'सूचना अनुमति बंद है — सेटिंग्स में जाकर खोलें।',
                  en: 'Notifications are disabled. Tap to open Settings.',
                  gu: 'સૂચના પરવાનગી બંધ છે — સેટિંગ્સમાં જઈને ચાલુ કરો.',
                  kn: 'ಸೂಚನೆ ಅನುಮತಿ ಆಫ್ ಆಗಿದೆ — ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಆನ್ ಮಾಡಿ.', mr: 'सूचना परवानगी बंद आहे — सेटिंग्जमध्ये जाऊन सुरू करा.', te: 'నోటిఫికేషన్ అనుమతి ఆఫ్‌లో ఉంది — సెట్టింగ్‌లలో ఆన్ చేయండి.',
                })}
              </Text>
            </Pressable>
          )}

          {permissionStatus === 'granted' &&
            exactAlarmStatus === 'needs-permission' &&
            alarms.some((alarm) => alarm.enabled) && (
              <Pressable
                onPress={onOpenExactAlarmSettings}
                accessibilityRole="button"
                accessibilityLabel="Allow precise alarm timing"
                style={({ pressed }) => [
                  styles.permissionBanner,
                  {
                    backgroundColor: colors.parchmentDeep,
                    borderColor: colors.divider,
                    borderRadius: radii.sm,
                    opacity: pressed ? 0.85 : 1,
                  },
                ]}
              >
                <Text
                  style={[
                    styles.permissionText,
                    {
                      color: colors.inkSoft,
                      fontFamily: bodyFont,
                    },
                  ]}
                >
                  {pick(lang, {
                    hi: 'सटीक समय पर जप अलार्म के लिए “अलार्म और रिमाइंडर” की अनुमति दें। अनुमति न होने पर अलार्म देर से बज सकता है।',
                    en: 'Allow “Alarms & reminders” for precise Japam timing. Without it, Android may delay the alarm. Tap to open Settings.',
                    gu: 'ચોક્કસ સમયે જપ અલાર્મ માટે “અલાર્મ અને રિમાઇન્ડર”ની પરવાનગી આપો. પરવાનગી ન હોય તો અલાર્મ મોડું વાગી શકે છે.',
                    kn: 'ನಿಖರ ಸಮಯದ ಜಪ ಅಲಾರಂಗಾಗಿ “ಅಲಾರಂಗಳು ಮತ್ತು ಜ್ಞಾಪನೆಗಳು” ಅನುಮತಿ ನೀಡಿ. ಅನುಮತಿ ಇಲ್ಲದಿದ್ದರೆ ಅಲಾರಂ ತಡವಾಗಿ ಮೊಳಗಬಹುದು.', mr: 'अचूक वेळी जप अलार्मसाठी “अलार्म आणि स्मरणपत्रे” परवानगी द्या. परवानगी नसल्यास अलार्म उशिरा वाजू शकतो.', te: 'ఖచ్చితమైన సమయానికి జప అలారం కోసం “అలారాలు & రిమైండర్‌లు” అనుమతి ఇవ్వండి. అనుమతి లేకపోతే అలారం ఆలస్యంగా మోగవచ్చు.',
                  })}
                </Text>
              </Pressable>
            )}

          {alarms.length === 0 ? (
            <View
              style={[
                styles.emptyCard,
                {
                  backgroundColor: colors.parchmentSoft,
                  borderColor: colors.divider,
                  borderRadius: radii.lg,
                },
              ]}
            >
              <Text
                style={[
                  styles.emptyTitle,
                  { color: colors.ink, fontFamily: titleFont },
                ]}
              >
                {pick(lang, { hi: 'अभी कोई स्मरण नहीं', en: 'No alarms yet', gu: 'હજી કોઈ સ્મરણ નથી', kn: 'ಇನ್ನೂ ಯಾವುದೇ ಸ್ಮರಣ ಇಲ್ಲ', mr: 'अजून कोणतेही स्मरण नाही', te: 'ఇంకా ఏ స్మరణా లేదు' })}
              </Text>
              <Text
                style={[
                  styles.emptyBody,
                  { color: colors.inkMuted, fontFamily: bodyFont },
                ]}
              >
                {pick(lang, {
                  hi: 'पहला जप-स्मरण जोड़ें।',
                  en: 'Add your first Japam alarm to begin.',
                  gu: 'પહેલું જપ-સ્મરણ ઉમેરો.',
                  kn: 'ಮೊದಲ ಜಪ-ಸ್ಮರಣ ಸೇರಿಸಿ.', mr: 'पहिले जप-स्मरण जोडा.', te: 'మొదటి జప-స్మరణను జోడించండి.',
                })}
              </Text>
            </View>
          ) : (
            <View style={styles.list}>
              {alarms.map((alarm) => (
                <AlarmRow
                  key={alarm.id}
                  alarm={alarm}
                  lang={lang}
                  nowMs={nowMs}
                  onPress={() => setEditor({ kind: 'edit', alarm })}
                  onToggle={(v) => toggleAlarm(alarm.id, v)}
                />
              ))}
            </View>
          )}

          {canAdd ? (
            <Pressable
              ref={japamAddRef}
              collapsable={false}
              onPress={() => setEditor({ kind: 'new' })}
              accessibilityRole="button"
              accessibilityLabel={pick(lang, { hi: 'स्मरण जोड़ें', en: 'Add alarm', gu: 'સ્મરણ ઉમેરો', kn: 'ಸ್ಮರಣ ಸೇರಿಸಿ', mr: 'स्मरण जोडा', te: 'స్మరణను జోడించండి' })}
              style={({ pressed }) => [
                styles.addBtn,
                {
                  borderColor: colors.saffron,
                  borderRadius: radii.sm,
                  opacity: pressed ? 0.65 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.addBtnText,
                  {
                    color: colors.saffronDeep,
                    fontFamily: labelFont,
                  },
                  !latin && INDIC_LABEL_RESET,
                ]}
              >
                {pick(lang, { hi: '+ स्मरण जोड़ें', en: '+ Add alarm', gu: '+ સ્મરણ ઉમેરો', kn: '+ ಸ್ಮರಣ ಸೇರಿಸಿ', mr: '+ स्मरण जोडा', te: '+ స్మరణ జోడించండి' })}
              </Text>
            </Pressable>
          ) : (
            <Text
              style={[
                styles.note,
                { color: colors.inkMuted, fontFamily: labelFont },
                !latin && INDIC_LABEL_RESET,
              ]}
            >
              {pick(lang, {
                hi: `अधिकतम ${MAX_JAPAM_ALARMS} स्मरण।`,
                en: `Up to ${MAX_JAPAM_ALARMS} alarms.`,
                gu: `વધુમાં વધુ ${MAX_JAPAM_ALARMS} સ્મરણ.`,
                kn: `ಗರಿಷ್ಠ ${MAX_JAPAM_ALARMS} ಸ್ಮರಣ.`, mr: `जास्तीत जास्त ${MAX_JAPAM_ALARMS} स्मरण.`, te: `గరిష్ఠంగా ${MAX_JAPAM_ALARMS} స్మరణలు.`,
              })}
            </Text>
          )}
        </ScrollView>
      </SafeAreaView>

      <AlarmEditorSheet
        state={editor}
        onClose={() => setEditor(null)}
        onCreate={addAlarm}
        canAdd={canAdd}
        onSave={async (id, patch) => {
          await updateAlarm(id, patch);
          setEditor(null);
        }}
        onDelete={async (id) => {
          await removeAlarm(id);
          setEditor(null);
        }}
      />
    </View>
  );
}

function AlarmRow({
  alarm,
  lang,
  nowMs,
  onPress,
  onToggle,
}: {
  alarm: JapamAlarm;
  lang: Lang;
  nowMs: number;
  onPress: () => void;
  onToggle: (next: boolean) => void;
}) {
  const { colors, typography, radii } = useTheme();
  const latin = isLatinLang(lang);
  const labelFont = latin ? typography.cardLatin.fontFamily : scriptBodyFont(lang, typography.meaning.fontFamily);
  const mantra = findJapamMantra(alarm.mantraId);
  // The a11y label stays 24 h regardless of display so tests and screen
  // readers address a stable name.
  const hh = `${alarm.time.hour}`.padStart(2, '0');
  const mm = `${alarm.time.minute}`.padStart(2, '0');

  const repeatLine = useMemo(() => {
    const parts = [repeatSummary(alarm.repeatDays, lang)];
    if (alarm.enabled) {
      const fireAt = nextAlarmFireTimestamp(alarm, new Date(nowMs));
      parts.push(describeUntilFire(fireAt, nowMs, lang));
      if (
        alarm.skipNextDate !== undefined &&
        alarm.skipNextDate >= localDateKey(new Date(nowMs))
      ) {
        const skipped = new Date(`${alarm.skipNextDate}T12:00:00`);
        const date = shortDateLabel(skipped.getTime(), lang);
        parts.push(
          pick(lang, { hi: `${date} छोड़ेंगे`, en: `skips ${date}`, gu: `${date} છોડશે`, kn: `${date} ಬಿಡಲಾಗುವುದು`, mr: `${date} वगळले जाईल`, te: `${date} దాటవేయబడుతుంది` })
        );
      }
    }
    return parts.join(' · ');
  }, [alarm, lang, nowMs]);

  return (
    <Pressable
      onPress={onPress}
      accessible={false}
      style={({ pressed }) => [
        styles.row,
        {
          backgroundColor: colors.parchmentSoft,
          borderColor: colors.divider,
          borderRadius: radii.lg,
          opacity: pressed ? 0.85 : 1,
        },
      ]}
    >
      {/* Label lives on the text block, not the row Pressable: an accessible
          row container would collapse the Switch below out of the a11y tree. */}
      <View
        style={styles.rowText}
        accessible
        accessibilityRole="button"
        accessibilityLabel={`Edit alarm at ${hh}:${mm}`}
      >
        <Text
          style={[
            styles.rowTime,
            { color: colors.ink, fontFamily: typography.readerTitle.fontFamily },
          ]}
        >
          {formatTimeLabel(alarm.time)}
        </Text>
        <Text
          style={[
            styles.rowMantra,
            { color: colors.inkSoft, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily) },
          ]}
          numberOfLines={1}
        >
          {mantra
            ? contentByLang(lang, mantra.nameHi, mantra.nameEn)
            : pick(lang, { hi: 'अज्ञात मंत्र', en: 'Unknown mantra', gu: 'અજ્ઞાત મંત્ર', kn: 'ಅಜ್ಞಾತ ಮಂತ್ರ', mr: 'अज्ञात मंत्र', te: 'తెలియని మంత్రం' })}
        </Text>
        <Text
          style={[
            styles.rowRepeat,
            { color: colors.inkMuted, fontFamily: labelFont },
            !latin && INDIC_LABEL_RESET,
          ]}
          numberOfLines={1}
        >
          {repeatLine}
        </Text>
        {alarm.label ? (
          <Text
            style={[
              styles.rowLabel,
              { color: colors.inkMuted, fontFamily: labelFont },
              !latin && INDIC_LABEL_RESET,
            ]}
            numberOfLines={1}
          >
            {alarm.label}
          </Text>
        ) : null}
      </View>
      <Switch
        value={alarm.enabled}
        onValueChange={onToggle}
        trackColor={{ false: colors.divider, true: colors.saffron }}
        thumbColor={colors.parchment}
        ios_backgroundColor={colors.divider}
        accessibilityLabel={pick(lang, { hi: 'स्मरण चालू / बंद', en: 'Toggle alarm', gu: 'સ્મરણ ચાલુ / બંધ', kn: 'ಸ್ಮರಣ ಆನ್ / ಆಫ್', mr: 'स्मरण चालू / बंद', te: 'స్మరణ ఆన్ / ఆఫ్' })}
      />
    </Pressable>
  );
}

/** Shared editor sheet — used by JapamAlarmsScreen and by JapamCounter's
 *  inline "set alarm for this mantra" entry-point (presetMantraId locks
 *  the mantra picker). */
type EditorProps = {
  state: EditorState;
  presetMantraId?: string;
  onClose: () => void;
  canAdd?: boolean;
  onCreate: (draft: AlarmDraft) => Promise<JapamAlarm | null>;
  onSave: (id: string, patch: AlarmPatch) => void;
  onDelete?: (id: string) => void;
};

export function AlarmEditorSheet({
  state,
  presetMantraId,
  canAdd = true,
  onClose,
  onCreate,
  onSave,
  onDelete,
}: EditorProps) {
  const { colors, typography, radii, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const latin = isLatinLang(lang);
  const labelFont = latin ? typography.cardLatin.fontFamily : scriptBodyFont(lang, typography.meaning.fontFamily);
  const titleFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  // Editor chrome (repeat summary, Delete/Cancel): Cormorant for English only.
  // Cormorant has no Devanagari, so hi needs the Devanagari face like labelFont;
  // gu/kn get their own script face from scriptBodyFont.
  const chromeFont = latin ? typography.cardLatin.fontFamily : scriptBodyFont(lang, typography.meaning.fontFamily);

  const pickerMantras = useMemo(
    () => japamMantras.filter((m) => getJapamAlarmSoundName(m.id) != null),
    []
  );
  const preset = pickerMantras.find((m) => m.id === presetMantraId);
  const initial = useMemo<{
    mantraId: string;
    time: TimeOfDay;
    label: string;
    days: number[];
    skipNextDate: string | undefined;
  }>(() => {
    if (state?.kind === 'edit') {
      return {
        mantraId: state.alarm.mantraId,
        time: state.alarm.time,
        label: state.alarm.label ?? '',
        days: state.alarm.repeatDays ?? [...ALL_WEEKDAYS],
        skipNextDate: state.alarm.skipNextDate,
      };
    }
    return {
      mantraId: (presetMantraId == null ? pickerMantras[0] : preset)?.id ?? '',
      time: DEFAULT_TIME,
      label: '',
      days: [...ALL_WEEKDAYS],
      skipNextDate: undefined,
    };
  }, [state, presetMantraId, preset, pickerMantras]);

  const [mantraId, setMantraId] = useState(initial.mantraId);
  const [time, setTime] = useState(initial.time);
  const [label, setLabel] = useState(initial.label);
  // Concrete weekday selection: all 7 = daily, none = once.
  const [days, setDays] = useState<number[]>(initial.days);
  const [skipNextDate, setSkipNextDate] = useState<string | undefined>(
    initial.skipNextDate
  );

  React.useEffect(() => {
    if (state) {
      setMantraId(initial.mantraId);
      setTime(initial.time);
      setLabel(initial.label);
      setDays(initial.days);
      setSkipNextDate(initial.skipNextDate);
    }
  }, [state, initial]);

  const visible = state !== null;
  const recorded = pickerMantras.some((m) => m.id === mantraId);
  // An existing alarm can keep its saved mantra, even if it has no alarm clip.
  const keepLegacy = state?.kind === 'edit' && state.alarm.mantraId === mantraId && !recorded;
  const canConfirm = recorded || keepLegacy;
  const legacyMantra = useMemo(
    () => keepLegacy ? findJapamMantra(mantraId) : undefined,
    [keepLegacy, mantraId]
  );
  const nowMs = useNowTick(30_000, visible);

  const repeatDaysValue = useMemo(
    () => (days.length === 7 ? undefined : normalizeRepeatDays(days)),
    [days]
  );

  const toggleDay = useCallback((day: number) => {
    // A changed pattern redefines which occurrence is "next" — drop any skip.
    setSkipNextDate(undefined);
    setDays((prev) =>
      prev.includes(day) ? prev.filter((d) => d !== day) : [...prev, day]
    );
  }, []);

  const onChangeTime = useCallback((next: TimeOfDay) => {
    setSkipNextDate(undefined);
    setTime(next);
  }, []);

  // Next fire (with the pending skip) drives the "rings in …" preview; the
  // next fire WITHOUT it is the occurrence the skip button offers to skip.
  const previewFireAt = useMemo(
    () =>
      nextAlarmFireTimestamp(
        { time, repeatDays: repeatDaysValue, skipNextDate },
        new Date(nowMs)
      ),
    [time, repeatDaysValue, skipNextDate, nowMs]
  );
  const skipCandidateTs = useMemo(
    () =>
      nextAlarmFireTimestamp(
        { time, repeatDays: repeatDaysValue },
        new Date(nowMs)
      ),
    [time, repeatDaysValue, nowMs]
  );

  const isOnce = days.length === 0;
  const canSkip = state?.kind === 'edit' && !isOnce;

  const onToggleSkip = useCallback(() => {
    setSkipNextDate((cur) =>
      cur !== undefined ? undefined : localDateKey(new Date(skipCandidateTs))
    );
  }, [skipCandidateTs]);

  const attempt = React.useRef<symbol | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [refused, setRefused] = useState(false);
  const close = () => {
    attempt.current = null;
    setRefused(false);
    setSubmitting(false);
    onClose();
  };

  const onConfirm = async () => {
    if (!state || !canConfirm || attempt.current) return;
    if (state.kind === 'edit') {
      onSave(state.alarm.id, {
        mantraId,
        time,
        label,
        repeatDays: repeatDaysValue ?? null,
        skipNextDate: skipNextDate ?? null,
      });
    } else {
      const token = Symbol();
      attempt.current = token;
      setSubmitting(true);
      try {
        const alarm = await onCreate({
          mantraId,
          time,
          ...(label.trim() ? { label: label.trim() } : {}),
          ...(repeatDaysValue !== undefined ? { repeatDays: repeatDaysValue } : {}),
        });
        if (attempt.current !== token) return;
        if (alarm === null) setRefused(true);
        else close();
      } finally {
        if (attempt.current === token) {
          attempt.current = null;
          setSubmitting(false);
        }
      }
    }
  };

  const dayLetters = dayLettersFor(lang);

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={close}
    >
      <View
        style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}
      >
        <Pressable
          style={StyleSheet.absoluteFill}
          onPress={close}
          accessibilityRole="button"
          accessibilityLabel="Close alarm editor"
        />
        <View
          style={[
            styles.editorCard,
            {
              backgroundColor: colors.parchment,
              borderColor: colors.cardActiveBorder,
              borderRadius: radii.lg,
            },
          ]}
        >
          <ScrollView
            contentContainerStyle={[styles.editorScroll, { padding: spacing.xxl }]}
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
          >
          <Text
            style={[
              styles.editorTitle,
              { color: colors.ink, fontFamily: titleFont },
            ]}
          >
            {state?.kind === 'edit'
              ? pick(lang, { hi: 'स्मरण सम्पादन', en: 'Edit alarm', gu: 'સ્મરણ સંપાદન', kn: 'ಸ್ಮರಣ ಸಂಪಾದನೆ', mr: 'स्मरण संपादन', te: 'స్మరణ సవరణ' })
              : pick(lang, { hi: 'नया स्मरण', en: 'New alarm', gu: 'નવું સ્મરણ', kn: 'ಹೊಸ ಸ್ಮರಣ', mr: 'नवीन स्मरण', te: 'కొత్త స్మరణ' })}
          </Text>

          <View style={styles.editorBlock}>
            <Text
              style={[
                styles.editorLabel,
                { color: colors.inkMuted, fontFamily: labelFont },
                !latin && INDIC_LABEL_RESET,
              ]}
            >
              {pick(lang, { hi: 'समय', en: 'Time', gu: 'સમય', kn: 'ಸಮಯ', mr: 'वेळ', te: 'సమయం' })}
            </Text>
            <TimeStepper value={time} onChange={onChangeTime} minuteStep={1} />
          </View>

          <View style={styles.editorBlock}>
            <Text
              style={[
                styles.editorLabel,
                { color: colors.inkMuted, fontFamily: labelFont },
                !latin && INDIC_LABEL_RESET,
              ]}
            >
              {pick(lang, { hi: 'दोहराव', en: 'Repeat', gu: 'પુનરાવર્તન', kn: 'ಪುನರಾವರ್ತನೆ', mr: 'पुनरावृत्ती', te: 'పునరావృతం' })}
            </Text>
            <View style={styles.dayChipsRow}>
              {ALL_WEEKDAYS.map((day) => {
                const selected = days.includes(day);
                return (
                  <Pressable
                    key={day}
                    onPress={() => toggleDay(day)}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: selected }}
                    accessibilityLabel={`Repeat ${
                      ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'][day]
                    }`}
                    hitSlop={4}
                    style={({ pressed }) => [
                      styles.dayChip,
                      {
                        borderColor: selected ? colors.saffron : colors.divider,
                        backgroundColor: selected
                          ? 'rgba(184, 98, 27, 0.10)'
                          : colors.parchmentSoft,
                        opacity: pressed ? 0.7 : 1,
                      },
                    ]}
                  >
                    <Text
                      style={[
                        styles.dayChipText,
                        {
                          color: selected ? colors.saffronDeep : colors.inkMuted,
                          fontFamily: chromeFont,
                        },
                      ]}
                    >
                      {dayLetters[day]}
                    </Text>
                  </Pressable>
                );
              })}
            </View>
            <Text
              style={[
                styles.repeatSummary,
                { color: colors.inkMuted, fontFamily: chromeFont },
              ]}
            >
              {repeatSummary(repeatDaysValue, lang)}
              {isOnce
                ? pick(lang, {
                    hi: ' — बजने के बाद बंद हो जायेगा',
                    en: ' — turns off after ringing',
                    gu: ' — વાગ્યા પછી બંધ થઈ જશે',
                    kn: ' — ಮೊಳಗಿದ ನಂತರ ಆಫ್ ಆಗುತ್ತದೆ', mr: ' — वाजल्यानंतर बंद होईल', te: ' — మోగిన తర్వాత ఆఫ్ అవుతుంది',
                  })
                : ''}
            </Text>
          </View>

          {!preset && pickerMantras.length > 0 && (
            <View style={styles.editorBlock}>
              <Text
                style={[
                  styles.editorLabel,
                  { color: colors.inkMuted, fontFamily: labelFont },
                  !latin && INDIC_LABEL_RESET,
                ]}
              >
                {pick(lang, { hi: 'मंत्र', en: 'Mantra', gu: 'મંત્ર', kn: 'ಮಂತ್ರ', mr: 'मंत्र', te: 'మంత్రం' })}
              </Text>
              <View style={styles.mantraChipsRow}>
                {pickerMantras.map((m) => {
                  const selected = m.id === mantraId;
                  const name = contentByLang(lang, m.nameHi, m.nameEn);
                  return (
                    <Pressable
                      key={m.id}
                      onPress={() => setMantraId(m.id)}
                      accessibilityRole="radio"
                      accessibilityState={{ checked: selected }}
                      accessibilityLabel={name}
                      style={({ pressed }) => [
                        styles.mantraChip,
                        {
                          borderColor: selected
                            ? colors.saffron
                            : colors.divider,
                          backgroundColor: selected
                            ? 'rgba(184, 98, 27, 0.10)'
                            : colors.parchmentSoft,
                          borderRadius: radii.sm,
                          opacity: pressed ? 0.7 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.mantraChipText,
                          {
                            color: selected ? colors.saffronDeep : colors.ink,
                            fontFamily: titleFont,
                          },
                        ]}
                      >
                        {name}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          )}

          {preset && (
            <Text style={[styles.alarmSound, { color: colors.ink, fontFamily: titleFont }]}>
              {contentByLang(lang, preset.nameHi, preset.nameEn)}
            </Text>
          )}
          {keepLegacy && (
            <Text style={[styles.alarmSound, { color: colors.inkMuted, fontFamily: chromeFont }]}>
              {legacyMantra ? contentByLang(lang, legacyMantra.nameHi, legacyMantra.nameEn) : mantraId}
              {' · '}
              {pick(lang, {
                hi: 'डिफ़ॉल्ट अलार्म ध्वनि', en: 'Default alarm tone',
                gu: 'ડિફૉલ્ટ અલાર્મ ટોન', kn: 'ಡೀಫಾಲ್ಟ್ ಅಲಾರಂ ಧ್ವನಿ', mr: 'डीफॉल्ट अलार्म ध्वनी', te: 'డిఫాల్ట్ అలారం ధ్వని',
              })}
            </Text>
          )}
          {pickerMantras.length === 0 && !keepLegacy && (
            <Text style={[styles.alarmSound, { color: colors.inkMuted, fontFamily: chromeFont }]}>
              {pick(lang, {
                hi: 'अलार्म के लिए कोई मंत्र रिकॉर्डिंग उपलब्ध नहीं है।',
                en: 'No mantra recordings are available for alarms.',
                gu: 'અલાર્મ માટે કોઈ મંત્રનું રેકોર્ડિંગ ઉપલબ્ધ નથી.',
                kn: 'ಅಲಾರಂಗೆ ಯಾವುದೇ ಮಂತ್ರದ ರೆಕಾರ್ಡಿಂಗ್ ಲಭ್ಯವಿಲ್ಲ.',
                mr: 'अलार्मसाठी कोणतेही मंत्र रेकॉर्डिंग उपलब्ध नाही.',
                te: 'అలారం కోసం ఏ మంత్ర రికార్డింగ్ అందుబాటులో లేదు.',
              })}
            </Text>
          )}

          <View style={styles.editorBlock}>
            <Text
              style={[
                styles.editorLabel,
                { color: colors.inkMuted, fontFamily: labelFont },
                !latin && INDIC_LABEL_RESET,
              ]}
            >
              {pick(lang, { hi: 'नाम (वैकल्पिक)', en: 'Label (optional)', gu: 'નામ (વૈકલ્પિક)', kn: 'ಹೆಸರು (ಐಚ್ಛಿಕ)', mr: 'नाव (ऐच्छिक)', te: 'పేరు (ఐచ్ఛికం)' })}
            </Text>
            <TextInput
              value={label}
              onChangeText={setLabel}
              placeholder={pick(lang, { hi: 'जैसे — ब्रह्ममुहूर्त', en: 'e.g. Brahmamuhurta', gu: 'જેમ કે — બ્રહ્મમુહૂર્ત', kn: 'ಉದಾ — ಬ್ರಹ್ಮಮುಹೂರ್ತ', mr: 'उदा. — ब्रह्ममुहूर्त', te: 'ఉదా — బ్రహ్మముహూర్తం' })}
              placeholderTextColor={colors.inkMuted}
              maxLength={40}
              returnKeyType="done"
              accessibilityLabel={pick(lang, { hi: 'स्मरण का नाम', en: 'Alarm label', gu: 'સ્મરણનું નામ', kn: 'ಸ್ಮರಣದ ಹೆಸರು', mr: 'स्मरणाचे नाव', te: 'స్మరణ పేరు' })}
              style={[
                styles.labelInput,
                {
                  color: colors.ink,
                  borderColor: colors.divider,
                  backgroundColor: colors.parchmentSoft,
                  borderRadius: radii.sm,
                  fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
                },
              ]}
            />
          </View>

          {canSkip && (
            <Pressable
              onPress={onToggleSkip}
              accessibilityRole="button"
              accessibilityState={{ selected: skipNextDate !== undefined }}
              accessibilityLabel={pick(lang, { hi: 'अगली बार छोड़ें', en: 'Skip next alarm', gu: 'આગલી વાર છોડો', kn: 'ಮುಂದಿನ ಬಾರಿ ಬಿಡಿ', mr: 'पुढच्या वेळी वगळा', te: 'తదుపరిసారి దాటవేయండి' })}
              style={({ pressed }) => [
                styles.skipBtn,
                {
                  borderColor:
                    skipNextDate !== undefined ? colors.saffron : colors.divider,
                  backgroundColor:
                    skipNextDate !== undefined
                      ? 'rgba(184, 98, 27, 0.10)'
                      : colors.parchmentSoft,
                  borderRadius: radii.sm,
                  opacity: pressed ? 0.7 : 1,
                },
              ]}
            >
              <Text
                style={[
                  styles.skipBtnText,
                  {
                    color:
                      skipNextDate !== undefined
                        ? colors.saffronDeep
                        : colors.inkSoft,
                    fontFamily: chromeFont,
                  },
                ]}
              >
                {skipNextDate !== undefined
                  ? (() => {
                      const date = shortDateLabel(new Date(`${skipNextDate}T12:00:00`).getTime(), lang);
                      return pick(lang, {
                        hi: `छोड़ेंगे: ${date} ✓`,
                        en: `Skipping ${date} ✓`,
                        gu: `છોડશે: ${date} ✓`,
                        kn: `ಬಿಡಲಾಗುವುದು: ${date} ✓`, mr: `वगळणार: ${date} ✓`, te: `దాటవేయబడుతుంది: ${date} ✓`,
                      });
                    })()
                  : (() => {
                      const date = shortDateLabel(skipCandidateTs, lang);
                      return pick(lang, {
                        hi: `अगली बार छोड़ें (${date})`,
                        en: `Skip next (${date})`,
                        gu: `આગલી વાર છોડો (${date})`,
                        kn: `ಮುಂದಿನ ಬಾರಿ ಬಿಡಿ (${date})`, mr: `पुढच्या वेळी वगळा (${date})`, te: `తదుపరిసారి దాటవేయండి (${date})`,
                      });
                    })()}
              </Text>
            </Pressable>
          )}

          <Text
            style={[
              styles.previewText,
              { color: colors.inkSoft, fontFamily: chromeFont },
            ]}
            accessibilityLabel="Next ring preview"
          >
            {(() => {
              const at = formatTimeLabel(time);
              const until = describeUntilFire(previewFireAt, nowMs, lang);
              return pick(lang, {
                hi: `${at} — ${until} बजेगा`,
                en: `Rings ${until} — at ${at}`,
                gu: `${at} — ${until} વાગશે`,
                kn: `${at} — ${until} ಮೊಳಗುತ್ತದೆ`, mr: `${at} — ${until} वाजेल`, te: `${at} — ${until} మోగుతుంది`,
              });
            })()}
          </Text>

          {refused && (
            <View style={styles.editorBlock}>
              <Text accessibilityRole="alert" accessibilityLiveRegion="polite"
                style={[styles.permissionText, { color: colors.ink, fontFamily: labelFont }]}>
                {canAdd ? pick(lang, {
                  en: 'Open Settings and allow alarms or notifications, then tap Add again.',
                  hi: 'सेटिंग्स में अलार्म या सूचनाओं की अनुमति दें, फिर जोड़ें दबाएँ।',
                  gu: 'સેટિંગ્સમાં અલાર્મ અથવા સૂચનાઓની પરવાનગી આપો, પછી ફરી ઉમેરો દબાવો.',
                  kn: 'ಸೆಟ್ಟಿಂಗ್ಸ್‌ನಲ್ಲಿ ಅಲಾರಂ ಅಥವಾ ಸೂಚನೆಗಳಿಗೆ ಅನುಮತಿ ನೀಡಿ, ನಂತರ ಮತ್ತೆ ಸೇರಿಸಿ ಒತ್ತಿ.',
                  mr: 'सेटिंग्जमध्ये अलार्म किंवा सूचनांना परवानगी द्या, मग पुन्हा जोडा दाबा.',
                  te: 'సెట్టింగ్‌లలో అలారాలు లేదా నోటిఫికేషన్‌లను అనుమతించి, మళ్లీ జోడించండి నొక్కండి.',
                }) : pick(lang, {
                  en: 'You have 8 alarms. Remove one before adding another.',
                  hi: 'आपके 8 स्मरण हैं। नया जोड़ने से पहले एक हटाएँ।',
                  gu: 'તમારી પાસે 8 સ્મરણ છે. નવું ઉમેરતાં પહેલાં એક દૂર કરો.',
                  kn: 'ನಿಮ್ಮ ಬಳಿ 8 ಸ್ಮರಣಗಳಿವೆ. ಹೊಸದನ್ನು ಸೇರಿಸುವ ಮೊದಲು ಒಂದನ್ನು ತೆಗೆದುಹಾಕಿ.',
                  mr: 'तुमचे 8 स्मरण आहेत. नवीन जोडण्यापूर्वी एक काढा.',
                  te: 'మీకు 8 స్మరణలు ఉన్నాయి. కొత్తది జోడించే ముందు ఒకటి తీసివేయండి.',
                })}
              </Text>
              {canAdd && (
                <Pressable accessibilityRole="button" onPress={() => Linking.openSettings().catch(() => undefined)}
                  style={styles.editorCancel}>
                  <Text style={[styles.editorCancelText, { color: colors.saffronDeep, fontFamily: labelFont }]}>
                    {pick(lang, { en: 'Open Settings', hi: 'सेटिंग्स खोलें', gu: 'સેટિંગ્સ ખોલો', kn: 'ಸೆಟ್ಟಿಂಗ್ಸ್ ತೆರೆಯಿರಿ', mr: 'सेटिंग्ज उघडा', te: 'సెట్టింగ్‌లు తెరవండి' })}
                  </Text>
                </Pressable>
              )}
            </View>
          )}

          <Pressable
            onPress={onConfirm}
            disabled={!canConfirm || submitting}
            accessibilityState={{ disabled: !canConfirm || submitting }}
            accessibilityRole="button"
            accessibilityLabel="Confirm alarm"
            style={({ pressed }) => [
              styles.editorPrimary,
              !canConfirm && { opacity: 0.45 },
              {
                backgroundColor: colors.saffron,
                borderRadius: radii.md,
              },
              pressed && { opacity: 0.85 },
            ]}
          >
            <Text
              style={[
                styles.editorPrimaryText,
                {
                  color: colors.onPrimary,
                  fontFamily: titleFont,
                },
              ]}
            >
              {state?.kind === 'edit'
                ? pick(lang, { hi: 'सहेजें', en: 'Save', gu: 'સાચવો', kn: 'ಉಳಿಸಿ', mr: 'जतन करा', te: 'సేవ్ చేయండి' })
                : pick(lang, { hi: 'जोड़ें', en: 'Add', gu: 'ઉમેરો', kn: 'ಸೇರಿಸಿ', mr: 'जोडा', te: 'జోడించండి' })}
            </Text>
          </Pressable>

          {state?.kind === 'edit' && onDelete && (
            <Pressable
              onPress={() => onDelete(state.alarm.id)}
              style={styles.editorDelete}
              hitSlop={8}
            >
              <Text
                style={[
                  styles.editorDeleteText,
                  { color: colors.inkMuted, fontFamily: chromeFont },
                ]}
              >
                {pick(lang, { hi: 'हटायें', en: 'Delete', gu: 'દૂર કરો', kn: 'ತೆಗೆದುಹಾಕಿ', mr: 'काढून टाका', te: 'తొలగించండి' })}
              </Text>
            </Pressable>
          )}

          <Pressable onPress={close} style={styles.editorCancel} hitSlop={8}>
            <Text
              style={[
                styles.editorCancelText,
                { color: colors.inkMuted, fontFamily: chromeFont },
              ]}
            >
              {pick(lang, { hi: 'रद्द करें', en: 'Cancel', gu: 'રદ કરો', kn: 'ರದ್ದುಮಾಡಿ', mr: 'रद्द करा', te: 'రద్దు చేయండి' })}
            </Text>
          </Pressable>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  topBar: {
    paddingHorizontal: spacing.readingGutter,
    paddingTop: 8,
    paddingBottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  back: {
    width: 44,
    height: 44,
    borderRadius: 22,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  backGlyph: {
    fontSize: 22,
    lineHeight: 24,
    marginTop: -2,
    includeFontPadding: false,
  },
  backSpacer: { width: 44, height: 44 },
  titleBlock: { flex: 1, alignItems: 'center' },
  titleHi: { fontSize: 18, textAlign: 'center', includeFontPadding: false },
  titleEn: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 2,
    fontStyle: 'italic',
    includeFontPadding: false,
  },
  scroll: { paddingTop: 6, gap: 14 },
  intro: {
    fontSize: 13,
    lineHeight: 20,
    includeFontPadding: false,
    marginTop: 2,
  },
  list: { gap: 10 },
  row: {
    borderWidth: 1,
    paddingVertical: 14,
    paddingHorizontal: 16,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  rowText: { flex: 1, gap: 2 },
  rowTime: { fontSize: 28, includeFontPadding: false },
  rowMantra: { fontSize: 14, includeFontPadding: false },
  rowRepeat: { fontSize: 11, letterSpacing: 0.4, includeFontPadding: false },
  rowLabel: {
    fontSize: 11,
    letterSpacing: 1.2,
    textTransform: 'uppercase',
    includeFontPadding: false,
    marginTop: 2,
  },
  emptyCard: {
    borderWidth: 1,
    paddingVertical: 22,
    paddingHorizontal: 18,
    alignItems: 'center',
    gap: 6,
  },
  emptyTitle: { fontSize: 16, includeFontPadding: false },
  emptyBody: {
    fontSize: 13,
    fontStyle: 'italic',
    textAlign: 'center',
    includeFontPadding: false,
  },
  addBtn: {
    marginTop: 4,
    alignSelf: 'flex-start',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderWidth: 1,
  },
  addBtnText: {
    fontSize: 12,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  permissionBanner: { padding: 12, borderWidth: 1 },
  permissionText: { fontSize: 13, lineHeight: 20, includeFontPadding: false },
  note: {
    fontSize: 11,
    letterSpacing: 1.4,
    marginTop: 6,
    includeFontPadding: false,
  },
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
  },
  editorCard: {
    width: '100%',
    maxWidth: 380,
    maxHeight: '88%',
    borderWidth: 1,
  },
  editorScroll: { gap: 14 },
  editorTitle: { fontSize: 18, textAlign: 'center', includeFontPadding: false },
  editorBlock: { gap: 8, alignItems: 'center' },
  editorLabel: {
    fontSize: 11,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    includeFontPadding: false,
    alignSelf: 'flex-start',
  },
  dayChipsRow: {
    flexDirection: 'row',
    gap: 6,
    alignSelf: 'stretch',
    justifyContent: 'center',
  },
  dayChip: {
    width: 38,
    height: 38,
    borderRadius: 19,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayChipText: { fontSize: 13, includeFontPadding: false },
  repeatSummary: {
    fontSize: 11,
    fontStyle: 'italic',
    includeFontPadding: false,
  },
  labelInput: {
    alignSelf: 'stretch',
    borderWidth: 1,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 14,
    minHeight: 44,
  },
  skipBtn: {
    alignSelf: 'center',
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    minHeight: 40,
    justifyContent: 'center',
  },
  skipBtnText: { fontSize: 12, includeFontPadding: false },
  previewText: {
    fontSize: 12,
    textAlign: 'center',
    includeFontPadding: false,
  },
  mantraChipsRow: { flexDirection: 'row', flexWrap: 'wrap', alignSelf: 'stretch', gap: 8 },
  mantraChip: {
    maxWidth: '100%',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    minWidth: 100,
  },
  mantraChipText: { fontSize: 14, includeFontPadding: false },
  alarmSound: { fontSize: 14, textAlign: 'center' },
  editorPrimary: {
    marginTop: 6,
    paddingVertical: 13,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorPrimaryText: { fontSize: 15, includeFontPadding: false },
  editorDelete: {
    paddingVertical: 10,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorDeleteText: {
    fontSize: 13,
    fontStyle: 'italic',
    includeFontPadding: false,
  },
  editorCancel: {
    paddingVertical: 10,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editorCancelText: { fontSize: 13, fontStyle: 'italic', opacity: 0.85 },
});
