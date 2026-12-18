import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { InstagramLogoIcon } from 'phosphor-react-native/src/icons/InstagramLogo';
import { FacebookLogoIcon } from 'phosphor-react-native/src/icons/FacebookLogo';
import { pendingSocialPlatforms, socialFollowLabel, socialPlatformName } from '@/data/engagementPrompts';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { pick, isDevanagariLang } from '@/utils/localize';
import { fontFamilies } from '@/theme/typography';
import { useRatingPrompt } from '@/contexts/RatingPromptContext';
import StoreLinkRetry from './StoreLinkRetry';
import type { Reason } from './RatingFeedback';
import { STORE_MIN_STARS } from '@/data/ratingPrompt';

const STAR_VALUES = [1, 2, 3, 4, 5] as const;

/** Android rating drafts are local until Submit. Social prompts share the modal. */
export default function RatingPromptSheet() {
  const { colors, typography, radii, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const { visible, state, promptKind, socialLinkError, failedStars, storeBusy, follow, confirmFollowing, rate, dismiss } = useRatingPrompt();
  const [selection, setSelection] = useState<number | null>(null);
  const stars = selection ?? 5;
  const [reason, setReason] = useState<Reason | null>(null);
  const [wasVisible, setWasVisible] = useState(visible);
  // Reset before painting a new prompt, without swapping content during fade-out.
  if (visible !== wasVisible) {
    setWasVisible(visible);
    if (visible) {
      setSelection(null);
      setReason(null);
    }
  }
  const low = stars < STORE_MIN_STARS;
  const disabled = storeBusy || (low && reason === null);
  const RatingFeedback = low
    ? (require('./RatingFeedback') as typeof import('./RatingFeedback')).default
    : null;

  // gu/kn need their own serif or the script renders as tofu; hi/en keep the
  // faces the other modals use (Cormorant carries no Devanagari, so hi never
  // falls back to it — see design.md §3).
  const scriptSerif = lang === 'gu' ? fontFamilies.gujarati : lang === 'kn' ? fontFamilies.kannada : lang === 'te' ? fontFamilies.telugu : null;
  const scriptSerifBold =
    lang === 'gu' ? fontFamilies.gujaratiBold : lang === 'kn' ? fontFamilies.kannadaBold : lang === 'te' ? fontFamilies.teluguBold : null;
  const titleFont = scriptSerifBold ?? typography.readerTitle.fontFamily;
  const bodyFont = scriptSerif ?? typography.meaning.fontFamily;
  const labelFont =
    scriptSerif ?? (isDevanagariLang(lang) ? typography.meaning.fontFamily : typography.cardLatin.fontFamily);
  // Latin tracking + uppercase split the shirorekha on Indic labels.
  const secondaryText = [
    styles.secondaryText,
    { color: colors.inkMuted, fontFamily: labelFont },
    lang !== 'en' && styles.indicLabelReset,
  ];

  const submitLabel = pick(lang, {
    en: 'Submit', hi: 'भेजें', gu: 'મોકલો', kn: 'ಸಲ್ಲಿಸಿ', mr: 'पाठवा', te: 'పంపండి',
  });

  const askStep = (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink, fontFamily: titleFont }]}>
        {pick(lang, {
          hi: 'Vedansh आपको कैसा लगा?',
          en: 'Enjoying Vedansh?',
          gu: 'Vedansh કેવું લાગ્યું?',
          kn: 'Vedansh ಹೇಗಿದೆ?',
          mr: 'Vedansh कसे वाटले?',
          te: 'Vedansh నచ్చిందా?',
        })}
      </Text>

      {failedStars !== null ? (
        <StoreLinkRetry busy={storeBusy} onRetry={() => { void rate(failedStars); }} />
      ) : (
        <>
          <View style={styles.starRow}>
            {STAR_VALUES.map(value => (
              <Pressable
                key={value}
                disabled={storeBusy}
                onPress={() => {
                  setSelection(value);
                  if (value >= STORE_MIN_STARS) setReason(null);
                }}
                accessibilityRole="button"
                accessibilityState={{ selected: stars === value, disabled: storeBusy }}
                accessibilityLabel={value === 1 ? 'Rate 1 star' : `Rate ${value} stars`}
                style={styles.starButton}
              >
                <Text style={[styles.star, { color: colors.gold }]}>{value <= stars ? '★' : '☆'}</Text>
              </Pressable>
            ))}
          </View>

          {RatingFeedback ? (
            <RatingFeedback choice={reason} onChange={setReason} />
          ) : (
            <Text style={[styles.body, { color: colors.inkSoft, fontFamily: bodyFont }]}>
              {pick(lang, {
                en: 'Submit opens Google Play, where you can post your rating.',
                hi: 'भेजने पर Google Play खुलेगा, जहाँ आप अपनी रेटिंग दे सकते हैं।',
                gu: 'મોકલ્યા પછી Google Play ખુલશે, જ્યાં તમે રેટિંગ આપી શકો છો.',
                kn: 'ಸಲ್ಲಿಸಿದಾಗ Google Play ತೆರೆಯುತ್ತದೆ. ಅಲ್ಲಿ ನೀವು ರೇಟಿಂಗ್ ನೀಡಬಹುದು.',
                mr: 'पाठवल्यावर Google Play उघडेल. तिथे तुम्ही रेटिंग देऊ शकता.',
                te: 'పంపిన తర్వాత Google Play తెరుచుకుంటుంది. అక్కడ మీరు రేటింగ్ ఇవ్వవచ్చు.',
              })}
            </Text>
          )}

          <Pressable
            disabled={disabled}
            accessibilityRole="button"
            accessibilityLabel={submitLabel}
            accessibilityState={{ disabled }}
            onPress={() => { if (!disabled) void rate(selection, reason); }}
            style={({ pressed }) => [
              styles.primary,
              { backgroundColor: disabled ? colors.parchmentDeep : colors.saffron,
                borderRadius: radii.md, opacity: pressed ? 0.85 : 1 },
            ]}
          >
            <Text style={[styles.primaryText, { color: disabled ? colors.inkMuted : colors.onPrimary, fontFamily: titleFont }]}>
              {submitLabel}
            </Text>
          </Pressable>
        </>
      )}

      <Pressable
        onPress={dismiss}
        accessibilityRole="button"
        accessibilityLabel="Maybe later"
        style={({ pressed }) => [styles.secondary, { opacity: pressed ? 0.6 : 1 }]}
      >
        <Text style={secondaryText}>
          {pick(lang, { hi: 'बाद में', en: 'Maybe later', gu: 'પછી', kn: 'ನಂತರ', mr: 'नंतर', te: 'తర్వాత' })}
        </Text>
      </Pressable>
    </>
  );

  const socialStep = (
    <>
      <Text accessibilityRole="header" style={[styles.title, { color: colors.ink, fontFamily: titleFont }]}>
        {pick(lang, { hi: 'भक्ति से जुड़े रहें', en: 'Stay connected with Vedansh',
          gu: 'ભક્તિ સાથે જોડાયેલા રહો', kn: 'ಭಕ್ತಿಯೊಂದಿಗೆ ಸಂಪರ್ಕದಲ್ಲಿರಿ', mr: 'भक्तीशी जोडलेले राहा', te: 'భక్తితో అనుసంధానమై ఉండండి' })}
      </Text>
      <Text style={[styles.body, { color: colors.inkSoft, fontFamily: bodyFont }]}>
        {pick(lang, { hi: 'रोज़ के सुविचार, पर्व की कहानियाँ और भक्ति के लिए हमारे पेज फ़ॉलो करें।',
          en: 'Follow our pages for daily thoughts, festival stories and devotion.',
          gu: 'રોજના સુવિચાર, પર્વની વાર્તાઓ અને ભક્તિ માટે અમારા પેજ ફૉલો કરો.',
          kn: 'ದಿನದ ಸುವಿಚಾರಗಳು, ಹಬ್ಬದ ಕಥೆಗಳು ಮತ್ತು ಭಕ್ತಿಗಾಗಿ ನಮ್ಮ ಪುಟಗಳನ್ನು ಫಾಲೋ ಮಾಡಿ.', mr: 'रोजचे सुविचार, सणांच्या कथा आणि भक्तीसाठी आमची पेजेस फॉलो करा.', te: 'రోజువారీ సువిచారాలు, పండుగ కథలు మరియు భక్తి కోసం మా పేజీలను ఫాలో చేయండి.' })}
      </Text>
      {pendingSocialPlatforms(state.social).map((platform) => {
        const name = socialPlatformName(platform);
        const Icon = platform === 'instagram' ? InstagramLogoIcon : FacebookLogoIcon;
        return (
          <View key={platform} style={[styles.socialRow, { borderColor: colors.divider, borderRadius: radii.md }]}>
            {/* Filled like "Write to us": the follow link is the row's primary action, so it
                must outweigh the underlined "Already following" text link beneath it. */}
            <Pressable accessibilityRole="link" accessibilityLabel={`Follow Vedansh on ${name}`}
              onPress={() => { void follow(platform); }}
              style={({ pressed }) => [styles.socialFollow,
                { backgroundColor: colors.saffron, borderRadius: radii.md, opacity: pressed ? 0.85 : 1 }]}>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <Icon size={24} color={colors.onPrimary} />
              </View>
              <Text style={[styles.primaryText, styles.socialLabel, { color: colors.onPrimary, fontFamily: titleFont }]}>
                {socialFollowLabel(lang, platform)}
              </Text>
            </Pressable>
            <Pressable accessibilityRole="button" accessibilityLabel={`I already follow Vedansh on ${name}`}
              onPress={() => confirmFollowing(platform)} style={styles.storeLink}>
              <Text style={[styles.storeLinkText, { color: colors.inkSoft, fontFamily: bodyFont }]}>
                {pick(lang, { hi: 'पहले से फ़ॉलो करते हैं', en: 'Already following',
                  gu: 'પહેલેથી ફૉલો કરું છું', kn: 'ಈಗಾಗಲೇ ಫಾಲೋ ಮಾಡುತ್ತಿದ್ದೇನೆ', mr: 'आधीच फॉलो करतो', te: 'ఇప్పటికే ఫాలో చేస్తున్నాను' })}
              </Text>
            </Pressable>
          </View>
        );
      })}
      {socialLinkError && <Text accessibilityRole="alert" style={[styles.body, { color: colors.inkSoft, fontFamily: bodyFont }]}>
        {pick(lang, { hi: 'पेज नहीं खुला। फिर कोशिश करें।', en: 'Could not open the page. Please try again.',
          gu: 'પેજ ખુલ્યું નહીં. ફરી પ્રયાસ કરો.', kn: 'ಪುಟ ತೆರೆಯಲಾಗಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', mr: 'पेज उघडले नाही. पुन्हा प्रयत्न करा.', te: 'పేజీ తెరవలేకపోయాం. మళ్లీ ప్రయత్నించండి.' })}
      </Text>}
      <Pressable onPress={dismiss} accessibilityRole="button" accessibilityLabel="Maybe later" style={styles.secondary}>
        <Text style={secondaryText}>{pick(lang, { hi: 'बाद में', en: 'Maybe later', gu: 'પછી', kn: 'ನಂತರ', mr: 'नंतर', te: 'తర్వాత' })}</Text>
      </Pressable>
    </>
  );

  return (
    <Modal visible={visible} transparent animationType="fade" onRequestClose={dismiss}>
      <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
        <View
          style={[
            styles.card,
            { backgroundColor: colors.parchment, borderRadius: radii.lg },
          ]}
        >
          <ScrollView bounces={false} contentContainerStyle={{ padding: spacing.xxl, gap: 12 }}>
            {promptKind === 'social' ? socialStep : askStep}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 28,
    paddingVertical: 40,
  },
  card: {
    width: '100%',
    maxWidth: 360,
    maxHeight: '100%',
    overflow: 'hidden',
  },
  socialRow: { borderWidth: 1, paddingHorizontal: 12, paddingTop: 12, paddingBottom: 2 },
  socialFollow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    minHeight: 48,
    paddingVertical: 12,
    paddingHorizontal: 16,
  },
  socialLabel: { flexShrink: 1, textAlign: 'center' },
  starRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 4,
    marginTop: 4,
  },
  starButton: {
    minWidth: 44,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  star: {
    fontSize: 34,
    textAlign: 'center',
    includeFontPadding: false,
  },
  title: {
    fontSize: 20,
    textAlign: 'center',
    includeFontPadding: false,
  },
  body: {
    fontSize: 15,
    lineHeight: 23,
    textAlign: 'center',
    includeFontPadding: false,
  },
  primary: {
    marginTop: 8,
    paddingVertical: 14,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  primaryText: {
    fontSize: 16,
    includeFontPadding: false,
  },
  storeLink: {
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  storeLinkText: {
    fontSize: 14,
    textDecorationLine: 'underline',
    includeFontPadding: false,
  },
  secondary: {
    paddingTop: 12,
    paddingBottom: 4,
    minHeight: 44,
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryText: {
    fontSize: 13,
    letterSpacing: 1.4,
    textTransform: 'uppercase',
    includeFontPadding: false,
  },
  indicLabelReset: {
    letterSpacing: 0,
    textTransform: 'none',
  },
});
