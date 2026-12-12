import React, { useState } from 'react';
import {
  FlatList,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { gitaChaptersManifest, gitaTitleEn, gitaTitleHi, type GitaChapterSummary } from '@/data/gita';
import { BHAGAVATAM_ID, bhagavatamSelections, bhagavatamSkandhas, bhagavatamTitleHi, bhagavatamTitleEn } from '@/data/bhagavatam';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang, pick } from '@/utils/localize';
import { cardFontByLang } from '@/utils/langType';
import { getSourceBackground } from '@/data/backgrounds';
import ReaderHeader from '@/components/ReaderHeader';
import ShareButton from '@/components/ShareButton';
import { useShare } from '@/utils/shareVerse';
import { buildListingShare } from '@/utils/listingShare';
import BackgroundLayer from '@/components/BackgroundLayer';
import FocusedLightStatusBar from '@/components/FocusedLightStatusBar';
import LanguageToggle from '@/components/LanguageToggle';
import ListCard, { CardSingleTitle } from '@/components/ListCard';
import GitaChapterCard from '@/components/GitaChapterCard';
import GranthProgressScope from '@/components/GranthProgressScope';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import type { GitaReaderParams, RootStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'GitaChapters'>;

export default function GitaChaptersIndexScreen({ navigation }: Props) {
  return <GitaStyleChapters onBack={() => navigation.goBack()} onOpenChapter={params => navigation.navigate('GitaReader', params)} />;
}

export function GitaStyleChapters({ isBhagavatam = false, beforeChapters, onBack, onOpenChapter }: {
  isBhagavatam?: boolean;
  beforeChapters?: React.ReactNode;
  onBack: () => void;
  onOpenChapter: (params: GitaReaderParams) => void;
}) {
  const { colors, spacing, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const { share, busy: shareBusy } = useShare();
  const { getChapterProgress, isLoading } = useReadingProgress();

  const sourceId = isBhagavatam ? BHAGAVATAM_ID : 'bhagavad-gita';
  const [expandedSkandha, setExpandedSkandha] = useState<number>();
  const skandhaRows = isBhagavatam ? bhagavatamSkandhas.map((chapters, index) => ({
    canto: index + 1,
    titleHi: `स्कन्ध ${index + 1}`,
    titleEn: `Canto ${index + 1}`,
    detailHi: `${chapters.length} अध्याय`,
    detailEn: `${chapters.length} chapters`,
    chapters,
  })) : [];
  const titleHi = isBhagavatam ? bhagavatamTitleHi : gitaTitleHi;
  const titleEn = isBhagavatam ? bhagavatamTitleEn : gitaTitleEn;
  const title = contentByLang(lang, titleHi, titleEn);
  const background = getSourceBackground(sourceId);
  const listingShare = buildListingShare({
    sourceId,
    titleHi,
    titleEn,
    background,
    items: isBhagavatam ? skandhaRows : gitaChaptersManifest.map((chapter) => ({
      titleHi: chapter.titleHi, titleEn: chapter.titleEn,
      detailHi: `${chapter.verseCount} श्लोक`,
      detailEn: `${chapter.verseCount} verses`,
    })),
  });

  const chapterRow = (chapter: GitaChapterSummary) => (
    <GitaChapterCard key={chapter.chapter} chapter={chapter} showChapterTag={!isBhagavatam || chapter.chapter <= bhagavatamSelections.length} onPress={() => {
      const resumeIndex = getChapterProgress(sourceId, chapter.chapter)?.verseIndex ?? 0;
      onOpenChapter({ chapter: chapter.chapter, initialIndex: resumeIndex, ...(isLoading && { openedBeforeHydration: true }) });
    }} />
  );
  const listPadding = { paddingHorizontal: spacing.screenGutter, gap: spacing.md };
  const sectionLabel = [typography.catalogBody, { textAlign: 'center' as const, color: colors.inkMuted, fontFamily: cardFontByLang(lang) }];
  const editionRows = skandhaRows.flatMap(skandha => [
    skandha, ...(expandedSkandha === skandha.canto ? skandha.chapters : []),
  ]);

  return (
    <View style={[styles.root, { backgroundColor: colors.parchment }]}>
      <FocusedLightStatusBar />
      <BackgroundLayer source={background} />

      <SafeAreaView style={styles.safe} edges={['top', 'left', 'right', 'bottom']}>
        <ReaderHeader
          title={title}
          onBack={onBack}
          sideWidth={60}
          right={<ShareButton busy={shareBusy} accessibilityLabel="Share chapter listing" accessibilityHint="Share the complete chapter list as post, Story, or Reel cards" onPress={() => void share(listingShare, lang)} />}
          variant="index"
        />

        <View style={styles.toggleRow}>
          <LanguageToggle />
        </View>

        <GranthProgressScope sourceId={sourceId}>
          {isBhagavatam ? (
            <FlatList
              style={styles.scroll}
              contentContainerStyle={[styles.scrollContent, listPadding]}
              showsVerticalScrollIndicator={false}
              data={editionRows}
              keyExtractor={item => 'canto' in item ? `canto-${item.canto}` : `chapter-${item.chapter}`}
              ListHeaderComponent={<View style={{ gap: spacing.md }}>
                {beforeChapters}
                <Text accessibilityRole="header" style={sectionLabel}>{pick(lang, {
                  hi: 'सम्पूर्ण संस्कृत पाठ', en: 'Complete Sanskrit text', gu: 'સંપૂર્ણ સંસ્કૃત પાઠ',
                  kn: 'ಸಂಪೂರ್ಣ ಸಂಸ್ಕೃತ ಪಾಠ', mr: 'संपूर्ण संस्कृत पाठ', te: 'సంపూర్ణ సంస్కృత పాఠం',
                })}</Text>
              </View>}
              renderItem={({ item }) => 'canto' in item ? (
                <ListCard
                  testID={`bhagavatam-canto-${item.canto}`}
                  style={{ marginBottom: 0 }}
                  accessibilityState={{ expanded: expandedSkandha === item.canto }}
                  onPress={() => setExpandedSkandha(value => value === item.canto ? undefined : item.canto)}
                >
                  <CardSingleTitle titleHi={item.titleHi} titleEn={item.titleEn}
                    meta={contentByLang(lang, item.detailHi, item.detailEn)} />
                </ListCard>
              ) : chapterRow(item)}
              ListFooterComponent={<View style={{ gap: spacing.md }}>
                <Text accessibilityRole="header" style={sectionLabel}>
                  {contentByLang(lang, 'भावार्थ सहित चयनित पाठ', 'Selected readings with meanings')}
                </Text>
                {bhagavatamSelections.map(chapterRow)}
              </View>}
            />
          ) : (
            <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, listPadding]}
              showsVerticalScrollIndicator={false}>
              {gitaChaptersManifest.map(chapterRow)}
            </ScrollView>
          )}
        </GranthProgressScope>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
  safe: {
    flex: 1,
  },
  toggleRow: {
    paddingVertical: 8,
    paddingBottom: 16,
    alignItems: 'center',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
});
