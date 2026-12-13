import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { sundarkandChaptersManifest, sundarkandTitleEn, sundarkandTitleHi } from '@/data/sundarkand';
import { granthPainting } from '@/data/granthListingArt';
import GranthChapterListing from '@/components/GranthChapterListing';

type Props = NativeStackScreenProps<RootStackParamList, 'SundarkandChapters'>;

const paintings = [
  'hanumanHymns', 'ocean', 'hanuman', 'dohaManuscripts', 'ashoka',
  'hanumanSita', 'sita', 'hanuman', 'lanka', 'sundarkand', 'ramaHanuman',
  'trio', 'rama', 'ocean', 'dohaManuscripts', 'brothers',
] as const;
const rows = sundarkandChaptersManifest.map(item => ({
  ...item, art: granthPainting(paintings[item.chapter - 1]), testID: `sundarkand-chapter-${item.chapter}`,
}));

export default function SundarkandChaptersScreen({ navigation }: Props) {
  return <GranthChapterListing sourceId="sundarkand" titleHi={sundarkandTitleHi} titleEn={sundarkandTitleEn}
    rows={rows} onBack={() => navigation.goBack()} onOpenChapter={params => navigation.navigate('SundarkandReader', params)} />;
}
