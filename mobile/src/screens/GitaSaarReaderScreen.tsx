import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  View,
  useWindowDimensions,
  type ViewToken,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import {
  getGitaSaarChapter,
  gitaSaarChaptersManifest,
  gitaSaarTitleEn,
  gitaSaarTitleHi,
  type GitaSaarVerse,
} from '@/data/gita-saar';
import { useGitaLanguage } from '@/data/gita/language';
import { useBookmarks } from '@/contexts/BookmarksContext';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { useReadDwell } from './_useReadDwell';
import { useReadingComplete } from './_useReadingComplete';
import BookmarkButton from '@/components/BookmarkButton';
import ShareButton from '@/components/ShareButton';
import JumpToStartButton from '@/components/JumpToStartButton';
import GitaSaarVersePage from '@/components/GitaSaarVersePage';
import NextChapterCard from '@/components/NextChapterCard';
import PrevChapterCard from '@/components/PrevChapterCard';
import LanguageToggle from '@/components/LanguageToggle';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import AddToRoutineButton from '@/components/AddToRoutineButton';
import { clampIndex } from '@/utils/clamp';
import { regionalMeanings } from '@/utils/regionalMeanings';
import { regionalEdition } from '@/utils/regionalEdition';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { contentByLang, pick, meaningByLang } from '@/utils/localize';
import ReaderHeader from '@/components/ReaderHeader';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import { useReaderJump } from './_useReaderJump';
import AppIcon from '@/components/AppIcon';
import ProseParagraph from '@/components/ProseParagraph';
import { meaningToken } from '@/utils/langType';
import { useGitaSaarLearning } from '@/data/gita-saar/learningStore';
import { bhagavatamVerseTarget } from '@/data/bhagavatam';
import { valmikiSargaStartIndex } from '@/data/valmiki-ramayan';
import { useShare } from '@/utils/shareVerse';
import { useSafeChapter } from './_useSafeChapter';
import ReadAloudButton from '@/components/readAloud/ReadAloudButton';
import AutoSlideButton from '@/components/AutoSlideButton';
import { useReaderPlayback } from './_useAutoSlide';
import type { RootStackParamList } from '@/navigation/types';

const SOURCE_ID = 'gita-saar';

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

type FlatListItem = GitaSaarVerse | NextTransitionItem | PrevTransitionItem;

type Props = NativeStackScreenProps<RootStackParamList, 'GitaSaarReader'>;

const DOT_COUNT = 5;

/**
 * गीता सार reader — the Gita reader shell (design.md §9) paged over one theme's
 * verses. A "chapter" is a theme; swiping past the last page crosses into the
 * next theme through the house transition cards, exactly as the Gita crosses
 * adhyāyas. Each page hands off into `GitaReader` on its own shloka.
 */
