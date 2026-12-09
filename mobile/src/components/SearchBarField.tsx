import React, { useRef } from 'react';
import { Pressable, TextInput, type TextInputProps } from 'react-native';

import AppIcon from '@/components/AppIcon';
import { SEARCH_BAR_FRAME, SEARCH_BAR_ICON_SIZE, searchBarTextStyle } from '@/components/searchBar';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';

/**
 * An in-place search input in the Home search bar's frame (design.md §18 item
 * 11, §96): the same 48pt parchment row, 24pt glyph and prompt type. Home's bar
 * is a door to the Search screen; this one filters the screen it sits on.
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
