import React from 'react';
import { ActivityIndicator, AppState, FlatList, Image, Pressable, ScrollView, Text, View, useWindowDimensions } from 'react-native';
import { useIsFocused } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import AppIcon from '@/components/AppIcon';
import ReaderHeader from '@/components/ReaderHeader';
import { FollowControls, galleryCopy as copy, openGalleryMedia, openInstagramProfile, recordSocial, useSocialReturn } from '@/components/SocialControls';
import { useGitaLanguage } from '@/data/gita/language';
import { pendingSocialPlatforms } from '@/data/engagementPrompts';
import { useRatingPrompt } from '@/contexts/RatingPromptContext';
import type { HomeStackParamList } from '@/navigation/types';
import type { InstagramItem } from '@/social/instagramFeedContract';
import { displayDeadline, loadGalleryPage, readCachedFeed, type DisplayPage } from '@/social/useInstagramFeed';
import { useTheme } from '@/theme/ThemeContext';
import { titleFontByLang } from '@/utils/langType';
import { pick } from '@/utils/localize';

type Props = NativeStackScreenProps<HomeStackParamList, 'SocialGallery'>;
type Filter = 'all' | InstagramItem['kind'];

function Poster({ item, width, open }: { item: InstagramItem; width: number; open: () => void }) {
  const [failed, setFailed] = React.useState(false);
  const { lang } = useGitaLanguage();
  const { typography, colors } = useTheme();
  const label = item.title || pick(lang, copy[item.kind]);
  const script = /[\u0900-\u097f]/.test(label) ? 'hi' : lang;
  return <Pressable onPress={open} accessibilityRole="link" accessibilityLabel={label + ' · Instagram'}
    testID={'gallery-media-' + item.id} style={{ width, margin: 3, minHeight: width * 1.18, borderRadius: 13,
      overflow: 'hidden', backgroundColor: colors.inkSoft, justifyContent: 'flex-end' }}>
    {item.thumbnailUrl && !failed && <Image source={{ uri: item.thumbnailUrl, cache: 'force-cache' }} resizeMode="cover" resizeMethod="resize"
      onError={() => setFailed(true)} style={{ position: 'absolute', width: '100%', height: '100%' }} />}
    <View style={{ position: 'absolute', top: 6, right: 6, padding: 5, backgroundColor: '#241401BB', borderRadius: 6 }}>
      <AppIcon name={item.kind === 'reel' ? 'play' : 'copy'} color="white" size={14} />
    </View>
    <LinearGradient colors={['transparent', '#210E04EE', '#210E04F5']} locations={[0, 0.32, 1]}
      style={{ paddingTop: 34, padding: 8, marginTop: 12 }}>
      <Text style={[script === 'en' ? typography.listingBodyLatin : typography.listingBody,
        { color: 'white', fontFamily: titleFontByLang(script) }]}>{label}</Text>
    </LinearGradient>
  </Pressable>;
}

