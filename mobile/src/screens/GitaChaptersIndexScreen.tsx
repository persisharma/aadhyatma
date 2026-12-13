import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { gitaChaptersManifest, gitaTitleEn, gitaTitleHi } from '@/data/gita';
import { granthPainting } from '@/data/granthListingArt';
import GranthChapterListing from '@/components/GranthChapterListing';
import type { GitaReaderParams, RootStackParamList } from '@/navigation/types';

type Props = NativeStackScreenProps<RootStackParamList, 'GitaChapters'>;

const paintings = [
  'gitaDialogue', 'kathaGitaConversation', 'gitaSaar', 'upanishadScripture', 'kathaAshram', 'meditation',
  'bhagavatamKrishna', 'vishnu', 'homeAarti', 'sun', 'vishvarupa', 'braj', 'dohaManuscripts',
  'gunas', 'vishnu', 'nature', 'homeAarti', 'surrender',
] as const;
const rows = gitaChaptersManifest.map(item => ({
  ...item, art: granthPainting(paintings[item.chapter - 1]), testID: `gita-chapter-${item.chapter}`,
}));

export default function GitaChaptersIndexScreen({ navigation }: Props) {
  return <GitaStyleChapters onBack={() => navigation.goBack()}
    onOpenChapter={params => navigation.navigate('GitaReader', params)} />;
}

export function GitaStyleChapters({ onBack, onOpenChapter }: {
  onBack: () => void;
  onOpenChapter: (params: GitaReaderParams) => void;
}) {
  return <GranthChapterListing sourceId="bhagavad-gita" titleHi={gitaTitleHi} titleEn={gitaTitleEn}
    rows={rows} onBack={onBack} onOpenChapter={onOpenChapter} />;
}
