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
}: {
  children: React.ReactNode;
  heading?: boolean;
  muted?: boolean;
  inverse?: boolean;
}) {
  const { colors, typography: t } = useTheme();
  const { lang } = useGitaLanguage();
  return (
    <Text
      accessibilityRole={heading ? 'header' : undefined}
      style={{
        ...(heading ? t.catalogTitle : t.meaning),
        fontFamily: heading
          ? scriptTitleFont(lang, t.readerTitle.fontFamily)
          : scriptBodyFont(lang, t.meaning.fontFamily),
        color: inverse
          ? colors.brandIvory
          : muted
            ? colors.inkSoft
            : heading
              ? colors.saffronDeep
              : colors.ink,
        flexShrink: 1,
      }}
    >
      {children}
    </Text>
  );
}
export function Panel({ children, selected = false }: { children: React.ReactNode; selected?: boolean }) {
  const { colors } = useTheme();
  return (
    <View
      style={{
        backgroundColor: selected ? colors.goldTint : colors.parchmentSoft,
        borderColor: selected ? colors.gold : colors.divider,
        borderWidth: 1,
        borderRadius: radii.md,
        padding: spacing.md,
        gap: spacing.sm,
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
        <View key={i} style={{ flexGrow: 1, flexBasis: 132, justifyContent: 'center' }}>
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
          width: '27%',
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
  testID,
}: {
  children: string;
  onPress: () => void;
  primary?: boolean;
  disabled?: boolean;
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
        minHeight: 46,
        justifyContent: 'center',
        alignItems: 'center',
        borderWidth: 1,
        borderColor: colors.gold,
        borderRadius: radii.md,
        backgroundColor: primary ? colors.festivalInk : colors.parchmentHighlight,
        padding: spacing.sm,
        opacity: pressed || disabled ? 0.6 : 1,
      })}
    >
      <Text
        style={{
          ...typography.practiceItemTitle,
          fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily),
          color: primary ? colors.brandIvory : colors.saffronDeep,
          textAlign: 'center',
        }}
      >
        {children}
      </Text>
    </Pressable>
  );
}
export function Sheet({
  title,
  visible = true,
  onDismiss,
  footer,
  close,
  children,
}: {
  title: string;
  visible?: boolean;
  onDismiss?: () => void;
  footer?: React.ReactNode;
  close: () => void;
  children: React.ReactNode;
}) {
  const { colors } = useTheme();
  const t = useCopy();
  const insets = React.useContext(SafeAreaInsetsContext) ?? { bottom: 0 };
  return (
    <Modal transparent animationType="slide" onRequestClose={close} visible={visible} onDismiss={onDismiss}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={{ flex: 1, backgroundColor: colors.modalBackdrop, justifyContent: 'flex-end' }}
      >
        <Pressable accessible={false} style={{ flex: 1 }} onPress={close} />
        <View
          accessibilityViewIsModal
          style={{
            maxHeight: '91%',
            backgroundColor: colors.parchmentHighlight,
            borderTopLeftRadius: radii.xl,
            borderTopRightRadius: radii.xl,
            paddingHorizontal: spacing.lg,
            paddingBottom: Math.max(insets.bottom, spacing.md),
          }}
        >
          <View
            style={{
              flexDirection: 'row',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: spacing.sm,
            }}
          >
            <Label heading>{title}</Label>
            <Pressable
              accessibilityLabel={t('close')}
              accessibilityRole="button"
              onPress={close}
              style={{ minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' }}
            >
              <Label heading>×</Label>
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
}: {
  items: readonly string[];
  selected: number;
  choose: (index: number) => void;
}) {
  const { colors, typography } = useTheme();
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
            minHeight: 44,
            alignItems: 'center',
            maxWidth: '100%',
            justifyContent: 'center',
            borderColor: colors.gold,
            borderWidth: 1,
            paddingHorizontal: spacing.sm,
            borderRadius: radii.pill,
            backgroundColor: selected === i ? colors.festivalInk : colors.parchmentSoft,
          }}
        >
          <Text
            style={{
              ...typography.practiceItemTitle,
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
