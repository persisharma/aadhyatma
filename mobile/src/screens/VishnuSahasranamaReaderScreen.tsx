import { regionalMeanings } from '@/utils/regionalMeanings';
import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, NativeScrollEvent, NativeSyntheticEvent, StyleSheet, View, useWindowDimensions, type ViewToken } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { getVishnuSahasranamaChapter, vishnuSahasranamaChaptersManifest, type VishnuSahasranamaVerse } from '@/data/vishnu-sahasranama';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import { useBookmarks } from '@/contexts/BookmarksContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { useReadDwell } from './_useReadDwell';
import { useReadingComplete } from './_useReadingComplete';
import ReaderHeader from '@/components/ReaderHeader';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import { useReaderJump } from './_useReaderJump';
import BookmarkButton from '@/components/BookmarkButton';
import ShareButton from '@/components/ShareButton';
import JumpToStartButton from '@/components/JumpToStartButton';
import NextChapterCard from '@/components/NextChapterCard';
import PrevChapterCard from '@/components/PrevChapterCard';
import ShivaStrotamVersePage from '@/components/ShivaStrotamVersePage';
import LanguageToggle from '@/components/LanguageToggle';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import AddToRoutineButton from '@/components/AddToRoutineButton';
import StartJapaButton from '@/components/StartJapaButton';
import { clampIndex } from '@/utils/clamp';
import { useShare } from '@/utils/shareVerse';
import { useSafeChapter } from './_useSafeChapter';
import ReadAloudButton from '@/components/readAloud/ReadAloudButton';
import AutoSlideButton from '@/components/AutoSlideButton';
import { useReaderPlayback } from './_useAutoSlide';
import type { HomeStackParamList } from '@/navigation/types';

type NextTransitionItem = {
  __type: 'transition';
  id: string;
  nextChapter: number;
  nextTitleHi: string;
  nextTitleEn: string;
};

type PrevTransitionItem = {
  __type: 'prev-transition';
  id: string;
  prevChapter: number;
  prevTitleHi: string;
  prevTitleEn: string;
  prevVerseCount: number;
};

type FlatListItem = VishnuSahasranamaVerse | NextTransitionItem | PrevTransitionItem;

type Props = NativeStackScreenProps<HomeStackParamList, 'VishnuSahasranamaReader'>;

const DOT_COUNT = 5;

export default function VishnuSahasranamaReaderScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const { lang } = useGitaLanguage();
  const { addBookmark, removeBookmark, isBookmarked, bookmarks } = useBookmarks();
  const { setProgress } = useReadingProgress(route.params?.initialIndex ?? 0);
  const { share, busy: shareBusy } = useShare();
  const { width } = useWindowDimensions();

  const chapter = useSafeChapter(route.params.chapter, getVishnuSahasranamaChapter, navigation, 'VishnuSahasranamaChapters');
  const listRef = useRef<FlatList<FlatListItem>>(null);
  const verseCount = chapter?.verses.length ?? 0;
  // Routes and saved entries address the original array slots. The closing
  // chapter keeps those slots while displaying the traditional verse order.
  const slotsInReadingOrder = useMemo(() => {
    if (!chapter) return [];
    return chapter.verses.map((_, slot) => slot)
      .sort((a, b) => chapter.verses[a].number - chapter.verses[b].number);
  }, [chapter]);
  const initialSlot = clampIndex(route.params.initialIndex, verseCount);
  const initialIndex = chapter?.verses[initialSlot]?.number ?? 0;
  const isLastChapter = chapter == null ? true : chapter.chapter >= vishnuSahasranamaChaptersManifest.length;
  const isFirstChapter = chapter == null ? true : chapter.chapter <= 1;
  const data: FlatListItem[] = useMemo(() => {
    if (chapter == null) return [];
    const items: FlatListItem[] = [];
    if (!isFirstChapter) {
      const prev = vishnuSahasranamaChaptersManifest[chapter.chapter - 2];
      if (prev) {
        items.push({
          __type: 'prev-transition' as const,
          id: 'transition-prev',
          prevChapter: chapter.chapter - 1,
          prevTitleHi: prev.titleHi,
          prevTitleEn: prev.titleEn,
          prevVerseCount: prev.verseCount,
        });
      }
    }
    items.push(...slotsInReadingOrder.map((slot) => chapter.verses[slot]));
    if (!isLastChapter) {
      const next = vishnuSahasranamaChaptersManifest[chapter.chapter];
      if (next) {
        items.push({
          __type: 'transition' as const,
          id: 'transition-next',
          nextChapter: chapter.chapter + 1,
          nextTitleHi: next.titleHi,
          nextTitleEn: next.titleEn,
        });
      }
    }
    return items;
  }, [chapter, isFirstChapter, isLastChapter, slotsInReadingOrder]);
  const offset = isFirstChapter ? 0 : 1;
  const hasNavigatedRef = useRef(false);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const currentSlot = slotsInReadingOrder[currentIndex] ?? initialSlot;

  // Called before the null-chapter early return below, so hook order stays stable;
  // with no chapter it simply has zero pages to speak.
  const { readAloud, autoSlide } = useReaderPlayback({
    sourceId: 'vishnu-sahasranama',
    data,
    offset,
    verseCount,
    currentIndex,
    listRef,
  });

  useEffect(() => {
    if (chapter == null) return;
    setProgress({ sourceId: 'vishnu-sahasranama', chapter: chapter.chapter, verseIndex: currentSlot, updatedAt: Date.now() });
  }, [chapter, currentSlot, setProgress]);
  useReadDwell('vishnu-sahasranama', chapter?.chapter, chapter ? currentSlot : -1);
  useReadingComplete(chapter ? currentSlot : -1, verseCount, initialSlot);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems.length === 0) return;
    const first = viewableItems[0];
    if (first.index == null) return;
    const item = first.item as FlatListItem;
    if ('__type' in item && item.__type === 'transition') {
      if (!hasNavigatedRef.current) {
        hasNavigatedRef.current = true;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
        setTimeout(() => {
          navigation.replace('VishnuSahasranamaReader', { chapter: item.nextChapter });
        }, 400);
      }
      return;
    }
    if ('__type' in item && item.__type === 'prev-transition') {
      if (!hasNavigatedRef.current) {
        hasNavigatedRef.current = true;
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(() => undefined);
        setTimeout(() => {
          navigation.replace('VishnuSahasranamaReader', { chapter: item.prevChapter, initialIndex: item.prevVerseCount - 1 });
        }, 400);
      }
      return;
    }
    const verseIdx = first.index - offset;
    setCurrentIndex((prev) => {
      if (prev !== verseIdx) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      return verseIdx >= 0 ? verseIdx : prev;
    });
  }).current;

  const getItemLayout = useCallback((_: unknown, index: number) => ({ length: width, offset: width * index, index }), [width]);

  const goToStart = useCallback(() => {
    listRef.current?.scrollToIndex({ index: offset, animated: true });
    setCurrentIndex(0);
  }, [offset]);

  const dotStyles = useMemo(() => {
    const buckets = Math.max(1, Math.ceil(verseCount / DOT_COUNT));
    const active = Math.min(DOT_COUNT - 1, Math.floor(currentIndex / buckets));
    return Array.from({ length: DOT_COUNT }, (_, i) => i === active);
  }, [verseCount, currentIndex]);

  const topTitle = chapter ? (contentByLang(lang, chapter.titleHi, chapter.titleEn)) : '';

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / width) - offset;
    setCurrentIndex((prev) => {
      if (prev !== idx && idx >= 0 && idx < verseCount) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        return idx;
      }
      return prev;
    });
  }, [width, verseCount, offset]);

  // Re-render visible pages when the language flips, a bookmark toggles, or a
  // share is in flight — the in-page header actions depend on all three.
  const listExtraData = useMemo(() => ({ lang, bookmarks, shareBusy }), [lang, bookmarks, shareBusy]);

  const jump = useReaderJump({ listRef, offset, setCurrentIndex, readAloud, autoSlide });

  if (!chapter) return <View style={[styles.root, { backgroundColor: colors.parchment }]} />;

  return (
    <View style={[styles.root, { backgroundColor: colors.parchment }]}>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <ReaderHeader
          title={topTitle}
          onBack={() => navigation.goBack()}
          right={
            <ReaderPageCounter current={currentIndex + 1} total={verseCount} {...jump} />
          }
        />

        <ReadingProgressBar current={currentIndex + 1} total={verseCount} />

        <View style={[styles.toggleRow, { flexDirection: 'row', justifyContent: 'center', gap: width < 360 ? 6 : 18 }, width < 360 && styles.toggleRowNarrow]}>
          <LanguageToggle compact={width < 360} />
          <AddToRoutineButton sourceId="vishnu-sahasranama" chapter={chapter.chapter} />
          {/* Pinned left, mirroring read-aloud on the right (design.md §35.1). */}
          <View style={[styles.japaSlot, width < 360 && styles.actionSlotNarrow]}>
            <StartJapaButton navigation={navigation} sourceId="vishnu-sahasranama" chapter={chapter.chapter} verseIndex={currentSlot} />
          </View>
          {/* Pinned right so the toggle group stays centred (design.md §56.2). */}
          <View style={[styles.readAloudSlot, width < 360 && styles.actionSlotNarrow]}>
            <ReadAloudButton control={readAloud} />
          </View>
        </View>

        <View style={styles.listContainer}>
          <FlatList
            CellRendererComponent={autoSlide.Cell}
            ref={listRef}
            data={data}
            keyExtractor={(item) => item.id}
            renderItem={({ item, index }) => {
              if ('__type' in item && item.__type === 'transition') {
                return <NextChapterCard width={width} nextTitle={contentByLang(lang, item.nextTitleHi, item.nextTitleEn)} lang={lang} />;
              }
              if ('__type' in item && item.__type === 'prev-transition') {
                return <PrevChapterCard width={width} prevTitle={contentByLang(lang, item.prevTitleHi, item.prevTitleEn)} lang={lang} />;
              }
              const verseIdx = slotsInReadingOrder[index - offset];
              return (
                <ShivaStrotamVersePage
                  showIllustration={verseIdx === 0}
                  verse={item}
                  sourceId="vishnu-sahasranama"
                  width={width}
                  topActions={
                    <>
                      <BookmarkButton
                        isBookmarked={isBookmarked(`vishnu-sahasranama:${chapter.chapter}:${verseIdx}`)}
                        onToggle={() => {
                          const id = `vishnu-sahasranama:${chapter.chapter}:${verseIdx}`;
                          if (isBookmarked(id)) { removeBookmark(id); }
                          else {
                            addBookmark({ id, sourceId: 'vishnu-sahasranama', chapter: chapter.chapter, verseIndex: verseIdx, savedAt: Date.now(), previewHi: item.sanskrit[0] ?? '', previewEn: item.linesEn[0] ?? '' });
                          }
                        }}
                      />
                      <ShareButton
                        busy={shareBusy}
                        onPress={() => {
                          const isIntro = item.number === 0;
                          share(
                            {
                              sourceId: 'vishnu-sahasranama',
                              chapter: chapter.chapter,
                              verseIndex: verseIdx,
                              sectionNameHi: chapter.titleHi,
                              sectionNameEn: chapter.titleEn,
                              verseLabelHi: isIntro ? 'परिचय' : `श्लोक ${item.chapter}.${item.number}`,
                              verseLabelEn: isIntro ? 'Introduction' : `Verse ${item.chapter}.${item.number}`,
                              linesHi: [...item.sanskrit],
                              linesEn: [...item.linesEn],
                              meaningHi: item.meaningHi,
                              meaningEn: item.meaningEn,
                              ...regionalMeanings(item),
                            },
                            lang
                          );
                        }}
                      />
                    </>
                  }
                />
              );
            }}
            extraData={listExtraData}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            initialNumToRender={1}
            windowSize={3}
            removeClippedSubviews
            maxToRenderPerBatch={2}
            viewabilityConfig={viewabilityConfig}
            onViewableItemsChanged={onViewableItemsChanged}
            onScroll={handleScroll}
            scrollEventThrottle={16}
            getItemLayout={getItemLayout}
            initialScrollIndex={initialIndex + offset}
            onScrollToIndexFailed={() => undefined}
            style={styles.list}
          />
          <AutoSlideButton control={autoSlide} />
          {currentIndex > 0 && <JumpToStartButton onPress={goToStart} lang={lang} />}
          <View style={styles.dotsOverlay}>
            <View style={styles.dots}>
              {dotStyles.map((isCurrent, i) => (
                <View key={i} style={isCurrent ? [styles.dotCurrent, { backgroundColor: colors.saffronDeep }] : [styles.dot, { backgroundColor: colors.dotRest }]} />
              ))}
            </View>
          </View>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  toggleRow: { paddingVertical: 6, paddingBottom: 12, alignItems: 'center' },
  japaSlot: { position: 'absolute', left: 16, top: 6, bottom: 12, justifyContent: 'center' },
  readAloudSlot: { position: 'absolute', right: 16, top: 6, bottom: 12, justifyContent: 'center' },
  toggleRowNarrow: { flexWrap: 'wrap', paddingHorizontal: 16 },
  actionSlotNarrow: { position: 'relative', left: 0, right: 0, top: 0, bottom: 0 },
  listContainer: { flex: 1 },
  list: { flex: 1 },
  dotsOverlay: { position: 'absolute', bottom: 4, left: 0, right: 0, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotCurrent: { width: 18, height: 6, borderRadius: 999 },
});
