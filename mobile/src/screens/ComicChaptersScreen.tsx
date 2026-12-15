import React from 'react';
import { readComicPosition } from '@/data/comicBooks/position';
import { FlatList, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import ReaderHeader from '@/components/ReaderHeader';
import ShareButton from '@/components/ShareButton';
import { useShare } from '@/utils/shareVerse';
import { buildListingShare } from '@/utils/listingShare';
import LanguageToggle from '@/components/LanguageToggle';
import ComicArt from '@/components/ComicArt';
import ListingCard, { ListingScope } from '@/components/ListingCard';
import { comicById } from '@/data/comics';
import { comicReadingLanguage, comicEpisodeTitle } from '@/data/comicBooks/readingLanguage';
import { getComicBook } from '@/data/comicBooks';
import { episodeCover } from '@/data/comicBooks/episodeCovers';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { authoredByLang, pick } from '@/utils/localize';
import type { HomeStackParamList } from '@/navigation/types';

export default function ComicChaptersScreen({ navigation, route }: NativeStackScreenProps<HomeStackParamList, 'ComicChapters'>) {
  const { lang } = useGitaLanguage();
  const { share, busy: shareBusy } = useShare();
  const { colors, spacing } = useTheme();
  const comic = comicById(route.params.comicId);
  const book = getComicBook(route.params.comicId);
  const tap = React.useRef(0);
  React.useEffect(() => {
    const cancel = () => { tap.current++; };
    const unsubscribe = navigation.addListener?.('blur', cancel);
    return () => { cancel(); unsubscribe?.(); };
  }, [navigation, book]);
  // Keep the episode card as the single entry point. Only a matching episode
  // resumes. Shared links bypass this listing and keep their explicit panel.
  async function openEpisode(episodeId: string) {
    if (!book) return;
    const request = ++tap.current;
    const comicId = route.params.comicId;
    const saved = await readComicPosition(comicId, book);
    if (request !== tap.current || navigation.isFocused?.() === false) return;
    navigation.navigate('ComicReader', saved?.episodeId === episodeId ? saved : { comicId, episodeId });
  }
  const language = comicReadingLanguage(lang, book);
  const episodes = book?.episodes ?? [];
  const kanda = comic?.kanda;
  const scope = kanda ? pick(lang, {
    hi: `${episodes.length} प्रसंग · वाल्मीकि रामायण के ${kanda.hi} की चित्र-कथा। श्लोक-दर-श्लोक अनुवाद नहीं है।`,
    en: `${episodes.length} episodes · A picture retelling of the ${kanda.en} of the Valmiki Ramayana. Not a verse-by-verse translation.`,
    gu: `${episodes.length} પ્રસંગ · વાલ્મીકિ રામાયણના ${kanda.gu}ની ચિત્રકથા. શ્લોક-દર-શ્લોક અનુવાદ નથી.`,
    kn: `${episodes.length} ಪ್ರಸಂಗಗಳು · ವಾಲ್ಮೀಕಿ ರಾಮಾಯಣದ ${kanda.kn} ಚಿತ್ರಕಥೆ. ಶ್ಲೋಕ-ದರ-ಶ್ಲೋಕ ಅನುವಾದವಲ್ಲ.`,
    mr: `${episodes.length} प्रसंग · वाल्मीकी रामायणातील ${authoredByLang('mr', kanda)}ची चित्रकथा. श्लोकशः अनुवाद नाही.`,
    te: `${episodes.length} ప్రసంగాలు · వాల్మీకి రామాయణంలోని ${authoredByLang('te', kanda)} చిత్రకథ. శ్లోకానుశ్లోక అనువాదం కాదు.`,
  }) : '';
  const listingShare = comic && book ? buildListingShare({
    sourceId: route.params.comicId,
    titleHi: comic.title.hi, titleEn: comic.title.en,
    background: null,
    items: book.episodes.map((episode, index) => ({
      titleHi: episode.hi.title, titleEn: episode.en.title,
      detailHi: `प्रसंग ${index + 1}`, detailEn: `Episode ${index + 1}`,
    })),
  }) : null;
  return <SafeAreaView style={{ flex: 1, backgroundColor: colors.parchment }} edges={['top', 'left', 'right']}>
    <ReaderHeader
      title={comic ? authoredByLang(lang, comic.title) : ''}
      variant="index"
      onBack={() => navigation.goBack()}
      sideWidth={60}
      right={listingShare ? <ShareButton busy={shareBusy} accessibilityLabel="Share episode listing" accessibilityHint="Share the complete episode list as post, Story, or Reel cards" onPress={() => void share(listingShare, lang)} /> : null}
    />
    <View style={{ paddingBottom: spacing.md }}><LanguageToggle /></View>
    <FlatList testID="comic-episodes" data={episodes} extraData={lang} keyExtractor={episode => episode.id}
      contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, paddingBottom: spacing.md, gap: spacing.md }}
      initialNumToRender={4} maxToRenderPerBatch={4} windowSize={5}
      ListHeaderComponent={episodes.length ? <ListingScope testID="comic-scope">{scope}</ListingScope> : null}
      ListEmptyComponent={<Text style={{ color: colors.ink }}>{pick(lang, { hi: 'कथा नहीं मिली।', en: 'Story not found.', gu: 'વાર્તા મળી નથી.', kn: 'ಕಥೆ ಸಿಗಲಿಲ್ಲ.', mr: 'कथा सापडली नाही.', te: 'కథ దొరకలేదు.' })}</Text>}
      renderItem={({ item: episode, index }) => {
        const cover = episodeCover(episode);
        const title = comicEpisodeTitle(language, episode);
        return <ListingCard
          testID={`comic-episode-${episode.id}`}
          eyebrow={`${pick(lang, { hi: 'प्रसंग', en: 'Episode', gu: 'પ્રસંગ', kn: 'ಪ್ರಸಂಗ', mr: 'प्रसंग', te: 'ప్రసంగం' })} ${index + 1}`}
          title={title}
          meta={`${episode.panels.length} ${pick(lang, { hi: 'पृष्ठ', en: 'pages', gu: 'પૃષ્ઠ', kn: 'ಪುಟಗಳು', mr: 'पाने', te: 'పేజీలు' })}`}
          thumbnail={<ComicArt compact fill panel={cover.panel} comicId={route.params.comicId} focusX={cover.focusX} label={title} />}
          onPress={() => openEpisode(episode.id)}
        />;
      }} />
  </SafeAreaView>;
}
