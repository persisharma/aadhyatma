import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { GitaStyleChapters } from './GitaChaptersIndexScreen';

import ListingCard from '@/components/ListingCard';
import { saptahThumbnail } from '@assets/library-thumbnails';
import LibraryThumbnail from '@/components/LibraryThumbnail';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import { saptahTitle } from '@/data/bhagavat-saptah';

type Props = NativeStackScreenProps<RootStackParamList, 'BhagavatamChapters'>;

export default function BhagavatamChaptersScreen({ navigation }: Props) {
  const { lang } = useGitaLanguage();
  const entry = <ListingCard testID="bhagavat-saptah-entry"
    title={contentByLang(lang, saptahTitle.hi, saptahTitle.en)}
    meta={contentByLang(lang, '७ दिन · ३६ कथा-प्रसंग', '7 days · 36 narrated stories')}
    wrapTitle
    fullHeightThumbnail
    thumbnail={<LibraryThumbnail source={saptahThumbnail} />}
    onPress={() => navigation.navigate('BhagavatSaptahDays')} />;
  return <GitaStyleChapters beforeChapters={entry} isBhagavatam onBack={() => navigation.goBack()}
    onOpenChapter={params => navigation.navigate('BhagavatamReader', params)} />;
}
