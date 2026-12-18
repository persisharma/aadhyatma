import React, { useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { emitEvent } from '@/analytics/eventBus';
import { RATING_REASONS } from '@/analytics/eventsPure';
import { useFontScale } from '@/contexts/FontScaleContext';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { scriptBodyFont } from '@/utils/langType';
import { pick, type LocalizedStrings } from '@/utils/localize';

type Reason = typeof RATING_REASONS[number];

const labels: Record<Reason, LocalizedStrings> = {
  content: { en: 'Incorrect content', hi: 'गलत जानकारी', gu: 'ખોટી માહિતી', kn: 'ತಪ್ಪು ಮಾಹಿತಿ', mr: 'चुकीची माहिती', te: 'తప్పు వివరాలు' },
  audio: { en: 'Audio problems', hi: 'आवाज़ की दिक्कत', gu: 'અવાજની તકલીફ', kn: 'ಧ್ವನಿ ಸಮಸ್ಯೆ', mr: 'आवाजाची अडचण', te: 'ఆడియో సమస్య' },
  navigation: { en: 'Hard to use', hi: 'इस्तेमाल में कठिनाई', gu: 'વાપરવું મુશ્કેલ', kn: 'ಬಳಸಲು ಕಷ್ಟ', mr: 'वापरणे कठीण', te: 'వాడటం కష్టం' },
  performance: { en: 'Slow or freezes', hi: 'ऐप अटकता है', gu: 'ઍપ અટકે છે', kn: 'ಆ್ಯಪ್ ನಿಧಾನವಾಗಿದೆ', mr: 'अ‍ॅप अडकते', te: 'యాప్ ఆగిపోతోంది' },
  reminders: { en: 'Reminders', hi: 'रिमाइंडर', gu: 'રિમાઇન્ડર', kn: 'ಜ್ಞಾಪನೆಗಳು', mr: 'स्मरणपत्रे', te: 'రిమైండర్లు' },
  other: { en: 'Other', hi: 'कुछ और', gu: 'બીજું કંઈક', kn: 'ಬೇರೆ ಏನಾದರೂ', mr: 'इतर काही', te: 'ఇంకేదైనా' },
};

export default function RatingFeedback({ stars, disabled }: { stars: number; disabled: boolean }) {
  const { lang } = useGitaLanguage();
  const { fontScale } = useWindowDimensions();
  const { factor } = useFontScale();
  const { colors, typography, radii } = useTheme();
  const [choice, setChoice] = useState<Reason | null>(null);
  const submitted = useRef(false);
  const locked = disabled || choice !== null;
  const text = {
    fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
    fontSize: 15 * factor, lineHeight: 23 * factor, color: colors.inkSoft,
  };

  function submit(reason: Reason) {
    if (disabled || submitted.current) return;
    submitted.current = true;
    setChoice(reason);
    void emitEvent('rating_feedback', { params: { stars, reason } });
  }

  // Keep the choices in place so a rapid second tap cannot hit the store link.
  return (
    <>
      <Text accessibilityLiveRegion="polite" style={[styles.center, text]}>
        {choice ? pick(lang, {
          en: 'Feedback noted.', hi: 'आपकी बात दर्ज कर ली है।', gu: 'તમારો પ્રતિભાવ નોંધ્યો છે.',
          kn: 'ನಿಮ್ಮ ಅಭಿಪ್ರಾಯ ದಾಖಲಿಸಲಾಗಿದೆ.', mr: 'तुमचा अभिप्राय नोंदवला आहे.', te: 'మీ అభిప్రాయాన్ని నమోదు చేశాం.',
        }) : pick(lang, {
          en: 'What went wrong? Tap a reason to share it.',
          hi: 'क्या दिक्कत हुई? बताने के लिए एक कारण चुनें।',
          gu: 'શું મુશ્કેલી પડી? જણાવવા માટે એક કારણ પસંદ કરો.',
          kn: 'ಏನು ತೊಂದರೆಯಾಯಿತು? ತಿಳಿಸಲು ಒಂದು ಕಾರಣ ಆಯ್ಕೆಮಾಡಿ.',
          mr: 'काय अडचण आली? सांगण्यासाठी एक कारण निवडा.',
          te: 'ఏం ఇబ్బంది ఎదురైంది? తెలియజేయడానికి ఒక కారణాన్ని ఎంచుకోండి.',
        })}
      </Text>
      <View style={styles.grid}>
        {RATING_REASONS.map(reason => {
          const label = pick(lang, labels[reason]);
          const selected = choice === reason;
          return (
            <Pressable key={reason} accessibilityRole="button" accessibilityLabel={label}
              disabled={locked} accessibilityState={{ disabled: locked, selected }} onPress={() => submit(reason)}
              style={({ pressed }) => [styles.option, {
                flexBasis: 105 * factor * fontScale,
                backgroundColor: selected || pressed ? colors.parchmentDeep : colors.parchmentSoft,
                borderColor: selected ? colors.saffronDeep : colors.divider, borderRadius: radii.md,
              }]}>
              <Text style={[styles.center, text]}>{label}</Text>
            </Pressable>
          );
        })}
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  center: { textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  option: {
    flexGrow: 1, flexShrink: 1, maxWidth: '100%', minHeight: 46, borderWidth: 1,
    justifyContent: 'center', paddingHorizontal: 6, paddingVertical: 6,
  },
});
