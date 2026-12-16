import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useGitaLanguage } from '@/data/gita/language';
import { useFontScale } from '@/contexts/FontScaleContext';
import { useTheme } from '@/theme/ThemeContext';
import { scriptBodyFont } from '@/utils/langType';
import { pick } from '@/utils/localize';

export default function StoreLinkRetry({ onRetry, busy = false }: { onRetry: () => void; busy?: boolean }) {
  const { lang } = useGitaLanguage();
  const { factor } = useFontScale();
  const { colors, typography } = useTheme();
  const fontFamily = scriptBodyFont(lang, typography.meaning.fontFamily);
  const text = { fontFamily, fontSize: 15 * factor, lineHeight: 23 * factor, color: colors.inkSoft };
  const retry = pick(lang, { en: 'Try again', hi: 'फिर कोशिश करें', gu: 'ફરી પ્રયાસ કરો', kn: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', mr: 'पुन्हा प्रयत्न करा', te: 'మళ్లీ ప్రయత్నించండి' });
  return (
    <View style={styles.notice}>
      <Text accessibilityRole="alert" accessibilityLiveRegion="polite" style={[styles.center, text]}>
        {pick(lang, { en: 'Could not open the store.', hi: 'स्टोर नहीं खुला।',
          gu: 'સ્ટોર ખુલ્યો નહીં.', kn: 'ಸ್ಟೋರ್ ತೆರೆಯಲಾಗಲಿಲ್ಲ.',
          mr: 'स्टोअर उघडले नाही.', te: 'స్టోర్ తెరవలేకపోయాం.' })}
      </Text>
      <Pressable accessibilityRole="button" accessibilityLabel={retry} disabled={busy}
        accessibilityState={{ disabled: busy }} onPress={onRetry} style={styles.button}>
        <Text style={[text, styles.link, { opacity: busy ? 0.6 : 1 }]}>{retry}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { alignItems: 'center', paddingHorizontal: 8, paddingVertical: 4 },
  center: { textAlign: 'center' },
  button: { minHeight: 44, minWidth: 44, justifyContent: 'center', paddingHorizontal: 8 },
  link: { textAlign: 'center', textDecorationLine: 'underline' },
});
