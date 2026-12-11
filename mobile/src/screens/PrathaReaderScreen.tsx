import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useNavigation } from '@react-navigation/native';
import type { NativeStackNavigationProp, NativeStackScreenProps } from '@react-navigation/native-stack';
import AppIcon from '@/components/AppIcon';
import AutoSlideButton from '@/components/AutoSlideButton';
import BackgroundLayer from '@/components/BackgroundLayer';
import KathaSectionPage from '@/components/KathaSectionPage';
import LanguageToggle from '@/components/LanguageToggle';
import ReaderControlRow from '@/components/ReaderControlRow';
import ReaderHeader from '@/components/ReaderHeader';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import ReadAloudButton from '@/components/readAloud/ReadAloudButton';
import ShareButton from '@/components/ShareButton';
import { readingParchment } from '@/data/backgroundAsset';
import { useGitaLanguage } from '@/data/gita/language';
import { getPratha, hasPratha } from '@/data/pratha';
import { prathaPages, type PrathaPage } from '@/data/pratha/presentation';
import type { HomeStackParamList, PrathaStackParamList, TabParamList } from '@/navigation/types';
import { navigateToHomeStackTarget } from '@/navigation/entryRoutes';
import { useReaderPlayback } from './_useAutoSlide';
import { useReaderJump } from './_useReaderJump';
import { useTheme } from '@/theme/ThemeContext';
import { contentByLang } from '@/utils/localize';
import { meaningToken } from '@/utils/langType';
import { useShare } from '@/utils/shareVerse';
import { prathaShareable } from '@/utils/shareContent';

type Props = NativeStackScreenProps<PrathaStackParamList, 'PrathaReader'>;

/**
 * One customs question as a paged katha: practice → each story → meaning →
 * optional closer look → onward reading. The shell is the vrat katha reader's
 * (shared header, counter, progress, control row, `KathaSectionPage`); only the
 * registry's public projection (`prathaPages`) reaches the screen, speech and share.
 */
