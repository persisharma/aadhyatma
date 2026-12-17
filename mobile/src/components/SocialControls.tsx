import React from 'react';
import { Alert, AppState, Linking, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { FacebookLogoIcon } from 'phosphor-react-native/src/icons/FacebookLogo';
import { InstagramLogoIcon } from 'phosphor-react-native/src/icons/InstagramLogo';
import { useIsFocused } from '@react-navigation/native';
import { emitEvent } from '@/analytics/eventBus';
import { useRatingPrompt } from '@/contexts/RatingPromptContext';
import { useTilePress } from '@/contexts/TilePressContext';
import { socialFollowLabel, socialPageUrl, socialPlatformName, SOCIAL_PLATFORMS, type SocialPlatform } from '@/data/engagementPrompts';
import { useGitaLanguage } from '@/data/gita/language';
import type { HomeSocialTracker } from '@/social/homeSocialTracker';
import type { InstagramItem } from '@/social/instagramFeedContract';
import { useTheme } from '@/theme/ThemeContext';
import { pick } from '@/utils/localize';

type Surface = 'Home' | 'SocialGallery';
type Answer = 'reported_new' | 'reported_existing' | 'later';
const labels = (hi: string, en: string, gu: string, kn: string, mr: string, te: string) => ({ hi, en, gu, kn, mr, te });
export const galleryCopy = {
  title: labels('भक्ति के रंग','Colours of devotion','ભક્તિના રંગો','ಭಕ್ತಿಯ ಬಣ್ಣಗಳು','भक्तीचे रंग','భక్తి రంగులు'),
  invite: labels('रोज़ नई कथाओं के लिए हमसे जुड़ें','Follow us for new stories every day','રોજ નવી કથાઓ માટે અમારી સાથે જોડાઓ','ಪ್ರತಿದಿನ ಹೊಸ ಕಥೆಗಳಿಗಾಗಿ ನಮ್ಮೊಂದಿಗೆ ಸೇರಿ','रोज नव्या कथांसाठी आमच्यासोबत जुळा','రోజూ కొత్త కథల కోసం మాతో చేరండి'),
  brand: labels('वेदांश','Vedansh','વેદાંશ','ವೇದಾಂಶ','वेदांश','వేదాంశ్'),
  fresh: labels('नया','New','નવું','ಹೊಸದು','नवीन','కొత్తది'),
  browse: labels('सभी देखें','View all','બધું જુઓ','ಎಲ್ಲವನ್ನೂ ನೋಡಿ','सर्व पाहा','అన్నీ చూడండి'),
  all: labels('सभी','All','બધાં','ಎಲ್ಲಾ','सर्व','అన్నీ'),
  reel: labels('रील','Reels','રીલ','ರೀಲ್ಸ್','रील','రీల్స్'),
  post: labels('पोस्ट','Posts','પોસ્ટ','ಪೋಸ್ಟ್‌ಗಳು','पोस्ट','పోస్ట్‌లు'),
  retry: labels('फिर कोशिश करें','Try again','ફરી પ્રયાસ કરો','ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ','पुन्हा प्रयत्न करा','మళ్లీ ప్రయత్నించండి'),
  empty: labels('अभी कुछ नहीं है','Nothing here yet','હજુ કંઈ નથી','ಇನ್ನೂ ಏನೂ ಇಲ್ಲ','सध्या काही नाही','ప్రస్తుతం ఏమీ లేదు'),
  more: labels('और देखें','Show more','વધુ જુઓ','ಇನ್ನಷ್ಟು ನೋಡಿ','आणखी पाहा','మరిన్ని చూడండి'),
  error: labels('अभी नहीं खुल सका।','Unable to open right now.','હમણાં ખૂલી શક્યું નહીં.','ಈಗ ತೆರೆಯಲು ಆಗಲಿಲ್ಲ.','आत्ता उघडता आले नाही.','ఇప్పుడు తెరవలేకపోయాం.'),
  question: labels('क्या आपने वेदांश को फ़ॉलो किया?','Did you follow Vedansh?','શું તમે વેદાંશને ફૉલો કર્યું?','ವೇದಾಂಶವನ್ನು ಫಾಲೋ ಮಾಡಿದ್ದೀರಾ?','तुम्ही वेदांशला फॉलो केले का?','మీరు వేదాంశ్‌ను ఫాలో చేశారా?'),
  reported_new: labels('अभी किया','Just followed','હમણાં કર્યું','ಈಗ ಮಾಡಿದೆ','आत्ताच केले','ఇప్పుడే చేశాను'),
  reported_existing: labels('पहले से फ़ॉलो है','Already following','પહેલેથી ફૉલો કરું છું','ಈಗಾಗಲೇ ಫಾಲೋ ಮಾಡುತ್ತಿದ್ದೇನೆ','आधीपासून फॉलो केले आहे','ఇప్పటికే ఫాలో అవుతున్నాను'),
  later: labels('बाद में','Later','પછી','ನಂತರ','नंतर','తర్వాత'),
};

export function recordSocial(screen: Surface, action: string) {
  if (__DEV__ && process.env.EXPO_PUBLIC_E2E_INSTAGRAM_FEED === '1') return;
  void emitEvent('home_social', { screen, tab: 'home', params: { action } });
}

// The owner stays mounted while Home rechecks the feed on foreground return.
export function useSocialReturn(surface: Surface) {
  const answered = React.useRef(false);
  const [question, setQuestion] = React.useState<SocialPlatform>();
  const pending = React.useRef<{ platform: SocialPlatform; left: boolean; opened: boolean; time: number } | null>(null);
  const focused = useIsFocused();
  const { lang } = useGitaLanguage();
  const { state, confirmFollowing, visible } = useRatingPrompt();
  const check = React.useCallback(() => {
    const request = pending.current;
    if (!request?.opened || !request.left || AppState.currentState !== 'active') return;
    pending.current = null;
    if (Date.now() - request.time < 10 * 60_000) setQuestion(request.platform);
  }, []);
  React.useEffect(() => {
    if (!focused) {
      pending.current = null;
      setQuestion(undefined);
      return;
    }
    const sub = AppState.addEventListener('change', status => {
      if (status === 'background' && pending.current) pending.current.left = true;
      if (status === 'active') check();
    });
    return () => { sub.remove(); pending.current = null; };
  }, [focused, check]);
  const busy = React.useRef(false);
  const follow = async (platform: SocialPlatform, tracker?: HomeSocialTracker) => {
    const url = socialPageUrl(platform);
    if (!url || busy.current) return;
    busy.current = true;
    answered.current = false;
    const request = { platform, left: false, opened: false, time: Date.now() };
    const confirmed = state.social.confirmed[platform];
    pending.current = confirmed ? null : request;
    setQuestion(undefined);
    if (!confirmed) {
      if (tracker) tracker.tap(platform);
      else recordSocial(surface, platform + '_tap');
    }
    try {
      await Linking.openURL(url);
      if (!confirmed) recordSocial(surface, platform + '_opened');
      request.opened = true;
      check();
    } catch {
      pending.current = null;
      if (!confirmed) recordSocial(surface, platform + '_failed');
      Alert.alert(socialPlatformName(platform), pick(lang, galleryCopy.error));
    } finally { busy.current = false; }
  };
  const answer = (value: Answer) => {
    if (!question || visible || state.social.confirmed[question] || answered.current) return;
    answered.current = true;
    if (value !== 'later') confirmFollowing(question, 'gallery');
    recordSocial(surface, question + '_' + value);
    setQuestion(undefined);
  };
  return { surface, follow, question: visible ? undefined : question, answer };
}

export function FollowControls({ controls, tracker }: {
  controls: ReturnType<typeof useSocialReturn>; tracker?: HomeSocialTracker;
}) {
  const { surface, question, follow, answer } = controls;
  const home = surface === 'Home';
  const { state } = useRatingPrompt();
  const { lang } = useGitaLanguage();
  const { colors, typography } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const { activateTile, beginTilePress, finishTilePress } = useTilePress();
  const body = lang === 'en' ? typography.listingBodyLatin : typography.listingBody;
  const platforms = SOCIAL_PLATFORMS.filter(p => socialPageUrl(p));
  const invite = !home && !question && platforms.some(p => !state.social.confirmed[p]);
  const stacked = width / fontScale < 340;
  return <View onLayout={tracker?.onFooter} style={{ marginHorizontal: 14, paddingVertical: 6, borderTopWidth: home ? 1 : 0, borderColor: colors.divider }}>
    {invite && <Text style={[body, { color: colors.ink, textAlign: 'center', marginBottom: 6 }]}>
      {pick(lang, galleryCopy.invite)}
    </Text>}
    {(home || !question) && <View style={{ flexDirection: stacked ? 'column' : 'row', gap: 8 }}>
      {platforms.map(p => {
        const label = state.social.confirmed[p] ? socialPlatformName(p) : socialFollowLabel(lang, p);
        const tap = () => { void follow(p, tracker); };
        const color = p === 'instagram' ? '#A42D4F' : '#2457A2';
        const Icon = p === 'instagram' ? InstagramLogoIcon : FacebookLogoIcon;
        return <Pressable key={p} testID={(home ? 'home' : 'gallery') + '-follow-' + p}
          accessibilityLabel={label} accessibilityRole="link"
          onPressIn={home ? () => beginTilePress(tap) : undefined} onPressOut={home ? finishTilePress : undefined}
          onPress={home ? () => activateTile(tap) : tap}
          style={{ flexGrow: 1, flexBasis: stacked ? 'auto' : 0, minHeight: 46, padding: 5, gap: 4,
            flexDirection: 'row', alignItems: 'center', justifyContent: 'center', borderRadius: 12, backgroundColor: home ? undefined : color }}>
          <Icon size={19} color={home ? color : 'white'} />
          <Text style={[body, { textAlign: 'center', flexShrink: 1, color: home ? color : 'white' }]}>{label}</Text>
        </Pressable>;
      })}
    </View>}
    {question && <View testID="social-return">
      <Text style={[typography.listingBodyLatin, { textAlign: 'center', color: colors.instagramAction }]}>
        {socialPlatformName(question)}
      </Text>
      <Text accessibilityLiveRegion="polite" style={[body, { textAlign: 'center', color: colors.ink, marginBottom: 6 }]}>
        {pick(lang, galleryCopy.question)}
      </Text>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', justifyContent: 'center' }}>
        {(['reported_new','reported_existing','later'] as const).map(value =>
          <Pressable key={value} accessibilityRole="button" testID={'social-' + value}
            onPress={() => answer(value)} style={{ minHeight: 44, paddingHorizontal: 8, justifyContent: 'center',
              margin: 2, borderRadius: 12, maxWidth: '100%', borderColor: colors.instagramAction,
              borderWidth: value === 'reported_existing' ? 1 : 0,
              backgroundColor: value === 'reported_new' ? colors.instagramAction : 'transparent' }}>
            <Text style={[body, { textAlign: 'center', color: value === 'reported_new' ? 'white' : colors.instagramAction }]}>
              {pick(lang, galleryCopy[value])}
            </Text>
          </Pressable>)}
      </View>
    </View>}
  </View>;
}

export async function openInstagramProfile(error: string) {
  const url = socialPageUrl('instagram');
  if (!url) return;
  try { await Linking.openURL(url); } catch { Alert.alert('Instagram', error); }
}

export async function openGalleryMedia(item: InstagramItem, error: string) {
  recordSocial('SocialGallery', 'media_tap');
  try {
    await Linking.openURL(item.permalink);
    recordSocial('SocialGallery', 'media_opened');
  } catch {
    recordSocial('SocialGallery', 'media_failed');
    Alert.alert('Instagram', error);
  }
}
