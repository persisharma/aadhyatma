import {useIsCitationVisit} from '@/contexts/ReadingProgressContext';
import {places,nextUnread,rememberPage} from '@/components/study/localStore';
import {Action,Label,Sheet,useCopy} from '@/components/study/Panel';
import React, { useCallback, useMemo, useRef, useState } from 'react';
import {
  FlatList,
  NativeScrollEvent,
  NativeSyntheticEvent,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import * as Haptics from 'expo-haptics';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import LanguageToggle from '@/components/LanguageToggle';
import ReadingProgressBar from '@/components/ReadingProgressBar';
import KathaSectionPage from '@/components/KathaSectionPage';
import { getKathaContent } from '@/panchang/kathaContent';
import type { KathaContentSection } from '@/panchang/types';
import type { HomeStackParamList } from '@/navigation/types';
import { kathaTitle } from '@/panchang/kathaLanguage';
import { contentByLang } from '@/utils/localize';
import { scriptBodyFont } from '@/utils/langType';
import ReaderHeader from '@/components/ReaderHeader';
import ReaderPageCounter from '@/components/ReaderPageCounter';
import ReadAloudButton from '@/components/readAloud/ReadAloudButton';
import AutoSlideButton from '@/components/AutoSlideButton';
import { useReaderPlayback } from '@/screens/_useAutoSlide';
import { useReaderJump } from '@/screens/_useReaderJump';
import ShareButton from '@/components/ShareButton';
import { useShare } from '@/utils/shareVerse';
import { localizedKathaShareable } from '@/panchang/kathaShare';
import BackgroundLayer from '@/components/BackgroundLayer';
import { readingParchment } from '@/data/backgroundAsset';
import { getKathaBackground } from '@/data/kathaBackgrounds';

type Props = NativeStackScreenProps<HomeStackParamList, 'VratKathaReader'>;

export default function VratKathaReaderScreen({ navigation, route }: Props) {
  const { colors, typography } = useTheme();
  const citation=useIsCitationVisit();
  const { lang } = useGitaLanguage();
  const { width } = useWindowDimensions();

  const katha = getKathaContent(route.params.kathaId);
  const background = getKathaBackground(route.params.kathaId);
  const sections = useMemo(() => katha?.sections ?? [], [katha]);
  // The playback adapter uses bodyHi for Indic languages. Give it the authored
  // paragraphs when available so the voice follows the words on the page.
  const spokenSections = useMemo(() => {
    if (katha?.languageAvailability !== 'four-language' || (lang !== 'gu' && lang !== 'kn')) return sections;
    return sections.map(s => ({ ...s, bodyHi: (lang === 'gu' ? s.bodyGu : s.bodyKn) ?? s.bodyHi }));
  }, [katha, lang, sections]);
  const t=useCopy();
  const key='katha:'+route.params.kathaId;
  const {value}=places.useData();
  const saved=value?.[key];
  const at=sections.findIndex(s=>s.id===saved?.page);
  const unread=nextUnread(sections,saved);
  const [active,setActive]=useState('');
  // Dismissing the prompt does not mean restarting the reading.
  const [dismissed,setDismissed]=useState('');
  const total = sections.length;
  const [currentIndex, setCurrentIndex] = useState(0);
  const listRef = useRef<FlatList<KathaContentSection>>(null);
  const { share, busy: shareBusy } = useShare();

  // Prose reader: each section's `bodyHi`/`bodyEn` paragraphs are the spoken text
  // (the adapter's prose branch), one page per section, no offset. Namespaced so a
  // katha id can never collide with a verse text's sourceId in the controller.
  const { readAloud, autoSlide } = useReaderPlayback({
    sourceId: `katha-${route.params.kathaId}`,
    data: spokenSections,
    offset: 0,
    verseCount: total,
    currentIndex,
    listRef,
  });
  const jump = useReaderJump({ listRef, setCurrentIndex, readAloud, autoSlide });

  const getItemLayout = useCallback(
    (_: unknown, index: number) => ({ length: width, offset: width * index, index }),
    [width]
  );

  const handleScroll = useCallback(
    (e: NativeSyntheticEvent<NativeScrollEvent>) => {
      const idx = Math.round(e.nativeEvent.contentOffset.x / width);
      setCurrentIndex((prev) => {
        if (prev !== idx && idx >= 0 && idx < total) {
          Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light).catch(() => undefined);
          return idx;
        }
        return prev;
      });
    },
    [width, total]
  );

  const choose=(i:number)=>{
    jump.onOpen();jump.onJump(i+1);setActive(key);
  };
  React.useEffect(()=>{
    if(citation||!value||!sections[currentIndex])return;
    if(active!==key){
      if(at>0&&currentIndex===0)return;
      setActive(key);
    }
    void rememberPage(key,sections[currentIndex].id);
  },[active,at,currentIndex,key,sections,value,citation]);
  const title = katha
    ? kathaTitle(lang, katha)
    : contentByLang(lang, 'कथा', 'Katha');

  return (
    <View style={[styles.root, { backgroundColor: colors.parchment }]}>
      <BackgroundLayer source={readingParchment} />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <ReaderHeader
          title={title}
          onBack={() => navigation.goBack()}
          right={
            katha && total > 0 ? (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <ReaderPageCounter
                  current={currentIndex + 1}
                  total={total}
                  titles={sections.map((s) => kathaTitle(lang, s))}
                  {...jump}
                />
                <ShareButton
                  onPress={() => void share(localizedKathaShareable(katha, currentIndex), lang)}
                  busy={shareBusy}
                  accessibilityLabel="Share katha"
                  accessibilityHint="Opens share options for this part or the whole katha"
                />
              </View>
            ) : null
          }
          sideWidth={96}
        />

        {!katha ? (
          <View style={styles.empty}>
            <Text style={{ color: colors.inkMuted, fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), fontSize: 14 }}>
              {contentByLang(lang, 'यह कथा अभी उपलब्ध नहीं है।', 'This katha is not available yet.')}
            </Text>
          </View>
        ) : (
          <>
            <ReadingProgressBar current={currentIndex + 1} total={total} />
            <View style={styles.toggleRow}>
              {/* Inline, not floating: the prose fills the pager to its bottom edge. */}
              <View style={styles.autoSlideSlot}>
                <AutoSlideButton control={autoSlide} floating={false} />
              </View>
              <LanguageToggle />
              {/* Pinned right so the toggle stays centred (design.md §56.2). */}
              <View style={styles.readAloudSlot}>
                <ReadAloudButton control={readAloud} />
              </View>
            </View>
            <View style={styles.listContainer}>
              <FlatList
                CellRendererComponent={autoSlide.Cell}
                ref={listRef}
                data={sections}
                keyExtractor={(s) => s.id}
                renderItem={({ item, index }) => (
                  <KathaSectionPage section={item} index={index} total={total} width={width} background={background} />
                )}
                extraData={lang}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                initialNumToRender={1}
                windowSize={3}
                maxToRenderPerBatch={2}
                onScroll={handleScroll}
                scrollEventThrottle={16}
                getItemLayout={getItemLayout}
                onScrollToIndexFailed={() => undefined}
                style={styles.list}
              />
              {total > 1 && (
                <View style={styles.dotsRail} accessibilityElementsHidden importantForAccessibility="no-hide-descendants">
                  <View style={styles.dots}>
                    {sections.map((s, i) => (
                      <View
                        key={s.id}
                        style={
                          i === currentIndex
                            ? [styles.dotCurrent, { backgroundColor: colors.saffronDeep }]
                            : [styles.dot, { backgroundColor: colors.dotRest }]
                        }
                      />
                    ))}
                  </View>
                </View>
              )}
            </View>
          </>
        )}
       {!citation&&active!==key&&dismissed!==key&&at>0&&<Sheet title={title} close={()=>setDismissed(key)}>
          <Label heading>{kathaTitle(lang,sections[at])}</Label>
          <Action primary onPress={()=>choose(at)}>{t('resume')+' · '+(at+1)+' / '+total}</Action>
          {unread&&<Action onPress={()=>choose(sections.indexOf(unread as KathaContentSection))}>{t('unread')}</Action>}
          <Action onPress={()=>choose(0)}>{t('restart')}</Action>
        </Sheet>}
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1 },
  safe: { flex: 1 },
  toggleRow: { flexDirection: 'row', justifyContent: 'center', paddingTop: 6, paddingBottom: 6, alignItems: 'center' },
  readAloudSlot: { position: 'absolute', right: 16, top: 6, bottom: 6, justifyContent: 'center' },
  autoSlideSlot: { position: 'absolute', left: 16, top: 6, bottom: 6, justifyContent: 'center' },
  listContainer: { flex: 1 },
  list: { flex: 1 },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24 },
  // Keep page markers outside the scrolling text, including at Large size.
  dotsRail: { paddingVertical: 8, alignItems: 'center' },
  dots: { flexDirection: 'row', gap: 6, flexWrap: 'wrap', justifyContent: 'center', maxWidth: '80%' },
  dot: { width: 6, height: 6, borderRadius: 3 },
  dotCurrent: { width: 18, height: 6, borderRadius: 999 },
});
