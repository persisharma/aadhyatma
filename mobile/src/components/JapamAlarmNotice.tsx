import React from 'react';
import { Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import type { Lang } from '@/data/gita/language';
import { pick } from '@/utils/localize';
import { scriptBodyFont } from '@/utils/langType';
import { MAX_JAPAM_ALARMS } from '@/notifications/japamAlarms';

/**
 * What happened to an alarm set from the JapaMala counter (design.md §35). The
 * editor sheet closes the same way on every outcome, so the counter says which
 * one it was: set (with the time), refused permission (with the Settings path),
 * the eight-alarm cap, a save that failed, or — for a mantra with no ⏰ — why there is none.
 */
export type JapamAlarmOutcome =
  | { kind: 'set'; time: string }
  | { kind: 'permission' }
  | { kind: 'cap' }
  | { kind: 'failed' }
  | { kind: 'no-tune' };

type Copy = Record<Lang, string>;

export function japamAlarmNoticeText(outcome: JapamAlarmOutcome, lang: Lang): string {
  switch (outcome.kind) {
    case 'set':
      return pick(lang, {
        hi: `स्मरण सेट हो गया · ${outcome.time}`, en: `Alarm set for ${outcome.time}`,
        gu: `સ્મરણ સેટ થયું · ${outcome.time}`, kn: `ಸ್ಮರಣ ಹೊಂದಿಸಲಾಗಿದೆ · ${outcome.time}`,
        mr: `स्मरण सेट झाले · ${outcome.time}`, te: `స్మరణ సెట్ అయింది · ${outcome.time}`,
      });
    case 'permission':
      return pick(lang, {
        hi: 'स्मरण सेट नहीं हुआ — सूचना की अनुमति नहीं मिली। सेटिंग्स → सूचनाएँ में Vedansh को अनुमति दें, फिर दोबारा सेट करें।',
        en: 'The alarm was not set — notifications are not allowed. Allow Vedansh under Settings → Notifications, then set it again.',
        gu: 'સ્મરણ સેટ થયું નથી — સૂચનાની પરવાનગી મળી નથી. સેટિંગ્સ → સૂચનાઓમાં Vedansh ને પરવાનગી આપો, પછી ફરી સેટ કરો.',
        kn: 'ಸ್ಮರಣ ಹೊಂದಿಸಲಾಗಲಿಲ್ಲ — ಅಧಿಸೂಚನೆಗೆ ಅನುಮತಿ ಇಲ್ಲ. ಸೆಟ್ಟಿಂಗ್‌ಗಳು → ಅಧಿಸೂಚನೆಗಳಲ್ಲಿ Vedansh ಗೆ ಅನುಮತಿ ನೀಡಿ, ನಂತರ ಮತ್ತೆ ಹೊಂದಿಸಿ.',
        mr: 'स्मरण सेट झाले नाही — सूचनेची परवानगी मिळाली नाही. सेटिंग्ज → सूचनांमध्ये Vedansh ला परवानगी द्या, मग पुन्हा सेट करा.',
        te: 'స్మరణ సెట్ కాలేదు — నోటిఫికేషన్‌లకు అనుమతి లేదు. సెట్టింగ్‌లు → నోటిఫికేషన్‌లలో Vedansh కు అనుమతి ఇచ్చి, మళ్లీ సెట్ చేయండి.',
      });
    case 'cap':
      return pick(lang, {
        hi: `स्मरण सेट नहीं हुआ — अधिकतम ${MAX_JAPAM_ALARMS} स्मरण हो चुके हैं। सेटिंग्स → जप स्मरण में एक हटाकर फिर सेट करें।`,
        en: `The alarm was not set — you already have ${MAX_JAPAM_ALARMS}, the most allowed. Remove one under Settings → Japam Alarms, then set it again.`,
        gu: `સ્મરણ સેટ થયું નથી — વધુમાં વધુ ${MAX_JAPAM_ALARMS} સ્મરણ થઈ ગયાં છે. સેટિંગ્સ → જપ સ્મરણમાં એક દૂર કરીને ફરી સેટ કરો.`,
        kn: `ಸ್ಮರಣ ಹೊಂದಿಸಲಾಗಲಿಲ್ಲ — ಗರಿಷ್ಠ ${MAX_JAPAM_ALARMS} ಸ್ಮರಣಗಳು ಈಗಾಗಲೇ ಇವೆ. ಸೆಟ್ಟಿಂಗ್‌ಗಳು → ಜಪ ಸ್ಮರಣದಲ್ಲಿ ಒಂದನ್ನು ತೆಗೆದು ಮತ್ತೆ ಹೊಂದಿಸಿ.`,
        mr: `स्मरण सेट झाले नाही — जास्तीत जास्त ${MAX_JAPAM_ALARMS} स्मरण आधीच आहेत. सेटिंग्ज → जप स्मरणमधून एक काढून पुन्हा सेट करा.`,
        te: `స్మరణ సెట్ కాలేదు — గరిష్ఠంగా ${MAX_JAPAM_ALARMS} స్మరణలు ఇప్పటికే ఉన్నాయి. సెట్టింగ్‌లు → జప స్మరణలో ఒకదాన్ని తీసివేసి మళ్లీ సెట్ చేయండి.`,
      });
    case 'failed':
      return pick(lang, {
        hi: 'स्मरण सहेजा नहीं जा सका। कृपया फिर प्रयास करें।',
        en: 'The alarm could not be saved. Please try again.',
        gu: 'સ્મરણ સાચવી શકાયું નથી. કૃપા કરીને ફરી પ્રયાસ કરો.',
        kn: 'ಸ್ಮರಣವನ್ನು ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
        mr: 'स्मरण जतन करता आले नाही. कृपया पुन्हा प्रयत्न करा.',
        te: 'స్మరణను సేవ్ చేయలేకపోయాం. దయచేసి మళ్లీ ప్రయత్నించండి.',
      });
    case 'no-tune':
      return pick(lang, {
        hi: 'स्मरण मंत्र की अपनी धुन से बजता है, और यह धुन अभी कुछ ही मंत्रों के लिए है। सेटिंग्स → जप स्मरण में उन मंत्रों में से चुनें।',
        en: 'An alarm rings with the mantra’s own tune, and only a few mantras have one so far. Choose from those under Settings → Japam Alarms.',
        gu: 'સ્મરણ મંત્રની પોતાની ધૂનથી વાગે છે, અને આ ધૂન હમણાં થોડા જ મંત્રો માટે છે. સેટિંગ્સ → જપ સ્મરણમાં તે મંત્રોમાંથી પસંદ કરો.',
        kn: 'ಸ್ಮರಣವು ಮಂತ್ರದ ಸ್ವಂತ ಧ್ವನಿಯಿಂದ ಮೊಳಗುತ್ತದೆ, ಮತ್ತು ಈ ಧ್ವನಿ ಸದ್ಯಕ್ಕೆ ಕೆಲವೇ ಮಂತ್ರಗಳಿಗೆ ಇದೆ. ಸೆಟ್ಟಿಂಗ್‌ಗಳು → ಜಪ ಸ್ಮರಣದಲ್ಲಿ ಆ ಮಂತ್ರಗಳಿಂದ ಆಯ್ಕೆ ಮಾಡಿ.',
        mr: 'स्मरण मंत्राच्या स्वतःच्या धुनेने वाजते, आणि ही धून सध्या काहीच मंत्रांसाठी आहे. सेटिंग्ज → जप स्मरणमध्ये त्या मंत्रांमधून निवडा.',
        te: 'స్మరణ మంత్రం యొక్క సొంత రాగంతో మోగుతుంది, ఈ రాగం ప్రస్తుతం కొన్ని మంత్రాలకే ఉంది. సెట్టింగ్‌లు → జప స్మరణలో ఆ మంత్రాల నుండి ఎంచుకోండి.',
      });
  }
}

const OPEN_SETTINGS: Copy = { hi: 'सेटिंग्स खोलें', en: 'Open Settings', gu: 'સેટિંગ્સ ખોલો', kn: 'ಸೆಟ್ಟಿಂಗ್‌ಗಳನ್ನು ತೆರೆಯಿರಿ', mr: 'सेटिंग्ज उघडा', te: 'సెట్టింగ్‌లు తెరవండి' };
const DISMISS: Copy = { hi: 'ठीक है', en: 'OK', gu: 'ઠીક છે', kn: 'ಸರಿ', mr: 'ठीक आहे', te: 'సరే' };

export default function JapamAlarmNotice({ outcome, lang, onDismiss }: {
  outcome: JapamAlarmOutcome;
  lang: Lang;
  onDismiss: () => void;
}) {
  const { colors, spacing, radii, typography } = useTheme();
  const font = scriptBodyFont(lang, typography.cardLatin.fontFamily);
  const failed = outcome.kind !== 'set';
  const action = (label: string, onPress: () => void, testID: string) => (
    <Pressable onPress={onPress} accessibilityRole="button" accessibilityLabel={label} testID={testID} hitSlop={6}
      style={({ pressed }) => [styles.action, { borderColor: colors.cardActiveBorder, borderRadius: radii.pill }, pressed && { opacity: 0.7 }]}>
      <Text style={{ fontFamily: font, fontSize: 13, color: colors.saffronDeep }}>{label}</Text>
    </Pressable>
  );
  return (
    <View
      testID={`japam-alarm-notice-${outcome.kind}`}
      accessibilityRole="alert"
      accessibilityLiveRegion="polite"
      style={[styles.box, {
        marginHorizontal: spacing.lg, borderRadius: radii.md,
        backgroundColor: failed ? colors.parchmentSoft : colors.saffronTint,
        borderColor: failed ? colors.divider : colors.cardActiveBorder,
      }]}
    >
      <Text style={{ fontFamily: font, fontSize: 14, lineHeight: 22, color: colors.ink }}>
        {japamAlarmNoticeText(outcome, lang)}
      </Text>
      <View style={styles.actions}>
        {outcome.kind === 'permission'
          ? action(pick(lang, OPEN_SETTINGS), () => { Linking.openSettings().catch(() => undefined); }, 'japam-alarm-notice-settings')
          : null}
        {action(pick(lang, DISMISS), onDismiss, 'japam-alarm-notice-dismiss')}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 10, marginBottom: 6, gap: 8 },
  actions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 10 },
  action: { minHeight: 36, paddingHorizontal: 14, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
});
