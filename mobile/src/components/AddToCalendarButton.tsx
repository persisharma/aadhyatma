import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AppIcon from './AppIcon';
import { useTheme } from '@/theme/ThemeContext';
import type { Lang } from '@/data/gita/language';
import { pick } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';
import { buildIcs, icsFilename, shareIcsFile, type CalendarEvent } from '@/utils/calendarExport';

/**
 * "Add to calendar" (design.md §33/§60, W20): exports one event as an `.ics` file
 * through the OS share sheet. The event is built when pressed, not on render. A
 * device that cannot share, or a failed write, is said in words under the button.
 */
const LABEL = { hi: 'कैलेंडर में जोड़ें', en: 'Add to calendar', gu: 'કૅલેન્ડરમાં ઉમેરો', kn: 'ಕ್ಯಾಲೆಂಡರ್‌ಗೆ ಸೇರಿಸಿ', mr: 'कॅलेंडरमध्ये जोडा', te: 'క్యాలెండర్‌కు జోడించండి' };
const FAILED = {
  hi: 'कैलेंडर फ़ाइल नहीं बन सकी। कृपया फिर प्रयास करें।', en: 'The calendar file could not be created. Please try again.',
  gu: 'કૅલેન્ડર ફાઇલ બની શકી નથી. કૃપા કરીને ફરી પ્રયાસ કરો.', kn: 'ಕ್ಯಾಲೆಂಡರ್ ಫೈಲ್ ರಚಿಸಲಾಗಲಿಲ್ಲ. ದಯವಿಟ್ಟು ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
  mr: 'कॅलेंडर फाइल तयार होऊ शकली नाही. कृपया पुन्हा प्रयत्न करा.', te: 'క్యాలెండర్ ఫైల్ సృష్టించలేకపోయాం. దయచేసి మళ్లీ ప్రయత్నించండి.',
};
const UNAVAILABLE = {
  hi: 'इस डिवाइस पर साझा करना उपलब्ध नहीं है।', en: 'Sharing is not available on this device.',
  gu: 'આ ઉપકરણ પર શેર કરવું ઉપલબ્ધ નથી.', kn: 'ಈ ಸಾಧನದಲ್ಲಿ ಹಂಚಿಕೆ ಲಭ್ಯವಿಲ್ಲ.',
  mr: 'या डिव्हाइसवर शेअर करणे उपलब्ध नाही.', te: 'ఈ పరికరంలో షేర్ చేయడం అందుబాటులో లేదు.',
};

export default function AddToCalendarButton({ lang, slug, event, testID = 'add-to-calendar' }: {
  lang: Lang;
  /** ASCII name for the file (`griha-pravesh`); the date is appended. */
  slug: string;
  /** Called on press; null when there is nothing exportable yet. */
  event: () => CalendarEvent | null;
  testID?: string;
}) {
  const { colors, radii, typography } = useTheme();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<'failed' | 'unavailable' | null>(null);
  const mounted = useRef(true);
  useEffect(() => () => { mounted.current = false; }, []);

  const onPress = useCallback(async () => {
    if (busy) return;
    const built = event();
    const ics = built ? buildIcs(built) : null;
    if (!built || !ics) { setProblem('failed'); return; }
    const when = built.when.kind === 'all-day'
      ? built.when
      : { year: built.when.start.getFullYear(), month: built.when.start.getMonth() + 1, day: built.when.start.getDate() };
    setBusy(true);
    setProblem(null);
    const result = await shareIcsFile(ics, icsFilename(slug, when));
    if (!mounted.current) return;
    setBusy(false);
    setProblem(result === 'shared' ? null : result);
  }, [busy, event, slug]);

  return (
    <View>
      <Pressable
        testID={testID}
        onPress={() => { void onPress(); }}
        disabled={busy}
        accessibilityRole="button"
        accessibilityState={{ busy, disabled: busy }}
        accessibilityLabel={pick(lang, LABEL)}
        style={({ pressed }) => [
          styles.button,
          { borderColor: colors.saffron, borderRadius: radii.pill },
          (pressed || busy) && { opacity: 0.6 },
        ]}
      >
        <AppIcon name="date" size={18} color={colors.saffronDeep} />
        <Text style={{ flexShrink: 1, fontFamily: scriptTitleFont(lang, typography.cardHindi.fontFamily), fontSize: 14, lineHeight: 22, color: colors.saffronDeep }}>
          {pick(lang, LABEL)}
        </Text>
      </Pressable>
      {problem ? (
        <Text
          testID={`${testID}-problem`}
          accessibilityRole="alert"
          accessibilityLiveRegion="polite"
          style={{ fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 12, lineHeight: 18, color: colors.inkMuted, textAlign: 'center', marginTop: 6 }}
        >
          {pick(lang, problem === 'unavailable' ? UNAVAILABLE : FAILED)}
        </Text>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  button: { minHeight: 44, paddingHorizontal: 18, borderWidth: 1, flexDirection: 'row', gap: 8, alignItems: 'center', justifyContent: 'center' },
});
