import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, NativeScrollEvent, NativeSyntheticEvent, StyleSheet, Text, View, useWindowDimensions, type ViewToken } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { aartiIdByIndex, getAarti, type AartiVerse } from '@/data/aarti';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import { useBookmarks } from '@/contexts/BookmarksContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { useReadDwell } from './_useReadDwell';
import { useReadingComplete } from './_useReadingComplete';
import ReaderHeader from '@/components/ReaderHeader';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import { useReaderJump } from './_useReaderJump';
import ReaderControlRow from '@/components/ReaderControlRow';
import BookmarkButton from '@/components/BookmarkButton';
import ShareButton from '@/components/ShareButton';
import VersePage from '@/components/VersePage';
import WhenToRecitePanel from '@/components/WhenToRecitePanel';
import LanguageToggle from '@/components/LanguageToggle';
import JumpToStartButton from '@/components/JumpToStartButton';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import AddToRoutineButton from '@/components/AddToRoutineButton';
import ReadAloudButton from '@/components/readAloud/ReadAloudButton';
import AutoSlideButton from '@/components/AutoSlideButton';
import { useReaderPlayback } from '@/screens/_useAutoSlide';
import { clampIndex } from '@/utils/clamp';
import { useShare } from '@/utils/shareVerse';
import type { HomeStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<HomeStackParamList, 'AartiReader'>;

const DOT_COUNT = 5;

export default function AartiReaderScreen({ navigation, route }: Props) {
  const { colors } = useTheme();
  const { lang } = useGitaLanguage();
  const { addBookmark, removeBookmark, isBookmarked, bookmarks } = useBookmarks();
  const { setProgress } = useReadingProgress(route.params?.initialIndex ?? 0);
  const { share, busy: shareBusy } = useShare();
  const { width } = useWindowDimensions();

  // Out-of-range aartiIndex would throw inside getAarti(); fall back to 0 and let
  // the screen render rather than crash, since route params can be stale.
  const safeAartiIndex =
    route.params.aartiIndex >= 0 && route.params.aartiIndex < aartiIdByIndex.length
      ? route.params.aartiIndex
      : 0;
  const sourceId = aartiIdByIndex[safeAartiIndex];
  const aarti = useMemo(() => getAarti(safeAartiIndex), [safeAartiIndex]);
  const listRef = useRef<FlatList<AartiVerse>>(null);
  const initialIndex = clampIndex(route.params.initialIndex, aarti.verses.length);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const goToStart = useCallback(() => {
    listRef.current?.scrollToIndex({ index: 0, animated: true });
    setCurrentIndex(0);
  }, []);

  // Flat reader: list index === verse index, so no offset.
  const { readAloud, autoSlide } = useReaderPlayback({
    sourceId,
    data: aarti.verses,
    offset: 0,
    verseCount: aarti.verses.length,
    currentIndex,
    listRef,
  });

  useEffect(() => {
    setProgress({
      sourceId,
      verseIndex: currentIndex,
      updatedAt: Date.now(),
    });
  }, [sourceId, currentIndex, setProgress]);
  useReadDwell(sourceId, undefined, currentIndex);
  useReadingComplete(currentIndex, aarti.verses.length, initialIndex);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;

  const onViewableItemsChanged = useRef(({ viewableItems }: { viewableItems: ViewToken[] }) => {
    if (viewableItems.length === 0) return;
    const first = viewableItems[0];
    if (first.index == null) return;
    setCurrentIndex((prev) => {
      if (prev !== first.index) Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
      return first.index ?? prev;
    });
  }).current;

  const getItemLayout = useCallback((_: unknown, index: number) => ({ length: width, offset: width * index, index }), [width]);

  const dotStyles = useMemo(() => {
    const total = aarti.verses.length;
    const buckets = Math.max(1, Math.ceil(total / DOT_COUNT));
    const active = Math.min(DOT_COUNT - 1, Math.floor(currentIndex / buckets));
    return Array.from({ length: DOT_COUNT }, (_, i) => i === active);
  }, [aarti.verses.length, currentIndex]);

  const topTitle = contentByLang(lang, aarti.titleHi, aarti.titleEn);
  const jump = useReaderJump({ listRef, setCurrentIndex, readAloud, autoSlide });

  const handleScroll = useCallback((e: NativeSyntheticEvent<NativeScrollEvent>) => {
    const offsetX = e.nativeEvent.contentOffset.x;
    const idx = Math.round(offsetX / width);
    setCurrentIndex((prev) => {
      if (prev !== idx && idx >= 0 && idx < aarti.verses.length) {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
        return idx;
      }
      return prev;
    });
  }, [width, aarti.verses.length]);

  // Re-render visible pages when the language flips, a bookmark toggles, or a
  // share is in flight — the in-page header actions depend on all three.
  const listExtraData = useMemo(() => ({ lang, bookmarks, shareBusy }), [lang, bookmarks, shareBusy]);

  return (
    <View style={[styles.root, { backgroundColor: colors.parchment }]}>
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <ReaderHeader
          title={topTitle}
          onBack={() => navigation.goBack()}
          right={
            <ReaderPageCounter current={currentIndex + 1} total={aarti.verses.length} {...jump} />
          }
        />

        <ReadingProgressBar current={currentIndex + 1} total={aarti.verses.length} />

        <ReaderControlRow quickSettings leading={<AutoSlideButton control={autoSlide} floating={false} />}
          trailing={<ReadAloudButton control={readAloud} />}>
          <LanguageToggle />
          <AddToRoutineButton sourceId={sourceId} />
        </ReaderControlRow>

        <View style={styles.listContainer}>
          <FlatList
            CellRendererComponent={autoSlide.Cell}
            ref={listRef}
            data={aarti.verses}
            keyExtractor={(v) => v.id}
            renderItem={({ item, index }) => (
              <VersePage
                showIllustration={index === 0}
                verse={item}
                sourceId={sourceId}
                width={width}
                belowContent={index === 0 ? <WhenToRecitePanel sourceId={sourceId} /> : undefined}
                topActions={
                  <>
                    <BookmarkButton
                      isBookmarked={isBookmarked(`${sourceId}:${index}`)}
                      onToggle={() => {
                        const id = `${sourceId}:${index}`;
                        if (isBookmarked(id)) { removeBookmark(id); }
                        else {
                          addBookmark({ id, sourceId, verseIndex: index, savedAt: Date.now(), previewHi: item.lines[0] ?? '', previewEn: item.linesEn[0] ?? '' });
                        }
                      }}
                    />
                    <ShareButton
                      busy={shareBusy}
                      onPress={() => {
                        share(
                          {
                            sourceId,
                            sectionNameHi: aarti.titleHi,
                            sectionNameEn: aarti.titleEn,
                            verseLabelHi: item.labelHi,
                            verseLabelEn: item.labelEn,
                            linesHi: [...item.lines],
                            linesEn: [...item.linesEn],
                            meaningHi: item.meaningHi,
                            meaningEn: item.meaningEn,
                            meaningGu: item.meaningGu,
                            meaningKn: item.meaningKn,
                          },
                          lang
                        );
                      }}
                    />
                  </>
                }
              />
            )}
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
            initialScrollIndex={initialIndex}
            onScrollToIndexFailed={() => undefined}
            style={styles.list}
          />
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
  listContainer: { flex: 1 },
  list: { flex: 1 },
  dotsOverlay: { position: 'absolute', bottom: 4, left: 0, right: 0, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 6 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotCurrent: { width: 18, height: 6, borderRadius: 999 },
});
