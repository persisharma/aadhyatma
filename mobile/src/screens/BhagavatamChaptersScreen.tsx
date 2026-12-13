import React, { useState } from 'react';
import { FlatList, Pressable, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang, pick } from '@/utils/localize';
import { titleFontByLang } from '@/utils/langType';
import { useShare } from '@/utils/shareVerse';
import { buildListingShare } from '@/utils/listingShare';
import { getSourceBackground } from '@/data/backgrounds';
import {
  BHAGAVATAM_ID, bhagavatamSelections, bhagavatamSkandhas, bhagavatamTitleHi, bhagavatamTitleEn,
} from '@/data/bhagavatam';
import { bhagavatamTopics } from '@/data/bhagavatam/listing';
import { bhagavatamArt } from '@assets/library-thumbnails';
import { useReadCoverage } from '@/utils/readCoverageStore';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import GranthProgressScope, { useGranthProgressScope } from '@/components/GranthProgressScope';
import ReaderHeader from '@/components/ReaderHeader';
import FocusedLightStatusBar from '@/components/FocusedLightStatusBar';
import ShareButton from '@/components/ShareButton';
import LanguageToggle from '@/components/LanguageToggle';
import ListingCard, { ListingScope } from '@/components/ListingCard';
import LibraryThumbnail from '@/components/LibraryThumbnail';
import AppIcon from '@/components/AppIcon';

type Props = NativeStackScreenProps<RootStackParamList, 'BhagavatamChapters'>;
type Reading = typeof bhagavatamSelections[number];

const cantos = bhagavatamSkandhas.map((chapters, index) => ({
  canto: index + 1,
  titleHi: `स्कन्ध ${index + 1}`, titleEn: `Canto ${index + 1}`,
  detailHi: `${chapters.length} अध्याय`, detailEn: `${chapters.length} chapters`,
  heading: bhagavatamTopics[index].heading,
}));

function ChapterRow({ reading, selected, navigation }: {
  reading: Reading; selected: boolean; navigation: Props['navigation'];
}) {
  const { lang } = useGitaLanguage();
  const { getChapterProgress, isLoading } = useReadingProgress();
  const scope = useGranthProgressScope();
  const coverage = useReadCoverage().getChapterCoverage(BHAGAVATAM_ID, reading.chapter);
  const read = coverage?.read ?? 0;
  const { canto, chapter } = reading.scriptureChapter;
  const [hi, en, painting] = bhagavatamTopics[canto - 1].chapters[chapter - 1];
  const title = selected ? contentByLang(lang, reading.titleHi, reading.titleEn) : contentByLang(lang, hi, en);
  const reference = contentByLang(lang, `स्कन्ध ${canto} · अध्याय ${chapter}`, `Canto ${canto} · Chapter ${chapter}`);
  const count = contentByLang(lang, `${reading.verseCount} श्लोक`, `${reading.verseCount} verses`);
  const reset = () => scope?.askReset({
    sourceId: BHAGAVATAM_ID, chapter: reading.chapter, label: `${reference} · ${title}`, readCount: read,
  });
  return (
    <ListingCard
      testID={selected ? `bhagavatam-selection-${reading.chapter}` : `bhagavatam-chapter-${canto}-${chapter}`}
      eyebrow={selected ? reference : contentByLang(lang, `अध्याय ${chapter}`, `Chapter ${chapter}`)}
      title={title} meta={count} wrapTitle fullHeightThumbnail
      thumbnail={<LibraryThumbnail source={bhagavatamArt[painting]} />}
      progress={read ? read / reading.verseCount : undefined}
      accessibilityLabel={`${reference}. ${title}. ${count}. Tap to open.`}
      accessibilityValue={read ? { text: coverage?.complete ? 'Complete' : `${read} of ${reading.verseCount} read` } : undefined}
      onLongPress={read ? reset : undefined}
      accessibilityActions={read ? [{ name: 'longpress', label: 'Reset progress' }] : undefined}
      onAccessibilityAction={event => { if (read && event.nativeEvent.actionName === 'longpress') reset(); }}
      onPress={() => navigation.navigate('BhagavatamReader', {
        chapter: reading.chapter,
        initialIndex: getChapterProgress(BHAGAVATAM_ID, reading.chapter)?.verseIndex ?? 0,
        ...(isLoading && { openedBeforeHydration: true }),
      })}
    />
  );
}

