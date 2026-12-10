import type { TextStyle, ViewStyle } from 'react-native';
import type { Lang } from '@/data/gita/language';
import { pillTextStyle } from '@/utils/langType';

/**
 * The Home search bar's frame and prompt type (design.md §18 item 11), shared
 * with the Pustakalay search field (§96) so the two cannot drift apart.
 */
export const SEARCH_BAR_FRAME: ViewStyle = {
  minHeight: 48,
  flexDirection: 'row',
  alignItems: 'center',
  gap: 10,
  borderWidth: 1,
  borderRadius: 14,
  paddingHorizontal: 14,
};

export const SEARCH_BAR_ICON_SIZE = 24;

export function searchBarTextStyle(lang: Lang, token: Parameters<typeof pillTextStyle>[1]): TextStyle {
  return { ...pillTextStyle(lang, token), flex: 1, fontSize: 14, textTransform: 'none', letterSpacing: 0 };
}
