import React from 'react';
import { Image, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { useGitaLanguage } from '@/data/gita/language';
import { scriptTitleFont } from '@/utils/langType';
import { storybookSources } from '../storybookSources';
import { moreIconSources } from '../MoreIcon';
import { PAINTED_ICON_DECODE } from '../paintedIconDecode';
import AppIcon, { type AppIconName } from '../AppIcon';
import { Label } from './Panel';

const artwork = {
  ...moreIconSources,
  city: storybookSources['nav-panchang'],
  sunrise: storybookSources.sunset,
  practice: storybookSources.practice,
  granth: storybookSources.granth,
  vrat: storybookSources.vrat,
};
type SymbolName = keyof typeof artwork | AppIconName;

export function CardIcon({ name, size = 34 }: { name: SymbolName; size?: number }) {
  const { colors } = useTheme();
  if (Object.prototype.hasOwnProperty.call(artwork, name)) {
    return (
      <Image
        testID={'card-art-' + name}
        source={artwork[name as keyof typeof artwork]}
        {...PAINTED_ICON_DECODE}
        style={{ width: size, height: size }}
        resizeMode="contain"
        accessible={false}
        importantForAccessibility="no"
        fadeDuration={0}
      />
    );
  }
  return (
    <View
      style={{
        backgroundColor: colors.goldTint,
        width: size,
        height: size,
        borderRadius: size / 2,
        alignItems: 'center',
        justifyContent: 'center',
      }}
    >
      <AppIcon name={name as AppIconName} size={Math.round(size * 0.51)} color={colors.saffronDeep} />
    </View>
  );
}

export function CardRow({
  icon,
  title,
  detail,
  value,
  clock,
  onPress,
  first,
  expanded,
  testID,
}: {
  icon: SymbolName;
  title: string;
  detail?: string;
  value?: string;
  clock?: boolean;
  onPress?: () => void;
  first?: boolean;
  expanded?: boolean;
  testID?: string;
}) {
  const { colors, typography: t } = useTheme();
  const { lang } = useGitaLanguage();
  const { width, fontScale } = useWindowDimensions();
  const stack = width < 350 || fontScale > 1.15 || t.catalogBody.fontSize > 14;
  const serif = scriptTitleFont(lang, t.readerTitle.fontFamily);
  const right = value ? (
    <Text
      testID={testID && testID + '-value'}
      style={
        clock
          ? {
              ...t.practiceHeroTitle,
              fontFamily: serif,
              color: colors.ink,
              textAlign: 'right',
              fontVariant: ['tabular-nums'],
            }
          : {
              ...t.catalogBody,
              fontFamily: lang === 'en' ? fontFamilies.interSemiBold : serif,
              color: colors.saffronDeep,
              ...(!stack && { maxWidth: '40%', textAlign: 'right' }),
            }
      }
    >
      {value}
    </Text>
  ) : null;
  const content = (
    <View
      style={{
        flexDirection: 'row',
        alignItems: 'center',
        gap: 8,
        minHeight: clock ? 74 : 52,
        paddingVertical: clock ? 11 : 7,
        borderColor: colors.divider,
        borderTopWidth: first ? 0 : 1,
      }}
    >
      <View style={clock ? { width: 44, alignItems: 'center' } : undefined}>
        <CardIcon name={icon} size={clock ? (icon === 'city' ? 44 : 38) : 34} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ ...t.practiceItemTitle, fontFamily: serif, color: colors.ink }}>{title}</Text>
        {!!detail && <Label muted>{detail}</Label>}
        {stack && !clock && right}
      </View>
      {(!stack || clock) && right}
      {onPress && <AppIcon name="next" size={16} color={colors.saffronDeep} />}
    </View>
  );
  return onPress ? (
    <Pressable testID={testID} onPress={onPress} accessibilityRole="button" accessibilityState={{ expanded }}>
      {content}
    </Pressable>
  ) : (
    <View testID={testID}>{content}</View>
  );
}
