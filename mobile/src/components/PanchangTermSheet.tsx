import React, { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFontScale } from '@/contexts/FontScaleContext';
import { useGitaLanguage } from '@/data/gita/language';
import { getPanchangTerm } from '@/panchang/panchangTerms';
import type { PanchangTermId } from '@/panchang/panchangTermIds';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { contentByLang, meaningByLang, pick } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont, titleLeading } from '@/utils/langType';

/**
 * The tap-to-explain sheet for a Panchang term (W23, design.md §33) — the
 * bottom-sheet pattern of the Kundali learning sheet (`KundaliLearning.tsx`).
 *
 * Loaded lazily (`PanchangTermExplainer`): it pulls the Sanatan Parichay lesson
 * the text comes from. It shows that lesson's passages verbatim and names the
 * lesson; it authors nothing.
 */
export default function PanchangTermSheet({ term, onClose }: { term: PanchangTermId; onClose: () => void }) {
  const { colors, typography, radii } = useTheme();
  const { lang } = useGitaLanguage();
  const { factor } = useFontScale();
  const insets = useSafeAreaInsets();
  const entry = useMemo(() => getPanchangTerm(term), [term]);
  if (!entry) return null;
  const bodyFont = lang === 'en' ? typography.meaningEnglish.fontFamily : scriptBodyFont(lang, typography.meaning.fontFamily);
  return (
    <Modal visible transparent animationType="slide" onRequestClose={onClose}>
      <View style={[styles.scrim, { backgroundColor: colors.modalBackdrop }]}>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
        <View
          testID={`panchang-term-sheet-${term}`}
          accessibilityViewIsModal
          style={[styles.sheet, { backgroundColor: colors.parchment, borderColor: colors.divider, paddingBottom: Math.max(insets.bottom, 12) }]}
        >
          <View style={styles.header}>
            <Text
              accessibilityRole="header"
              style={{
                flex: 1,
                color: colors.ink,
                fontFamily: lang === 'en' ? fontFamilies.latinSemiBold : scriptTitleFont(lang, typography.readerTitle.fontFamily),
                fontSize: 21 * factor,
                lineHeight: titleLeading(21 * factor),
              }}
            >
              {contentByLang(lang, entry.title[0], entry.title[1])}
            </Text>
            <Pressable
              testID="panchang-term-close"
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={pick(lang, { hi: 'बंद करें', en: 'Close', gu: 'બંધ કરો', kn: 'ಮುಚ್ಚಿ', mr: 'बंद करा', te: 'మూసివేయి' })}
              style={styles.close}
            >
              <Text style={{ color: colors.ink, fontSize: 24 }}>×</Text>
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={styles.body} showsVerticalScrollIndicator={false}>
            {entry.paragraphs.map((paragraph, index) => (
              <Text
                key={index}
                style={{ color: colors.inkSoft, fontFamily: bodyFont, fontSize: 14 * factor, lineHeight: 23 * factor }}
              >
                {meaningByLang(lang, paragraph[0], paragraph[1])}
              </Text>
            ))}
            <View style={[styles.source, { borderColor: colors.divider, borderRadius: radii.md }]}>
              <Text style={{ color: colors.inkMuted, fontFamily: bodyFont, fontSize: 12 * factor, lineHeight: 19 * factor }}>
                {contentByLang(
                  lang,
                  `सनातन परिचय · ${entry.lessonTitle[0]}`,
                  `Sanatan Parichay · ${entry.lessonTitle[1]}`
                )}
              </Text>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  scrim: { flex: 1, justifyContent: 'flex-end' },
  sheet: { maxHeight: '82%', borderTopLeftRadius: 22, borderTopRightRadius: 22, borderWidth: 1, paddingTop: 14, paddingHorizontal: 20 },
  header: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  close: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  body: { gap: 12, paddingTop: 6, paddingBottom: 16 },
  source: { borderWidth: 1, paddingHorizontal: 12, paddingVertical: 8, marginTop: 4 },
});
