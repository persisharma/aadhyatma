import React, { useCallback } from 'react';
import { Pressable, StyleSheet, type StyleProp, type ViewStyle } from 'react-native';
import { useNavigation } from '@react-navigation/native';
import AppIcon from '@/components/AppIcon';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import { moreTabTarget } from '@/navigation/entryRoutes';
import type { TabParamList } from '@/navigation/types';

type NavLike = {
  navigate: (name: string, params?: object) => void;
  getState?: () => { type?: string; index?: number; routes?: { name: string }[] } | undefined;
  getParent?: () => NavLike | undefined;
};

/**
 * The Settings gear for a tab root other than Home (design.md §17, §37).
 *
 * Settings lives on the hidden `MoreTab`. Home's own gear opens it and Back
 * returns Home; from any other tab that Back used to strand the reader on Home.
 * This gear walks up to the tab navigator, reads the focused tab and hands it
 * to Settings as `returnTab`, so Settings' Back returns to where it was opened.
 */
export default function SettingsGearButton({ testID, color, size = 20, style }: {
  testID: string;
  color?: string;
  size?: number;
  style?: StyleProp<ViewStyle>;
}) {
  const navigation = useNavigation() as unknown as NavLike;
  const { colors } = useTheme();
  const { lang } = useGitaLanguage();
  const open = useCallback(() => {
    let nav: NavLike | undefined = navigation;
    // Bounded walk: screen → its stack(s) → the tab navigator.
    for (let depth = 0; nav && depth < 6; depth++) {
      const state = nav.getState?.();
      if (state?.type === 'tab') {
        const returnTab = state.routes?.[state.index ?? 0]?.name as keyof TabParamList | undefined;
        nav.navigate('MoreTab', moreTabTarget('MoreHome', returnTab ? { returnTab } : undefined));
        return;
      }
      nav = nav.getParent?.();
    }
    navigation.navigate('MoreTab', moreTabTarget('MoreHome'));
  }, [navigation]);
  return (
    <Pressable
      testID={testID}
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={contentByLang(lang, 'सेटिंग्स', 'Settings')}
      hitSlop={6}
      style={({ pressed }) => [styles.button, style, pressed && { opacity: 0.6 }]}
    >
      <AppIcon name="settings" size={size} color={color ?? colors.iconInk} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  // 34pt glyph box + 6pt slop on every side keeps the 44pt target (design.md §12)
  // while matching the 34pt header buttons it sits beside.
  button: { width: 34, height: 34, alignItems: 'center', justifyContent: 'center' },
});
