import React, { useEffect } from 'react';
import { AccessibilityInfo, AppState, Platform, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppIcon from '@/components/AppIcon';
import { useAudioPlayerContext } from '@/contexts/AudioPlayerContext';
import { useBookmarks, type BookmarkSaveOrigin } from '@/contexts/BookmarksContext';
import { useGitaLanguage } from '@/data/gita/language';
import { verseSavedCopy, viewSavedCopy } from '@/data/wishlistCopy';
import type { TabParamList } from '@/navigation/types';
import { navigationRef } from '@/notifications/deepLink';
import { useTheme } from '@/theme/ThemeContext';
import { titleFontByLang } from '@/utils/langType';
import { pick } from '@/utils/localize';

const DISPLAY_MS = 6000;

export function getBookmarkSaveOrigin(): BookmarkSaveOrigin | undefined {
  if (!navigationRef.isReady() || AppState.currentState === 'background' || AppState.currentState === 'inactive') return;
  const route = navigationRef.getCurrentRoute();
  const root = navigationRef.getRootState();
  const tab = root.routes[root.index]?.name as keyof TabParamList | undefined;
  if (route && tab) return { routeKey: route.key, tab };
}

export default function BookmarkSaveToast() {
  const { saveNotice, dismissSaveNotice } = useBookmarks();
  const { lang } = useGitaLanguage();
  const { colors, elevation, radii, spacing, typography } = useTheme();
  const { currentTrack } = useAudioPlayerContext();
  const insets = useSafeAreaInsets();
  const { fontScale } = useWindowDimensions();
  const message = pick(lang, verseSavedCopy);
  const action = pick(lang, viewSavedCopy);

  useEffect(() => {
    if (!saveNotice) return;
    if (getBookmarkSaveOrigin()?.routeKey !== saveNotice.routeKey) {
      dismissSaveNotice();
      return;
    }
    const dismissOnLeave = () => {
      if (getBookmarkSaveOrigin()?.routeKey !== saveNotice.routeKey) dismissSaveNotice();
    };
    const unsubscribe = navigationRef.addListener('state', dismissOnLeave);
    const appState = AppState.addEventListener('change', (next) => {
      if (next !== 'active') dismissSaveNotice();
    });
    AccessibilityInfo.announceForAccessibility(`${message}. ${action}.`);
    const startedAt = Date.now();
    let timer = setTimeout(dismissSaveNotice, DISPLAY_MS);
    let active = true;
    if (Platform.OS === 'android') {
      void AccessibilityInfo.getRecommendedTimeoutMillis(DISPLAY_MS).then((duration) => {
        if (!active || duration <= DISPLAY_MS) return;
        clearTimeout(timer);
        timer = setTimeout(dismissSaveNotice, Math.max(0, duration - (Date.now() - startedAt)));
      }).catch(() => undefined);
    }
    return () => {
      active = false;
      clearTimeout(timer);
      unsubscribe();
      appState.remove();
    };
  }, [action, dismissSaveNotice, message, saveNotice]);

  if (!saveNotice) return null;

  const viewSaved = () => {
    dismissSaveNotice();
    const origin = getBookmarkSaveOrigin();
    if (origin?.routeKey !== saveNotice.routeKey) return;
    navigationRef.navigate('HomeTab', {
      screen: 'Wishlist',
      params: { returnTab: saveNotice.tab === 'HomeTab' ? undefined : saveNotice.tab },
    });
  };

  // Match the tab bar's base height and its enlarged-label allowance.
  const tabBarHeight = 60 + Math.max(0, Math.ceil(16 * (Math.min(fontScale, 1.4) - 1)));
  const bottom = insets.bottom + tabBarHeight + spacing.sm + (currentTrack ? 68 : 0);
  const textStyle = { color: colors.ink, fontFamily: titleFontByLang(lang), fontSize: typography.listingBodyLatin.fontSize };
  return (
    <View pointerEvents="box-none" style={[styles.position, { bottom, left: insets.left + spacing.lg, right: insets.right + spacing.lg }]}>
      <View testID="bookmark-saved-toast" style={[styles.panel, elevation.raised, {
        backgroundColor: colors.parchmentSoft,
        borderColor: colors.cardActiveBorder,
        borderRadius: radii.lg,
      }]}>
        <AppIcon name="check" size={18} color={colors.saffronDeep} />
        <Text style={[styles.message, textStyle]}>{message}</Text>
        <Pressable accessibilityRole="button" testID="bookmark-view-saved" onPress={viewSaved} style={styles.action}>
          <Text style={[textStyle, { color: colors.saffronDeep, textDecorationLine: 'underline' }]}>{action}</Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  position: { position: 'absolute', alignItems: 'center' },
  panel: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, paddingHorizontal: 12, borderWidth: 1, maxWidth: 480, width: '100%' },
  message: { flex: 1, minWidth: 100, paddingVertical: 8 },
  action: { minWidth: 44, minHeight: 44, justifyContent: 'center', maxWidth: '100%', marginLeft: 'auto' },
});
