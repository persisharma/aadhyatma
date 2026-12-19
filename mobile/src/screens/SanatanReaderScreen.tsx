import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Alert, FlatList, Pressable, Text, View, useWindowDimensions } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { getSanatanTopic, getSanatanPageTitles, getSanatanReadingPages, sanatanNarration, validSanatanPage, type SanatanTopic } from '@/data/sanatan-parichay';
import { useSanatanLearning } from '@/data/sanatan-parichay/store';
import { ReaderFocus } from '@/navigation/ReaderFocus';
import ReadingSizePickerSheet from '@/components/ReadingSizePickerSheet';
import PageNote from '@/components/sanatan/PageNote';
import ReaderHeader from '@/components/ReaderHeader';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import LanguageToggle from '@/components/LanguageToggle';
import ReaderControlRow from '@/components/ReaderControlRow';
import ProseReadingCard from '@/components/ProseReadingCard';
import AutoSlideScrollView from '@/components/AutoSlideScrollView';
import AutoSlideButton from '@/components/AutoSlideButton';
import ReadAloudButton from '@/components/readAloud/ReadAloudButton';
import { useReaderPlayback } from '@/screens/_useAutoSlide';
import { useShare, type ShareableProse } from '@/utils/shareVerse';
import BackgroundLayer from '@/components/BackgroundLayer';
import { readingParchment } from '@/data/backgroundAsset';
import BookmarkButton from '@/components/BookmarkButton';
import ShareButton from '@/components/ShareButton';
import PagerNavBar from '@/components/PagerNavBar';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import ZoomableArtwork from '@/components/ZoomableArtwork';
import { sanatanArtwork } from '@/data/sanatan-parichay/artwork';
import { Action, Copy, PagePill, Painting, useSanatanText } from '@/components/sanatan/Primitives';
import {LessonAnswer,LessonTerms,LessonTakeaway,LessonRelated,ReadingBlocks} from '@/components/sanatan/LessonPanels';
import {openSanatanRelated} from '@/navigation/sanatanRelated';
import ExploreDiagram from '@/components/sanatan/ExploreDiagram';
import SwastikaGuide from '@/components/sanatan/SwastikaGuide';
import type { KathaContentSection } from '@/panchang/types';

type Props = NativeStackScreenProps<HomeStackParamList, 'SanatanReader'>;
export default function SanatanReaderScreen(props: Props) {
  const topic = getSanatanTopic(props.route.params.topicId);
  const learning = useSanatanLearning();
  const t = useSanatanText();
  const { colors } = useTheme();
  if (!topic || (!learning.ready && props.route.params.initialPage === undefined)) {
    return <SafeAreaView style={{ flex: 1, backgroundColor: colors.parchment }}>
      <ReaderHeader title={t(['सनातन परिचय','Sanatan Parichay'])} onBack={() => props.navigation.goBack()} />
      <View style={{ padding: 22 }}><Copy>{t(topic ? ['प्रगति लोड हो रही है…','Loading progress…'] : ['यह परिचय उपलब्ध नहीं है।','This introduction is unavailable.'])}</Copy>
        {learning.error && <Action label={t(['फिर प्रयास करें','Try again'])} onPress={() => void learning.hydrate().catch(() => undefined)} />}</View>
    </SafeAreaView>;
  }
  const requested = props.route.params.initialPage ?? (learning.resume?.id === topic.id ? learning.resume.page : 0);
  return <Lesson key={topic.id} {...props} topic={topic} initialPage={validSanatanPage(topic.id, requested) ? requested : 0} />;
}

