import React from 'react';
import { Alert, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRightIcon } from 'phosphor-react-native/src/icons/ArrowUpRight';

import { FollowControls, galleryCopy, useSocialReturn } from '@/components/SocialControls';
import AppIcon from '@/components/AppIcon';
import { useRatingPrompt } from '@/contexts/RatingPromptContext';
import { useTilePress } from '@/contexts/TilePressContext';
import {
  pendingSocialPlatforms, socialFollowLabel, socialPageUrl, socialPlatformName,
  type SocialPlatform,
} from '@/data/engagementPrompts';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { facebookWatchUrl, socialWatchLabel } from '@/social/homeWatchLinks';
import { INSTAGRAM_FEED_ENABLED, useInstagramFeed } from '@/social/useInstagramFeed';
import type { HomeSocialTracker } from '@/social/homeSocialTracker';
import type { InstagramItem } from '@/social/instagramFeedContract';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { scriptTitleFont, titleFontByLang } from '@/utils/langType';
import { pick } from '@/utils/localize';

const copy = {
  // The item is posted on both platforms, so the heading names neither.
  reel: {
    hi: 'आज की कथा', en: "Today's story", gu: 'આજની કથા', kn: 'ಇಂದಿನ ಕಥೆ', mr: 'आजची कथा', te: 'నేటి కథ',
  },
  post: {
    hi: 'आज की पोस्ट', en: "Today's post", gu: 'આજની પોસ્ટ', kn: 'ಇಂದಿನ ಪೋಸ್ಟ್', mr: 'आजची पोस्ट', te: 'నేటి పోస్ట్',
  },
  dismiss: {
    hi: 'यह अपडेट छिपाएँ', en: 'Dismiss this update', gu: 'આ અપડેટ છુપાવો',
    kn: 'ಈ ಅಪ್‌ಡೇಟ್ ಮರೆಮಾಡಿ', mr: 'हे अपडेट लपवा', te: 'ఈ అప్‌డేట్‌ను దాచండి',
  },
  openFailed: {
    hi: 'लिंक नहीं खुला। फिर से कोशिश करें।', en: 'The link could not open. Try again.',
    gu: 'લિંક ખૂલી નહીં. ફરી પ્રયાસ કરો.', kn: 'ಲಿಂಕ್ ತೆರೆಯಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    mr: 'लिंक उघडली नाही. पुन्हा प्रयत्न करा.', te: 'లింక్ తెరుచుకోలేదు. మళ్లీ ప్రయత్నించండి.',
  },
};

