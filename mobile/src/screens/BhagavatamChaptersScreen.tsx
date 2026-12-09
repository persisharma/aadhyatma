import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { GitaStyleChapters } from './GitaChaptersIndexScreen';

import ListCard, { CardSingleTitle, CardThumb } from '@/components/ListCard';
import { saptahThumbnail } from '@assets/library-thumbnails';
import LibraryThumbnail from '@/components/LibraryThumbnail';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import { saptahTitle } from '@/data/bhagavat-saptah';

type Props = NativeStackScreenProps<RootStackParamList, 'BhagavatamChapters'>;

export default function BhagavatamChaptersScreen({ navigation }: Props) {
  const { lang } = useGitaLanguage();
  const entry = <ListCard testID="bhagavat-saptah-entry"
    style={{ marginBottom: 0 }}
    leading={<CardThumb><LibraryThumbnail source={saptahThumbnail} /></CardThumb>}
    onPress={() => navigation.navigate('BhagavatSaptahDays')}>
    <CardSingleTitle titleHi={saptahTitle.hi} titleEn={saptahTitle.en}
      meta={contentByLang(lang, '७ दिन · ३६ कथा-प्रसंग', '7 days · 36 narrated stories')} />
  </ListCard>;
  return <GitaStyleChapters beforeChapters={entry} isBhagavatam onBack={() => navigation.goBack()}
    onOpenChapter={params => navigation.navigate('BhagavatamReader', params)} />;
}
