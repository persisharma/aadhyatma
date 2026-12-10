import React from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { useRoutines } from '@/contexts/RoutineContext';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { pick } from '@/utils/localize';
import { RoutineButton } from './RoutineShell';

/** Only primary-list uncertainty blocks list edits. Today also depends on completion. */
export default function RoutineStorageBoundary({ children, needsMarks = false }: React.PropsWithChildren<{ needsMarks?: boolean }>) {
  const { listStatus, doneStatus, celebrationStatus, invalidRoutineList, retryLoad, saveFailed, retrySave } = useRoutines();
  const { lang } = useGitaLanguage();
  const { colors, spacing, typography } = useTheme();
  const loadFailed = [listStatus, doneStatus, celebrationStatus].includes('error');
  const failed = loadFailed || saveFailed;
  const blocked = listStatus === 'loading' || listStatus === 'error'
    || (needsMarks && (doneStatus === 'loading' || doneStatus === 'error'));
  const message = invalidRoutineList && listStatus === 'error'
    ? pick(lang, {
      en: 'The saved routine list has an unreadable format. Your routines are preserved. Use “Report an Error” in Settings and mention “routine list format”.',
      hi: 'सहेजी गई साधना सूची का प्रारूप पढ़ा नहीं जा सका। आपकी साधनाएँ सुरक्षित हैं। सेटिंग्स में “त्रुटि सूचित करें” चुनें और “साधना सूची का प्रारूप” लिखें।',
      gu: 'સાચવેલી સાધના સૂચિનું બંધારણ વાંચી શકાયું નથી. તમારી સાધનાઓ સચવાયેલી છે. સેટિંગ્સમાં “ભૂલ જણાવો” પસંદ કરીને “સાધના સૂચિનું બંધારણ” લખો.',
      kn: 'ಉಳಿಸಿದ ಸಾಧನೆಗಳ ಪಟ್ಟಿಯ ಸ್ವರೂಪವನ್ನು ಓದಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ನಿಮ್ಮ ಸಾಧನೆಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ. ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ “ದೋಷ ವರದಿ ಮಾಡಿ” ಆಯ್ಕೆ ಮಾಡಿ “ಸಾಧನೆಗಳ ಪಟ್ಟಿಯ ಸ್ವರೂಪ” ಎಂದು ತಿಳಿಸಿ.',
      mr: 'जतन केलेल्या साधना सूचीचे स्वरूप वाचता आले नाही. तुमच्या साधना सुरक्षित आहेत. सेटिंग्जमध्ये “त्रुटी कळवा” निवडा आणि “साधना सूचीचे स्वरूप” असे लिहा.',
      te: 'సేవ్ చేసిన సాధనల జాబితా ఆకృతిని చదవలేకపోయాము. మీ సాధనలు సురక్షితంగా ఉన్నాయి. సెట్టింగ్స్‌లో “లోపాన్ని నివేదించండి” ఎంచుకుని “సాధనల జాబితా ఆకృతి” అని పేర్కొనండి.',
    })
    : listStatus === 'error'
    ? pick(lang, { en: 'Saved routines could not be loaded.', hi: 'सहेजी गई साधनाएँ लोड नहीं हो सकीं।', gu: 'સાચવેલી સાધનાઓ લોડ થઈ શકી નથી.', kn: 'ಉಳಿಸಿದ ಸಾಧನೆಗಳನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.', mr: 'जतन केलेल्या साधना लोड होऊ शकल्या नाहीत.', te: 'సేవ్ చేసిన సాధనలను లోడ్ చేయలేకపోయాము.' })
    : !loadFailed
    ? pick(lang, {
      en: 'Your latest routine change could not be saved.',
      hi: 'साधना में किया गया आपका पिछला बदलाव सहेजा नहीं जा सका।',
      gu: 'સાધનામાં કરેલો તમારો છેલ્લો ફેરફાર સાચવી શકાયો નથી.',
      kn: 'ಸಾಧನೆಯಲ್ಲಿ ನೀವು ಮಾಡಿದ ಇತ್ತೀಚಿನ ಬದಲಾವಣೆಯನ್ನು ಉಳಿಸಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.',
      mr: 'साधनेत केलेला तुमचा शेवटचा बदल जतन होऊ शकला नाही.',
      te: 'సాధనలో మీరు చేసిన తాజా మార్పును సేవ్ చేయలేకపోయాము.',
    })
    : pick(lang, { en: 'Saved practice progress could not be loaded.', hi: 'साधना की सहेजी गई प्रगति लोड नहीं हो सकी।', gu: 'સાધનાની સાચવેલી પ્રગતિ લોડ થઈ શકી નથી.', kn: 'ಉಳಿಸಿದ ಸಾಧನೆಯ ಪ್ರಗತಿಯನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ.', mr: 'साधनेची जतन केलेली प्रगती लोड होऊ शकली नाही.', te: 'సేవ్ చేసిన సాధన పురోగతిని లోడ్ చేయలేకపోయాము.' });
  return <>
    {failed && <View style={{ padding: spacing.lg, backgroundColor: colors.parchmentSoft }}>
      <Text accessibilityRole="alert" style={{ ...typography.meaning, color: colors.ink }}>{message}</Text>
      <RoutineButton label={pick(lang, { en: 'Retry', hi: 'फिर प्रयास करें', gu: 'ફરી પ્રયાસ કરો', kn: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', mr: 'पुन्हा प्रयत्न करा', te: 'మళ్లీ ప్రయత్నించండి' })} onPress={() => { retryLoad(); retrySave(); }} />
    </View>}
    {blocked ? (!failed && <ActivityIndicator color={colors.saffron} />) : children}
  </>;
}