export default function PrathaReaderScreen({ route, navigation }: Props) {
  const rootNav = useNavigation<NativeStackNavigationProp<HomeStackParamList & TabParamList>>();
  const { colors, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const { width } = useWindowDimensions();
  const { share, busy } = useShare();
  const entry = hasPratha() ? getPratha(route.params.prathaId) : null;
  const pages = useMemo(() => entry ? prathaPages(entry) : [], [entry]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const listRef = useRef<FlatList<PrathaPage>>(null);
  const { readAloud, autoSlide } = useReaderPlayback({
    sourceId: `pratha-${route.params.prathaId}`, data: pages, offset: 0,
    verseCount: pages.length, currentIndex, listRef,
  });
  const jump = useReaderJump({ listRef, setCurrentIndex, readAloud, autoSlide });
  const meaning = meaningToken(lang, typography);
  useEffect(() => { setCurrentIndex(0); listRef.current?.scrollToOffset({ offset: 0, animated: false }); }, [route.params.prathaId]);
  // A width change (rotation, split view) realigns to the page already being read.
  const indexRef = useRef(currentIndex);
  indexRef.current = currentIndex;
  useEffect(() => { listRef.current?.scrollToOffset({ offset: width * indexRef.current, animated: false }); }, [width]);
  const link = (id: string, hi: string, en: string, onPress: () => void) => {
    const label = contentByLang(lang, hi, en);
    return <Pressable key={id} testID={`pratha-link-${id}`} accessibilityRole="button" accessibilityLabel={label}
      onPress={onPress} style={({ pressed }) => [styles.link, { borderColor: colors.divider }, pressed && { opacity: 0.7 }]}>
      <Text style={{ ...meaning, color: colors.saffronDeep, flex: 1, minWidth: 0 }}>{label}</Text>
      <AppIcon name="next" size={18} color={colors.saffronDeep} />
    </Pressable>;
  };
  const handoffs = entry ? <View>
    {entry.kathas.map((s, i) => s.ref ? link(`ref-${i}`, s.ref.kind === 'gita' ? 'गीता में पढ़ें' : 'रामायण में पढ़ें', s.ref.kind === 'gita' ? 'Read in the Gita' : 'Read in the Ramayana', () => {
      const ref = s.ref!;
      if (ref.kind === 'gita') navigateToHomeStackTarget(rootNav, { screen: 'GitaReader', params: { chapter: ref.chapter, initialIndex: ref.verseIndex } });
      else navigateToHomeStackTarget(rootNav, { screen: 'ValmikiRamayanReader', params: { chapter: ref.chapter, initialIndex: ref.verseIndex } });
    }) : null)}
    {entry.anchors.kathaIds?.map((id) => link(`katha-${id}`, 'पूरी व्रत कथा', 'Full vrat katha', () =>
      navigateToHomeStackTarget(rootNav, { screen: 'VratKathaReader', params: { kathaId: id } })))}
    {entry.anchors.vidhiIds?.map((id) => link(`vidhi-${id}`, 'पूजा विधि', 'Puja guide', () =>
      navigateToHomeStackTarget(rootNav, { screen: 'VidhiDetail', params: { vidhiId: id } })))}
    {entry.anchors.theerthIds?.map((id) => link(`theerth-${id}`, 'तीर्थ परिचय', 'Temple introduction', () =>
      navigateToHomeStackTarget(rootNav, { screen: 'TheerthDetail', params: { templeId: id } })))}
    {entry.anchors.prathaIds?.filter((id) => getPratha(id)).map((id) => {
      const related = getPratha(id)!;
      return link(`related-${id}`, related.questionHi, related.questionEn, () => navigation.push('PrathaReader', { prathaId: id }));
    })}
    {link('hub', 'और प्रश्न', 'More questions', () => navigation.navigate('Pratha'))}
  </View> : null;

  return <View style={[styles.root, { backgroundColor: colors.parchment }]} testID="pratha-reader">
    <BackgroundLayer source={readingParchment} />
    {/* The tab bar below owns the bottom inset, as in the other readers. */}
    <SafeAreaView style={styles.root} edges={['top', 'left', 'right']}>
      <ReaderHeader title={contentByLang(lang, 'ऐसा क्यों?', 'Why do we do this?')} onBack={() => navigation.goBack()}
        sideWidth={96} right={entry ? <View style={styles.headerActions}>
          <ReaderPageCounter testID="pratha-counter" current={currentIndex + 1} total={pages.length}
            titles={pages.map((page) => contentByLang(lang, page.titleHi, page.titleEn))} {...jump} />
          <ShareButton onPress={() => void share(prathaShareable(entry, currentIndex), lang)} busy={busy}
            accessibilityLabel={contentByLang(lang, 'यह परिचय साझा करें', 'Share this explanation')} accessibilityHint={contentByLang(lang, 'इस पृष्ठ के साझा विकल्प खोलें', 'Opens share options for this page')} />
        </View> : null} />
      {entry ? <>
        <ReadingProgressBar current={currentIndex + 1} total={pages.length} />
        <ReaderControlRow leading={<AutoSlideButton control={autoSlide} floating={false} />}
          trailing={<ReadAloudButton control={readAloud} />}>
          <LanguageToggle />
        </ReaderControlRow>
        {/* The page follows settled paging, not every scroll frame. */}
        <FlatList ref={listRef} data={pages} CellRendererComponent={autoSlide.Cell} horizontal pagingEnabled style={styles.root}
          extraData={lang} keyExtractor={(page) => page.id} showsHorizontalScrollIndicator={false}
          initialNumToRender={1} windowSize={3} maxToRenderPerBatch={2}
          getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
          onScrollToIndexFailed={() => undefined}
          onMomentumScrollEnd={(event) => setCurrentIndex(Math.max(0, Math.min(pages.length - 1, Math.round(event.nativeEvent.contentOffset.x / width))))}
          renderItem={({ item, index }) => <View style={{ width, flex: 1 }} testID={`pratha-page-${item.id}`}>
            <KathaSectionPage section={item} width={width} index={index} total={pages.length}
              pillHi="परिचय" pillEn="Introduction"
              footer={item.id === 'links' ? handoffs : undefined} />
          </View>} />
        <View style={styles.dotsRail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
          <View style={styles.dots}>
            {pages.map((page, i) => <View key={page.id} style={i === currentIndex
              ? [styles.dotCurrent, { backgroundColor: colors.saffronDeep }] : [styles.dot, { backgroundColor: colors.dotRest }]} />)}
          </View>
        </View>
      </> : <View style={styles.empty} testID="pratha-unavailable">
        <Text style={{ ...meaning, color: colors.ink }}>{contentByLang(lang, 'यह परिचय अभी उपलब्ध नहीं है।', 'This introduction is not available yet.')}</Text>
        {hasPratha() ? link('hub', 'और प्रश्न', 'More questions', () => navigation.navigate('Pratha')) : null}
      </View>}
    </SafeAreaView>
  </View>;
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  headerActions: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  // Page markers stay outside the scrolling text, as in the katha reader.
  dotsRail: { paddingVertical: 8, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center', maxWidth: '80%' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotCurrent: { width: 18, height: 6, borderRadius: 999 },
  link: { minHeight: 48, flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, borderTopWidth: StyleSheet.hairlineWidth },
  empty: { padding: 24 },
});
