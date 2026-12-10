import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang, meaningByLang, pick } from '@/utils/localize';
import ConfirmDialog from '@/components/ConfirmDialog';
import { useNotificationPreferences } from '@/contexts/NotificationPreferencesContext';
import { scriptTitleFont, scriptBodyFont } from '@/utils/langType';
import { RoutineShell, RoutineButton } from '@/components/RoutineShell';
import { getDeityBackground } from '@/data/backgrounds';
import { useSadhana } from '@/contexts/SadhanaContext';
import { getProgram } from '@/data/sadhana/programs';
import { completedDayCount, programDayCount } from '@/data/sadhana/progress';
import type { HomeStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<HomeStackParamList, 'SadhanaProgramDetail'>;

export default function SadhanaProgramDetailScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii, elevation } = useTheme();
  const { lang } = useGitaLanguage();
  const { enrollmentFor, enroll, abandon, resume, isReminderEnabled, setReminderEnabled } = useSadhana();
  const { prefs, permissionStatus, canAskAgain, requestPermission } = useNotificationPreferences();
  const [confirmSetAside, setConfirmSetAside] = useState(false);

  const program = getProgram(route.params.programId);
  if (!program) {
    navigation.goBack();
    return null;
  }

  const enrollment = enrollmentFor(program.id);
  const total = programDayCount(program);
  const done = enrollment ? completedDayCount(enrollment) : 0;
  const active = enrollment?.status === 'active';
  const completed = enrollment?.status === 'completed';
  // A set-aside vow keeps its days, so it can be taken up again where it stopped.
  const setAside = enrollment?.status === 'abandoned';
  const nextDay = Math.min(done + 1, total);

  // The switch shows what will actually happen: on only when the user chose it
  // AND the OS lets notifications through. The scheduler drops every sankalp
  // reminder without permission, so a bare preference must not read as ON.
  const permissionHardBlocked = permissionStatus === 'denied' && !canAskAgain;
  const reminderOn = isReminderEnabled(program.id) && permissionStatus === 'granted';
  const time = prefs.times[0] ?? { hour: 7, minute: 0 };
  const timeLabel = `${String(time.hour).padStart(2, '0')}:${String(time.minute).padStart(2, '0')}`;
  const onToggleReminder = async (next: boolean) => {
    if (!next) {
      setReminderEnabled(program.id, false);
      return;
    }
    // Turning ON is the permission moment (the routine screen's pattern): save
    // the choice only after a grant, so a refusal leaves the switch honestly off.
    let status = permissionStatus;
    if (status !== 'granted') {
      try {
        status = await requestPermission();
      } catch {
        return;
      }
    }
    if (status === 'granted') {
      setReminderEnabled(program.id, true);
      return;
    }
    // Refused: clear a choice saved earlier, so the reminder cannot start on
    // its own later (permission granted from another screen) while this
    // switch was last seen OFF.
    if (isReminderEnabled(program.id)) setReminderEnabled(program.id, false);
  };

  const begin = () => {
    enroll(program.id);
    // Land the user on Today so they can start the first day immediately.
    navigation.navigate('RoutineToday');
  };

  return (
    <RoutineShell
      titleHi="संकल्प"
      titleEn="Sankalp"
      background={program.deity ? getDeityBackground(program.deity) : undefined}
      onBack={() => navigation.goBack()}
    >
      <ScrollView
        contentContainerStyle={{ paddingHorizontal: spacing.xxl, paddingTop: 8, paddingBottom: 40 }}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={{
            fontFamily: scriptTitleFont(lang, typography.screenTitle.fontFamily),
            fontSize: 24,
            color: colors.ink,
            textAlign: 'center',
          }}
        >
          {contentByLang(lang, program.titleHi, program.titleEn)}
        </Text>
        {/* No subtitle — it restated the title ("… — ४१ दिन" / "A 41-day
            sankalp") and padded the screen with a duplicate line. */}

        <View
          style={[
            styles.introCard,
            {
              backgroundColor: colors.parchmentSoft,
              borderColor: colors.goldTint,
              borderRadius: radii.lg,
              padding: spacing.lg,
              marginTop: spacing.lg,
            },
            elevation.card,
          ]}
        >
          <Text
            style={{
              fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
              fontSize: 15,
              color: colors.inkSoft,
              lineHeight: 24,
            }}
          >
            {contentByLang(lang, program.introHi, program.introEn)}
          </Text>
        </View>

        {(active || completed || setAside) && (
          <Text
            style={{
              fontFamily:
                lang === 'en'
                  ? typography.cardMeta.fontFamily
                  : scriptBodyFont(lang, typography.meaning.fontFamily),
              fontSize: typography.cardMeta.fontSize,
              color: colors.inkMuted,
              textAlign: 'center',
              marginTop: spacing.lg,
            }}
          >
            {completed
              ? contentByLang(lang, 'यह संकल्प पूर्ण हो चुका है।', 'This sankalp is complete.')
              : setAside
                ? pick(lang, {
                    hi: `स्थगित · दिन ${done} / ${total} पूर्ण`,
                    en: `Set aside · Day ${done} / ${total} done`,
                    gu: `સ્થગિત · દિવસ ${done} / ${total} પૂર્ણ`,
                    kn: `ಮುಂದೂಡಲಾಗಿದೆ · ದಿನ ${done} / ${total} ಪೂರ್ಣ`,
                    mr: `स्थगित · दिवस ${done} / ${total} पूर्ण`,
                    te: `వాయిదా · రోజు ${done} / ${total} పూర్తి`,
                  })
                : contentByLang(lang, `चल रहा है · दिन ${done} / ${total}`, `In progress · Day ${done} / ${total}`)}
          </Text>
        )}

        {active ? (
          <>
            <View
              style={[
                styles.reminderRow,
                { borderColor: colors.goldTint, borderRadius: radii.lg, padding: spacing.md, marginTop: spacing.lg },
              ]}
            >
              {permissionHardBlocked ? (
                <Pressable
                  testID="sankalp-reminder-settings"
                  style={{ flex: 1 }}
                  onPress={() => Linking.openSettings().catch(() => undefined)}
                  accessibilityRole="button"
                  accessibilityLabel={pick(lang, { hi: 'सिस्टम सेटिंग्स खोलें', en: 'Open system settings', gu: 'સિસ્ટમ સેટિંગ્સ ખોલો', kn: 'ಸಿಸ್ಟಮ್ ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ತೆರೆಯಿರಿ', mr: 'सिस्टम सेटिंग्ज उघडा', te: 'సిస్టమ్ సెట్టింగ్‌లను తెరవండి' })}
                >
                  <Text style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 13, lineHeight: 20, color: colors.inkSoft }}>
                    {pick(lang, {
                      hi: 'सूचनाएँ बंद हैं, इसलिए संकल्प स्मरण नहीं आएगा। Settings में सक्षम करने के लिए टैप करें।',
                      en: 'Notifications are off, so no sankalp reminder can arrive. Tap to open Settings.',
                      gu: 'સૂચનાઓ બંધ છે, તેથી સંકલ્પ સ્મરણ નહીં આવે. Settings ખોલવા ટૅપ કરો.',
                      kn: 'ಅಧಿಸೂಚನೆಗಳು ಆಫ್ ಆಗಿವೆ, ಆದ್ದರಿಂದ ಸಂಕಲ್ಪ ಸ್ಮರಣ ಬರುವುದಿಲ್ಲ. Settings ತೆರೆಯಲು ಟ್ಯಾಪ್ ಮಾಡಿ.',
                      mr: 'सूचना बंद आहेत, त्यामुळे संकल्प स्मरण येणार नाही. Settings उघडण्यासाठी टॅप करा.',
                      te: 'నోటిఫికేషన్‌లు ఆఫ్‌లో ఉన్నాయి, కాబట్టి సంకల్ప రిమైండర్ రాదు. Settings తెరవడానికి నొక్కండి.',
                    })}
                  </Text>
                </Pressable>
              ) : (
                <>
                  <View style={{ flex: 1, paddingRight: spacing.md }}>
                    <Text style={{ fontFamily: scriptTitleFont(lang, typography.cardHindi.fontFamily), fontSize: typography.cardHindi.fontSize, color: colors.ink }}>
                      {contentByLang(lang, 'दैनिक स्मरण', 'Daily reminder')}
                    </Text>
                    <Text testID="sankalp-reminder-time" style={{ fontFamily: lang === 'en' ? typography.cardMeta.fontFamily : scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: typography.cardMeta.fontSize, color: colors.inkMuted, marginTop: 2 }}>
                      {pick(lang, {
                        hi: `प्रतिदिन ${timeLabel} पर · आपका नित्य स्मरण समय`,
                        en: `Every day at ${timeLabel} · your daily reminder time`,
                        gu: `દરરોજ ${timeLabel} વાગ્યે · તમારો નિત્ય સ્મરણ સમય`,
                        kn: `ಪ್ರತಿದಿನ ${timeLabel} ಕ್ಕೆ · ನಿಮ್ಮ ದೈನಂದಿನ ಸ್ಮರಣ ಸಮಯ`,
                        mr: `दररोज ${timeLabel} वाजता · तुमची नित्य स्मरण वेळ`,
                        te: `ప్రతిరోజూ ${timeLabel} కి · మీ రోజువారీ రిమైండర్ సమయం`,
                      })}
                    </Text>
                  </View>
                  <Switch
                    testID="sankalp-reminder-switch"
                    value={reminderOn}
                    onValueChange={(v) => void onToggleReminder(v)}
                    trackColor={{ true: colors.saffron, false: colors.divider }}
                    thumbColor={colors.onPrimary}
                    accessibilityLabel={pick(lang, { hi: 'संकल्प स्मरण चालू / बंद', en: 'Toggle sankalp reminder', gu: 'સંકલ્પ સ્મરણ ચાલુ / બંધ', kn: 'ಸಂಕಲ್ಪ ಸ್ಮರಣ ಆನ್ / ಆಫ್', mr: 'संकल्प स्मरण चालू / बंद', te: 'సంకల్ప రిమైండర్ ఆన్ / ఆఫ్' })}
                  />
                </>
              )}
            </View>
            <RoutineButton
              label={contentByLang(lang, 'आज की साधना', "Today's practice")}
              onPress={() => navigation.navigate('RoutineToday')}
            />
            <RoutineButton
              label={contentByLang(lang, 'संकल्प स्थगित करें', 'Set this sankalp aside')}
              variant="ghost"
              testID="sankalp-set-aside"
              onPress={() => setConfirmSetAside(true)}
            />
          </>
        ) : setAside && done > 0 && done < total ? (
          <>
            <RoutineButton
              testID="sankalp-resume"
              // A festival-window vow is calendar-anchored: its day comes from the
              // window, so the label must not promise a day number.
              label={program.cadence.kind === 'festival-window' ? pick(lang, {
                hi: 'संकल्प फिर आरंभ करें',
                en: 'Resume this sankalp',
                gu: 'સંકલ્પ ફરી શરૂ કરો',
                kn: 'ಸಂಕಲ್ಪ ಮುಂದುವರಿಸಿ',
                mr: 'संकल्प पुन्हा सुरू करा',
                te: 'సంకల్పాన్ని కొనసాగించండి',
              }) : pick(lang, {
                hi: `दिन ${nextDay} से फिर आरंभ करें`,
                en: `Resume at day ${nextDay}`,
                gu: `દિવસ ${nextDay} થી ફરી શરૂ કરો`,
                kn: `ದಿನ ${nextDay} ರಿಂದ ಮುಂದುವರಿಸಿ`,
                mr: `दिवस ${nextDay} पासून पुन्हा सुरू करा`,
                te: `రోజు ${nextDay} నుండి కొనసాగించండి`,
              })}
              onPress={() => {
                resume(program.id);
                navigation.navigate('RoutineToday');
              }}
            />
            <RoutineButton
              testID="sankalp-begin-again"
              label={contentByLang(lang, 'फिर से संकल्प लें', 'Begin again')}
              variant="ghost"
              onPress={begin}
            />
          </>
        ) : (
          <RoutineButton
            label={
              completed
                ? contentByLang(lang, 'फिर से संकल्प लें', 'Begin again')
                : contentByLang(lang, 'संकल्प लें', 'Begin this sankalp')
            }
            onPress={begin}
          />
        )}

        <Text
          style={{
            // meaning face, not cardLatin: the hi footer must not fall to the
            // system font (cardLatin/Cormorant has no Indic glyphs).
            fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
            fontSize: 12,
            color: colors.inkMuted,
            marginTop: spacing.lg,
            textAlign: 'center',
            lineHeight: 18,
          }}
        >
          {meaningByLang(
            lang,
            'कोई दिन छूटे तो संकल्प रुकता है, टूटता नहीं — अगले दिन वहीं से आगे।',
            'Miss a day and the sankalp pauses, it never breaks — continue the next day.'
          )}
        </Text>
      </ScrollView>
      <ConfirmDialog
        visible={confirmSetAside}
        testID="sankalp-set-aside"
        title={pick(lang, {
          hi: 'यह संकल्प स्थगित करें?',
          en: 'Set this sankalp aside?',
          gu: 'આ સંકલ્પ સ્થગિત કરવો?',
          kn: 'ಈ ಸಂಕಲ್ಪವನ್ನು ಮುಂದೂಡಬೇಕೇ?',
          mr: 'हा संकल्प स्थगित करायचा?',
          te: 'ఈ సంకల్పాన్ని వాయిదా వేయాలా?',
        })}
        subject={`${contentByLang(lang, program.titleHi, program.titleEn)} · ${done} / ${total}`}
        message={pick(lang, {
          hi: 'यह आज की साधना से हट जाएगा और इसका स्मरण रुक जाएगा। पूरे किए दिन बने रहेंगे; आप इसे बाद में वहीं से फिर आरंभ कर सकते हैं।',
          en: "It leaves Today's practice and its reminder stops. Your completed days stay; you can resume it later from where you stopped.",
          gu: 'તે આજની સાધનામાંથી હટી જશે અને તેનું સ્મરણ બંધ થશે. પૂરા કરેલા દિવસો રહેશે; તમે પછી ત્યાંથી ફરી શરૂ કરી શકો.',
          kn: 'ಇದು ಇಂದಿನ ಸಾಧನೆಯಿಂದ ಹೊರಗುಳಿಯುತ್ತದೆ ಮತ್ತು ಅದರ ಸ್ಮರಣ ನಿಲ್ಲುತ್ತದೆ. ಪೂರ್ಣಗೊಳಿಸಿದ ದಿನಗಳು ಉಳಿಯುತ್ತವೆ; ನಂತರ ಅಲ್ಲಿಂದಲೇ ಮುಂದುವರಿಸಬಹುದು.',
          mr: 'तो आजच्या साधनेतून निघेल आणि त्याचे स्मरण थांबेल. पूर्ण केलेले दिवस राहतील; तुम्ही नंतर तिथूनच पुन्हा सुरू करू शकता.',
          te: 'ఇది నేటి సాధన నుండి తొలగిపోతుంది, దాని రిమైండర్ ఆగిపోతుంది. పూర్తి చేసిన రోజులు ఉంటాయి; తర్వాత ఆగిన చోటు నుండి కొనసాగించవచ్చు.',
        })}
        confirmLabel={pick(lang, { hi: 'स्थगित करें', en: 'Set aside', gu: 'સ્થગિત કરો', kn: 'ಮುಂದೂಡಿ', mr: 'स्थगित करा', te: 'వాయిదా వేయండి' })}
        cancelLabel={pick(lang, { hi: 'संकल्प जारी रखें', en: 'Keep this sankalp', gu: 'સંકલ્પ ચાલુ રાખો', kn: 'ಸಂಕಲ್ಪ ಮುಂದುವರಿಸಿ', mr: 'संकल्प सुरू ठेवा', te: 'సంకల్పం కొనసాగించండి' })}
        onCancel={() => setConfirmSetAside(false)}
        onConfirm={() => {
          setConfirmSetAside(false);
          abandon(program.id);
          navigation.goBack();
        }}
      />
    </RoutineShell>
  );
}

const styles = StyleSheet.create({
  introCard: { borderWidth: 1 },
  reminderRow: { flexDirection: 'row', alignItems: 'center', borderWidth: 1 },
});
