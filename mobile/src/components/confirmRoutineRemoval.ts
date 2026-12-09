import { Alert } from 'react-native';
import type { Lang } from '@/data/gita/language';
import { pick } from '@/utils/localize';

export function confirmRoutineRemoval(lang: Lang, remove?: () => void) {
  if (!remove) return;
  Alert.alert(pick(lang, {
    hi: 'इस अभ्यास को साधना से हटाएँ?', en: 'Remove this practice from the routine?',
    gu: 'આ અભ્યાસ સાધનામાંથી દૂર કરવો છે?', kn: 'ಈ ಅಭ್ಯಾಸವನ್ನು ಸಾಧನೆಯಿಂದ ತೆಗೆದುಹಾಕಬೇಕೇ?',
    mr: 'हा अभ्यास साधनेतून काढायचा?', te: 'ఈ అభ్యాసాన్ని సాధన నుండి తొలగించాలా?',
  }), pick(lang, {
    hi: 'यह इसका आखिरी निर्धारित दिन है।', en: 'This is its last scheduled day.',
    gu: 'આ તેનો છેલ્લો નિર્ધારિત દિવસ છે.', kn: 'ಇದು ಅದರ ಕೊನೆಯ ನಿಗದಿತ ದಿನ.',
    mr: 'हा त्याचा शेवटचा नियोजित दिवस आहे.', te: 'ఇది దాని చివరి నిర్ణీత రోజు.',
  }), [
    { text: pick(lang, { hi: 'रद्द करें', en: 'Cancel', gu: 'રદ કરો', kn: 'ರದ್ದುಮಾಡಿ', mr: 'रद्द करा', te: 'రద్దు చేయండి' }), style: 'cancel' },
    { text: pick(lang, { hi: 'हटाएँ', en: 'Remove', gu: 'દૂર કરો', kn: 'ತೆಗೆದುಹಾಕಿ', mr: 'काढून टाका', te: 'తొలగించండి' }), style: 'destructive', onPress: remove },
  ], { cancelable: true });
}
