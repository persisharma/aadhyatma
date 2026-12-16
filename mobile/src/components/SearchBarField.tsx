import React, { useRef } from 'react';
import { Pressable, TextInput, type TextInputProps } from 'react-native';

import AppIcon from '@/components/AppIcon';
import { SEARCH_BAR_FRAME, SEARCH_BAR_ICON_SIZE, searchBarTextStyle } from '@/components/searchBar';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';

/**
 * In-place Pustakalay search in a parchment row (design.md §96).
 */
export default function SearchBarField(props: Omit<TextInputProps, 'style'>) {
  const { lang } = useGitaLanguage();
  const { colors, typography } = useTheme();
  const input = useRef<TextInput>(null);
  return (
    <Pressable
      accessible={false}
      onPress={() => input.current?.focus()}
      style={[SEARCH_BAR_FRAME, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider }]}
    >
      <AppIcon name="search" size={SEARCH_BAR_ICON_SIZE} color={colors.iconInk} />
      <TextInput
        ref={input}
        placeholderTextColor={colors.inkMuted}
        returnKeyType="search"
        {...props}
        style={[searchBarTextStyle(lang, typography.cardMeta), { color: colors.ink, alignSelf: 'stretch', paddingVertical: 8 }]}
      />
    </Pressable>
  );
}