export default function SocialGalleryScreen({ navigation }: Props) {
  const { lang } = useGitaLanguage();
  const { colors, typography } = useTheme();
  const { width, fontScale, height } = useWindowDimensions();
  const columns = width / fontScale < 240 ? 1 : width / fontScale < 345 ? 2 : 3;
  const tileWidth = Math.floor((width - 24) / columns) - 6;
  const { state } = useRatingPrompt();
  const controls = useSocialReturn('SocialGallery');
  const focused = useIsFocused();
  const [active, setActive] = React.useState(() => AppState.currentState === 'active');
  const [filter, setFilter] = React.useState<Filter>('all');
  const [pages, setPages] = React.useState<DisplayPage[]>([]);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState(false);
  const [reload, setReload] = React.useState(0);
  const request = React.useRef<AbortController | null>(null);
  const opening = React.useRef(false);
  const viewed = React.useRef(false);
  const latest = React.useRef(0);
  const initial = pages[0];
  const latestOnly = initial?.latestOnly;
  const retained = React.useRef<DisplayPage[]>([]);
  const last = pages[pages.length - 1];
  const body = lang === 'en' ? typography.listingBodyLatin : typography.listingBody;
  const list = React.useRef<FlatList<InstagramItem>>(null);

  const load = React.useCallback(async (page: number, generation?: number) => {
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    let timeout: ReturnType<typeof setTimeout> | undefined;
    setLoading(true);
    setError(false);
    try {
      let saved = retained.current[0];
      if (!page && !saved) {
        const cached = await readCachedFeed();
        if (request.current !== controller) return;
        if (cached?.version === 2 && cached.verifiedAt >= latest.current) {
          latest.current = cached.verifiedAt;
          saved = cached;
          setPages([cached]);
        }
      }
      timeout = setTimeout(() => controller.abort(), 8000);
      const result = await loadGalleryPage(page, controller.signal, latest.current, saved);
      if (request.current !== controller) return;
      if (!result) {
        retained.current = [];
        setPages([]);
        setError(true);
        return;
      }
      if (controller.signal.aborted || result.verifiedAt < latest.current) throw new Error('Expired gallery');
      if (generation !== undefined && result.verifiedAt !== generation) {
        setPages([]);
        setReload(value => value + 1);
        return;
      }
      latest.current = result.verifiedAt;
      const previous = retained.current;
      setPages(prev => {
        if (page === 0) return previous[0]?.verifiedAt === result.verifiedAt &&
          !!previous[0].latestOnly === !!result.latestOnly && previous[0].items[0]?.id === result.items[0]?.id
          ? [result, ...previous.slice(1)] : [result];
        return prev.length === page ? [...prev, result] : prev;
      });
    } catch {
      if (request.current === controller) {
        setError(true);
      }
    } finally {
      clearTimeout(timeout);
      if (request.current === controller) {
        request.current = null;
        setLoading(false);
      }
    }
  }, []);
  React.useEffect(() => {
    if (active && focused) retained.current = pages;
  }, [pages, active, focused]);
  React.useEffect(() => {
    const sub = AppState.addEventListener('change', status => setActive(status === 'active'));
    return () => sub.remove();
  }, []);
  React.useEffect(() => {
    if (!focused || !active) return;
    if (retained.current[0] && Date.now() >= displayDeadline(retained.current[0])) {
      retained.current = [];
      setPages([]);
    }
    void load(0);
    return () => {
      request.current?.abort();
      request.current = null;
    };
  }, [active, focused, load, reload]);
  React.useEffect(() => {
    if (!initial || !focused || !active) return;
    const expiry = setTimeout(() => {
      retained.current = [];
      setPages([]);
      setReload(n => n + 1);
    }, Math.max(0, displayDeadline(initial) - Date.now()));
    return () => clearTimeout(expiry);
  }, [initial, active, focused]);
  React.useEffect(() => {
    if (!initial || !focused || !active || loading) return;
    const refresh = setTimeout(() => setReload(n => n + 1), 300000);
    return () => clearTimeout(refresh);
  }, [initial, active, focused, loading, reload]);
  React.useEffect(() => {
    if (!initial || !focused || !active || viewed.current) return;
    viewed.current = true;
    recordSocial('SocialGallery', 'gallery_view');
    for (const platform of pendingSocialPlatforms(state.social)) recordSocial('SocialGallery', platform + '_view');
  }, [initial, focused, active, state.social]);
  const items = React.useMemo(() => pages.flatMap(p => p.items)
    .filter(i => latestOnly || filter === 'all' || filter === i.kind), [pages, filter, latestOnly]);
  const more = () => { if (last?.more && !loading && !error) void load(last.page + 1, last.verifiedAt); };
  // Filters apply to the entire archive. A page of posts can leave the
  // Reels grid too short for FlatList to trigger another onEndReached.
  React.useEffect(() => {
    if (!focused || !active || filter === 'all' || !last?.more || loading || error) return;
    void load(last.page + 1, last.verifiedAt);
  }, [focused, active, filter, last, loading, error, load]);
  const compact = height / fontScale < 590;

  return <SafeAreaView edges={['top','left','right']} style={{ flex: 1, backgroundColor: colors.parchmentSoft }}>
    <ReaderHeader title={pick(lang, copy.title)} onBack={navigation.goBack} />
    {initial && <>
      {!compact && <View style={{ alignItems: 'center', flexDirection: 'row', gap: 12, paddingHorizontal: 18, marginVertical: 6 }}>
        <Image source={require('../../assets/icon.png')} style={{ width: 48, height: 48, borderRadius: 24 }} />
        <View style={{ flex: 1 }}>
          <Text style={[typography.listingTitle, { color: colors.ink, fontFamily: titleFontByLang(lang) }]}>{pick(lang, copy.brand)}</Text>
          <Text style={[typography.listingBodyLatin, { color: colors.inkSoft }]}>@vedansh.app</Text>
        </View>
      </View>}
      {!latestOnly && <View style={{ flexDirection: 'row', paddingHorizontal: 12, borderColor: colors.divider, borderBottomWidth: 1 }}>
        {(['all','reel','post'] as const).map(tab => <Pressable key={tab} accessibilityRole="tab"
          accessibilityState={{ selected: filter === tab }} testID={'gallery-filter-' + tab}
          onPress={() => { setFilter(tab); list.current?.scrollToOffset({ offset: 0, animated: false }); }}
          style={{ flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', borderBottomWidth: 3,
            borderColor: filter === tab ? colors.instagramAction : 'transparent' }}>
          <Text style={[body, { color: filter === tab ? colors.instagramAction : colors.ink }]}>{pick(lang, copy[tab])}</Text>
        </Pressable>)}
      </View>}
    </>}
    <FlatList testID="gallery-grid" style={{ flex: 1 }} ref={list} key={columns} numColumns={columns} data={items} keyExtractor={item => item.id}
      contentContainerStyle={{ padding: 12, paddingBottom: 40 }} initialNumToRender={5} windowSize={5}
      onEndReached={more} onEndReachedThreshold={0.4}
      renderItem={({ item }) => <Poster item={item} width={tileWidth} open={() => {
        if (opening.current) return;
        opening.current = true;
        void openGalleryMedia(item, pick(lang, copy.error)).finally(() => { opening.current = false; });
      }} />}
      ListFooterComponent={loading ? <ActivityIndicator color={colors.inkSoft} /> :
        error || last?.more || last?.truncated ? <>
          {latestOnly && !error && <View style={{ alignItems: 'center', paddingTop: 12 }}>
            <Text style={[body, { textAlign: 'center', color: colors.inkSoft }]}>{pick(lang, copy.latestOnly)}</Text>
            <Pressable accessibilityRole="button" testID="gallery-retry" style={{ padding: 12, minHeight: 48 }}
              onPress={() => setReload(n => n + 1)}>
              <Text style={[body, { color: colors.instagramAction }]}>{pick(lang, copy.retry)}</Text>
            </Pressable>
          </View>}
          <Pressable accessibilityRole={error || last?.more ? 'button' : 'link'} testID="gallery-next"
          onPress={error ? () => setReload(n => n + 1) : last?.more ? more : () => void openInstagramProfile(pick(lang, copy.error))}
          style={{ padding: 16, minHeight: 48 }}>
          <Text style={[body, { textAlign: 'center', color: colors.instagramAction }]}>
            {error ? pick(lang, copy.error) + ' ' + pick(lang, copy.retry) : last?.more ? pick(lang, copy.more) : pick(lang, copy.archive) + ' ↗'}
          </Text>
        </Pressable></> : !items.length && initial ? <Text style={[body, { textAlign: 'center', color: colors.inkSoft }]}>{pick(lang, copy.empty)}</Text> : null}
    />
    {initial && <View testID="gallery-footer" style={{ flexShrink: 1, maxHeight: '40%',
      backgroundColor: colors.parchmentSoft, borderTopWidth: 1, borderTopColor: colors.divider }}>
      {/* Keep the controls outside the grid so the last tile can scroll fully into view.
          On very short screens large text can scroll within the footer itself. */}
      <ScrollView key={controls.question ?? 'links'} style={{ flexGrow: 0 }} nestedScrollEnabled>
        <FollowControls controls={controls} />
      </ScrollView>
    </View>}
  </SafeAreaView>;
}
