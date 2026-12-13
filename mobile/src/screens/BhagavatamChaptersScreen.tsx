import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang, pick } from '@/utils/localize';
import {
  BHAGAVATAM_ID, bhagavatamSelections, bhagavatamSkandhas, bhagavatamTitleHi, bhagavatamTitleEn,
} from '@/data/bhagavatam';
import { bhagavatamTopics } from '@/data/bhagavatam/listing';
import { granthPainting } from '@/data/granthListingArt';
import GranthChapterListing from '@/components/GranthChapterListing';

type Props = NativeStackScreenProps<RootStackParamList, 'BhagavatamChapters'>;

function readingRow(reading: typeof bhagavatamSelections[number], selected: boolean) {
  const { canto, chapter } = reading.scriptureChapter;
  const [hi, en, painting] = bhagavatamTopics[canto - 1].chapters[chapter - 1];
  return {
    ...reading,
    titleHi: selected ? reading.titleHi : hi,
    titleEn: selected ? reading.titleEn : en,
    art: granthPainting(painting),
    testID: selected ? `bhagavatam-selection-${reading.chapter}` : `bhagavatam-chapter-${canto}-${chapter}`,
  };
}

const selections = bhagavatamSelections.map(reading => readingRow(reading, true));
const shareItems = bhagavatamSkandhas.map((chapters, index) => ({
  titleHi: `स्कन्ध ${index + 1}`, titleEn: `Canto ${index + 1}`,
  detailHi: `${chapters.length} अध्याय`, detailEn: `${chapters.length} chapters`,
}));

export default function BhagavatamChaptersScreen({ navigation }: Props) {
  const { lang } = useGitaLanguage();
  const groups = shareItems.map((item, index) => {
    const [hi, en, art] = bhagavatamTopics[index].heading;
    return {
      testID: `bhagavatam-canto-${index + 1}`,
      label: contentByLang(lang, item.titleHi, item.titleEn),
      title: contentByLang(lang, hi, en),
      count: contentByLang(lang, item.detailHi, item.detailEn),
      art: granthPainting(art),
      rows: () => bhagavatamSkandhas[index].map(reading => readingRow(reading, false)),
    };
  });
  return <GranthChapterListing sourceId={BHAGAVATAM_ID} titleHi={bhagavatamTitleHi} titleEn={bhagavatamTitleEn}
    groups={groups} pickerID="bhagavatam-canto-picker" shareItems={shareItems} selections={selections}
    scope={pick(lang, {
      hi: 'सम्पूर्ण संस्कृत पाठ', en: 'Complete Sanskrit text', gu: 'સંપૂર્ણ સંસ્કૃત પાઠ',
      kn: 'ಸಂಪೂರ್ಣ ಸಂಸ್ಕೃತ ಪಾಠ', mr: 'संपूर्ण संस्कृत पाठ', te: 'సంపూర్ణ సంస్కృత పాఠం',
    })}
    onBack={() => navigation.goBack()} onOpenChapter={params => navigation.navigate('BhagavatamReader', params)} />;
}
