import { bookmarksReadError } from '@/utils/persistWithRetry';
import AppIcon from '@/components/AppIcon';
import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { SafeAreaView } from 'react-native-safe-area-context';
import { NavigationContainerRefContext, useNavigation } from '@react-navigation/native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage, type Lang } from '@/data/gita/language';
import { backLabel } from '@/utils/a11yLabels';
import { fontFamilies } from '@/theme/typography';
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
import { buildBookmarkTarget, chapterFromBookmark } from '@/navigation/entryRoutes';
import { openSavedVerseOnHome } from '@/navigation/savedVerseOpen';
import { formatLocation } from '@/utils/formatLocation';
import type { SavedVersesStackParamList } from '@/navigation/types';

// One component serves both mountings (Home and More stacks, RULEBOOK §6.0.1).
type Props = NativeStackScreenProps<SavedVersesStackParamList, 'Wishlist'>;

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
  if (bm.sourceId === 'bhagavat-saptah') {
    return contentByLang(lang, `दिन ${bm.chapter} · प्रसंग ${bm.verseIndex + 1}`, `Day ${bm.chapter} · Story ${bm.verseIndex + 1}`);
  }
  if (bm.sourceId === 'vishnu-sahasranama') {
    const label = formatVishnuLocation(chapterFromBookmark(bm), bm.verseIndex);
    return contentByLang(lang, label.hi, label.en);
  }
  const parts = bm.id.split(':');
  if (bm.sourceId === BHAGAVATAM_ID) {
    const reference = getBhagavatamVerseReference(bm.chapter ?? Number(parts[1]), bm.verseIndex);
    if (reference) return contentByLang(lang, `श्लोक ${reference}`, `Shloka ${reference}`);
    return contentByLang(lang, 'चयनित पाठ', 'Selected reading');
  }
  if (bm.sourceId === 'bhagavad-gita' || bm.sourceId === 'shiva-strotam') {
    const ref = `${parts[1]}.${Number(parts[2]) + 1}`;
    return contentByLang(lang, `श्लोक ${ref}`, `Shloka ${ref}`);
  }
  // Chaptered sources name the chapter too — the same label the resume sheet
  // shows — instead of a bare "श्लोक N" that is ambiguous across chapters.
  const chapter = chapterFromBookmark(bm);
  const target = buildBookmarkTarget(bm);
  if (chapter != null && target && 'chapter' in target.params) {
    const label = formatLocation({
      sourceId: canonicalSourceId(bm.sourceId), chapter, verseIndex: bm.verseIndex, updatedAt: 0,
    });
    return contentByLang(lang, label.hi, label.en);
  }
  const n = bm.verseIndex + 1;
  return contentByLang(lang, `श्लोक ${n}`, `Verse ${n}`);
}

export default function WishlistScreen({ navigation }: Props) {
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
  const container = React.useContext(NavigationContainerRefContext);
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
  const visibleBookmarks = activeSource === null ? bookmarks
    : bookmarks.filter((bm) => canonicalSourceId(bm.sourceId) === activeSource);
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
    // Mounted on the stack that owns the reader (the Library door): push in
    // place, so Back returns to this list.
    if ((navigation.getState?.()?.routeNames as readonly string[] | undefined)?.includes(target.screen)) {
      (navigation.navigate as (name: string, params: object) => void)(target.screen, target.params);
      return;
    }
    // Opened from Settings: the reader lives on the Home stack. Put the list
    // under it there, so Back from the verse lands on Saved verses and not on
    // Home. The source filter is remembered across the two mountings.
    if (openSavedVerseOnHome(container, target)) return;
    rootNav.navigate('HomeTab', target);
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
            onPress={() => navigation.goBack()}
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
              {pick(lang, { hi: 'संग्रह', en: 'Saved verses', gu: 'સંગ્રહ', kn: 'ಸಂಗ್ರಹ', mr: 'संग्रह', te: 'సంగ్రహం' })}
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
              {lang === 'en' ? 'संग्रह' : 'Saved verses'}
            </Text>
          </View>
        </View>

        <ScrollView
          contentContainerStyle={[styles.scroll, { paddingHorizontal: spacing.xxl }]}
          showsVerticalScrollIndicator={false}
        >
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
              <Text style={{ fontFamily: typography.readerTitle.fontFamily, fontSize: 24, color: colors.inkMuted, opacity: 0.4 }}>॥</Text>
              <Text testID="saved-empty-title" style={{ fontFamily: lang === 'en' ? fontFamilies.latinItalic : (scriptSerif ?? typography.meaning.fontFamily), fontSize: 15, lineHeight: 24, color: colors.inkMuted, textAlign: 'center', marginTop: 12 }}>
                {pick(lang, { hi: 'अभी तक कोई श्लोक सहेजा नहीं', en: 'No verses saved yet', gu: 'હજી સુધી કોઈ શ્લોક સાચવ્યો નથી', kn: 'ಇನ್ನೂ ಯಾವುದೇ ಶ್ಲೋಕ ಉಳಿಸಿಲ್ಲ', mr: 'अजून एकही श्लोक जतन केलेला नाही', te: 'ఇంకా ఏ శ్లోకమూ సేవ్ చేయలేదు' })}
              </Text>
              <Text testID="saved-empty-hint" style={{ fontFamily: lang === 'en' ? fontFamilies.latinItalic : (scriptSerif ?? typography.meaning.fontFamily), fontSize: 13, lineHeight: 21, color: colors.inkMuted, textAlign: 'center', marginTop: 8 }}>
                {pick(lang, { hi: 'पढ़ते समय ♡ दबाकर श्लोक सहेजें', en: 'Tap the ♡ icon while reading to save verses', gu: 'વાંચતી વખતે ♡ દબાવીને શ્લોક સાચવો', kn: 'ಓದುವಾಗ ♡ ಒತ್ತಿ ಶ್ಲೋಕ ಉಳಿಸಿ', mr: 'वाचताना ♡ दाबून श्लोक जतन करा', te: 'చదువుతున్నప్పుడు ♡ నొక్కి శ్లోకాన్ని సేవ్ చేయండి' })}
              </Text>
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
                      {contentByLang(lang, bm.previewHi, readableRomanization([bm.previewEn])[0])}
                    </Text>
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
                hi: 'संग्रह से हटायें?',
                en: 'Remove from saved verses?',
                gu: 'સંગ્રહમાંથી દૂર કરવું?',
                kn: 'ಸಂಗ್ರಹದಿಂದ ತೆಗೆದುಹಾಕಬೇಕೆ?',
                mr: 'संग्रहातून काढायचे?',
                te: 'సంగ్రహం నుండి తొలగించాలా?',
              })}
            </Text>
            <Text style={[styles.confirmBody, { color: colors.inkSoft, fontFamily: lang === 'en' ? typography.cardLatin.fontFamily : (scriptSerif ?? typography.meaning.fontFamily) }]}>
              {pick(lang, {
                hi: 'यह श्लोक संग्रह से हटा दिया जायेगा।',
                en: 'This verse will be removed from your saved verses.',
                gu: 'આ શ્લોક તમારા સંગ્રહમાંથી દૂર કરવામાં આવશે.',
                kn: 'ಈ ಶ್ಲೋಕವನ್ನು ನಿಮ್ಮ ಸಂಗ್ರಹದಿಂದ ತೆಗೆದುಹಾಕಲಾಗುತ್ತದೆ.',
                mr: 'हा श्लोक तुमच्या संग्रहातून काढला जाईल.',
                te: 'ఈ శ్లోకం మీ సంగ్రహం నుండి తొలగించబడుతుంది.',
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
