import React from 'react';
import {
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useTheme } from '@/theme/ThemeContext';
import { gitaChaptersManifest, gitaTitleEn, gitaTitleHi, type GitaChapterSummary } from '@/data/gita';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import { getSourceBackground } from '@/data/backgrounds';
import ReaderHeader from '@/components/ReaderHeader';
import ShareButton from '@/components/ShareButton';
import { useShare } from '@/utils/shareVerse';
import { buildListingShare } from '@/utils/listingShare';
import BackgroundLayer from '@/components/BackgroundLayer';
import FocusedLightStatusBar from '@/components/FocusedLightStatusBar';
import LanguageToggle from '@/components/LanguageToggle';
import GitaChapterCard from '@/components/GitaChapterCard';
import GranthProgressScope from '@/components/GranthProgressScope';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import type { GitaReaderParams, RootStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'GitaChapters'>;

export default function GitaChaptersIndexScreen({ navigation }: Props) {
  return <GitaStyleChapters onBack={() => navigation.goBack()} onOpenChapter={params => navigation.navigate('GitaReader', params)} />;
}

export function GitaStyleChapters({ onBack, onOpenChapter }: {
  onBack: () => void;
  onOpenChapter: (params: GitaReaderParams) => void;
}) {
  const { colors, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const { share, busy: shareBusy } = useShare();
  const { getChapterProgress, isLoading } = useReadingProgress();

  const sourceId = 'bhagavad-gita';
  const titleHi = gitaTitleHi;
  const titleEn = gitaTitleEn;
  const title = contentByLang(lang, titleHi, titleEn);
  const background = getSourceBackground(sourceId);
  const listingShare = buildListingShare({
    sourceId,
    titleHi,
    titleEn,
    background,
    items: gitaChaptersManifest.map((chapter) => ({
      titleHi: chapter.titleHi, titleEn: chapter.titleEn,
      detailHi: `${chapter.verseCount} श्लोक`,
      detailEn: `${chapter.verseCount} verses`,
    })),
  });

  const chapterRow = (chapter: GitaChapterSummary) => (
    <GitaChapterCard key={chapter.chapter} chapter={chapter} onPress={() => {
      const resumeIndex = getChapterProgress(sourceId, chapter.chapter)?.verseIndex ?? 0;
      onOpenChapter({ chapter: chapter.chapter, initialIndex: resumeIndex, ...(isLoading && { openedBeforeHydration: true }) });
    }} />
  );
  const listPadding = { paddingHorizontal: spacing.screenGutter, gap: spacing.md };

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
          <ScrollView style={styles.scroll} contentContainerStyle={[styles.scrollContent, listPadding]}
            showsVerticalScrollIndicator={false}>
            {gitaChaptersManifest.map(chapterRow)}
          </ScrollView>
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
