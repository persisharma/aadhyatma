import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import type { Lang } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { contentByLang, meaningByLang } from '@/utils/localize';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';

/**
 * "Needs birth time" (W22, design.md §51a).
 *
 * A person can be saved with the birth time marked unknown. Every surface that
 * depends on Lagna or an exact Moon position renders THIS instead of a result
 * and computes nothing — never a noon guess. It is a plain informational card,
 * not an error: nothing is wrong with the saved details.
 */
export default function BirthTimeNeededCard({ lang, name, onAddTime, compact = false, testID = 'needs-birth-time' }: {
  lang: Lang;
  /** Shown only when the household has more than one person saved. */
  name?: string;
  /** Opens the birth-details form for the active person. */
  onAddTime?: () => void;
  /** A one-paragraph note without the action, for a screen that still offers a manual path. */
  compact?: boolean;
  testID?: string;
}) {
  const { colors, typography, radii, elevation } = useTheme();
  const who = name?.trim();
  return (
    <View
      testID={testID}
      accessible={compact}
      accessibilityLabel={compact ? contentByLang(lang, 'जन्म समय चाहिए', 'Needs birth time') : undefined}
      style={[
        styles.card,
        { backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderRadius: radii.lg },
        !compact && elevation.card,
      ]}
    >
      <Text
        accessibilityRole="header"
        style={{ color: colors.ink, fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: compact ? 15 : 18 }}
      >
        {contentByLang(lang, 'जन्म समय चाहिए', 'Needs birth time')}
      </Text>
      <Text style={{ color: colors.inkMuted, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 13, lineHeight: 20, marginTop: 6 }}>
        {who
          ? meaningByLang(
              lang,
              `${who} का जन्म समय सहेजा नहीं गया है। यह भाग जन्म समय से निकलता है, इसलिए यहाँ कोई गणना नहीं की गई। जन्म तिथि वाली जानकारी, जैसे जन्म तिथि का स्मरण, पहले की तरह उपलब्ध है।`,
              `No birth time is saved for ${who}. This part is worked out from the birth time, so nothing has been calculated here. Date-only information, such as the Janma Tithi remembrance, still works.`
            )
          : meaningByLang(
              lang,
              'जन्म समय सहेजा नहीं गया है। यह भाग जन्म समय से निकलता है, इसलिए यहाँ कोई गणना नहीं की गई। जन्म तिथि वाली जानकारी, जैसे जन्म तिथि का स्मरण, पहले की तरह उपलब्ध है।',
              'No birth time is saved. This part is worked out from the birth time, so nothing has been calculated here. Date-only information, such as the Janma Tithi remembrance, still works.'
            )}
      </Text>
      {!compact && onAddTime ? (
        <Pressable
          testID={`${testID}-add`}
          onPress={onAddTime}
          accessibilityRole="button"
          accessibilityLabel={contentByLang(lang, 'जन्म समय जोड़ें', 'Add birth time')}
          style={({ pressed }) => [styles.action, { borderColor: colors.saffronDeep, borderRadius: radii.pill }, pressed && { opacity: 0.7 }]}
        >
          <Text style={{ color: colors.saffronDeep, fontFamily: lang === 'en' ? fontFamilies.interSemiBold : scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 13 }}>
            {contentByLang(lang, 'जन्म समय जोड़ें', 'Add birth time')}
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, padding: 16, marginTop: 12 },
  action: { minHeight: 44, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 18, marginTop: 14, alignSelf: 'flex-start' },
});
