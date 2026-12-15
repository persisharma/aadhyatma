import {Action,Choices,Label,Sheet,useCopy} from '@/components/study/Panel';
import {notes,StudyNote,NewCollection} from '@/components/study/StudyNote';
import {useReadingProgress} from '@/contexts/ReadingProgressContext';
import { bookmarksReadError } from '@/utils/persistWithRetry';
import AppIcon from '@/components/AppIcon';
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { backLabel } from '@/utils/a11yLabels';
import { fontFamilies } from '@/theme/typography';
import { KATHA_VACHAN, kathaChapters } from '@/data/katha-vachan';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { contentByLang, pick } from '@/utils/localize';
import { readableRomanization } from '@/utils/readableRomanization';
import { useBookmarks, type BookmarkRef } from '@/contexts/BookmarksContext';
import { library } from '@/data/texts';
import { BHAGAVATAM_ID, getBhagavatamVerseReference } from '@/data/bhagavatam';
import { aartiCollection, aartiIndexById } from '@/data/aarti';
import { findJapamMantra } from '@/data/japam';
import { canonicalSourceId } from '@/data/sourceIdMigration';
import { titleFontByLang } from '@/utils/langType';
import { formatVishnuLocation } from '@/data/vishnu-sahasranama';
import { buildBookmarkTarget, chapterFromBookmark, navigateToHomeStackTarget } from '@/navigation/entryRoutes';
import type { HomeStackParamList, MoreStackParamList, TabParamList } from '@/navigation/types';
import { browseLibraryCopy, emptySavedHint, emptySavedTitle } from '@/data/wishlistCopy';
import MoreIcon from '@/components/MoreIcon';

type Props = NativeStackScreenProps<MoreStackParamList, 'Wishlist'> |
  NativeStackScreenProps<HomeStackParamList, 'Wishlist'>;

// Session-only UI preference. Home's settings entry can recreate the More
// screen after a reader visit; retain its filter without changing saved data.
let rememberedSource: string | null = null;

function getSourceLabel(bm: BookmarkRef, lang: Lang): string {
  const sourceId = canonicalSourceId(bm.sourceId);

  if (sourceId === 'bhagavat-saptah') return contentByLang(lang, 'भागवत कथा सप्ताह', 'Bhagavat Katha Saptah');

  // Library entries (chalisas, granths, stotrams)
  const entry = library.find((e) => e.id === sourceId);
  if (entry) return contentByLang(lang, entry.nameHi, entry.nameEn);

  // Aartis (canonical id is the library id; fallback by index)
  const aartiIndex = aartiIndexById[sourceId as keyof typeof aartiIndexById];
  if (aartiIndex != null) {
    const aarti = aartiCollection[aartiIndex];
    if (aarti) return contentByLang(lang, aarti.titleHi, aarti.titleEn);
  }

  // Japam mantras (rarely bookmarked, but cover the case)
  const mantra = findJapamMantra(sourceId);
  if (mantra) return contentByLang(lang, mantra.nameHi, mantra.nameEn);

  return sourceId;
}

function getVerseLabel(bm: BookmarkRef, lang: Lang): string {
  if (bm.sourceId === KATHA_VACHAN && bm.chapter != null) {
    const chapter = kathaChapters[bm.chapter - 1];
    if (chapter) {
      const number = chapter.firstStory + bm.verseIndex;
      return contentByLang(lang, `कथा ${number}`, `Katha ${number}`);
    }
  }
  if (bm.sourceId === 'bhagavat-saptah' && bm.chapter != null) {
    return dynamicLabel(lang, `दिन ${bm.chapter} · प्रसंग ${bm.verseIndex + 1}`, `Day ${bm.chapter} · Story ${bm.verseIndex + 1}`,
      'storyDay', bm.chapter, bm.verseIndex + 1);
  }
  if (bm.sourceId === 'vishnu-sahasranama') {
    const label = formatVishnuLocation(chapterFromBookmark(bm), bm.verseIndex);
    return contentByLang(lang, label.hi, label.en);
  }
  const parts = bm.id.split(':');
  if (bm.sourceId === BHAGAVATAM_ID) {
    const reference = getBhagavatamVerseReference(bm.chapter ?? Number(parts[1]), bm.verseIndex);
    if (reference) return dynamicLabel(lang, `श्लोक ${reference}`, `Shloka ${reference}`, 'verse', reference);
    return contentByLang(lang, 'चयनित पाठ', 'Selected reading');
  }
  if (bm.sourceId === 'bhagavad-gita' || bm.sourceId === 'shiva-strotam') {
    const ref = `${parts[1]}.${Number(parts[2]) + 1}`;
    return dynamicLabel(lang, `श्लोक ${ref}`, `Shloka ${ref}`, 'verse', ref);
  }
  const n = bm.verseIndex + 1;
  return dynamicLabel(lang, `श्लोक ${n}`, `Verse ${n}`, 'verse', n);
}

