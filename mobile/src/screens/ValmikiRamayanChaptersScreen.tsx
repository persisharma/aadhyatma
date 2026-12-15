import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import {
  valmikiRamayanChaptersManifest as kandas, valmikiRamayanTitleEn, valmikiRamayanTitleHi,
} from '@/data/valmiki-ramayan';
import { sargasForKanda } from '@/data/valmiki-ramayan/listing';
import { granthPainting } from '@/data/granthListingArt';
import { useGitaLanguage } from '@/data/gita/language';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { contentByLang } from '@/utils/localize';
import GranthChapterListing from '@/components/GranthChapterListing';

type Props = NativeStackScreenProps<RootStackParamList, 'ValmikiRamayanChapters'>;
const paintings = ['valmiki', 'ramaDarbar', 'forest', 'ramaHanuman', 'sundarkand', 'trio', 'rama'] as const;
const shareItems = kandas.map(item => ({
  titleHi: item.titleHi, titleEn: item.titleEn,
  detailHi: `${item.verseCount} श्लोक`, detailEn: `${item.verseCount} shlokas`,
}));
const total = kandas.reduce((count, item) => count + item.sargaCount, 0);

export default function ValmikiRamayanChaptersScreen({ navigation }: Props) {
  const { lang } = useGitaLanguage();
  const groups = kandas.map(({ chapter, titleHi, titleEn, sargaCount }) => ({
    kanda: chapter, testID: `valmiki-kanda-${chapter}`,
    title: contentByLang(lang, titleHi, titleEn),
    label: dynamicLabel(lang, `काण्ड ${chapter}`, `Kanda ${chapter}`, 'kanda', chapter),
    count: dynamicLabel(lang, `${sargaCount} सर्ग`, `${sargaCount} sargas`, 'sargas', sargaCount),
    art: granthPainting(paintings[chapter - 1]),
    rows: () => sargasForKanda(chapter).map(row => ({ ...row, art: granthPainting(row.painting) })),
  }));
  return <GranthChapterListing sourceId="valmiki-ramayan" titleHi={valmikiRamayanTitleHi} titleEn={valmikiRamayanTitleEn}
    pickerID="valmiki-kanda-picker" groups={groups} shareItems={shareItems}
    scope={dynamicLabel(lang, `${kandas.length} काण्ड · ${total} सर्ग`, `${kandas.length} kandas · ${total} sargas`,
      'kandas', kandas.length, total)}
    onBack={() => navigation.goBack()}
    onOpenChapter={params => navigation.navigate('ValmikiRamayanReader', params)} />;
}
