import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View, useWindowDimensions, type ViewToken } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { getKathaChapter, kathaChapters, KATHA_VACHAN, type KathaStory } from '@/data/katha-vachan';
import { kathaReading } from '@/data/katha-vachan/readings';
import { contentByLang, pick } from '@/utils/localize';
import { clampIndex } from '@/utils/clamp';
import { useBookmarks } from '@/contexts/BookmarksContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { useShare } from '@/utils/shareVerse';
import { readingParchment } from '@/data/backgroundAsset';
import ReaderHeader from '@/components/ReaderHeader';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import KathaVachanPage from '@/components/KathaVachanPage';
import NextChapterCard from '@/components/NextChapterCard';
import PrevChapterCard from '@/components/PrevChapterCard';
import BackgroundLayer from '@/components/BackgroundLayer';
import AutoSlideButton from '@/components/AutoSlideButton';
import BookmarkButton from '@/components/BookmarkButton';
import ReadAloudButton from '@/components/readAloud/ReadAloudButton';
import ShareButton from '@/components/ShareButton';
import { useSafeChapter } from './_useSafeChapter';
import { useReaderPlayback } from './_useAutoSlide';
import { useReaderJump } from './_useReaderJump';
import { useReadDwell } from './_useReadDwell';
import { useReadingComplete } from './_useReadingComplete';

type Props = NativeStackScreenProps<HomeStackParamList, 'KathaVachanReader'>;
type Chapter = ReturnType<typeof getKathaChapter>;

type Boundary = {
  id: 'previous' | 'next';
  __type: 'prev-transition' | 'transition';
  chapter: typeof kathaChapters[number];
  initialIndex: number;
};
type Page = KathaStory | Boundary;

export default function KathaVachanReaderScreen({ navigation, route }: Props) {
  const chapter = useSafeChapter(route.params.chapter, getKathaChapter, navigation, 'KathaVachanChapters');
  if (!chapter) return null;
  return <ChapterReader key={`${chapter.chapter}/${route.params.initialIndex}`} chapter={chapter}
    initialIndex={clampIndex(route.params.initialIndex, chapter.stories.length)} navigation={navigation} />;
}