export default function BhagavatamChaptersScreen({ navigation }: Props) {
  const { colors, spacing, radii, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const { share, busy } = useShare();
  const [canto, setCanto] = useState(1);
  const [view, setView] = useState<'chapters' | 'cantos' | 'selections'>('chapters');
  const current = cantos[canto - 1];
  const choosing = view === 'cantos';
  const selected = view === 'selections';
  const buttonText = { ...typography.catalogBody, color: colors.saffronDeep, fontFamily: titleFontByLang(lang) };
  const listStyle = { paddingHorizontal: spacing.readingGutter, gap: spacing.md, paddingBottom: 40 };
  const fullText = pick(lang, {
    hi: 'सम्पूर्ण संस्कृत पाठ', en: 'Complete Sanskrit text', gu: 'સંપૂર્ણ સંસ્કૃત પાઠ',
    kn: 'ಸಂಪೂರ್ಣ ಸಂಸ್ಕೃತ ಪಾಠ', mr: 'संपूर्ण संस्कृत पाठ', te: 'సంపూర్ణ సంస్కృత పాఠం',
  });
  const shareIndex = () => share(buildListingShare({
    sourceId: BHAGAVATAM_ID, titleHi: bhagavatamTitleHi, titleEn: bhagavatamTitleEn,
    background: getSourceBackground(BHAGAVATAM_ID), items: cantos,
  }), lang);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.parchment }} edges={['top', 'left', 'right', 'bottom']}>
      <FocusedLightStatusBar />
      <ReaderHeader variant="index" title={contentByLang(lang, bhagavatamTitleHi, bhagavatamTitleEn)}
        onBack={() => navigation.goBack()} sideWidth={60}
        right={<ShareButton busy={busy} accessibilityLabel="Share chapter listing" accessibilityHint="Share the list of twelve cantos" onPress={() => void shareIndex()} />} />
      <LanguageToggle />
      <View style={{ flexDirection: 'row', gap: spacing.sm, marginHorizontal: spacing.readingGutter, marginVertical: spacing.sm }}>
        <Pressable testID="bhagavatam-canto-picker" accessibilityRole="button" accessibilityState={{ expanded: choosing }}
          onPress={() => setView(choosing ? 'chapters' : 'cantos')}
          style={{ flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.xs,
            minHeight: 44, backgroundColor: colors.parchmentSoft, borderRadius: radii.md, paddingHorizontal: spacing.sm }}>
          <Text style={[buttonText, { flexShrink: 1, textAlign: 'center' }]}>
            {contentByLang(lang, current.titleHi, current.titleEn)}
          </Text>
          <View style={{ transform: [{ rotate: choosing ? '-90deg' : '90deg' }] }}>
            <AppIcon name="next" size={16} color={colors.saffronDeep} />
          </View>
        </Pressable>
        <Pressable testID="bhagavatam-selections" accessibilityRole="button" accessibilityState={{ selected }}
          onPress={() => setView(selected ? 'chapters' : 'selections')}
          style={{ flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 44 }}>
          <Text style={[buttonText, { textAlign: 'center' }]}>
            {selected ? contentByLang(lang, 'सभी अध्याय', 'All chapters') : contentByLang(lang, 'चयनित पाठ', 'Selected readings')}
          </Text>
        </Pressable>
      </View>
      <GranthProgressScope sourceId={BHAGAVATAM_ID}>
        {choosing ? (
          <FlatList data={cantos} key="cantos" keyExtractor={item => String(item.canto)}
            contentContainerStyle={listStyle} ListHeaderComponent={<ListingScope>{fullText}</ListingScope>}
            renderItem={({ item }) => (
              <ListingCard testID={`bhagavatam-canto-${item.canto}`} wrapTitle fullHeightThumbnail
                eyebrow={contentByLang(lang, item.titleHi, item.titleEn)}
                title={contentByLang(lang, item.heading[0], item.heading[1])}
                meta={contentByLang(lang, item.detailHi, item.detailEn)}
                thumbnail={<LibraryThumbnail source={bhagavatamArt[item.heading[2]]} />}
                onPress={() => { setCanto(item.canto); setView('chapters'); }} />
            )} />
        ) : (
          <FlatList key={selected ? 'selections' : canto} data={selected ? bhagavatamSelections : bhagavatamSkandhas[canto - 1]}
            keyExtractor={item => String(item.chapter)} contentContainerStyle={listStyle}
            ListHeaderComponent={<ListingScope>{selected
              ? contentByLang(lang, 'भावार्थ सहित चयनित पाठ', 'Selected readings with meanings')
              : `${fullText} · ${contentByLang(lang, current.detailHi, current.detailEn)}`}</ListingScope>}
            renderItem={({ item }) => <ChapterRow reading={item} selected={selected} navigation={navigation} />} />
        )}
      </GranthProgressScope>
    </SafeAreaView>
  );
}