export default function WishlistScreen({ navigation, route }: Props) {
  const { colors, typography, spacing, radii } = useTheme();
  const { lang } = useGitaLanguage();
  // null for hi/en → callers fall back to the original font (byte-identical); the
  // bundled Noto serif for gu/kn so transliterated text renders in-script.
  const scriptSerif = lang === 'gu' ? fontFamilies.gujarati : lang === 'kn' ? fontFamilies.kannada : lang === 'te' ? fontFamilies.telugu : null;
  const scriptSerifBold =
    lang === 'gu' ? fontFamilies.gujaratiBold : lang === 'kn' ? fontFamilies.kannadaBold : lang === 'te' ? fontFamilies.teluguBold : null;
  const removeLabel = pick(lang, { hi: 'हटायें', en: 'Remove', gu: 'દૂર કરો', kn: 'ತೆಗೆದುಹಾಕಿ', mr: 'काढून टाका', te: 'తొలగించండి' });
  const cancelLabel = pick(lang, { hi: 'रद्द करें', en: 'Cancel', gu: 'રદ કરો', kn: 'ರದ್ದುಮಾಡಿ', mr: 'रद्द करा', te: 'రద్దు చేయండి' });
  const { bookmarks, isLoading, readFailed, retry, removeBookmark } = useBookmarks();
  const { width } = useWindowDimensions();
  const rootNav = useNavigation<any>();
  const returnTab = route.params?.returnTab;
  const goBack = useCallback(() => {
    const tabs = returnTab ? navigation.getParent<BottomTabNavigationProp<TabParamList>>() : undefined;
    navigation.goBack();
    if (returnTab && tabs) tabs.navigate(returnTab);
  }, [navigation, returnTab]);
  useFocusEffect(useCallback(() => {
    if (!returnTab) return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      goBack();
      return true;
    });
    return () => back.remove();
  }, [goBack, returnTab]));
  const [pendingRemoveId, setPendingRemoveId] = useState<string | null>(null);
  const [selectedSource, setSelectedSource] = useState<string | null>(rememberedSource);
  // Group by identity, never translated labels. Map insertion order follows the
  // existing newest-save-first list, and filtering never sorts/mutates it.
  const sources = useMemo(() => {
    const groups = new Map<string, { bookmark: BookmarkRef; count: number }>();
    for (const bm of bookmarks) {
      const id = canonicalSourceId(bm.sourceId);
      const group = groups.get(id);
      if (group) group.count += 1;
      else groups.set(id, { bookmark: bm, count: 1 });
    }
    return groups;
  }, [bookmarks]);
  const activeSource = sources.size > 1 && selectedSource !== null && sources.has(selectedSource)
    ? selectedSource : null;
  useEffect(() => {
    if (isLoading || readFailed) return;
    // A removed final source or now-redundant filter returns to All. Derive the
    // effective value above too, so no render flashes a misleading empty state.
    if (selectedSource !== activeSource) setSelectedSource(activeSource);
    rememberedSource = activeSource;
  }, [selectedSource, activeSource, isLoading, readFailed]);
  const t=useCopy();
  const {value:entries,failed}=notes.useData();
  const [editing,edit]=useState<BookmarkRef>();
  const [creating,setCreating]=useState(false);
  const [mode,setMode]=useState(0);
  const [group,setGroup]=useState('');
  const {progress}=useReadingProgress();
  const filtered = activeSource === null ? bookmarks
    : bookmarks.filter((bm) => canonicalSourceId(bm.sourceId) === activeSource);
  const collection=(bm:BookmarkRef)=>entries?.[bm.id]?.collection||'';
  const counts=new Map<string,number>();
  for (const bm of filtered) {
    const name=collection(bm);
    counts.set(name,(counts.get(name)??0)+1);
  }
  const groups=[...counts.keys()];
  const activeGroup=groups.includes(group)?group:groups[0];
  const opened=(bm:BookmarkRef)=>{
    const last=progress[bm.chapter===undefined?bm.sourceId:bm.sourceId+'::'+bm.chapter];
    return Math.max(last?.verseIndex===bm.verseIndex?last.updatedAt:0,entries?.[bm.id]?.opened??0);
  };
  const visibleBookmarks=mode===1?filtered.filter(b=>collection(b)===activeGroup):mode===2?filtered.filter(opened).sort((a,b)=>opened(b)-opened(a)):filtered;
  const allLabel = pick(lang, { hi: 'सभी', en: 'All', gu: 'બધા', kn: 'ಎಲ್ಲಾ', mr: 'सर्व', te: 'అన్నీ' });
  const filters = [
    { id: null, label: allLabel, count: bookmarks.length },
    ...Array.from(sources, ([id, group]) => ({
      id, label: getSourceLabel(group.bookmark, lang), count: group.count,
    })),
  ];

  const handlePress = (bm: BookmarkRef) => {
    const target = buildBookmarkTarget(bm);
    if (!target) return;
    void notes.change(bm.id,old=>({...old,opened:Date.now()})).catch(()=>{});
    navigateToHomeStackTarget(rootNav, target);
  };

  const confirmRemove = () => {
    if (pendingRemoveId) {
      removeBookmark(pendingRemoveId);
      setPendingRemoveId(null);
    }
  };

  return (
    <View style={styles.root}>
      <LinearGradient
        colors={[colors.parchmentHighlight, colors.parchmentGradientEnd]}
        style={StyleSheet.absoluteFill}
      />
      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right']}>
        <View style={[styles.topBar, { paddingHorizontal: spacing.xxl }]}>
          <Pressable
            onPress={goBack}
            accessibilityRole="button"
            accessibilityLabel={backLabel(lang)}
            hitSlop={16}
            style={({ pressed }) => [
              styles.backBtn,
              { backgroundColor: colors.parchmentSoft, borderColor: colors.divider },
              pressed && { opacity: 0.7 },
            ]}
          >
            <Text style={{ color: colors.inkSoft, fontSize: 18 }}>‹</Text>
          </Pressable>
          <View>
            <Text
              style={{
                fontFamily: titleFontByLang(lang),
                fontSize: 16,
                fontStyle: lang === 'en' ? 'italic' : 'normal',
                color: colors.ink,
              }}
            >
              {t('saved')}
            </Text>
            <Text
              style={{
                fontFamily:
                  lang === 'en' ? typography.meaning.fontFamily : fontFamilies.latinItalic,
                fontStyle: lang === 'en' ? 'normal' : 'italic',
                fontSize: 11,
                color: colors.inkMuted,
              }}
            >
              {lang === 'en' ? 'संग्रह' : 'Saved Verses'}
            </Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: spacing.xxl }]}
          showsVerticalScrollIndicator={false}
        >
          {!!bookmarks.length&&<View style={{gap:spacing.sm,marginBottom:spacing.sm}}>
            <Choices items={[allLabel,t('collections'),t('recent')]} selected={mode} choose={setMode}/>
            {mode===1&&<>
              <Choices items={groups.map(g=>(g||t('unfiled'))+' · '+counts.get(g))} selected={groups.indexOf(activeGroup)} choose={i=>setGroup(groups[i])}/>
              <Action testID="new-collection" disabled={!entries} onPress={()=>setCreating(true)}>{'+ '+t('newCollection')}</Action>
            </>}
            {mode===2&&!visibleBookmarks.length&&<Label muted>{t('noneRecent')}</Label>}
            {failed&&<Label>{t('failed')}</Label>}
          </View>}
          {!isLoading && sources.size > 1 && (
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={styles.filterRail}
              contentContainerStyle={styles.filters}
            >
              {filters.map((filter) => {
                const selected = activeSource === filter.id;
                return (
                  <Pressable
                    key={filter.id ?? 'all'}
                    testID={`saved-source-${filter.id ?? 'all'}`}
                    onPress={() => setSelectedSource(filter.id)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    accessibilityLabel={`${filter.label}, ${filter.count}`}
                    style={({ pressed }) => [
                      styles.filterChip,
                      {
                        maxWidth: Math.max(44, width - spacing.xxl * 2),
                        borderRadius: radii.pill,
                        borderColor: selected ? colors.saffronDeep : colors.divider,
                        backgroundColor: selected ? colors.saffronDeep : colors.parchmentSoft,
                      },
                      pressed && { opacity: 0.7 },
                    ]}
                  >
                    <Text style={{ fontFamily: titleFontByLang(lang), fontSize: 14, color: selected ? colors.onPrimary : colors.inkSoft }}>
                      {filter.label} ({filter.count})
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          )}
          {isLoading ? (
            <View style={styles.empty}>
              <ActivityIndicator color={colors.saffron} />
            </View>
          ) : readFailed ? (
            <View style={styles.empty}>
              <Text accessibilityRole="alert" style={{ fontFamily: titleFontByLang(lang), fontSize: typography.meaning.fontSize, color: colors.ink, textAlign: 'center' }}>
                {pick(lang, bookmarksReadError)}
              </Text>
              <Pressable accessibilityRole="button" testID="saved-retry" onPress={retry}
                style={[styles.filterChip, { marginTop: spacing.md, borderRadius: radii.pill, backgroundColor: colors.saffronDeep }]}>
                <Text style={{ fontFamily: titleFontByLang(lang), color: colors.onPrimary, fontSize: typography.meaning.fontSize }}>
                  {pick(lang, { en: 'Retry', hi: 'फिर से कोशिश करें', gu: 'ફરી પ્રયાસ કરો', kn: 'ಮತ್ತೆ ಪ್ರಯತ್ನಿಸಿ', mr: 'पुन्हा प्रयत्न करा', te: 'మళ్లీ ప్రయత్నించండి' })}
                </Text>
              </Pressable>
            </View>
          ) : bookmarks.length === 0 ? (
            <View style={styles.empty}>
              <MoreIcon name="saved" />
              <Text accessibilityRole="header" style={{ fontFamily: titleFontByLang(lang), color: colors.ink, textAlign: 'center', marginTop: spacing.sm, ...typography.listingTitle }}>
                {pick(lang, emptySavedTitle)}
              </Text>
              <Text style={{ ...typography.meaning, fontFamily: scriptSerif ?? typography.meaning.fontFamily, color: colors.inkSoft, textAlign: 'center', marginTop: spacing.xs }}>
                {pick(lang, emptySavedHint)}
              </Text>
              <Pressable
                accessibilityRole="button"
                testID="wishlist-browse-library"
                onPress={() => navigateToHomeStackTarget(rootNav, { screen: 'ReadingLibrary' })}
                style={({ pressed }) => [styles.browseLibrary, {
                  backgroundColor: colors.saffronDeep,
                  borderRadius: radii.md,
                  marginTop: spacing.lg,
                }, pressed && { opacity: 0.8 }]}
              >
                <Text style={{ fontFamily: titleFontByLang(lang), color: colors.onPrimary, textAlign: 'center' }}>{pick(lang, browseLibraryCopy)}</Text>
              </Pressable>
            </View>
          ) : (
            visibleBookmarks.map((bm) => (
              <View
                key={bm.id}
                style={[styles.bmCard, { backgroundColor: colors.parchmentSoft, borderColor: colors.divider }]}
              >
                <Pressable
                  testID={`saved-verse-${bm.id}`}
                  onPress={() => handlePress(bm)}
                  accessibilityRole="button"
                  accessibilityLabel={`${getSourceLabel(bm, lang)}, ${getVerseLabel(bm, lang)}`}
                  style={({ pressed }) => [
                    styles.bmOpen,
                    pressed && { opacity: 0.85 },
                  ]}
                >
                  <View style={styles.bmContent}>
                    <Text
                      style={{ fontFamily: scriptSerif ?? typography.verse.fontFamily, fontSize: 14, color: colors.ink, lineHeight: 22 }}
                      numberOfLines={2}
                    >
                      {contentByLang(lang, bm.previewHi, bm.sourceId === KATHA_VACHAN ? bm.previewHi : readableRomanization([bm.previewEn])[0])}
                    </Text>
                    {!!collection(bm)&&<Text numberOfLines={1} style={{color:colors.saffronDeep}}>{collection(bm)}</Text>}
                    <View style={styles.bmMeta}>
                      <View style={[styles.bmPillWrap, { backgroundColor: 'rgba(184, 98, 27, 0.14)' }]}>
                        <Text style={[styles.bmPillText, { color: colors.saffronDeep }]}>
                          {getVerseLabel(bm, lang)}
                        </Text>
                      </View>
                      <Text style={{ fontFamily: fontFamilies.latinItalic, fontSize: 12, color: colors.inkMuted }}>
                        {getSourceLabel(bm, lang)}
                      </Text>
                    </View>
                  </View>
                </Pressable>
                <Pressable
                  accessibilityRole="button" testID={`edit-note-${bm.id}`} accessibilityLabel={t('private')+' · '+getVerseLabel(bm,lang)}
                  onPress={()=>edit(bm)} style={{minWidth:44,minHeight:48,alignItems:'center',justifyContent:'center'}}>
                  <AppIcon name="edit" size={20} color={colors.saffronDeep}/>
                  {!!entries?.[bm.id]?.text&&<Text style={{fontSize:10,color:colors.saffronDeep,textAlign:'center',maxWidth:76}}>{t('private')}</Text>}
                </Pressable>
                <Pressable
                  testID={`remove-saved-${bm.id}`}
                  onPress={() => setPendingRemoveId(bm.id)}
                  accessibilityRole="button"
                  accessibilityLabel={`${removeLabel}: ${getSourceLabel(bm, lang)}, ${getVerseLabel(bm, lang)}`}
                  hitSlop={12}
                  style={({ pressed }) => [styles.removeBtn, pressed && { opacity: 0.6 }]}
                >
                  <AppIcon name="heart" size={21} color={colors.saffron} weight="fill" />
                </Pressable>
                <AppIcon name="next" size={18} color={colors.saffron} />
              </View>
            ))
          )}
        </ScrollView>
      </SafeAreaView>

      {creating&&<NewCollection items={filtered} close={()=>setCreating(false)} created={name=>{setGroup(name);setCreating(false)}}/>}
      {editing&&<Sheet fullScreen title={t('private')} close={()=>edit(undefined)}><StudyNote reference={getSourceLabel(editing,lang)+' · '+getVerseLabel(editing,lang)} bookmark={editing} close={()=>edit(undefined)} open={handlePress}/></Sheet>}
      <Modal
        visible={pendingRemoveId !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setPendingRemoveId(null)}
      >
        <Pressable
          style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}
          onPress={() => setPendingRemoveId(null)}
        >
          <Pressable
            onPress={(e) => e.stopPropagation()}
            style={[
              styles.confirmCard,
              { backgroundColor: colors.parchment, borderColor: colors.cardActiveBorder, borderRadius: radii.lg },
            ]}
          >
            <Text style={[styles.confirmTitle, { color: colors.ink, fontFamily: scriptSerifBold ?? typography.readerTitle.fontFamily }]}>
              {pick(lang, {
                hi: 'विशलिस्ट से हटायें?',
                en: 'Remove from wishlist?',
                gu: 'વિશલિસ્ટમાંથી દૂર કરવું?',
                kn: 'ವಿಶ್‌ಲಿಸ್ಟ್‌ನಿಂದ ತೆಗೆದುಹಾಕಬೇಕೆ?',
                mr: 'विशलिस्टमधून काढायचे?',
                te: 'విష్‌లిస్ట్ నుండి తొలగించాలా?',
              })}
            </Text>
            <Text style={[styles.confirmBody, { color: colors.inkSoft, fontFamily: lang === 'en' ? typography.cardLatin.fontFamily : (scriptSerif ?? typography.meaning.fontFamily) }]}>
              {pick(lang, {
                hi: 'यह श्लोक विशलिस्ट से हटा दिया जायेगा।',
                en: 'This verse will be removed from your wishlist.',
                gu: 'આ શ્લોક તમારી વિશલિસ્ટમાંથી દૂર કરવામાં આવશે.',
                kn: 'ಈ ಶ್ಲೋಕವನ್ನು ನಿಮ್ಮ ವಿಶ್‌ಲಿಸ್ಟ್‌ನಿಂದ ತೆಗೆದುಹಾಕಲಾಗುತ್ತದೆ.',
                mr: 'हा श्लोक तुमच्या विशलिस्टमधून काढला जाईल.',
                te: 'ఈ శ్లోకం మీ విష్‌లిస్ట్ నుండి తొలగించబడుతుంది.',
              })}
            </Text>
            <Pressable
              onPress={confirmRemove}
              accessibilityRole="button"
              accessibilityLabel={removeLabel}
              style={({ pressed }) => [
                styles.confirmPrimary,
                { backgroundColor: colors.saffron, borderRadius: radii.md },
                pressed && { opacity: 0.85 },
              ]}
            >
              <Text style={[styles.confirmPrimaryText, { color: colors.onPrimary ?? '#fff', fontFamily: scriptSerifBold ?? typography.readerTitle.fontFamily }]}>
                {removeLabel}
              </Text>
            </Pressable>
            <Pressable
              onPress={() => setPendingRemoveId(null)}
              accessibilityRole="button"
              accessibilityLabel={cancelLabel}
              style={({ pressed }) => [styles.confirmCancel, pressed && { opacity: 0.6 }]}
              hitSlop={8}
            >
              <Text style={[styles.confirmCancelText, { color: colors.inkMuted, fontFamily: lang === 'en' ? typography.cardLatin.fontFamily : (scriptSerif ?? typography.meaning.fontFamily) }]}>
                {cancelLabel}
              </Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  browseLibrary: { minHeight: 44, justifyContent: 'center', paddingHorizontal: 16, paddingVertical: 8 },
  filterRail: { flexGrow: 0 },
  filters: { flexDirection: 'row', alignItems: 'center', gap: 8, paddingBottom: 4 },
  filterChip: { minHeight: 44, minWidth: 44, borderWidth: 1, paddingHorizontal: 14, paddingVertical: 8, justifyContent: 'center' },
  root: { flex: 1 },
  safe: { flex: 1 },
  topBar: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  backBtn: { width: 44, height: 44, borderRadius: 22, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  scroll: { paddingTop: 8, paddingBottom: 40, gap: 10 },
  empty: { alignItems: 'center', justifyContent: 'center', paddingTop: 80 },
  bmCard: { borderRadius: 14, borderWidth: 1, padding: 14, flexDirection: 'row', alignItems: 'center', gap: 10 },
  bmContent: { flex: 1, minWidth: 0 },
  bmOpen: { flex: 1, minWidth: 0, minHeight: 44, justifyContent: 'center' },
  bmMeta: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginTop: 6 },
  bmPillWrap: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: 999 },
  bmPillText: { fontSize: 10, fontFamily: fontFamilies.latinSemiBold },
  removeBtn: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24 },
  confirmCard: { width: '100%', maxWidth: 360, borderWidth: 1, paddingVertical: 22, paddingHorizontal: 22 },
  confirmTitle: { fontSize: 18, textAlign: 'center' },
  confirmBody: { marginTop: 10, fontSize: 13, fontStyle: 'italic', textAlign: 'center' },
  confirmPrimary: { marginTop: 18, paddingVertical: 13, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  confirmPrimaryText: { fontSize: 15 },
  confirmCancel: { marginTop: 10, paddingVertical: 12, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  confirmCancelText: { fontSize: 13, fontStyle: 'italic', opacity: 0.85 },
});
