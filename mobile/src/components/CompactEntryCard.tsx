import React from 'react';
import { Pressable, Text, View } from 'react-native';
import { useTilePress } from '@/contexts/TilePressContext';
import type { Lang } from '@/data/gita/language';
import { androidBoxShadow } from '@/theme/elevation';
import { useTheme } from '@/theme/ThemeContext';
import { meaningToken, titleFontByLang, titleLeading } from '@/utils/langType';
import AppIcon from './AppIcon';

type Props = {
  lang: Lang;
  detailLang?: Lang;
  title: string;
  detail: string;
  badge?: string;
  previewLines?: number;
  accessibilityLabel: string;
  onPress: () => void;
  testID: string;
  children: React.ReactNode;
};

/** One Home hit target, with a 46 × 60 miniature and an inset arrow. */
export default function CompactEntryCard({
  lang, detailLang = lang, title, detail, badge, previewLines, accessibilityLabel, onPress, testID, children,
}: Props) {
  const { colors, spacing, radii, typography } = useTheme();
  const { beginTilePress, finishTilePress, activateTile } = useTilePress();
  return <Pressable testID={testID} accessibilityRole="button" accessibilityLabel={accessibilityLabel}
    onPress={() => activateTile(onPress)} onPressIn={() => beginTilePress(onPress)} onPressOut={finishTilePress}
    style={({ pressed }) => [{ width: '100%', maxWidth: 540, minHeight: 72, flexDirection: 'row', alignItems: 'center', gap: spacing.md,
      paddingVertical: spacing.md, paddingLeft: spacing.lg, paddingRight: spacing.md, marginBottom: spacing.md, borderRadius: radii.md,
      borderWidth: 1, borderColor: colors.cardActiveBorder, backgroundColor: colors.cardActiveFrom,
      shadowColor: colors.saffronDeep, shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 },
      ...androidBoxShadow(2, 8, 'rgba(138, 62, 11, 0.08)') }, pressed && { opacity: 0.85 }]}>
    {children}
    <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', columnGap: spacing.sm }}>
        <Text style={{ fontFamily: titleFontByLang(lang), fontSize: typography.readerTitle.fontSize,
          lineHeight: titleLeading(typography.readerTitle.fontSize), color: colors.ink, flexShrink: 1 }}>{title}</Text>
        {badge && <Text style={{ color: colors.instagramAction, fontFamily: titleFontByLang(lang),
          fontSize: typography.listingEyebrow.fontSize, lineHeight: typography.listingEyebrow.lineHeight }}>{badge}</Text>}
      </View>
      <Text numberOfLines={previewLines} style={{ fontFamily: meaningToken(detailLang, typography).fontFamily, fontSize: typography.listingEyebrow.fontSize, lineHeight: typography.listingEyebrow.lineHeight, color: colors.inkMuted }}>{detail}</Text>
    </View>
    <View style={{ width: 36, height: 36, borderRadius: 18, backgroundColor: colors.saffronDeep, alignItems: 'center', justifyContent: 'center' }}>
      <AppIcon name="next" size={18} color={colors.parchmentSoft} />
    </View>
  </Pressable>;
}
