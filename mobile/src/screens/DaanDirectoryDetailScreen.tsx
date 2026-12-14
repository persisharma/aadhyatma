/**
 * पात्र-परिचय — one place from the दान-द्वार (PRD-26 §5 P2, §6, RULEBOOK
 * §27.14). Deliberately THIN: the name, ONE line of what they do, the related
 * teaching if there is one, and only then the action row with record leading.
 *
 * What is NOT here, by rule: registration/80G/paperwork text, account numbers,
 * UPI, a verification badge, or any profile of the organization. The mahatva
 * belongs to the CAUSE (rendered on the द्वार above these places) — the app
 * explains daan, it does not advocate for organizations. Verification stays an
 * editorial discipline in `directory.ts`, not a trust badge shown to the user.
 *
 * The hand-off is Linking.openURL to the organization's OWN official page,
 * behind the honest interstitial: the app never collects, confirms, or takes a
 * share of anything. After a hand-off, ONE gentle record offer renders —
 * declining is silent.
 */
import React, { useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';

import ReaderHeader from '@/components/ReaderHeader';
import { useGitaLanguage } from '@/data/gita/language';
import { getDaanKatha, getDaanOrg } from '@/data/daan';
import type { DaanStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { contentByLang, meaningByLang, pick } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';

type Props = NativeStackScreenProps<DaanStackParamList, 'DaanDirectoryDetail'>;

export default function DaanDirectoryDetailScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii, elevation } = useTheme();
  const { lang } = useGitaLanguage();
  const titleFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);

  const org = getDaanOrg(route.params.orgId);
  const relatedKatha = org?.daanKathaId ? getDaanKatha(org.daanKathaId) : null;
  // 'idle' → 'confirming' (interstitial) → 'handedOff' (one gentle record offer).
  const [handOff, setHandOff] = useState<'idle' | 'confirming' | 'handedOff'>('idle');

  if (!org) {
    return (
      <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']}>
        <ReaderHeader title={contentByLang(lang, 'दान-द्वार', 'Daan dwaar')} variant="index" onBack={() => navigation.goBack()} />
      </SafeAreaView>
    );
  }

  const openOfficial = () => {
    setHandOff('handedOff');
    Linking.openURL(org.officialUrl).catch(() => {
      Alert.alert(
        pick(lang, { hi: 'लिंक नहीं खुल सका', en: 'Could not open the link', gu: 'લિંક ખોલી શકાઈ નહીં', kn: 'ಲಿಂಕ್ ತೆರೆಯಲಾಗಲಿಲ್ಲ', mr: 'लिंक उघडता आली नाही', te: 'లింక్ తెరవలేకపోయాం' }),
        pick(lang, { hi: 'कृपया बाद में फिर कोशिश करें।', en: 'Please try again later.', gu: 'કૃપા કરીને થોડી વાર પછી ફરી પ્રયાસ કરો.', kn: 'ದಯವಿಟ್ಟು ನಂತರ ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.', mr: 'कृपया नंतर पुन्हा प्रयत्न करा.', te: 'దయచేసి తర్వాత మళ్లీ ప్రయత్నించండి.' }),
      );
    });
  };
  const officialHost = org.officialUrl.replace(/^https?:\/\//, '');

  const sectionLabelStyle = {
    fontFamily: typography.sectionLabel.fontFamily,
    fontSize: typography.sectionLabel.fontSize,
    letterSpacing: lang === 'en' ? typography.sectionLabel.letterSpacing : 0,
    color: colors.inkMuted,
    textTransform: 'uppercase' as const,
    marginTop: spacing.lg,
    marginBottom: spacing.sm,
  };

  return (
    <SafeAreaView style={[styles.root, { backgroundColor: colors.background }]} edges={['top']} testID="daan-org-detail-screen">
      <ReaderHeader
        title={contentByLang(lang, 'पात्र-परिचय', 'The patra')}
        variant="index"
        onBack={() => navigation.goBack()}
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, paddingTop: spacing.sm, paddingBottom: spacing.xxl }}>
        <Text style={{ fontFamily: titleFont, fontSize: 19, lineHeight: 29, color: colors.ink, textAlign: 'center', marginTop: spacing.sm }}>
          {contentByLang(lang, org.nameHi, org.nameEn)}
        </Text>

        {/* ONE line. Anything longer would make this a profile (§27.14). */}
        <Text
          testID="daan-org-about"
          style={{ fontFamily: bodyFont, fontSize: 13, lineHeight: 21, color: colors.inkSoft, textAlign: 'center', marginTop: spacing.sm }}
        >
          {meaningByLang(lang, org.aboutHi, org.aboutEn)}
        </Text>

        {org.descriptionHi && org.descriptionEn ? (
          <>
            <Text style={sectionLabelStyle}>{contentByLang(lang, 'इनके बारे में', 'About this work', 'यांच्याविषयी')}</Text>
            <Text
              testID="daan-org-description"
              style={{ fontFamily: bodyFont, fontSize: 13, lineHeight: 22, color: colors.inkSoft }}
            >
              {meaningByLang(lang, org.descriptionHi, org.descriptionEn)}
            </Text>
          </>
        ) : null}

        {org.nonMonetaryHi && org.nonMonetaryEn ? (
          <View style={[styles.card, { backgroundColor: colors.goldChipBg, borderColor: colors.divider, borderRadius: radii.lg, marginTop: spacing.md }]}>
            <Text style={{ fontFamily: bodyFont, fontSize: 12.5, lineHeight: 19, color: colors.saffronDeep }}>
              {meaningByLang(lang, org.nonMonetaryHi, org.nonMonetaryEn)}
            </Text>
          </View>
        ) : null}

        {relatedKatha ? (
          <>
            <Text style={sectionLabelStyle}>{contentByLang(lang, 'इनसे जुड़ी शिक्षा', 'The teaching behind this', 'याच्याशी संबंधित शिकवण')}</Text>
            <Pressable
              testID="daan-org-katha"
              accessibilityRole="button"
              accessibilityLabel={`Read story ${relatedKatha.titleEn}`}
              onPress={() => navigation.navigate('DaanKatha', { kathaId: relatedKatha.id })}
              style={[styles.rowCard, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg }, elevation.card]}
            >
              <View style={{ flex: 1 }}>
                <Text style={{ fontFamily: titleFont, fontSize: 14.5, lineHeight: 22, color: colors.ink }}>
                  {contentByLang(lang, relatedKatha.titleHi, relatedKatha.titleEn)}
                </Text>
                <Text style={{ fontFamily: bodyFont, fontSize: 11.5, lineHeight: 18, color: colors.inkMuted, marginTop: 2 }}>
                  {contentByLang(lang, relatedKatha.subtitleHi, relatedKatha.subtitleEn)}
                </Text>
              </View>
              <Text style={{ fontSize: 18, color: colors.inkMuted }}>›</Text>
            </Pressable>
          </>
        ) : null}

        <View style={[styles.terminal, { borderTopColor: colors.divider }]}>
          {handOff === 'handedOff' ? (
            <View
              testID="daan-org-return-offer"
              style={[styles.card, { backgroundColor: colors.goldChipBg, borderColor: colors.divider, borderRadius: radii.lg, marginBottom: 10 }]}
            >
              <Text style={{ fontFamily: bodyFont, fontSize: 12.5, lineHeight: 19, color: colors.inkSoft }}>
                {meaningByLang(
                  lang,
                  'लौट आए? चाहें तो इसे खाते में दर्ज कर लें — न दर्ज करना भी उतना ही ठीक है।',
                  'Back? If you wish, record it in your register — not recording is just as fine.', { mr: 'परत आलात? हवे असल्यास हे खात्यात नोंदवा — न नोंदवणेही तितकेच योग्य आहे.' }
                )}
              </Text>
            </View>
          ) : null}
          <View style={styles.actionRow}>
            <Pressable
              testID="daan-org-record"
              accessibilityRole="button"
              accessibilityLabel="Record in my daan ledger"
              onPress={() => navigation.navigate('DaanEntry', {})}
              style={[styles.actionBtn, { backgroundColor: colors.saffron, borderColor: colors.saffron, borderRadius: radii.pill }]}
            >
              <Text style={{ fontFamily: titleFont, fontSize: 13, color: colors.onPrimary }}>
                {contentByLang(lang, 'खाते में दर्ज करें', 'Record in my register', 'खात्यात नोंदवा')}
              </Text>
            </Pressable>
            <Pressable
              testID="daan-org-give"
              accessibilityRole="button"
              accessibilityLabel={org.directPay ? 'Open the donation page' : 'Open the official website'}
              onPress={() => setHandOff('confirming')}
              style={[styles.actionBtn, { borderColor: colors.saffron, borderRadius: radii.pill }]}
            >
              <Text style={{ fontFamily: titleFont, fontSize: 13, color: colors.saffronDeep }}>
                {org.directPay
                  ? contentByLang(lang, 'दान-पृष्ठ', 'Donation page')
                  : contentByLang(lang, 'आधिकारिक वेबसाइट', 'Official website', 'अधिकृत वेबसाइट')}
              </Text>
            </Pressable>
          </View>
          <Text style={{ fontFamily: bodyFont, fontSize: 11.5, lineHeight: 18, color: colors.inkMuted, textAlign: 'center', marginTop: 10 }}>
            {org.directPay
              ? meaningByLang(
                  lang,
                  'ऐप इस लेन-देन का हिस्सा नहीं है — दान संस्था के अपने दान-पृष्ठ पर, ऐप के बाहर होगा।',
                  'The app is not part of this transaction — the daan happens on the organization’s own donation page, outside the app.', { mr: 'ॲप या व्यवहाराचा भाग नाही — दान संस्थेच्या स्वतःच्या दान-पृष्ठावर, ॲपच्या बाहेर होईल.' }
                )
              : meaningByLang(
                  lang,
                  'ऐप इस लेन-देन का हिस्सा नहीं है — दान संस्था की अपनी आधिकारिक वेबसाइट पर, ऐप के बाहर होगा।',
                  'The app is not part of this transaction — the daan happens on the organization’s own official website, outside the app.', { mr: 'ॲप या व्यवहाराचा भाग नाही — दान संस्थेच्या स्वतःच्या अधिकृत वेबसाइटवर, ॲपच्या बाहेर होईल.' }
                )}
          </Text>
        </View>

        {handOff === 'confirming' ? (
          <View
            testID="daan-org-interstitial"
            style={[styles.card, { backgroundColor: colors.parchmentSoft, borderColor: colors.cardActiveBorder, borderRadius: radii.lg, marginTop: 12 }, elevation.card]}
          >
            <Text style={{ fontFamily: titleFont, fontSize: 14.5, lineHeight: 22, color: colors.ink, textAlign: 'center' }}>
              {org.directPay
                ? contentByLang(lang, 'दान-पृष्ठ पर जा रहे हैं', 'Leaving for the donation page', 'दान-पृष्ठावर जात आहात')
                : contentByLang(lang, 'आधिकारिक वेबसाइट पर जा रहे हैं', 'Leaving for the official website', 'अधिकृत वेबसाइटवर जात आहात')}
            </Text>
            <Text style={{ fontFamily: bodyFont, fontSize: 12.5, lineHeight: 19, color: colors.inkSoft, textAlign: 'center', marginTop: 6 }}>
              {contentByLang(
                lang,
                `${officialHost} आपके ब्राउज़र में खुलेगा। यह ऐप न राशि लेता है, न पुष्टि कर सकता है, न कोई अंश पाता है।`,
                `${officialHost} opens in your browser. This app takes no money, cannot confirm anything, and receives no share.`, `${officialHost} तुमच्या ब्राउझरमध्ये उघडेल. हे ॲप रक्कम घेत नाही, खात्री करू शकत नाही आणि कोणताही वाटा घेत नाही.`
              )}
            </Text>
            <View style={[styles.actionRow, { marginTop: 12 }]}>
              <Pressable
                testID="daan-org-cancel"
                accessibilityRole="button"
                accessibilityLabel="Stay in the app"
                onPress={() => setHandOff('idle')}
                style={[styles.actionBtn, { borderColor: colors.border, borderRadius: radii.pill }]}
              >
                <Text style={{ fontFamily: titleFont, fontSize: 13, color: colors.inkMuted }}>
                  {contentByLang(lang, 'रहने दें', 'Not now', 'राहू द्या')}
                </Text>
              </Pressable>
              <Pressable
                testID="daan-org-open"
                accessibilityRole="button"
                accessibilityLabel="Open the official page"
                onPress={openOfficial}
                style={[styles.actionBtn, { backgroundColor: colors.saffron, borderColor: colors.saffron, borderRadius: radii.pill }]}
              >
                <Text style={{ fontFamily: titleFont, fontSize: 13, color: colors.onPrimary }}>
                  {contentByLang(lang, 'खोलें ↗', 'Open ↗', 'उघडा ↗')}
                </Text>
              </Pressable>
            </View>
          </View>
        ) : null}
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  card: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 13 },
  rowCard: { borderWidth: 1, paddingHorizontal: 14, paddingVertical: 12, marginBottom: 9, flexDirection: 'row', alignItems: 'center', gap: 10 },
  terminal: { borderTopWidth: 1, marginTop: 18, paddingTop: 14 },
  actionRow: { flexDirection: 'row', gap: 8 },
  actionBtn: { flex: 1, borderWidth: 1.5, minHeight: 42, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
});
