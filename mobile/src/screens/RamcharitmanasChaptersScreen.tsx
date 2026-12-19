import React from 'react';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { RootStackParamList } from '@/navigation/types';
import {
  ramcharitmanasChaptersManifest as parts, ramcharitmanasTitleHi, ramcharitmanasTitleEn,
} from '@/data/ramcharitmanas';
import { manasKands, manasParts } from '@assets/library-thumbnails/manas';
import { useGitaLanguage } from '@/data/gita/language';
import { dynamicLabel } from '@/utils/dynamicLabel';
import { contentByLang } from '@/utils/localize';
import GranthChapterListing from '@/components/GranthChapterListing';

type Props = NativeStackScreenProps<RootStackParamList, 'RamcharitmanasChapters'>;

const kandas = manasKands.map((local, index) => {
  const kanda = index + 1;
  const rows = parts.filter(p => p.kanda === kanda).map(p => {
    const entry = manasParts[p.chapter];
    return {
      ...p, titleHi: entry.titleHi, titleEn: entry.titleEn,
      range: p.last ? { hi: p.titleHi.split(' · ')[1], en: p.titleEn.split(' · ')[1] } : undefined,
      testID: `manas-part-${kanda}-${p.part}`,
      art: { local: entry.local },
    };
  });
  const total = rows.reduce((sum, row) => sum + row.verseCount, 0);
  return {
    kanda, art: { local }, rows: () => rows,
    titleHi: parts[rows[0].chapter - 1].titleHi.split(' · ')[0],
    titleEn: parts[rows[0].chapter - 1].titleEn.split(' · ')[0],
    detailHi: `${rows.length} भाग · ${total} पद`, detailEn: `${rows.length} parts · ${total} verses`,
  };
});

export default function RamcharitmanasChaptersScreen({ navigation }: Props) {
  const { lang } = useGitaLanguage();
  const groups = kandas.map(({ kanda, art, rows, titleHi, titleEn, detailHi, detailEn }) => ({
    testID: `manas-kanda-${kanda}`, art, rows, showTitleInPicker: true,
    label: dynamicLabel(lang, `काण्ड ${kanda}`, `Kand ${kanda}`, 'kanda', kanda),
    title: contentByLang(lang, titleHi, titleEn),
    count: contentByLang(lang, detailHi, detailEn),
  }));
  return <GranthChapterListing sourceId="ramcharitmanas" titleHi={ramcharitmanasTitleHi} titleEn={ramcharitmanasTitleEn}
    pickerID="manas-kanda-picker" groups={groups} shareItems={kandas}
    scope={contentByLang(lang, '७ काण्ड', '7 Kands')}
    onBack={() => navigation.goBack()}
    onOpenChapter={params => navigation.navigate('RamcharitmanasReader', params)} />;
}
