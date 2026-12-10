import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { metaFont } from '@/utils/scriptFont';
import { pick } from '@/utils/localize';

/** The saved position is independent of the reader's visible page and read coverage. */
export default function ReadingPositionNotice() {
  const { loadState, retryRead } = useReadingProgress();
  const { lang } = useGitaLanguage();
  const { colors, typography } = useTheme();
  if (loadState !== 'unavailable' && loadState !== 'retrying') return null;

  const message = pick(lang, {
    en: 'Couldn’t load your place. Saving is paused.',
    hi: 'पिछला स्थान लोड नहीं हुआ। नया स्थान अभी सहेजा नहीं जा रहा है।',
    gu: 'છેલ્લું વાંચેલું સ્થાન લોડ થયું નથી. હાલ નવું સ્થાન સચવાતું નથી.',
    kn: 'ಓದಿದ ಸ್ಥಳ ಲೋಡ್ ಆಗಲಿಲ್ಲ. ಹೊಸ ಸ್ಥಳ ಸದ್ಯ ಉಳಿಯುತ್ತಿಲ್ಲ.',
    mr: 'मागील स्थान लोड झाले नाही. नवीन स्थान सध्या जतन होत नाही.',
    te: 'చదివిన స్థానం లోడ్ కాలేదు. కొత్త స్థానం ప్రస్తుతం సేవ్ కావడం లేదు.',
  });
  const action = pick(lang, { en: 'Retry', hi: 'फिर से कोशिश करें', gu: 'ફરી પ્રયાસ કરો', kn: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', mr: 'पुन्हा प्रयत्न करा', te: 'మళ్లీ ప్రయత్నించండి' });
  const busy = loadState === 'retrying';
  return (
    <View style={[styles.row, { backgroundColor: colors.parchmentSoft }]}>
      <Text accessibilityRole="alert" style={[typography.catalogBody, styles.message, metaFont(message), { color: colors.ink }]}>
        {message}
      </Text>
      <Pressable accessibilityRole="button" accessibilityState={{ disabled: busy, busy }} disabled={busy}
        testID="reading-position-retry" onPress={retryRead} style={styles.action}>
        <Text style={[typography.catalogBody, styles.label, metaFont(action), { color: colors.saffronDeep }]}>
          {action}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', columnGap: 12, paddingHorizontal: 12, paddingVertical: 2 },
  message: { flexGrow: 1, flexBasis: 158 },
  action: { minWidth: 44, minHeight: 44, maxWidth: '100%', justifyContent: 'center' },
  label: { textDecorationLine: 'underline' },
});
