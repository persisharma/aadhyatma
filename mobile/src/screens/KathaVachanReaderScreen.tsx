import React, { useEffect, useRef, useState } from 'react';
import { FlatList, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { getKathaChapter, kathaChapters, KATHA_VACHAN, type KathaStory } from '@/data/katha-vachan';
import { contentByLang } from '@/utils/localize';
import { clampIndex } from '@/utils/clamp';
import { useBookmarks } from '@/contexts/BookmarksContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { useShare } from '@/utils/shareVerse';
import { readingParchment } from '@/data/backgroundAsset';
import ReaderHeader from '@/components/ReaderHeader';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import KathaVachanPage from '@/components/KathaVachanPage';
import BackgroundLayer from '@/components/BackgroundLayer';
import AutoSlideButton from '@/components/AutoSlideButton';
import BookmarkButton from '@/components/BookmarkButton';
import ReadAloudButton from '@/components/readAloud/ReadAloudButton';
import ShareButton from '@/components/ShareButton';
import { useSafeChapter } from './_useSafeChapter';
import { useReaderPlayback } from './_useAutoSlide';
import { useReaderJump } from './_useReaderJump';
import { useReadDwell } from './_useReadDwell';

type Props = NativeStackScreenProps<HomeStackParamList, 'KathaVachanReader'>;
type Chapter = ReturnType<typeof getKathaChapter>;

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
  const { share, busy } = useShare();
  const { isBookmarked, addBookmark, removeBookmark } = useBookmarks();
  const { setProgress } = useReadingProgress(initialIndex);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const listRef = useRef<FlatList<KathaStory>>(null);
  const current = chapter.stories[currentIndex];
  const bookmarkId = `${KATHA_VACHAN}:${chapter.chapter}:${currentIndex}`;
  const { readAloud, autoSlide } = useReaderPlayback({
    sourceId: `${KATHA_VACHAN}-${chapter.chapter}`, contentLanguage: 'hi',
    data: chapter.stories, offset: 0, verseCount: chapter.verseCount, currentIndex, listRef,
  });
  const jump = useReaderJump({ listRef, setCurrentIndex, readAloud, autoSlide });
  useEffect(() => {
    setProgress({ sourceId: KATHA_VACHAN, chapter: chapter.chapter, verseIndex: currentIndex, updatedAt: Date.now() });
  }, [chapter.chapter, currentIndex, setProgress]);
  useReadDwell(KATHA_VACHAN, chapter.chapter, currentIndex);

  function shareStory() {
    const blocks = current.bodyHi.flatMap((text, i) => i === current.verseIndex && current.verseRef ? [text, current.verseRef] : [text]);
    void share({
      kind: 'prose', sourceId: KATHA_VACHAN, background: readingParchment,
      sectionNameHi: 'कथा वाचन', sectionNameEn: 'Katha Vachan',
      scopes: [{ id: current.id, labelHi: 'यह कथा', labelEn: 'This katha', headerHi: chapter.titleHi,
        headerEn: chapter.titleEn, titleHi: current.titleHi, titleEn: current.titleHi,
        blocks: [...blocks, current.reference].map(hi => ({ kind: 'para', hi, en: '' })) }],
    }, 'hi');
  }

  return <View style={{ flex: 1, backgroundColor: colors.parchment }}>
    <BackgroundLayer source={readingParchment} />
    <SafeAreaView style={{ flex: 1 }} edges={['top', 'left', 'right', 'bottom']}>
      <ReaderHeader title={contentByLang(lang, chapter.titleHi, chapter.titleEn)} onBack={() => navigation.goBack()}
        right={<ReaderPageCounter current={currentIndex + 1} total={chapter.verseCount} titles={chapter.stories.map(s => s.titleHi)} {...jump} />} />
      <ReadingProgressBar current={currentIndex + 1} total={chapter.verseCount} />
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-around', gap: 4, paddingHorizontal: spacing.md }}>
        <AutoSlideButton control={autoSlide} floating={false} />
        <BookmarkButton isBookmarked={isBookmarked(bookmarkId)} onToggle={() => {
          if (isBookmarked(bookmarkId)) removeBookmark(bookmarkId);
          else addBookmark({ id: bookmarkId, sourceId: KATHA_VACHAN, chapter: chapter.chapter, verseIndex: currentIndex,
            savedAt: Date.now(), previewHi: current.titleHi, previewEn: current.titleHi });
        }} />
        <ShareButton busy={busy} onPress={shareStory} accessibilityLabel="Share katha" accessibilityHint="Share this Hindi story with its source reference" />
        <ReadAloudButton control={readAloud} contentLanguage="hi" />
      </View>
      <FlatList ref={listRef} data={chapter.stories} horizontal pagingEnabled showsHorizontalScrollIndicator={false}
        initialScrollIndex={initialIndex} keyExtractor={s => s.id} windowSize={3} initialNumToRender={1}
        CellRendererComponent={autoSlide.Cell}
        getItemLayout={(_, i) => ({ index: i, length: width, offset: width * i })}
        onScroll={e => setCurrentIndex(clampIndex(Math.round(e.nativeEvent.contentOffset.x / width), chapter.verseCount))}
        scrollEventThrottle={16} renderItem={({ item, index }) => <KathaVachanPage story={item} width={width} number={chapter.firstStory + index}>
          {((index === 0 && chapter.chapter > 1) || (index === chapter.verseCount - 1 && chapter.chapter < kathaChapters.length)) &&
            <Pressable accessibilityRole="button" style={{ minHeight: 48, justifyContent: 'center' }} onPress={() => {
              const next = index === 0 ? chapter.chapter - 1 : chapter.chapter + 1;
              navigation.replace('KathaVachanReader', { chapter: next, initialIndex: index === 0 ? kathaChapters[next - 1].verseCount - 1 : 0 });
            }}><Text style={{ color: colors.saffronDeep }}>{index === 0
                ? contentByLang(lang, 'पिछला खंड', 'Previous chapter') : contentByLang(lang, 'अगला खंड', 'Next chapter')}</Text></Pressable>}
        </KathaVachanPage>} />
    </SafeAreaView>
  </View>;
}
