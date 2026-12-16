import AppIcon, { type AppIconName } from '../AppIcon';
import { fontFamilies } from '@/theme/typography';
import React from 'react';
import { Modal, Pressable, ScrollView, Text, View, KeyboardAvoidingView, Platform } from 'react-native';
import { SafeAreaInsetsContext } from 'react-native-safe-area-context';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { scriptTitleFont, scriptBodyFont } from '@/utils/langType';
import { copy } from './copy';
import { spacing, radii } from '@/theme/spacing';

export function useCopy() {
  const { lang } = useGitaLanguage();
  return (key: keyof typeof copy) => copy[key][lang];
}
export function Label({
  children,
  heading = false,
  muted = false,
  inverse = false,
  accent = false,
  centered = false,
}: {
  children: React.ReactNode;
  heading?: boolean;
  muted?: boolean;
  inverse?: boolean;
  accent?: boolean;
  centered?: boolean;
}) {
  const { colors, typography: t } = useTheme();
  const { lang } = useGitaLanguage();
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      style={{
        ...(heading ? t.catalogTitle : t.catalogBody),
        fontFamily: heading
          ? scriptTitleFont(lang, t.readerTitle.fontFamily)
          : lang === 'en'
            ? accent
              ? fontFamilies.interSemiBold
              : fontFamilies.inter
            : scriptBodyFont(lang, t.meaning.fontFamily),
        color: inverse
          ? colors.brandIvory
          : muted
            ? colors.inkSoft
            : accent
              ? colors.saffronDeep
              : colors.ink,
        textAlign: centered ? 'center' : 'auto',
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
export function Panel({
  children,
  selected = false,
  rows = false,
}: {
  children: React.ReactNode;
  selected?: boolean;
  rows?: boolean;
}) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: selected ? colors.brandIvory : colors.parchmentSoft,
        borderColor: selected ? colors.gold : colors.divider,
        borderWidth: 1,
        borderRadius: radii.md,
        paddingHorizontal: spacing.md,
        paddingVertical: rows ? 0 : spacing.md,
        gap: rows ? 0 : spacing.sm,
      }}
    >
      {children}
    </View>
  );
}
export function ActionRow({ children }: { children: React.ReactNode }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm }}>
      {React.Children.toArray(children).map((child, i) => (
        <View key={i} style={{ flexGrow: 1, flexBasis: 108, justifyContent: 'center' }}>
          {child}
        </View>
      ))}
    </View>
  );
}

export function TimelineStep({
  time,
  selected,
  last,
  children,
}: {
  time: string;
  selected: boolean;
  last: boolean;
  children: React.ReactNode;
}) {
  const { colors, typography } = useTheme();
  const { lang } = useGitaLanguage();
  return (
    <View style={{ flexDirection: 'row', gap: spacing.sm }}>
      <Text
        style={{
          width: '21%',
          ...typography.catalogMeta,
          fontSize: 14,
          lineHeight: 23,
          fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily),
          color: selected ? colors.saffronDeep : colors.inkSoft,
        }}
      >
        {time}
      </Text>
      <View style={{ width: 16, alignItems: 'center' }}>
        {!last && (
          <View
            style={{ position: 'absolute', top: 10, bottom: -10, width: 2, backgroundColor: colors.gold }}
          />
        )}
        <View
          style={{
            marginTop: 4,
            width: 13,
            height: 13,
            borderRadius: 7,
            borderWidth: 2,
            borderColor: selected ? colors.saffronDeep : colors.gold,
            backgroundColor: selected ? colors.saffron : colors.parchmentSoft,
          }}
        />
      </View>
      <View style={{ flex: 1, gap: spacing.xs, paddingBottom: last ? 0 : spacing.md }}>{children}</View>
    </View>
  );
}

