import { dynamicLabel } from '@/utils/dynamicLabel';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, View, useWindowDimensions, type ViewToken } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import AutoSlideButton from '@/components/AutoSlideButton';
import BookmarkButton from '@/components/BookmarkButton';
import LanguageToggle from '@/components/LanguageToggle';
import ReaderHeader from '@/components/ReaderHeader';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import ReadAloudButton from '@/components/readAloud/ReadAloudButton';
import SaptahStoryPage from '@/components/SaptahStoryPage';
import { useBookmarks } from '@/contexts/BookmarksContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { SAPTAH_ID, saptahDays, storiesForDay, type SaptahStory } from '@/data/bhagavat-saptah';
import { useGitaLanguage } from '@/data/gita/language';
import type { RootStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { contentByLang } from '@/utils/localize';
import { useReadDwell } from './_useReadDwell';
import { useReadingComplete } from './_useReadingComplete';
import { useReaderJump } from './_useReaderJump';
import { useReaderPlayback } from './_useAutoSlide';

type Props = NativeStackScreenProps<RootStackParamList, 'BhagavatSaptahReader'>;

export default function BhagavatSaptahReaderScreen(props: Props) {
  const { chapter, initialIndex = 0 } = props.route.params;
  const day = saptahDays[chapter - 1]?.day ?? 1;
  return <DayReader key={`${day}:${initialIndex}`} {...props} day={day} />;
}

function DayReader({ navigation, route, day }: Props & { day: number }) {
  const { colors } = useTheme();
  const { lang } = useGitaLanguage();
  const { width } = useWindowDimensions();
  const data = storiesForDay(day);
  const dayEntry = saptahDays[day - 1];
  const total = data.length;
  const start = Math.max(0, Math.min(total - 1, Math.trunc(route.params.initialIndex || 0)));
  const [index, setIndex] = useState(start);
  const { setProgress } = useReadingProgress(start, route.params.openedBeforeHydration);
  const { addBookmark, removeBookmark, isBookmarked } = useBookmarks();
  const listRef = useRef<FlatList<SaptahStory>>(null);
  const { readAloud, autoSlide } = useReaderPlayback({ sourceId: `${SAPTAH_ID}-${day}`,
    data, offset: 0, verseCount: total, currentIndex: index, listRef });
  const jump = useReaderJump({ listRef, setCurrentIndex: setIndex, readAloud, autoSlide });
  const playback = useRef({ readAloud, autoSlide });
  playback.current = { readAloud, autoSlide };
  const stop = useCallback(() => {
    const { readAloud: voice, autoSlide: slide } = playback.current;
    if (voice.isSpeaking || voice.isPaused) voice.stop();
    slide.stop();
  }, []);
  useFocusEffect(useCallback(() => stop, [stop]));
  useEffect(() => stop, [lang, stop]);
  useEffect(() => {
    setProgress({ sourceId: SAPTAH_ID, chapter: day, verseIndex: index, updatedAt: Date.now() });
  }, [day, index, setProgress]);
  useReadDwell(SAPTAH_ID, day, index);
  useReadingComplete(index, total, start);
  const viewability = useRef({ itemVisiblePercentThreshold: 60 }).current;
  const onViewable = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems[0]?.index != null) setIndex(viewableItems[0].index);
  }).current;
  const story = data[index];
  const bookmarkId = `${SAPTAH_ID}:${day}:${index}`;
  const text = (hi: string, en: string) => contentByLang(lang, hi, en);
  return <SafeAreaView style={[styles.fill, { backgroundColor: colors.parchment }]}>
    <ReaderHeader title={dynamicLabel(lang, `भागवत · दिन ${day}`, `Bhagavat · Day ${day}`, 'bhagavatDay', day)} onBack={() => navigation.goBack()}
      right={<ReaderPageCounter current={index + 1} total={total} titles={data.map(s => text(s.titleHi, s.titleEn))} {...jump} />} />
    <ReadingProgressBar current={index + 1} total={total} />
    <View style={styles.toolbar}>
      <AutoSlideButton control={autoSlide} floating={false} />
      <LanguageToggle compact />
      <ReadAloudButton control={readAloud} />
      <BookmarkButton isBookmarked={isBookmarked(bookmarkId)} onToggle={() => {
        if (isBookmarked(bookmarkId)) removeBookmark(bookmarkId);
        else addBookmark({ id: bookmarkId, sourceId: SAPTAH_ID, chapter: day, verseIndex: index,
          savedAt: Date.now(), previewHi: story.titleHi, previewEn: story.titleEn });
      }} />
    </View>
    <FlatList key={width} ref={listRef} data={data} horizontal pagingEnabled initialScrollIndex={index}
      initialNumToRender={1} windowSize={3} showsHorizontalScrollIndicator={false}
      getItemLayout={(_, i) => ({ length: width, offset: width * i, index: i })}
      keyExtractor={item => item.id} viewabilityConfig={viewability} onViewableItemsChanged={onViewable}
      CellRendererComponent={autoSlide.Cell}
      renderItem={({ item, index: page }) => <SaptahStoryPage story={item} first={page === 0} width={width}
        dayHeading={page === 0 ? text(dayEntry.titleHi, dayEntry.titleEn) : undefined}
        onOpenVerse={target => { stop(); navigation.navigate('StoryCitation', { screen: 'BhagavatamReader', params: target }); }}
        finishLabel={day < saptahDays.length ? dynamicLabel(lang, `दिन ${day + 1} की कथा`, `Read day ${day + 1}`, 'nextStory', day + 1) : text('सातों दिन देखें', 'View all seven days')}
        onFinishDay={page === total - 1 ? () => {
          stop();
          if (day < saptahDays.length) navigation.replace('BhagavatSaptahReader', { chapter: day + 1, initialIndex: 0 });
          else navigation.navigate('BhagavatSaptahDays');
        } : undefined} />} />
  </SafeAreaView>;
}
const styles = StyleSheet.create({
  fill: { flex: 1 },
  toolbar: { flexDirection: 'row', justifyContent: 'space-evenly', alignItems: 'center', flexWrap: 'wrap', paddingVertical: 6 },
});
