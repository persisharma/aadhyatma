import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useRoutines } from '@/contexts/RoutineContext';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { pick } from '@/utils/localize';
import { RoutineButton } from './RoutineShell';

/** Only primary-list uncertainty blocks list edits. Today also depends on completion. */
export default function RoutineStorageBoundary({ children, needsMarks = false }: React.PropsWithChildren<{ needsMarks?: boolean }>) {
  const { listStatus, doneStatus, celebrationStatus, retryLoad } = useRoutines();
  const { lang } = useGitaLanguage();
  const { colors, spacing, typography } = useTheme();
  const failed = [listStatus, doneStatus, celebrationStatus].includes('error');
  const blocked = listStatus === 'loading' || listStatus === 'error'
    || (needsMarks && (doneStatus === 'loading' || doneStatus === 'error'));
  const message = listStatus === 'error'
    ? pick(lang, { en: 'Saved routines could not be loaded.', hi: 'सहेजी गई साधनाएँ लोड नहीं हो सकीं।', gu: 'સાચવેલી સાધનાઓ લોડ થઈ શકી નથી.', kn: 'ಉಳಿಸಿದ ಸಾಧನೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' })
    : pick(lang, { en: 'Saved practice progress could not be loaded.', hi: 'साधना की सहेजी गई प्रगति लोड नहीं हो सकी।', gu: 'સાધનાની સાચવેલી પ્રગતિ લોડ થઈ શકી નથી.', kn: 'ಉಳಿಸಿದ ಸಾಧನೆಯ ಪ್ರಗತಿಯನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.' });
  return <>
    {failed && <View style={{ padding: spacing.lg, backgroundColor: colors.parchmentSoft }}>
      <Text accessibilityRole="alert" style={{ ...typography.meaning, color: colors.ink }}>{message}</Text>
      <RoutineButton label={pick(lang, { en: 'Retry', hi: 'फिर प्रयास करें', gu: 'ફરી પ્રયાસ કરો', kn: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' })} onPress={retryLoad} />
    </View>}
    {blocked ? (!failed && <ActivityIndicator color={colors.saffron} />) : children}
  </>;
}
