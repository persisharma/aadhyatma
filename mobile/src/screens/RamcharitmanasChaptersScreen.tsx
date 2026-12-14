import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import {
  ramcharitmanasChaptersManifest as parts, ramcharitmanasTitleHi, ramcharitmanasTitleEn,
} from '@/data/ramcharitmanas';
import { granthPainting } from '@/data/granthListingArt';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang } from '@/utils/localize';
import GranthChapterListing from '@/components/GranthChapterListing';

type Props = NativeStackScreenProps<RootStackParamList, 'RamcharitmanasChapters'>;

// Local paintings from the same registry as the Pustakalay shelf.
const paintings = ['kathaVishvamitra', 'ramaDarbar', 'kathaAshram', 'ramaHanuman', 'hanumanSita', 'sundarkand', 'ramaDarbar'] as const;
const kandas = paintings.map((painting, index) => {
  const kanda = index + 1;
  const rows = parts.filter(p => p.kanda === kanda).map(p => ({
    ...p, titleHi: p.titleHi.split(' · ')[1], titleEn: p.titleEn.split(' · ')[1],
    testID: `manas-part-${kanda}-${p.part}`,
    art: granthPainting(p.chapter === 1 ? 'dohaManuscripts' : painting),
  }));
  const total = rows.reduce((sum, row) => sum + row.verseCount, 0);
  return {
    kanda, art: granthPainting(painting), rows: () => rows,
    titleHi: parts[rows[0].chapter - 1].titleHi.split(' · ')[0],
    titleEn: parts[rows[0].chapter - 1].titleEn.split(' · ')[0],
    detailHi: `${rows.length} भाग · ${total} पद`, detailEn: `${rows.length} parts · ${total} verses`,
  };
});

export default function RamcharitmanasChaptersScreen({ navigation }: Props) {
  const { lang } = useGitaLanguage();
  const groups = kandas.map(({ kanda, art, rows, titleHi, titleEn, detailHi, detailEn }) => ({
    testID: `manas-kanda-${kanda}`, art, rows, showTitleInPicker: true,
    label: contentByLang(lang, `काण्ड ${kanda}`, `Kand ${kanda}`),
    title: contentByLang(lang, titleHi, titleEn),
    count: contentByLang(lang, detailHi, detailEn),
  }));
  return <GranthChapterListing sourceId="ramcharitmanas" titleHi={ramcharitmanasTitleHi} titleEn={ramcharitmanasTitleEn}
    pickerID="manas-kanda-picker" groups={groups} shareItems={kandas}
    scope={contentByLang(lang, '७ काण्ड', '7 Kands')}
    onBack={() => navigation.goBack()}
    onOpenChapter={params => navigation.navigate('RamcharitmanasReader', params)} />;
}