function Cover({ item, large }: { item: InstagramItem; large: boolean }) {
  const { colors, radii } = useTheme();
  const [failed, setFailed] = React.useState(false);
  const hasCover = !!item.thumbnailUrl && !failed;
  return (
    <View
      style={[styles.cover, large && { width: 72, height: 81 }, { backgroundColor: colors.instagramCoverFallback, borderRadius: radii.sm }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    >
      {hasCover ? (
        <>
          <Image
            testID="home-instagram-cover"
            source={{ uri: item.thumbnailUrl }}
            style={[StyleSheet.absoluteFill, styles.coverImage]}
            resizeMode="cover"
            resizeMethod="resize"
            onError={() => setFailed(true)}
          />
          {item.kind === 'reel' && (
            <View style={[styles.play, { backgroundColor: colors.inkSoft }]}>
              <AppIcon name="play" size={11} color={colors.parchmentSoft} />
            </View>
          )}
        </>
      ) : <AppIcon name="instagram" size={21} color={colors.instagramAction} />}
    </View>
  );
}

type Props = { tracker?: HomeSocialTracker; day?: string; onGallery?: () => void };

function InstagramUpdate({ tracker, day, onGallery }: Props) {
  const { item, markSeen, active, gallery, isNew } = useInstagramFeed();
  const controls = useSocialReturn("Home");
  const { lang } = useGitaLanguage();
  const { state } = useRatingPrompt();
  const { colors, typography, radii, elevation, spacing } = useTheme();
  const { activateTile, beginTilePress, finishTilePress } = useTilePress();
  const opening = React.useRef(false);
  const followPlatforms = React.useMemo(() => pendingSocialPlatforms(state.social), [state.social]);
  const itemKey = item ? `${day}-${item.id}` : undefined;
  React.useLayoutEffect(() => {
    tracker?.update(itemKey, active, followPlatforms);
  }, [tracker, itemKey, active, followPlatforms]);
  React.useLayoutEffect(() => () => tracker?.update(undefined, false, []), [tracker]);
  if (!item) return null;

  const label = pick(lang, copy[item.kind]);
  // The topic is the caption's own words, so it keeps the caption's script.
  const topicLang: Lang = item.title && /[\u0900-\u097F]/.test(item.title) ? 'hi' : lang;
  const facebookUrl = facebookWatchUrl(item.kind);
  const watchLinks: { platform: SocialPlatform; url: string }[] = [
    { platform: 'instagram', url: item.permalink },
    ...(facebookUrl ? [{ platform: 'facebook' as const, url: facebookUrl }] : []),
  ];
  const openLink = (url: string, platform: SocialPlatform, watching = false) => {
    if (opening.current) return;
    opening.current = true;
    const target = !watching ? platform : platform === 'instagram' ? 'media' : 'facebook_media';
    tracker?.tap(target);
    void (async () => {
      try {
        await Linking.openURL(url);
        tracker?.result(target, true);
        // Opening a link never dismisses the card.
      } catch {
        tracker?.result(target, false);
        Alert.alert(socialPlatformName(platform), pick(lang, copy.openFailed));
      } finally {
        opening.current = false;
      }
    })();
  };
  const open = () => {
    if (!gallery) return openLink(item.permalink, 'instagram', true);
    if (!active || !onGallery) return;
    tracker?.tap('gallery');
    if (isNew) markSeen(item);
    onGallery();
  };
  const dismiss = () => {
    tracker?.tap('dismiss');
    markSeen(item);
  };
  const bodyToken = lang === 'en' ? typography.listingBodyLatin : typography.listingBody;
  const actionFont = scriptTitleFont(lang, fontFamilies.interSemiBold);

  return (
    <View
      testID="home-instagram-update"
      onLayout={tracker?.onCard}
      style={[styles.card, elevation.raised, {
        borderColor: colors.instagramCardBorder,
        backgroundColor: colors.instagramCardFrom,
        borderRadius: radii.lg,
        marginTop: spacing.sm,
        marginBottom: spacing.xs,
      }]}
    >
      <LinearGradient
        colors={gallery ? [colors.parchmentSoft, colors.parchmentHighlight] : [colors.instagramCardFrom, colors.instagramCardTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radii.lg }]}
      />
      <View style={styles.contentRow}>
        <Pressable
          testID="home-instagram-open"
          accessible={gallery}
          accessibilityRole="button"
          onPress={() => activateTile(open)}
          onPressIn={() => beginTilePress(open)}
          onPressOut={finishTilePress}
          style={({ pressed }) => [
            styles.open, { gap: spacing.sm, paddingHorizontal: spacing.sm, paddingVertical: gallery ? spacing.sm : spacing.xs },
            pressed && styles.pressed,
          ]}
        >
          <Cover large={gallery} key={item.id + (item.thumbnailUrl ?? '')} item={item} />
          <View style={styles.labels}>
            {gallery ? (
              <>
                <View style={{ flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap', gap: 6 }}>
                  <Text style={[bodyToken, { color: colors.instagramAction, fontFamily: actionFont }]}>{pick(lang, galleryCopy.title)}</Text>
                  {isNew && <Text style={[bodyToken, { backgroundColor: colors.instagramAction, color: 'white',
                    borderRadius: 10, overflow: 'hidden', paddingHorizontal: 7 }]}>{pick(lang, galleryCopy.fresh)}</Text>}
                </View>
                {!!item.title && <Text style={[topicLang === 'en' ? typography.listingTitleLatin : typography.listingTitle,
                  { color: colors.ink, fontFamily: titleFontByLang(topicLang) }]}>{item.title}</Text>}
                <Text style={[bodyToken, { color: colors.instagramAction }]}>{pick(lang, galleryCopy.browse)} ›</Text>
              </>
            ) : item.title ? (
              <>
                <Text style={[bodyToken, { color: colors.instagramAction, fontFamily: actionFont }]}>{label}</Text>
                <Text numberOfLines={2} style={[
                  topicLang === 'en' ? typography.listingTitleLatin : typography.listingTitle,
                  { color: colors.ink, fontFamily: titleFontByLang(topicLang) },
                ]}>{item.title}</Text>
              </>
            ) : (
              <Text style={[
                lang === 'en' ? typography.listingTitleLatin : typography.listingTitle,
                { color: colors.ink, fontFamily: titleFontByLang(lang) },
              ]}>{label}</Text>
            )}
          </View>
        </Pressable>
        {!gallery && <Pressable
          testID="home-instagram-dismiss"
          accessibilityRole="button"
          accessibilityLabel={pick(lang, copy.dismiss)}
          onPress={() => activateTile(dismiss)}
          onPressIn={() => beginTilePress(dismiss)}
          onPressOut={finishTilePress}
          style={({ pressed }) => [styles.dismiss, pressed && styles.pressed]}
        >
          <AppIcon name="close" size={17} color={colors.inkSoft} />
        </Pressable>}
      </View>
      {gallery ? <FollowControls controls={controls} tracker={tracker} /> : <>
      <View style={[styles.watchRow, {
        marginHorizontal: spacing.sm, marginBottom: spacing.sm, gap: spacing.xs,
      }]}>
        {watchLinks.map(({ platform, url }) => {
          const watch = () => openLink(url, platform, true);
          const watchLabel = socialWatchLabel(lang, platform);
          return (
            <Pressable
              key={platform}
              testID={`home-watch-${platform}`}
              accessibilityRole="link"
              accessibilityLabel={`${label}. ${watchLabel}`}
              onPress={() => activateTile(watch)}
              onPressIn={() => beginTilePress(watch)}
              onPressOut={finishTilePress}
              style={({ pressed }) => [styles.watch, {
                gap: spacing.xs, paddingHorizontal: spacing.xs, borderColor: colors.instagramCardBorder,
                borderRadius: radii.sm,
              }, pressed && styles.pressed]}
            >
              <Text style={[styles.followLabel, styles.actionText, bodyToken, {
                color: colors.instagramAction, fontFamily: actionFont,
              }]}>{watchLabel}</Text>
              <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                <ArrowUpRightIcon size={12} color={colors.instagramAction} />
              </View>
            </Pressable>
          );
        })}
      </View>
      {followPlatforms.length > 0 && (
        <View testID="home-social-footer" onLayout={tracker?.onFooter} style={[styles.followRow, {
          marginHorizontal: spacing.sm, gap: spacing.xs, borderTopColor: colors.divider,
        }]}>
          {followPlatforms.map(platform => {
            const follow = () => {
              const url = socialPageUrl(platform);
              if (url) openLink(url, platform);
            };
            const label = socialFollowLabel(lang, platform);
            return (
              <Pressable
                key={platform}
                testID={`home-follow-${platform}`}
                accessibilityRole="link"
                accessibilityLabel={label}
                onPress={() => activateTile(follow)}
                onPressIn={() => beginTilePress(follow)}
                onPressOut={finishTilePress}
                style={({ pressed }) => [styles.follow, { paddingHorizontal: spacing.xs },
                  pressed && styles.pressed]}
              >
                <Text style={[styles.followLabel, bodyToken, {
                  color: colors.instagramAction, fontFamily: actionFont,
                }]}>{label}</Text>
              </Pressable>
            );
          })}
        </View>
      )}
      </>}
    </View>
  );
}

export default function HomeInstagramUpdate(props: Props) {
  return INSTAGRAM_FEED_ENABLED ? <InstagramUpdate {...props} /> : null;
}

const styles = StyleSheet.create({
  card: { borderWidth: 1 },
  contentRow: { flexDirection: 'row', alignItems: 'flex-start' },
  open: { flex: 1, flexDirection: 'row', alignItems: 'center', minHeight: 48 },
  labels: { flex: 1 },
  cover: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  coverImage: { width: '100%', height: '100%' },
  actionText: { flexShrink: 1 },
  play: { position: 'absolute', bottom: 3, right: 3, borderRadius: 4, padding: 2 },
  dismiss: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  watchRow: { flexDirection: 'row' },
  watch: {
    flex: 1, minHeight: 44, flexDirection: 'row', alignItems: 'center', justifyContent: 'center',
    borderWidth: 1,
  },
  followRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  follow: { flex: 1, minHeight: 44, justifyContent: 'center' },
  followLabel: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
