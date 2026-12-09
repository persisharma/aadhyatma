import React from 'react';
import { Text, View } from 'react-native';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { pick } from '@/utils/localize';
import { scriptBodyFont } from '@/utils/langType';
import { RoutineButton } from './RoutineShell';

type Kind = 'japam' | 'daan';
type Copy = Record<Lang, string>;

/** Saved data that could not be read, or whose format is unknown, blocks writes until
 *  a read succeeds (design.md §35.3 / §73.1, same policy as RoutineStorageBoundary). */
const COPY: Record<Kind, { unreadable: Copy; failed: Copy }> = {
  japam: {
    unreadable: {
      en: 'Saved japa counts have an unreadable format. Your counts and sankalps are preserved, and counting is paused. Use “Report an Error” in Settings and mention “japa count format”.',
      hi: 'सहेजी गई जप गिनती का प्रारूप पढ़ा नहीं जा सका। आपकी गिनती और संकल्प सुरक्षित हैं; गिनती अभी रुकी है। सेटिंग्स में “त्रुटि सूचित करें” चुनें और “जप गिनती का प्रारूप” लिखें।',
      gu: 'સાચવેલી જપ ગણતરીનું બંધારણ વાંચી શકાયું નથી. તમારી ગણતરી અને સંકલ્પ સચવાયેલા છે; ગણતરી હમણાં અટકી છે. સેટિંગ્સમાં “ભૂલ જણાવો” પસંદ કરીને “જપ ગણતરીનું બંધારણ” લખો.',
      kn: 'ಉಳಿಸಿದ ಜಪ ಎಣಿಕೆಯ ಸ್ವರೂಪವನ್ನು ಓದಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ನಿಮ್ಮ ಎಣಿಕೆ ಮತ್ತು ಸಂಕಲ್ಪಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ; ಎಣಿಕೆ ಸದ್ಯಕ್ಕೆ ನಿಂತಿದೆ. ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ “ದೋಷ ವರದಿ ಮಾಡಿ” ಆಯ್ಕೆ ಮಾಡಿ “ಜಪ ಎಣಿಕೆಯ ಸ್ವರೂಪ” ಎಂದು ತಿಳಿಸಿ.',
    },
    failed: {
      en: 'Saved japa counts could not be loaded. Counting is paused so nothing is lost.',
      hi: 'सहेजी गई जप गिनती लोड नहीं हो सकी। कुछ खोए नहीं, इसलिए गिनती अभी रुकी है।',
      gu: 'સાચવેલી જપ ગણતરી લોડ થઈ શકી નથી. કંઈ ગુમાય નહીં તે માટે ગણતરી હમણાં અટકી છે.',
      kn: 'ಉಳಿಸಿದ ಜಪ ಎಣಿಕೆಯನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ಏನೂ ಕಳೆದುಹೋಗದಂತೆ ಎಣಿಕೆ ಸದ್ಯಕ್ಕೆ ನಿಂತಿದೆ.',
    },
  },
  daan: {
    unreadable: {
      en: 'The saved daan register has an unreadable format. Your entries are preserved, and new entries are paused. Use “Report an Error” in Settings and mention “daan register format”.',
      hi: 'सहेजे गए दान-पुण्य खाते का प्रारूप पढ़ा नहीं जा सका। आपकी प्रविष्टियाँ सुरक्षित हैं; नई प्रविष्टियाँ अभी रुकी हैं। सेटिंग्स में “त्रुटि सूचित करें” चुनें और “दान खाते का प्रारूप” लिखें।',
      gu: 'સાચવેલા દાન-પુણ્ય ખાતાનું બંધારણ વાંચી શકાયું નથી. તમારી નોંધો સચવાયેલી છે; નવી નોંધો હમણાં અટકી છે. સેટિંગ્સમાં “ભૂલ જણાવો” પસંદ કરીને “દાન ખાતાનું બંધારણ” લખો.',
      kn: 'ಉಳಿಸಿದ ದಾನ-ಪುಣ್ಯ ಖಾತೆಯ ಸ್ವರೂಪವನ್ನು ಓದಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ನಿಮ್ಮ ದಾಖಲೆಗಳನ್ನು ಉಳಿಸಲಾಗಿದೆ; ಹೊಸ ದಾಖಲೆಗಳು ಸದ್ಯಕ್ಕೆ ನಿಂತಿವೆ. ಸೆಟ್ಟಿಂಗ್‌ಗಳಲ್ಲಿ “ದೋಷ ವರದಿ ಮಾಡಿ” ಆಯ್ಕೆ ಮಾಡಿ “ದಾನ ಖಾತೆಯ ಸ್ವರೂಪ” ಎಂದು ತಿಳಿಸಿ.',
    },
    failed: {
      en: 'The saved daan register could not be loaded. Retry before recording or removing a daan.',
      hi: 'सहेजा गया दान-पुण्य खाता लोड नहीं हो सका। दान दर्ज करने या हटाने से पहले फिर प्रयास करें।',
      gu: 'સાચવેલું દાન-પુણ્ય ખાતું લોડ થઈ શક્યું નથી. દાન નોંધતા કે દૂર કરતા પહેલાં ફરી પ્રયાસ કરો.',
      kn: 'ಉಳಿಸಿದ ದಾನ-ಪುಣ್ಯ ಖಾತೆಯನ್ನು ಲೋಡ್ ಮಾಡಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ. ದಾನವನ್ನು ದಾಖಲಿಸುವ ಅಥವಾ ತೆಗೆದುಹಾಕುವ ಮೊದಲು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    },
  },
};

/** The routine boundary's notice (parchment block + alert text + Retry) for other saved records. */
export default function StorageReadNotice({ kind, unreadable, onRetry }: {
  kind: Kind;
  unreadable: boolean;
  onRetry: () => void;
}) {
  const { lang } = useGitaLanguage();
  const { colors, spacing, typography } = useTheme();
  return (
    <View testID="storage-read-notice" style={{ padding: spacing.lg, backgroundColor: colors.parchmentSoft }}>
      <Text accessibilityRole="alert" style={{ ...typography.meaning, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), color: colors.ink }}>
        {pick(lang, unreadable ? COPY[kind].unreadable : COPY[kind].failed)}
      </Text>
      <RoutineButton
        testID="storage-read-retry"
        accessibilityLabel="Retry"
        label={pick(lang, { en: 'Retry', hi: 'फिर प्रयास करें', gu: 'ફરી પ્રયાસ કરો', kn: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ' })}
        onPress={onRetry}
      />
    </View>
  );
}