export function Action({
  children,
  onPress,
  primary = false,
  disabled = false,
  icon,
  quiet = false,
  paired = false,
  testID,
}: {
  children: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
  icon?: AppIconName;
  quiet?: boolean;
  paired?: boolean;
  testID?: string;
}) {
  const { colors, typography } = useTheme();
  const { lang } = useGitaLanguage();
  return (
    <Pressable
      accessibilityLabel={children}
      testID={testID}
      accessibilityRole="button"
      disabled={disabled}
      accessibilityState={{ disabled }}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 44,
        ...(paired && { flex: 1 }),
        flexDirection: 'row',
        gap: 6,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: quiet ? 0 : 1,
        borderColor: colors.gold,
        borderRadius: radii.sm,
        backgroundColor: quiet ? 'transparent' : primary ? colors.saffronDeep : colors.parchmentHighlight,
        padding: spacing.sm,
        opacity: pressed || disabled ? 0.6 : 1,
      })}
    >
      {icon && icon !== 'forward' && (
        <View
          style={
            quiet
              ? {
                  backgroundColor: colors.goldTint,
                  width: 34,
                  height: 34,
                  borderRadius: 17,
                  alignItems: 'center',
                  justifyContent: 'center',
                }
              : undefined
          }
        >
          <AppIcon name={icon} size={18} color={primary ? colors.brandIvory : colors.saffronDeep} />
        </View>
      )}
      <Text
        style={{
          ...typography.catalogBody,
          flexShrink: 1,
          fontFamily:
            lang === 'en'
              ? fontFamilies.interSemiBold
              : scriptTitleFont(lang, typography.readerTitle.fontFamily),
          color: primary ? colors.brandIvory : colors.saffronDeep,
          textAlign: 'center',
        }}
      >
        {children}
      </Text>
      {icon === 'forward' && (
        <AppIcon name={icon} size={18} color={primary ? colors.brandIvory : colors.saffronDeep} />
      )}
    </Pressable>
  );
}
export function Sheet({
  title,
  visible = true,
  fullScreen = false,
  onDismiss,
  footer,
  close,
  children,
}: {
  title: string;
  visible?: boolean;
  fullScreen?: boolean;
  onDismiss?: () => void;
  footer?: React.ReactNode;
  close: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const t = useCopy();
  const insets = React.useContext(SafeAreaInsetsContext) ?? { bottom: 0, top: 0 };
  return (
    <Modal transparent animationType="slide" onRequestClose={close} visible={visible} onDismiss={onDismiss}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, backgroundColor: colors.modalBackdrop, justifyContent: 'flex-end' }}
      >
        {!fullScreen && <Pressable accessible={false} style={{ flex: 1 }} onPress={close} />}
        <View
          accessibilityViewIsModal
          style={{
            ...(fullScreen ? { flex: 1, paddingTop: insets.top } : { maxHeight: '91%' }),
            backgroundColor: colors.parchmentHighlight,
            borderTopLeftRadius: fullScreen ? 0 : radii.xl,
            borderTopRightRadius: fullScreen ? 0 : radii.xl,
            paddingHorizontal: spacing.lg,
            paddingBottom: Math.max(insets.bottom, spacing.md),
          }}
        >
          {!fullScreen && (
            <View
              style={{
                width: 44,
                height: 4,
                borderRadius: 2,
                backgroundColor: colors.gold,
                alignSelf: 'center',
                marginTop: 10,
              }}
            />
          )}
          <View style={{ minHeight: 44, justifyContent: 'center', paddingHorizontal: 44 }}>
            <Label heading centered>
              {title}
            </Label>
            <Pressable
              accessibilityLabel={t('close')}
              accessibilityRole="button"
              onPress={close}
              style={{
                position: 'absolute',
                left: 0,
                width: 44,
                height: 44,
                alignItems: 'center',
                justifyContent: 'center',
              }}
            >
              <AppIcon name={fullScreen ? 'back' : 'close'} size={18} color={colors.saffronDeep} />
            </Pressable>
          </View>
          <ScrollView
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: spacing.md, paddingVertical: spacing.sm }}
          >
            {children}
          </ScrollView>
          {footer}
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

export function Choices({
  items,
  selected,
  choose,
  icons,
}: {
  items: readonly string[];
  selected: number;
  choose: (index: number) => void;
  icons?: AppIconName[];
}) {
  const { colors, typography } = useTheme();
  const { lang } = useGitaLanguage();
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs }}>
      {items.map((item, i) => (
        <Pressable
          key={i}
          onPress={() => choose(i)}
          accessibilityRole="button"
          accessibilityState={{ selected: selected === i }}
          style={{
            flexGrow: 1,
            flexBasis: 112,
            flexDirection: 'row',
            gap: 5,
            minHeight: 44,
            alignItems: 'center',
            maxWidth: '100%',
            justifyContent: 'center',
            borderColor: colors.gold,
            borderWidth: 1,
            paddingHorizontal: spacing.sm,
            borderRadius: radii.md,
            backgroundColor: selected === i ? colors.saffronDeep : colors.parchmentSoft,
          }}
        >
          {icons?.[i] && (
            <AppIcon
              name={icons[i]}
              size={17}
              color={selected === i ? colors.brandIvory : colors.saffronDeep}
            />
          )}
          <Text
            style={{
              ...typography.catalogBody,
              flexShrink: 1,
              textAlign: 'center',
              fontFamily:
                lang === 'en'
                  ? fontFamilies.interSemiBold
                  : scriptTitleFont(lang, typography.readerTitle.fontFamily),
              color: selected === i ? colors.brandIvory : colors.ink,
            }}
          >
            {item}
          </Text>
        </Pressable>
      ))}
    </View>
  );
}