function ChapterReader({ chapter, initialIndex, navigation }: {
  chapter: Chapter; initialIndex: number; navigation: Props['navigation'];
}) {
  const { width } = useWindowDimensions();
  const { colors, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const contentLanguage = lang === 'en' ? 'hi' : lang;
  const { share, busy } = useShare();
  const { isBookmarked, addBookmark, removeBookmark } = useBookmarks();
  const { setProgress } = useReadingProgress(initialIndex);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const listRef = useRef<FlatList<Page>>(null);
  const previous = kathaChapters[chapter.chapter - 2];
  const next = kathaChapters[chapter.chapter];
  const offset = previous ? 1 : 0;
  const pages = useMemo(() => {
    const items: Page[] = [...chapter.stories];
    if (previous) items.unshift({ id: 'previous', __type: 'prev-transition', chapter: previous, initialIndex: previous.verseCount - 1 });
    if (next) items.push({ id: 'next', __type: 'transition', chapter: next, initialIndex: 0 });
    return items;
  }, [chapter, previous, next]);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken<Page>[] }) => {
    clearTimeout(timer.current);
    const item = viewableItems[0]?.item;
    if (item && '__type' in item) {
      timer.current = setTimeout(() => {
        navigation.replace('KathaVachanReader', { chapter: item.chapter.chapter, initialIndex: item.initialIndex });
      }, 400);
    }
  }).current;
  const current = chapter.stories[currentIndex];
  const bookmarkId = `${KATHA_VACHAN}:${chapter.chapter}:${currentIndex}`;
  const { readAloud, autoSlide } = useReaderPlayback({
    sourceId: KATHA_VACHAN, contentLanguage,
    data: pages, offset, verseCount: chapter.verseCount, currentIndex, listRef,
  });
  const jump = useReaderJump({ listRef, offset, setCurrentIndex, readAloud, autoSlide });
  useEffect(() => {
    setProgress({ sourceId: KATHA_VACHAN, chapter: chapter.chapter, verseIndex: currentIndex, updatedAt: Date.now() });
  }, [chapter.chapter, currentIndex, setProgress]);
  useReadDwell(KATHA_VACHAN, chapter.chapter, currentIndex);
  useReadingComplete(currentIndex, chapter.verseCount, initialIndex);

  function shareStory() {
    const blocks = current.bodyHi.flatMap((hi, i) => {
      const paragraph = {
        kind: 'para' as const, hi, en: hi, gu: current.bodyGu[i], kn: current.bodyKn[i],
        mr: current.bodyMr[i], te: current.bodyTe[i],
      };
      return i === current.verseIndex && current.verseRef
        ? [paragraph, { kind: 'para' as const, hi: current.verseRef, en: current.verseRef }]
        : [paragraph];
    });
    void share({
      kind: 'prose', sourceId: KATHA_VACHAN, background: readingParchment,
      sectionNameHi: 'कथा वाचन', sectionNameEn: 'Katha Vachan',
      scopes: [{ id: current.id, labelHi: 'यह कथा', labelEn: 'This katha', headerHi: chapter.titleHi,
        headerEn: chapter.titleEn, titleHi: current.titleHi, titleEn: current.titleHi,
        blocks: [...blocks, { kind: 'para', hi: current.reference, en: current.reference, ...current.references }] }],
    }, contentLanguage);
  }

  return <View style={{ flex: 1, backgroundColor: colors.parchment }}>
    <BackgroundLayer source={readingParchment} />
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right', 'bottom']}>
      <ReaderHeader title={contentByLang(lang, chapter.titleHi, chapter.titleEn)} onBack={() => navigation.goBack()}
        right={<ReaderPageCounter current={currentIndex + 1} total={chapter.verseCount} titles={chapter.stories.map(s => contentByLang(contentLanguage, s.titleHi, s.titleHi))} {...jump} />} />
      <ReadingProgressBar current={currentIndex + 1} total={chapter.verseCount} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-around', gap: 4, paddingHorizontal: spacing.md }}>
        <AutoSlideButton control={autoSlide} floating={false} />
        <BookmarkButton isBookmarked={isBookmarked(bookmarkId)} onToggle={() => {
          if (isBookmarked(bookmarkId)) removeBookmark(bookmarkId);
          else addBookmark({ id: bookmarkId, sourceId: KATHA_VACHAN, chapter: chapter.chapter, verseIndex: currentIndex,
            savedAt: Date.now(), previewHi: current.titleHi, previewEn: current.titleHi });
        }} />
        <ShareButton busy={busy} onPress={shareStory} accessibilityLabel={pick(lang, {
          hi: 'कथा साझा करें', en: 'Share katha', gu: 'કથા શેર કરો', kn: 'ಕಥೆ ಹಂಚಿಕೊಳ್ಳಿ', mr: 'कथा शेअर करा', te: 'కథ పంచుకోండి',
        })} accessibilityHint={pick(lang, {
          hi: 'कथा और उसका पाठ-सन्दर्भ साझा करें', en: 'Share this story and its scripture reference',
          gu: 'કથા અને તેનો ગ્રંથસંદર્ભ શેર કરો', kn: 'ಕಥೆ ಮತ್ತು ಗ್ರಂಥದ ಉಲ್ಲೇಖ ಹಂಚಿಕೊಳ್ಳಿ',
          mr: 'कथा आणि तिचा ग्रंथसंदर्भ शेअर करा', te: 'కథను, గ్రంథ సూచనను పంచుకోండి',
        })} />
        <ReadAloudButton control={readAloud} contentLanguage={contentLanguage} />
      </View>
      <FlatList ref={listRef} data={pages} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialIndex + offset} keyExtractor={s => s.id} windowSize={3} initialNumToRender={1}
        CellRendererComponent={autoSlide.Cell} viewabilityConfig={viewabilityConfig} onViewableItemsChanged={onViewableItemsChanged}
        getItemLayout={(_, i) => ({ index: i, length: width, offset: width * i })}
        onScroll={e => {
          const index = Math.round(e.nativeEvent.contentOffset.x / width) - offset;
          if (index >= 0 && index < chapter.verseCount) setCurrentIndex(index);
        }}
        scrollEventThrottle={16} renderItem={({ item, index }) => {
          if ('__type' in item) {
            const title = contentByLang(lang, item.chapter.titleHi, item.chapter.titleEn);
            return item.id === 'previous'
              ? <PrevChapterCard width={width} prevTitle={title} lang={lang} />
              : <NextChapterCard width={width} nextTitle={title} lang={lang} />;
          }
          const storyIndex = index - offset;
          const reading = kathaReading(item.id);
          return <KathaVachanPage story={item} lang={contentLanguage} width={width} number={chapter.firstStory + storyIndex}
            reading={reading && { label: reading.label, open: () => {
              autoSlide.stop();
              if (readAloud.isSpeaking || readAloud.isPaused) readAloud.stop();
              navigation.navigate('StoryCitation', reading.destination);
            } }}>
            {storyIndex === 0 && previous && <Pressable accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center' }}
              onPress={() => navigation.replace('KathaVachanReader', { chapter: previous.chapter, initialIndex: previous.verseCount - 1 })}>
              <Text style={{ color: colors.saffronDeep }}>{pick(lang, { hi: 'पिछला खंड', en: 'Previous chapter', gu: 'પાછલો ખંડ', kn: 'ಹಿಂದಿನ ಅಧ್ಯಾಯ', mr: 'मागील खंड', te: 'మునుపటి అధ్యాయం' })}</Text>
            </Pressable>}
            {storyIndex === chapter.verseCount - 1 && next && <Pressable accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center' }}
              onPress={() => navigation.replace('KathaVachanReader', { chapter: next.chapter, initialIndex: 0 })}>
              <Text style={{ color: colors.saffronDeep }}>{pick(lang, { hi: 'अगला खंड', en: 'Next chapter', gu: 'આગલો ખંડ', kn: 'ಮುಂದಿನ ಅಧ್ಯಾಯ', mr: 'पुढील खंड', te: 'తదుపరి అధ్యాయం' })}</Text>
            </Pressable>}
          </KathaVachanPage>;
        }} />
    </SafeAreaView>
  </View>;
}