export default function GitaSaarReaderScreen({ navigation, route }: Props) {
  const { colors, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const {
    addBookmark,
    removeBookmark,
    isBookmarked,
    bookmarks,
    isLoading: bookmarksLoading,
    readFailed,
  } = useBookmarks();
  const { setProgress } = useReadingProgress(route.params?.initialIndex ?? 0);
  const learning = useGitaSaarLearning();
  const { share, busy: shareBusy } = useShare();
  const { width } = useWindowDimensions();

  const chapter = useSafeChapter(
    route.params.chapter,
    getGitaSaarChapter,
    navigation,
    'GitaSaarChapters'
  );
  const verseCount = chapter?.verses.length ?? 0;
  const initialIndex = clampIndex(route.params.initialIndex, verseCount);
  const isLastChapter =
    chapter == null ? true : chapter.chapter >= gitaSaarChaptersManifest.length;
  const isFirstChapter = chapter == null ? true : chapter.chapter <= 1;
  const data: FlatListItem[] = useMemo(() => {
    if (chapter == null) return [];
    const items: FlatListItem[] = [];
    if (!isFirstChapter) {
      const prev = gitaSaarChaptersManifest[chapter.chapter - 2];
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
    items.push(...chapter.verses);
    if (!isLastChapter) {
      const next = gitaSaarChaptersManifest[chapter.chapter];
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
  }, [chapter, isFirstChapter, isLastChapter]);

  const offset = isFirstChapter ? 0 : 1;
  const listRef = useRef<FlatList<FlatListItem>>(null);
  const [currentIndex, setCurrentIndex] = useState(initialIndex);
  const [pageHeight, setPageHeight] = useState<number>();
  const hasNavigatedRef = useRef(false);

  // Before the null-chapter early return, so hook order stays stable.
  const { readAloud, autoSlide } = useReaderPlayback({
    sourceId: SOURCE_ID,
    data,
    offset,
    verseCount,
    currentIndex,
    listRef,
  });
  const jump = useReaderJump({
    listRef,
    offset,
    setCurrentIndex,
    readAloud,
    autoSlide,
  });

  useEffect(() => {
    if (chapter == null) return;
    setProgress({
      sourceId: SOURCE_ID,
      chapter: chapter.chapter,
      verseIndex: currentIndex,
      updatedAt: Date.now(),
    });
  }, [chapter, currentIndex, setProgress]);
  useReadDwell(SOURCE_ID, chapter?.chapter, chapter ? currentIndex : -1);
  useReadingComplete(chapter ? currentIndex : -1, verseCount, initialIndex);

  const viewabilityConfig = useRef({ itemVisiblePercentThreshold: 60 }).current;

  const onViewableItemsChanged = useRef(
    ({ viewableItems }: { viewableItems: ViewToken[] }) => {
      if (viewableItems.length === 0) return;
      const first = viewableItems[0];
      if (first.index == null) return;
      const item = first.item as FlatListItem;
      if ('__type' in item && item.__type === 'transition') {
        if (!hasNavigatedRef.current) {
          hasNavigatedRef.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
            () => undefined
          );
          setTimeout(() => {
            navigation.replace('GitaSaarReader', { chapter: item.nextChapter });
          }, 400);
        }
        return;
      }
      if ('__type' in item && item.__type === 'prev-transition') {
        if (!hasNavigatedRef.current) {
          hasNavigatedRef.current = true;
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Medium).catch(
            () => undefined
          );
          setTimeout(() => {
            navigation.replace('GitaSaarReader', {
              chapter: item.prevChapter,
              initialIndex: item.prevVerseCount - 1,
            });
          }, 400);
        }
        return;
      }
      const verseIdx = first.index - offset;
      setCurrentIndex((prev) => {
        if (prev !== verseIdx) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
            () => undefined
          );
        }
        return verseIdx >= 0 ? verseIdx : prev;
      });
    }
  ).current;

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({
      length: width,
      offset: width * index,
      index,
    }),
    [width]
  );

  const goToStart = useCallback(() => {
    listRef.current?.scrollToIndex({ index: offset, animated: true });
    setCurrentIndex(0);
  }, [offset]);

  const dotStyles = useMemo(() => {
    const buckets = Math.max(1, Math.ceil(verseCount / DOT_COUNT));
    const active = Math.min(DOT_COUNT - 1, Math.floor(currentIndex / buckets));
    return Array.from({ length: DOT_COUNT }, (_, i) => i === active);
  }, [verseCount, currentIndex]);

  const topTitle = chapter
    ? dynamicLabel(
        lang,
        `${gitaSaarTitleHi} · ${chapter.titleHi}`,
        `${gitaSaarTitleEn} · ${chapter.titleEn}`,
      'pair', contentByLang(lang, gitaSaarTitleHi, gitaSaarTitleEn), contentByLang(lang, chapter.titleHi, chapter.titleEn))
    : '';

  const listExtraData = useMemo(
    () => ({
      lang,
      bookmarks,
      shareBusy,
      pageHeight,
      reflections: learning.reflections,
      bookmarksLoading,
    }),
    [
      lang,
      bookmarks,
      shareBusy,
      pageHeight,
      learning.reflections,
      bookmarksLoading,
    ]
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const offsetX = e.nativeEvent.contentOffset.x;
      const idx = Math.round(offsetX / width) - offset;
      if (idx < 0 || idx >= verseCount) return;
      setCurrentIndex((prev) => {
        if (prev !== idx) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(
            () => undefined
          );
          return idx;
        }
        return prev;
      });
    },
    [width, verseCount, offset]
  );

  const move = (delta: number) => {
    if (!chapter) return;
    Keyboard.dismiss();
    autoSlide.stop();
    readAloud.stop();
    const target = currentIndex + delta;
    if (target < 0 && !isFirstChapter) {
      const previous = gitaSaarChaptersManifest[chapter.chapter - 2];
      navigation.replace('GitaSaarReader', {
        chapter: chapter.chapter - 1,
        initialIndex: previous.verseCount - 1,
      });
    } else if (target >= verseCount && !isLastChapter) {
      navigation.replace('GitaSaarReader', { chapter: chapter.chapter + 1 });
    } else if (target >= 0 && target < verseCount) {
      listRef.current?.scrollToIndex({
        index: target + offset,
        animated: true,
      });
      setCurrentIndex(target);
    }
  };
  const footerType = meaningToken(lang, typography);

  if (!chapter)
    return (
      <View style={[styles.root, { backgroundColor: colors.parchment }]} />
    );

  return (
    <View style={[styles.root, { backgroundColor: colors.parchment }]}>
      <SafeAreaView
        style={styles.safe}
        edges={['top', 'left', 'right', 'bottom']}
      >
        <KeyboardAvoidingView
          style={styles.safe}
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        >
          <ReaderHeader
            title={topTitle}
            onBack={() => navigation.goBack()}
            sideWidth={48}
            right={
              <ReaderPageCounter
                current={currentIndex + 1}
                total={verseCount}
                {...jump}
                onOpen={() => {
                  // As every other page move here: a reflection may hold the keyboard.
                  Keyboard.dismiss();
                  jump.onOpen();
                }}
              />
            }
          />

          <ReadingProgressBar current={currentIndex + 1} total={verseCount} />

          <View style={styles.toggleRow}>
            {/* स्वतः pinned top-left, inline — the app-wide auto-slide placement. */}
            <View style={styles.autoSlideSlot}>
              <AutoSlideButton control={autoSlide} floating={false} />
            </View>
            <LanguageToggle />
            <AddToRoutineButton
              sourceId={SOURCE_ID}
              chapter={chapter.chapter}
            />
            <View style={styles.readAloudSlot}>
              <ReadAloudButton control={readAloud} />
            </View>
          </View>

          <View
            testID="gita-saar-pager"
            style={styles.listContainer}
            onLayout={(event) => setPageHeight(event.nativeEvent.layout.height)}
          >
            <FlatList
              CellRendererComponent={autoSlide.Cell}
              ref={listRef}
              data={data}
              keyExtractor={(item) => item.id}
              renderItem={({ item, index }) => {
                if ('__type' in item && item.__type === 'transition') {
                  return (
                    <NextChapterCard
                      width={width}
                      nextTitle={contentByLang(
                        lang,
                        item.nextTitleHi,
                        item.nextTitleEn
                      )}
                      lang={lang}
                    />
                  );
                }
                if ('__type' in item && item.__type === 'prev-transition') {
                  return (
                    <PrevChapterCard
                      width={width}
                      prevTitle={contentByLang(
                        lang,
                        item.prevTitleHi,
                        item.prevTitleEn
                      )}
                      lang={lang}
                    />
                  );
                }
                const verseIdx = index - offset;
                const bookmarkId = `${SOURCE_ID}:${chapter.chapter}:${verseIdx}`;
                const isLastPage = verseIdx === verseCount - 1;
                return (
                  <GitaSaarVersePage
                    onOpenStory={() => {
                      Keyboard.dismiss();
                      autoSlide.stop();
                      readAloud.stop();
                      listRef.current?.scrollToIndex({
                        index: offset,
                        animated: true,
                      });
                      setCurrentIndex(0);
                    }}
                    chapterTitle={contentByLang(
                      lang,
                      chapter.titleHi,
                      chapter.titleEn
                    )}
                    verse={item}
                    sourceId={SOURCE_ID}
                    width={width}
                    height={pageHeight}
                    isSaved={isBookmarked(bookmarkId)}
                    initialReflection={
                      learning.reflections.find(
                        (r) =>
                          r.chapter === chapter.chapter &&
                          r.verseIndex === verseIdx
                      )?.text ?? ''
                    }
                    onReflectionFocus={() => {
                      autoSlide.stop();
                      readAloud.stop();
                    }}
                    onSaveLearning={async (text) => {
                      if (bookmarksLoading || readFailed)
                        throw new Error('Saved verses are unavailable');
                      if (text.trim())
                        await learning.save(chapter.chapter, verseIdx, text);
                      else if (
                        learning.reflections.some(
                          (r) =>
                            r.chapter === chapter.chapter &&
                            r.verseIndex === verseIdx
                        )
                      )
                        await learning.remove(chapter.chapter, verseIdx);
                      if (!isBookmarked(bookmarkId))
                        addBookmark({
                          id: bookmarkId,
                          sourceId: SOURCE_ID,
                          chapter: chapter.chapter,
                          verseIndex: verseIdx,
                          savedAt: Date.now(),
                          previewHi: item.sanskrit.slice(0, 2).join(' '),
                          previewEn: item.transliteration.slice(0, 2).join(' '),
                        });
                    }}
                    closing={
                      isLastPage
                        ? { hi: chapter.closingHi, en: chapter.closingEn }
                        : undefined
                    }
                    onOpenInGita={() =>
                      navigation.navigate('GitaReader', {
                        chapter: item.gitaChapter,
                        initialIndex: item.gitaVerse - 1,
                      })
                    }
                    onOpenGitaRef={(gitaChapter, gitaVerse) => {
                      autoSlide.stop();
                      readAloud.stop();
                      navigation.navigate('StoryCitation', {
                        screen: 'GitaReader', params: { chapter: gitaChapter, initialIndex: gitaVerse - 1 },
                      });
                    }}
                    onOpenRamayanRef={(kanda, sarga) => {
                      // The same first-verse-of-the-sarga the loaded kāṇḍa gave,
                      // from the generated table: no kāṇḍa is read to follow a link.
                      const initialIndex = valmikiSargaStartIndex(kanda, sarga);
                      if (initialIndex < 0) return;
                      autoSlide.stop();
                      readAloud.stop();
                      navigation.navigate('StoryCitation', {
                        screen: 'ValmikiRamayanReader', params: { chapter: kanda, initialIndex },
                      });
                    }}
                    onOpenBhagavatamRef={ref => {
                      const target = bhagavatamVerseTarget(ref);
                      if (!target) return;
                      autoSlide.stop();
                      readAloud.stop();
                      navigation.navigate('StoryCitation', { screen: 'BhagavatamReader', params: target });
                    }}
                    topActions={
                      <>
                        <BookmarkButton
                          isBookmarked={isBookmarked(bookmarkId)}
                          onToggle={() => {
                            if (isBookmarked(bookmarkId)) {
                              removeBookmark(bookmarkId);
                            } else {
                              addBookmark({
                                id: bookmarkId,
                                sourceId: SOURCE_ID,
                                chapter: chapter.chapter,
                                verseIndex: verseIdx,
                                savedAt: Date.now(),
                                previewHi: item.sanskrit.slice(0, 2).join(' '),
                                previewEn: item.transliteration
                                  .slice(0, 2)
                                  .join(' '),
                              });
                            }
                          }}
                        />
                        <ShareButton
                          busy={shareBusy}
                          onPress={() => {
                            const summaries = regionalMeanings(item);
                            if (isLastPage) {
                              for (const [key, language] of [
                                ['meaningGu', 'gu'], ['meaningKn', 'kn'], ['meaningMr', 'mr'], ['meaningTe', 'te'],
                              ] as const) {
                                summaries[key] ??= regionalEdition(language, 'meaning', item.meaningHi, item.meaningEn);
                                if (summaries[key]) {
                                  summaries[key] += '\n\n' + meaningByLang(language, chapter.closingHi, chapter.closingEn);
                                }
                              }
                            }
                            share(
                              {
                                ...summaries,
                                sourceId: SOURCE_ID,
                                verseIndex: verseIdx,
                                sectionNameHi: `${gitaSaarTitleHi} · ${chapter.titleHi}`,
                                sectionNameEn: `${gitaSaarTitleEn} · ${chapter.titleEn}`,
                                verseLabelHi: `श्लोक ${item.gitaChapter}.${item.gitaVerse}`,
                                verseLabelEn: `Verse ${item.gitaChapter}.${item.gitaVerse}`,
                                linesHi: [...item.sanskrit],
                                linesEn: [...item.transliteration],
                                // The card carries what the page carries: the theme line
                                // over the saar, and the theme's closing line on its last page.
                                meaningTitleHi: item.themeHi,
                                meaningTitleEn: item.themeEn,
                                meaningHi: isLastPage
                                  ? `${item.meaningHi}\n\n${chapter.closingHi}`
                                  : item.meaningHi,
                                meaningEn: isLastPage
                                  ? `${item.meaningEn}\n\n${chapter.closingEn}`
                                  : item.meaningEn,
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
              directionalLockEnabled
              nestedScrollEnabled
              pagingEnabled
              showsHorizontalScrollIndicator={false}
              initialNumToRender={1}
              windowSize={3}
              removeClippedSubviews={false}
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
            {currentIndex > 0 && (
              <JumpToStartButton onPress={goToStart} lang={lang} />
            )}
            <View style={styles.dotsOverlay}>
              <View style={styles.dots}>
                {dotStyles.map((isCurrent, i) => (
                  <View
                    key={i}
                    style={
                      isCurrent
                        ? [
                            styles.dotCurrent,
                            { backgroundColor: colors.saffronDeep },
                          ]
                        : [styles.dot, { backgroundColor: colors.dotRest }]
                    }
                  />
                ))}
              </View>
            </View>
          </View>
          <View
            style={[
              styles.lessonFooter,
              {
                borderColor: colors.divider,
                backgroundColor: colors.parchmentSoft,
              },
            ]}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Previous Gita Saar teaching"
              disabled={isFirstChapter && currentIndex === 0}
              accessibilityState={{
                disabled: isFirstChapter && currentIndex === 0,
              }}
              onPress={() => move(-1)}
              style={[
                styles.footerBack,
                isFirstChapter && currentIndex === 0 && { opacity: 0.3 },
              ]}
            >
              <AppIcon name="back" size={22} color={colors.saffronDeep} />
            </Pressable>
            <ProseParagraph
              style={{
                color: colors.inkMuted,
                fontFamily: footerType.fontFamily,
                fontSize: 13,
                lineHeight: 23,
              }}
            >{`${currentIndex + 1} / ${verseCount}`}</ProseParagraph>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Next Gita Saar teaching"
              disabled={isLastChapter && currentIndex === verseCount - 1}
              accessibilityState={{
                disabled: isLastChapter && currentIndex === verseCount - 1,
              }}
              onPress={() => move(1)}
              style={[
                styles.footerNext,
                isLastChapter &&
                  currentIndex === verseCount - 1 && { opacity: 0.3 },
              ]}
            >
              <ProseParagraph
                style={{
                  color: colors.saffronDeep,
                  fontFamily: footerType.fontFamily,
                  fontSize: 13,
                  lineHeight: 23,
                }}
              >
                {pick(lang, {
                  hi: 'अगली सीख',
                  en: 'Next teaching',
                  gu: 'આગળની શીખ',
                  kn: 'ಮುಂದಿನ ಕಲಿಕೆ',
                  mr: 'पुढील शिकवण',
                  te: 'తదుపరి బోధ',
                })}
              </ProseParagraph>
              <AppIcon name="next" size={18} color={colors.saffronDeep} />
            </Pressable>
          </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  lessonFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 5,
    borderTopWidth: StyleSheet.hairlineWidth,
    minHeight: 56,
  },
  footerBack: {
    minWidth: 44,
    minHeight: 44,
    justifyContent: 'center',
    alignItems: 'center',
  },
  footerNext: {
    minHeight: 44,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  root: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  toggleRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 18,
    paddingTop: 6,
    paddingBottom: 12,
  },
  readAloudSlot: {
    position: 'absolute',
    right: 16,
    top: 6,
    bottom: 12,
    justifyContent: 'center',
  },
  autoSlideSlot: { position: 'absolute', left: 16, top: 6, bottom: 12, justifyContent: 'center' },
  listContainer: {
    flex: 1,
  },
  list: {
    flex: 1,
  },
  dotsOverlay: {
    position: 'absolute',
    bottom: 4,
    left: 0,
    right: 0,
    alignItems: 'center',
  },
  dots: {
    flexDirection: 'row',
    gap: 6,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  dotCurrent: {
    width: 18,
    height: 6,
    borderRadius: 999,
  },
});
