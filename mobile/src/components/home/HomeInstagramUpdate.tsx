import React from 'react';
import { Alert, Image, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { ArrowUpRightIcon } from 'phosphor-react-native/src/icons/ArrowUpRight';

import AppIcon from '@/components/AppIcon';
import { useRatingPrompt } from '@/contexts/RatingPromptContext';
import { useTilePress } from '@/contexts/TilePressContext';
import { pendingSocialPlatforms, socialFollowLabel, socialPageUrl, socialPlatformName, type SocialPlatform } from '@/data/engagementPrompts';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { INSTAGRAM_FEED_ENABLED, useInstagramFeed } from '@/social/useInstagramFeed';
import type { HomeSocialTracker } from '@/social/homeSocialTracker';
import type { InstagramItem } from '@/social/instagramFeedContract';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { scriptBodyFont, scriptTitleFont, titleFontByLang } from '@/utils/langType';
import { pick } from '@/utils/localize';

const copy = {
  title: {
    hi: 'Instagram पर नया', en: 'New on Instagram', gu: 'Instagram પર નવું',
    kn: 'Instagram ನಲ್ಲಿ ಹೊಸದು', mr: 'Instagram वर नवीन', te: 'Instagramలో కొత్తది',
  },
  reel: {
    hi: 'रील देखें', en: 'Watch reel', gu: 'રીલ જુઓ', kn: 'ರೀಲ್ ನೋಡಿ', mr: 'रील पाहा', te: 'రీల్ చూడండి',
  },
  post: {
    hi: 'पोस्ट देखें', en: 'View post', gu: 'પોસ્ટ જુઓ', kn: 'ಪೋಸ್ಟ್ ನೋಡಿ', mr: 'पोस्ट पाहा', te: 'పోస్ట్ చూడండి',
  },
  dismiss: {
    hi: 'Instagram अपडेट छिपाएँ', en: 'Dismiss Instagram update', gu: 'Instagram અપડેટ છુપાવો',
    kn: 'Instagram ಅಪ್‌ಡೇಟ್ ಮರೆಮಾಡಿ', mr: 'Instagram अपडेट लपवा', te: 'Instagram అప్‌డేట్‌ను దాచండి',
  },
  openFailed: {
    hi: 'लिंक नहीं खुला। फिर से कोशिश करें।', en: 'The link could not open. Try again.',
    gu: 'લિંક ખૂલી નહીં. ફરી પ્રયાસ કરો.', kn: 'ಲಿಂಕ್ ತೆರೆಯಲಿಲ್ಲ. ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ.',
    mr: 'लिंक उघडली नाही. पुन्हा प्रयत्न करा.', te: 'లింక్ తెరుచుకోలేదు. మళ్లీ ప్రయత్నించండి.',
  },
  now: {
    hi: 'अभी', en: 'Just now', gu: 'હમણાં', kn: 'ಈಗಷ್ಟೇ', mr: 'आत्ताच', te: 'ఇప్పుడే',
  },
};

function itemAge(lang: Lang, publicSince: number): string {
  const hours = Math.floor((Date.now() - publicSince) / (60 * 60 * 1000));
  if (hours < 1) return pick(lang, copy.now);
  return pick(lang, {
    hi: `${hours} घंटे पहले`, en: `${hours}h ago`, gu: `${hours} કલાક પહેલાં`,
    kn: `${hours} ಗಂಟೆ ಹಿಂದೆ`, mr: `${hours} तासांपूर्वी`, te: `${hours} గంటల క్రితం`,
  });
}

function Cover({ item }: { item: InstagramItem }) {
  const { colors, radii } = useTheme();
  const [failed, setFailed] = React.useState(false);
  const hasCover = !!item.thumbnailUrl && !failed;
  return (
    <View
      style={[styles.cover, { backgroundColor: colors.instagramCoverFallback, borderRadius: radii.sm }]}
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

type Props = { tracker?: HomeSocialTracker; day?: string };

function InstagramUpdate({ tracker, day }: Props) {
  const { item, markSeen, active } = useInstagramFeed();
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

  const title = pick(lang, copy.title);
  const action = pick(lang, copy[item.kind]);
  const age = itemAge(lang, item.publicSince);
  const openLink = (url: string, platform: SocialPlatform, onOpened?: () => void) => {
    if (opening.current) return;
    opening.current = true;
    const target = onOpened ? 'media' : platform;
    tracker?.tap(target);
    void (async () => {
      try {
        await Linking.openURL(url);
        tracker?.result(target, true);
        onOpened?.();
      } catch {
        tracker?.result(target, false);
        Alert.alert(socialPlatformName(platform), pick(lang, copy.openFailed));
      } finally {
        opening.current = false;
      }
    })();
  };
  const open = () => openLink(item.permalink, 'instagram', () => markSeen(item));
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
        colors={[colors.instagramCardFrom, colors.instagramCardTo]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        pointerEvents="none"
        style={[StyleSheet.absoluteFill, { borderRadius: radii.lg }]}
      />
      <View style={styles.contentRow}>
        <Pressable
          testID="home-instagram-open"
          accessibilityRole="link"
          accessibilityLabel={`${title}. ${action}. ${age}.`}
          onPress={() => activateTile(open)}
          onPressIn={() => beginTilePress(open)}
          onPressOut={finishTilePress}
          style={({ pressed }) => [
            styles.open, { gap: spacing.sm, paddingLeft: spacing.sm, paddingVertical: spacing.xs },
            pressed && styles.pressed,
          ]}
        >
          <Cover key={item.id + (item.thumbnailUrl ?? '')} item={item} />
          <View style={styles.labels}>
            <Text style={[
              lang === 'en' ? typography.listingTitleLatin : typography.listingTitle,
              { color: colors.ink, fontFamily: titleFontByLang(lang) },
            ]}>{title}</Text>
            <View style={[styles.details, { columnGap: spacing.xs }]}>
              <View style={[styles.action, { gap: spacing.xs }]}>
                <Text style={[styles.actionText, bodyToken, {
                  color: colors.instagramAction, fontFamily: actionFont,
                }]}>{action}</Text>
                <View accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <ArrowUpRightIcon size={12} color={colors.instagramAction} />
                </View>
              </View>
              <Text style={[styles.actionText, bodyToken, {
                color: colors.inkMuted, fontFamily: scriptBodyFont(lang, fontFamilies.inter),
              }]}>· {age}</Text>
            </View>
          </View>
        </Pressable>
        <Pressable
          testID="home-instagram-dismiss"
          accessibilityRole="button"
          accessibilityLabel={pick(lang, copy.dismiss)}
          onPress={() => activateTile(dismiss)}
          onPressIn={() => beginTilePress(dismiss)}
          onPressOut={finishTilePress}
          style={({ pressed }) => [styles.dismiss, pressed && styles.pressed]}
        >
          <AppIcon name="close" size={17} color={colors.inkSoft} />
        </Pressable>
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
  details: { flexDirection: 'row', alignItems: 'center', flexWrap: 'wrap' },
  action: { flexDirection: 'row', alignItems: 'center', maxWidth: '100%' },
  actionText: { flexShrink: 1 },
  play: { position: 'absolute', bottom: 3, right: 3, borderRadius: 4, padding: 2 },
  dismiss: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  followRow: { flexDirection: 'row', borderTopWidth: StyleSheet.hairlineWidth },
  follow: { flex: 1, minHeight: 44, justifyContent: 'center' },
  followLabel: { textAlign: 'center' },
  pressed: { opacity: 0.7 },
});
