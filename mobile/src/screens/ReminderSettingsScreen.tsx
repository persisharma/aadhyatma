import React, { useCallback } from 'react';
import {
  Linking,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  View,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { spacing } from '@/theme/spacing';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { pick } from '@/utils/localize';
import { fontFamilies } from '@/theme/typography';
import { scriptBodyFont } from '@/utils/langType';
import { useNotificationPreferences } from '@/contexts/NotificationPreferencesContext';
import { useSadhana } from '@/contexts/SadhanaContext';
import { MAX_REMINDER_TIMES, type TimeOfDay } from '@/notifications/pure';
import { FESTIVE_HOUR, FESTIVE_MINUTE } from '@/notifications/festiveReminderPure';
import { FESTIVE_REMINDERS } from '@/notifications/festiveReminders';
import TimeStepper from '@/components/TimeStepper';
import RemindersOverview from '@/components/RemindersOverview';
import { orderTitlesByLanguage } from '@/utils/titleByLanguage';
import type { MoreStackParamList } from '@/navigation/types';
import { useTourTarget, scrollNodeIntoView } from '@/components/tour/tourTargets';

type Props = NativeStackScreenProps<MoreStackParamList, 'Reminders'>;

const DEFAULT_NEW_TIME: TimeOfDay = { hour: 18, minute: 0 };

/** The festive fire time, read off the planner so the copy can't drift from it. */
const FESTIVE_CLOCK = `${`${FESTIVE_HOUR}`.padStart(2, '0')}:${`${FESTIVE_MINUTE}`.padStart(2, '0')}`;
const FESTIVE_COUNT = FESTIVE_REMINDERS.length;

export default function ReminderSettingsScreen({ navigation }: Props) {
  const { colors, typography, spacing, radii } = useTheme();
  // Feature-tour spotlight anchors (design.md §47): the daily-verse toggle card
  // and the times card (which can sit below the fold → scroll it into view).
  const remindersScrollRef = React.useRef<ScrollView>(null);
  const reminderToggleRef = useTourTarget('reminderToggle');
  const reminderTimesRef = useTourTarget('reminderTimes', (ref) => scrollNodeIntoView(remindersScrollRef, ref));
  const { lang } = useGitaLanguage();
  const {
    prefs,
    permissionStatus,
    canAskAgain,
    isLoading,
    setDailyVerseEnabled,
    setFestiveRemindersEnabled,
    setTimes,
  } = useNotificationPreferences();
  // The sankalp reminder fires at the first time below even while the daily
  // verse is off (SadhanaReminderScheduler), so the times stay editable then.
  const { activeEnrollments, reminderProgramIds } = useSadhana();
  const sankalpUsesTimes = activeEnrollments.some(
    (enrollment) => enrollment.status === 'active' && reminderProgramIds.includes(enrollment.programId),
  );
  const timesInUse = prefs.dailyVerseEnabled || sankalpUsesTimes;

  const scriptSerifBold =
    lang === 'gu' ? fontFamilies.gujaratiBold : lang === 'kn' ? fontFamilies.kannadaBold : lang === 'te' ? fontFamilies.teluguBold : null;
  const screenTitle = orderTitlesByLanguage(lang, 'स्मरण', 'Reminders', {
    devPrimary: 22,
    devSecondary: 14,
    latPrimary: 22,
    latSecondary: 14,
  });

  const onToggle = useCallback(
    async (next: boolean) => {
      await setDailyVerseEnabled(next);
    },
    [setDailyVerseEnabled]
  );

  const onToggleFestive = useCallback(
    async (next: boolean) => {
      await setFestiveRemindersEnabled(next);
    },
    [setFestiveRemindersEnabled]
  );

  // The banner has two jobs, because "denied" has two flavours. While the OS
  // prompt is still available (a single refusal on Android, where the system
  // allows one more ask) the useful action is to ask again — `setDailyVerseEnabled`
  // re-requests and switches the reminder on if granted. Once the OS is done
  // asking, Settings is the only path left.
  const onFixPermission = useCallback(() => {
    if (canAskAgain) {
      void setDailyVerseEnabled(true);
      return;
    }
    Linking.openSettings().catch(() => undefined);
  }, [canAskAgain, setDailyVerseEnabled]);

  // Same two jobs as the daily-verse banner, but re-asking switches festival
  // reminders on (not the daily verse).
  const onFixFestivePermission = useCallback(() => {
    if (canAskAgain) {
      void setFestiveRemindersEnabled(true);
      return;
    }
    Linking.openSettings().catch(() => undefined);
  }, [canAskAgain, setFestiveRemindersEnabled]);

  // The denied-permission banner: shared by every switch that needs the OS grant,
  // so the reason sits next to the switch that bounced back.
  const permissionBanner = (onPress: () => void) => (
          <Pressable
            onPress={onPress}
            accessibilityRole="button"
            accessibilityLabel={
              canAskAgain
                ? pick(lang, { hi: 'सूचना की अनुमति दें', en: 'Allow notifications', gu: 'સૂચનાની પરવાનગી આપો', kn: 'ಅಧಿಸೂಚನೆಗೆ ಅನುಮತಿ ನೀಡಿ', mr: 'सूचनांना परवानगी द्या', te: 'నోటిఫికేషన్‌లకు అనుమతి ఇవ్వండి' })
                : pick(lang, { hi: 'सिस्टम सेटिंग्स खोलें', en: 'Open system settings', gu: 'સિસ્ટમ સેટિંગ્સ ખોલો', kn: 'ಸಿಸ್ಟಮ್ ಸೆಟ್ಟಿಂಗ್ಸ್ ತೆರೆಯಿರಿ', mr: 'सिस्टम सेटिंग्ज उघडा', te: 'సిస్టమ్ సెట్టింగ్‌లు తెరవండి' })
            }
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
                  fontFamily: typography.meaning.fontFamily,
                },
              ]}
            >
              {canAskAgain
                ? pick(lang, { hi: 'सूचना अनुमति बंद है — अनुमति देने के लिए टैप करें।', en: 'Notifications are off. Tap to allow them.', gu: 'સૂચના પરવાનગી બંધ છે — પરવાનગી આપવા માટે ટૅપ કરો.', kn: 'ಅಧಿಸೂಚನೆ ಅನುಮತಿ ಆಫ್ ಆಗಿದೆ — ಅನುಮತಿ ನೀಡಲು ಟ್ಯಾಪ್ ಮಾಡಿ.', mr: 'सूचना परवानगी बंद आहे — परवानगी देण्यासाठी टॅप करा.', te: 'నోటిఫికేషన్ అనుమతి ఆఫ్‌లో ఉంది — అనుమతించడానికి ట్యాప్ చేయండి.' })
                : pick(lang, { hi: 'सूचना अनुमति बंद है — सेटिंग्स में जाकर खोलें।', en: 'Notifications are disabled. Tap to open Settings.', gu: 'સૂચના પરવાનગી બંધ છે — સેટિંગ્સમાં જઈને ખોલો.', kn: 'ಅಧಿಸೂಚನೆ ಅನುಮತಿ ಆಫ್ ಆಗಿದೆ — ಸೆಟ್ಟಿಂಗ್ಸ್ ತೆರೆಯಲು ಟ್ಯಾಪ್ ಮಾಡಿ.', mr: 'सूचना परवानगी बंद आहे — सेटिंग्ज उघडण्यासाठी टॅप करा.', te: 'నోటిఫికేషన్ అనుమతి ఆఫ్‌లో ఉంది — సెట్టింగ్‌లు తెరవడానికి ట్యాప్ చేయండి.' })}
            </Text>
          </Pressable>
  );

  const updateAt = useCallback(
    async (index: number, time: TimeOfDay) => {
      const next = prefs.times.map((t, i) => (i === index ? time : t));
      await setTimes(next);
    },
    [prefs.times, setTimes]
  );

  const removeAt = useCallback(
    async (index: number) => {
      const next = prefs.times.filter((_, i) => i !== index);
      await setTimes(next);
    },
    [prefs.times, setTimes]
  );

  const addTime = useCallback(async () => {
    // Suggest a time that doesn't collide with an existing reminder. Fall back
    // to the default; setTimes will dedupe if the user already has it set.
    const existing = new Set(prefs.times.map((t) => t.hour * 60 + t.minute));
    let candidate: TimeOfDay = DEFAULT_NEW_TIME;
    if (existing.has(candidate.hour * 60 + candidate.minute)) {
      for (let h = 0; h < 24; h += 1) {
        const trial = { hour: h, minute: 0 };
        if (!existing.has(trial.hour * 60 + trial.minute)) {
          candidate = trial;
          break;
        }
      }
    }
    await setTimes([...prefs.times, candidate]);
  }, [prefs.times, setTimes]);

  const canAdd = prefs.times.length < MAX_REMINDER_TIMES;
  const canRemove = prefs.times.length > 1;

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
            accessibilityLabel={pick(lang, { hi: 'वापस', en: 'Back', gu: 'પાછા', kn: 'ಹಿಂದೆ', mr: 'मागे', te: 'వెనుకకు' })}
            hitSlop={16}
            style={({ pressed }) => [
              styles.back,
              { backgroundColor: colors.parchmentSoft, borderColor: colors.divider },
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={[styles.backGlyph, { color: colors.inkSoft }]}>‹</Text>
          </Pressable>
          <View style={styles.titleBlock}>
            <Text
              style={[
                styles.titleHi,
                {
                  color: colors.ink,
                  fontFamily: screenTitle.primary.fontFamily,
                  fontSize: screenTitle.primary.fontSize,
                  fontStyle: screenTitle.primary.fontStyle,
                },
              ]}
            >
              {screenTitle.primary.text}
            </Text>
            <Text
              style={[
                styles.titleEn,
                {
                  color: colors.inkMuted,
                  fontFamily: screenTitle.secondary.fontFamily,
                  fontSize: screenTitle.secondary.fontSize,
                  fontStyle: screenTitle.secondary.fontStyle,
                },
              ]}
            >
              {screenTitle.secondary.text}
            </Text>
          </View>
          <View style={styles.backSpacer} />
        </View>

        <ScrollView
          ref={remindersScrollRef}
          contentContainerStyle={[
            styles.scroll,
            { paddingHorizontal: spacing.xxl, paddingBottom: spacing.xxl * 2 },
          ]}
          showsVerticalScrollIndicator={false}
        >
          {/* Daily verse toggle */}
          <View
            ref={reminderToggleRef}
            collapsable={false}
            style={[
              styles.card,
              {
                backgroundColor: colors.parchmentSoft,
                borderColor: colors.divider,
                borderRadius: radii.lg,
              },
            ]}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardTextBlock}>
                <Text
                  style={[
                    styles.cardTitle,
                    { color: colors.ink, fontFamily: scriptSerifBold ?? typography.readerTitle.fontFamily },
                  ]}
                >
                  {pick(lang, { hi: 'दैनिक श्लोक', en: 'Daily verse', gu: 'દૈનિક શ્લોક', kn: 'ದೈನಿಕ ಶ್ಲೋಕ', mr: 'दैनिक श्लोक', te: 'దైనిక శ్లోకం' })}
                </Text>
                <Text
                  style={[
                    styles.cardSub,
                    {
                      color: colors.inkMuted,
                      fontFamily: typography.meaning.fontFamily,
                    },
                  ]}
                >
                  {pick(lang, { hi: 'चुने हुए समयों पर श्लोक स्क्रीन पर आएँगे।', en: 'A verse at every time you choose.', gu: 'પસંદ કરેલા સમયે શ્લોક સ્ક્રીન પર આવશે.', kn: 'ಆಯ್ಕೆಮಾಡಿದ ಸಮಯಗಳಲ್ಲಿ ಶ್ಲೋಕ ಪರದೆಯಲ್ಲಿ ಬರುತ್ತದೆ.', mr: 'निवडलेल्या वेळी श्लोक स्क्रीनवर येईल.', te: 'ఎంచుకున్న సమయాల్లో శ్లోకం స్క్రీన్‌పై వస్తుంది.' })}
                </Text>
              </View>
              <Switch
                value={prefs.dailyVerseEnabled}
                onValueChange={onToggle}
                disabled={isLoading}
                trackColor={{ false: colors.divider, true: colors.saffron }}
                thumbColor={colors.parchment}
                ios_backgroundColor={colors.divider}
                accessibilityLabel={pick(lang, { hi: 'दैनिक श्लोक चालू / बंद', en: 'Toggle daily verse', gu: 'દૈનિક શ્લોક ચાલુ / બંધ', kn: 'ದೈನಿಕ ಶ್ಲೋಕ ಆನ್ / ಆಫ್', mr: 'दैनिक श्लोक चालू / बंद', te: 'దైనిక శ్లోకం ఆన్ / ఆఫ్' })}
              />
            </View>

            {permissionStatus === 'denied' && permissionBanner(onFixPermission)}
          </View>

          {/* Times picker — supports multiple reminders */}
          <View
            ref={reminderTimesRef}
            collapsable={false}
            style={[
              styles.card,
              {
                backgroundColor: colors.parchmentSoft,
                borderColor: colors.divider,
                borderRadius: radii.lg,
              },
            ]}
          >
            <Text
              style={[
                styles.cardTitle,
                { color: colors.ink, fontFamily: scriptSerifBold ?? typography.readerTitle.fontFamily },
              ]}
            >
              {pick(lang, { hi: 'समय', en: 'Times', gu: 'સમય', kn: 'ಸಮಯ', mr: 'वेळ', te: 'సమయాలు' })}
            </Text>
            <Text
              style={[
                styles.cardSub,
                { color: colors.inkMuted, fontFamily: typography.meaning.fontFamily },
              ]}
            >
              {pick(lang, { hi: `जब आप रोज़ श्लोक प्राप्त करना चाहें। अधिकतम ${MAX_REMINDER_TIMES} समय जोड़ सकते हैं।`, en: `When the daily verse arrives. Add up to ${MAX_REMINDER_TIMES}.`, gu: `તમે રોજ શ્લોક મેળવવા માગો ત્યારે. વધુમાં વધુ ${MAX_REMINDER_TIMES} સમય ઉમેરી શકો.`, kn: `ನೀವು ಪ್ರತಿದಿನ ಶ್ಲೋಕ ಪಡೆಯಲು ಬಯಸಿದಾಗ. ಗರಿಷ್ಠ ${MAX_REMINDER_TIMES} ಸಮಯ ಸೇರಿಸಬಹುದು.`, mr: `तुम्हाला रोज श्लोक हवा असेल तेव्हा. जास्तीत जास्त ${MAX_REMINDER_TIMES} वेळा जोडू शकता.`, te: `మీకు రోజూ శ్లోకం కావలసిన సమయం. గరిష్ఠంగా ${MAX_REMINDER_TIMES} సమయాలు జోడించవచ్చు.` })}
            </Text>

            {/* The times matter while the daily verse or a sankalp reminder uses
                them: with neither, the rows are shown but cannot be changed
                (design.md §38). */}
            {!timesInUse && (
              <Text testID="reminder-times-off-note" style={[styles.cardSub, { color: colors.saffronDeep, fontFamily: typography.meaning.fontFamily }]}>
                {pick(lang, { hi: 'समय बदलने के लिए दैनिक श्लोक चालू करें।', en: 'Turn on Daily verse to change these times.', gu: 'સમય બદલવા માટે દૈનિક શ્લોક ચાલુ કરો.', kn: 'ಸಮಯ ಬದಲಾಯಿಸಲು ದೈನಿಕ ಶ್ಲೋಕ ಆನ್ ಮಾಡಿ.', mr: 'वेळ बदलण्यासाठी दैनिक श्लोक चालू करा.', te: 'సమయాలు మార్చడానికి దైనిక శ్లోకం ఆన్ చేయండి.' })}
              </Text>
            )}
            {!prefs.dailyVerseEnabled && sankalpUsesTimes && (
              <Text testID="reminder-times-sankalp-note" style={[styles.cardSub, { color: colors.saffronDeep, fontFamily: typography.meaning.fontFamily }]}>
                {pick(lang, { hi: 'संकल्प स्मरण पहले समय पर आता है।', en: 'Your sankalp reminder uses the first time.', gu: 'સંકલ્પ સ્મરણ પહેલા સમયે આવે છે.', kn: 'ಸಂಕಲ್ಪ ಸ್ಮರಣ ಮೊದಲ ಸಮಯಕ್ಕೆ ಬರುತ್ತದೆ.', mr: 'संकल्प स्मरण पहिल्या वेळी येते.', te: 'సంకల్ప రిమైండర్ మొదటి సమయానికి వస్తుంది.' })}
              </Text>
            )}
            <View
              testID="reminder-times-controls"
              pointerEvents={timesInUse ? 'auto' : 'none'}
              accessibilityElementsHidden={!timesInUse}
              importantForAccessibility={timesInUse ? 'auto' : 'no-hide-descendants'}
              style={!timesInUse && styles.timesDisabled}
            >
            <View style={styles.timesList}>
              {prefs.times.map((t, index) => (
                <View key={`${t.hour}-${t.minute}-${index}`} style={styles.timeRow}>
                  <TimeStepper
                    value={t}
                    taken={
                      new Set(
                        prefs.times
                          .filter((_, i) => i !== index)
                          .map((o) => o.hour * 60 + o.minute)
                      )
                    }
                    onChange={(next) => {
                      updateAt(index, next);
                    }}
                  />
                  {canRemove && (
                    <Pressable
                      onPress={() => removeAt(index)}
                      accessibilityRole="button"
                      accessibilityLabel={
                        pick(lang, { hi: `समय हटाएँ ${index + 1}`, en: `Remove reminder ${index + 1}`, gu: `સમય દૂર કરો ${index + 1}`, kn: `ಸಮಯ ತೆಗೆದುಹಾಕಿ ${index + 1}`, mr: `वेळ काढा ${index + 1}`, te: `సమయం తొలగించండి ${index + 1}` })
                      }
                      hitSlop={10}
                      style={({ pressed }) => [
                        styles.removeBtn,
                        {
                          borderColor: colors.divider,
                          backgroundColor: colors.parchmentDeep,
                          borderRadius: radii.sm,
                          opacity: pressed ? 0.6 : 1,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          styles.removeGlyph,
                          { color: colors.inkSoft },
                        ]}
                      >
                        ✕
                      </Text>
                    </Pressable>
                  )}
                </View>
              ))}
            </View>

            {canAdd && (
              <Pressable
                onPress={addTime}
                accessibilityRole="button"
                accessibilityLabel={pick(lang, { hi: 'समय जोड़ें', en: 'Add reminder', gu: 'સમય ઉમેરો', kn: 'ಸಮಯ ಸೇರಿಸಿ', mr: 'वेळ जोडा', te: 'సమయం జోడించండి' })}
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
                      fontFamily: lang === 'en' ? typography.cardLatin.fontFamily : scriptBodyFont(lang, typography.meaning.fontFamily),
                    },
                    // tracking/uppercase split the shirorekha on Indic labels
                    lang !== 'en' && { letterSpacing: 0, textTransform: 'none' as const },
                  ]}
                >
                  {pick(lang, { hi: '+ समय जोड़ें', en: '+ Add reminder', gu: '+ સમય ઉમેરો', kn: '+ ಸಮಯ ಸೇರಿಸಿ', mr: '+ वेळ जोडा', te: '+ సమయం జోడించండి' })}
                </Text>
              </Pressable>
            )}
            {!canAdd && (
              <Text
                style={[
                  styles.note,
                  { color: colors.inkMuted, fontFamily: lang === 'en' ? typography.cardLatin.fontFamily : scriptBodyFont(lang, typography.meaning.fontFamily) },
                  lang !== 'en' && { letterSpacing: 0 },
                ]}
              >
                {pick(lang, { hi: `अधिकतम ${MAX_REMINDER_TIMES} समय जोड़े जा सकते हैं।`, en: `Up to ${MAX_REMINDER_TIMES} reminders.`, gu: `વધુમાં વધુ ${MAX_REMINDER_TIMES} સમય ઉમેરી શકાય.`, kn: `ಗರಿಷ್ಠ ${MAX_REMINDER_TIMES} ಸಮಯ ಸೇರಿಸಬಹುದು.`, mr: `जास्तीत जास्त ${MAX_REMINDER_TIMES} वेळा जोडता येतात.`, te: `గరిష్ఠంగా ${MAX_REMINDER_TIMES} సమయాలు జోడించవచ్చు.` })}
              </Text>
            )}
            </View>
          </View>

          {/* Festive reminders — default on, no setup, one push per famous
              festival carrying that festival's greeting + the day's reading. */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: colors.parchmentSoft,
                borderColor: colors.divider,
                borderRadius: radii.lg,
              },
            ]}
          >
            <View style={styles.cardHeader}>
              <View style={styles.cardTextBlock}>
                <Text
                  style={[
                    styles.cardTitle,
                    { color: colors.ink, fontFamily: scriptSerifBold ?? typography.readerTitle.fontFamily },
                  ]}
                >
                  {pick(lang, { hi: 'पर्व स्मरण', en: 'Festival reminders', gu: 'પર્વ સ્મરણ', kn: 'ಪರ್ವ ಸ್ಮರಣ', mr: 'पर्व स्मरणपत्रे', te: 'పర్వ రిమైండర్‌లు' })}
                </Text>
                <Text
                  style={[
                    styles.cardSub,
                    { color: colors.inkMuted, fontFamily: typography.meaning.fontFamily },
                  ]}
                >
                  {pick(lang, {
                    hi: `${FESTIVE_COUNT} प्रमुख पर्वों पर सुबह ${FESTIVE_CLOCK} बजे शुभकामना, और उस दिन के पाठ का न्यौता।`,
                    en: `A greeting at ${FESTIVE_CLOCK} on ${FESTIVE_COUNT} major festivals, with the reading for that day one tap away.`,
                    gu: `${FESTIVE_COUNT} મુખ્ય પર્વો પર સવારે ${FESTIVE_CLOCK} વાગ્યે શુભકામના, અને તે દિવસના પાઠનું આમંત્રણ.`,
                    kn: `${FESTIVE_COUNT} ಪ್ರಮುಖ ಹಬ್ಬಗಳಂದು ಬೆಳಿಗ್ಗೆ ${FESTIVE_CLOCK} ಕ್ಕೆ ಶುಭಾಶಯ, ಮತ್ತು ಆ ದಿನದ ಪಾಠಕ್ಕೆ ಆಹ್ವಾನ.`,
                    mr: `${FESTIVE_COUNT} प्रमुख सणांना सकाळी ${FESTIVE_CLOCK} वाजता शुभेच्छा, आणि त्या दिवसाच्या पाठाचे आमंत्रण.`,
                    te: `${FESTIVE_COUNT} ప్రధాన పండుగల రోజున ఉదయం ${FESTIVE_CLOCK}కి శుభాకాంక్షలు, ఆ రోజు పాఠానికి ఆహ్వానం.`,
                  })}
                </Text>
              </View>
              <Switch
                value={prefs.festiveRemindersEnabled}
                onValueChange={onToggleFestive}
                disabled={isLoading}
                trackColor={{ false: colors.divider, true: colors.saffron }}
                thumbColor={colors.parchment}
                ios_backgroundColor={colors.divider}
                accessibilityLabel={pick(lang, { hi: 'पर्व स्मरण चालू / बंद', en: 'Toggle festival reminders', gu: 'પર્વ સ્મરણ ચાલુ / બંધ', kn: 'ಪರ್ವ ಸ್ಮರಣ ಆನ್ / ಆಫ್', mr: 'पर्व स्मरणपत्रे चालू / बंद', te: 'పర్వ రిమైండర్‌లు ఆన్ / ఆఫ్' })}
              />
            </View>

            {permissionStatus === 'denied' && permissionBanner(onFixFestivePermission)}
          </View>

          {/* Read-only overview of every other reminder family (design.md §38.1). */}
          <RemindersOverview navigation={navigation} />
        </ScrollView>
      </SafeAreaView>
    </View>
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
  backSpacer: {
    width: 44,
    height: 44,
  },
  titleBlock: {
    flex: 1,
    alignItems: 'center',
  },
  titleHi: {
    fontSize: 18,
    textAlign: 'center',
    includeFontPadding: false,
  },
  titleEn: {
    fontSize: 13,
    textAlign: 'center',
    marginTop: 2,
    fontStyle: 'italic',
    includeFontPadding: false,
  },
  scroll: {
    paddingTop: 6,
    gap: 14,
  },
  card: {
    borderWidth: 1,
    padding: 18,
    gap: 10,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  cardTextBlock: {
    flex: 1,
    paddingRight: 12,
  },
  cardTitle: {
    fontSize: 16,
    includeFontPadding: false,
  },
  cardSub: {
    fontSize: 13,
    lineHeight: 20,
    includeFontPadding: false,
    marginTop: 2,
  },
  timesDisabled: { opacity: 0.45 },
  timesList: {
    marginTop: 4,
    gap: 12,
  },
  timeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  removeBtn: {
    width: 32,
    height: 32,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeGlyph: {
    fontSize: 14,
    lineHeight: 16,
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
  permissionBanner: {
    marginTop: 12,
    padding: 12,
    borderWidth: 1,
  },
  permissionText: {
    fontSize: 13,
    lineHeight: 20,
    includeFontPadding: false,
  },
  note: {
    fontSize: 11,
    letterSpacing: 1.4,
    marginTop: 6,
    includeFontPadding: false,
  },
});