function Lesson({ navigation, topic, initialPage }: Props & { topic: SanatanTopic; initialPage: number }) {
  const t = useSanatanText();
  const { lang } = useGitaLanguage();
  const { colors, spacing } = useTheme();
  const { width, fontScale } = useWindowDimensions();
  const compact = width < 380 || fontScale > 1.1;
  const learning = useSanatanLearning();
  const [page, setPage] = useState(initialPage);
  const [focus, setFocus] = useState(false);
  const [showSize, setShowSize] = useState(false);
  const immersive = React.useContext(ReaderFocus);
  useEffect(() => {
    if (!focus) return;
    immersive(true);
    const remove = navigation.addListener?.('blur', () => setFocus(false));
    return () => { remove?.(); immersive(false); };
  }, [focus, immersive, navigation]);
  const pageRef = useRef(initialPage);
  const listRef = useRef<FlatList<KathaContentSection>>(null);
  const { share, busy } = useShare();
  const titles = getSanatanPageTitles(topic);
  const readingPages = useMemo(() => getSanatanReadingPages(topic), [topic]);
  const data = useMemo(() => {
    // Only assemble the current reading language until the share sheet opens.
    const regional = lang === 'hi' || lang === 'en' ? null : {
      key: ({ gu: 'bodyGu', kn: 'bodyKn', mr: 'bodyMr', te: 'bodyTe' } as const)[lang],
      pages: sanatanNarration(topic, lang),
    };
    return readingPages.map(([hi, en], index) => {
      const item: KathaContentSection = {
        id: `sanatan-${topic.id}-${index}`, titleHi: titles[index][0], titleEn: titles[index][1],
        bodyHi: [hi], bodyEn: [en],
      };
      if (regional) item[regional.key] = [regional.pages[index]];
      return item;
    });
  }, [lang, readingPages, titles, topic]);
  const { readAloud, autoSlide } = useReaderPlayback({ sourceId: `sanatan-${topic.id}`, data,
    offset: 0, verseCount: data.length, currentIndex: page, listRef });
  const failed = () => Alert.alert(t(['प्रगति सहेजी नहीं गई','Progress was not saved']), t(['फिर प्रयास करें।','Please try again.']));
  // Opening a lesson records a resume position, never a completed page.
  useEffect(() => { void learning.resumeAt(topic.id, initialPage).catch(failed); }, [topic.id]);
  useEffect(() => { listRef.current?.scrollToOffset({ offset: width * pageRef.current, animated: false }); }, [width]);
  const changed = (next: number) => {
    if (next < 0 || next >= data.length || next === pageRef.current) return;
    const previous = pageRef.current;
    pageRef.current = next;
    setPage(next);
    // Mark only the page left by a forward turn; backwards navigation is not completion.
    const persist = next > previous ? learning.readPage(topic.id, previous, false, next) : learning.resumeAt(topic.id, next);
    void persist.catch(failed);
  };
  const go = (next: number) => {
    changed(next);
    listRef.current?.scrollToIndex({ index: next, animated: true });
  };
  // Finishing is explicit: it records the last page and clears the resume position.
  const finishing = useRef(false);
  const finish = () => {
    if (finishing.current || pageRef.current !== data.length - 1) return;
    finishing.current = true;
    readAloud.stop(); autoSlide.stop();
    void learning.readPage(topic.id, pageRef.current, true).then(() => {
      if (navigation.isFocused?.() !== false) navigation.goBack();
    }).catch(() => { finishing.current = false; failed(); });
  };
  const pause = () => { readAloud.stop(); autoSlide.stop(); };
  const passage = t(topic.pages[page]).trim().split(/\n/)[0];
  const firstSentence = passage.match(/^.*?[।.!?](?:\s|$)/)?.[0].trim() || passage;
  const sizeButton = <Pressable testID="sanatan-size" accessibilityRole="button" accessibilityLabel={t(['पढ़ने का आकार','Reading size'])}
            style={{ minWidth: 48, minHeight: 48, justifyContent: 'center', alignItems: 'center' }}
            onPress={() => { pause(); setShowSize(true); }}>
            <Text style={{ color: colors.saffronDeep, fontSize: 18, fontWeight: '600' }}>Aa</Text>
          </Pressable>;
  const toggleFocus = () => { pause(); setFocus(active => !active); };
  const saved = learning.saved.includes(topic.id);
  const openRelated=(link:import('@/data/sanatan-parichay/experience').RelatedLesson)=>{
    readAloud.stop();autoSlide.stop();
    if(link.target.kind==='lesson'&&link.target.id===topic.id){go(link.target.page??0);return;}
    openSanatanRelated(navigation,link);
  };
  const shareLesson = () => {
    // The recipient language can change inside the shared prose chooser.
    const [gu, kn, mr, te] = (['gu', 'kn', 'mr', 'te'] as const).map(language => sanatanNarration(topic, language));
    const blocks = readingPages.map(([hi, en], i) => ({
      kind: 'para' as const, hi, en, gu: gu[i], kn: kn[i], mr: mr[i], te: te[i],
    }));
    const scope = (whole: boolean) => ({ id: whole ? 'whole' : `page-${page}`, labelHi: whole ? 'पूरा परिचय' : 'यह पृष्ठ', labelEn: whole ? 'Whole introduction' : 'This page',
      headerHi: topic.title[0], headerEn: topic.title[1], titleHi: topic.question[0], titleEn: topic.question[1],
      blocks: whole ? blocks : [blocks[page]],
    });
    const content: ShareableProse = { kind: 'prose', sourceId: `sanatan-${topic.id}`, background: null,
      sectionNameHi: 'सनातन परिचय', sectionNameEn: 'Sanatan Parichay', tagNameHi: topic.name[0], tagNameEn: topic.name[1],
      sheetTitle: {
        hi: 'परिचय साझा करें', en: 'Share this introduction', gu: 'પરિચય શેર કરો',
        kn: 'ಪರಿಚಯವನ್ನು ಹಂಚಿಕೊಳ್ಳಿ', mr: 'परिचय शेअर करा', te: 'పరిచయాన్ని పంచుకోండి',
      },
      scopes: [scope(false), scope(true)] };
    void share(content, lang);
  };
  return <View style={{ flex: 1, backgroundColor: colors.parchment }}>
    <BackgroundLayer source={readingParchment} />
    <SafeAreaView style={{ flex: 1 }} edges={focus ? ['top', 'left', 'right', 'bottom'] : ['top', 'left', 'right']}>
      {showSize && <ReadingSizePickerSheet visible onClose={() => setShowSize(false)}
        passage={firstSentence} />}
      <ReaderHeader title={t(topic.title)} onBack={() => navigation.goBack()} sideWidth={60}
        right={<View style={{ flexDirection: 'row', alignItems: 'center' }}>
          {!focus && !compact && sizeButton}
          <ReaderPageCounter testID="sanatan-page-counter" current={page + 1} total={data.length} titles={titles.map(title => t(title))}
          onOpen={() => { readAloud.stop(); autoSlide.stop(); }} onJump={next => go(next - 1)} /></View>} />
      <ReadingProgressBar current={page + 1} total={data.length} />
      {/* The shared reader control row: स्वतः pinned top-left, language toggle centred,
          सुनें pinned right — the app-wide auto-slide placement (design.md §56.2/§85/§87). */}
      {!focus && <ReaderControlRow leading={<AutoSlideButton control={autoSlide} floating={false} />}
        trailing={<ReadAloudButton control={readAloud} />}>
        <LanguageToggle />
      </ReaderControlRow>}
      {focus && <Action testID="sanatan-exit-focus" label={t(['सामान्य दृश्य','Exit focus'])}
        style={{ alignSelf: 'flex-start', marginLeft: spacing.readingGutter, padding: 6 }} onPress={toggleFocus} />}
      <FlatList ref={listRef} data={data} keyExtractor={item => item.id} horizontal pagingEnabled style={{ flex: 1 }}
        initialScrollIndex={initialPage} extraData={lang} CellRendererComponent={autoSlide.Cell}
        showsHorizontalScrollIndicator={false} getItemLayout={(_, index) => ({ length: width, offset: width * index, index })}
        onMomentumScrollEnd={event => changed(Math.round(event.nativeEvent.contentOffset.x / width))}
        onScrollToIndexFailed={() => listRef.current?.scrollToOffset({ offset: width * pageRef.current, animated: false })}
        renderItem={({ index }) => <View style={{ width, flex: 1 }}
          accessibilityElementsHidden={index !== page}
          importantForAccessibility={index === page ? 'auto' : 'no-hide-descendants'}>
          <AutoSlideScrollView contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, paddingTop: 4, paddingBottom: 28, gap: 16 }}>
            <ProseReadingCard heading={<>
              {!focus && <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
                <Pressable accessibilityRole="button" testID={index === page ? 'sanatan-focus' : undefined}
                  onPress={toggleFocus} style={{ minHeight: 48, justifyContent: 'center', flexShrink: 1 }}>
                  <PagePill>{t(['एकाग्र होकर पढ़ें', 'Focus mode'])}</PagePill>
                </Pressable>
                {/* The shared round buttons; -7 sets the 34pt circle, not the 48pt target, on the gutter. */}
                <View style={{ flexDirection: 'row', flexShrink: 0, marginRight: -7 }}>
                  {compact && index === page && sizeButton}
                  <BookmarkButton isBookmarked={saved} onToggle={() => void learning.toggleSaved(topic.id).catch(failed)}
                    accessibilityLabel={t(saved ? ['सहेजा हुआ हटाएँ','Remove saved lesson'] : ['बाद के लिए सहेजें','Save for later'])} />
                  <ShareButton busy={busy} accessibilityLabel={t(['साझा करें','Share'])} accessibilityHint={t(['इस पृष्ठ को साझा करने के विकल्प खोलता है','Opens share options for this page'])} onPress={shareLesson} />
                </View>
              </View>}
              <Copy heading>{t(titles[index])}</Copy>
            </>}>
              {index === 0 && <ZoomableArtwork testID={`sanatan-painting-${topic.id}`} source={sanatanArtwork[topic.id]} aspectRatio={1.5}
                title={t(topic.title)} caption={t(topic.question)} onOpen={autoSlide.stop}><Painting id={topic.id} /></ZoomableArtwork>}
              {index === 0 && <LessonAnswer id={topic.id} question={topic.question}/>}
              {index === 1 && <ExploreDiagram topic={topic} onOpenPicture={autoSlide.stop}/>}
              {topic.kind === 'swastika' && index === 2 && <SwastikaGuide mode="drawing" active={index === page} onInteract={pause} onFinish={finish} />}
              {index !== 1 && <ReadingBlocks body={topic.pages[index]}/>}
              {index===0&&<LessonTerms id={topic.id}/>}
              {index===data.length-1&&<LessonTakeaway id={topic.id}/>}
            </ProseReadingCard>
            {index === page && <PageNote key={topic.id + ':' + index} topicId={topic.id} page={index} onEdit={pause} />}
            {index===data.length-1&&<LessonRelated id={topic.id} onOpen={openRelated}/>}
          </AutoSlideScrollView>
        </View>} />
      <PagerNavBar page={page} total={data.length} nextTestID="sanatan-next"
        onPrevious={() => go(page - 1)} onNext={() => page < data.length - 1 ? go(page + 1) : finish()}
        previousLabel={t(['पिछला पृष्ठ','Previous page'])} nextLabel={t(['अगला पृष्ठ','Next page'])}
        finishLabel={t(['परिचय पूरा हुआ','Finish introduction'])}
        pageLabel={`${t(['पृष्ठ','Page'])} ${page + 1} / ${data.length}`} />
    </SafeAreaView>
  </View>;
}
