import React from 'react';
import { FlatList, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import type { HomeStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { contentByLang, pick } from '@/utils/localize';
import { kathaChapters, kathaCount, KATHA_VACHAN } from '@/data/katha-vachan';
import { kathaChapterThumbnails, kathaVachanThumbnail } from '@assets/library-thumbnails';
import LibraryThumbnail from '@/components/LibraryThumbnail';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import ReaderHeader from '@/components/ReaderHeader';
import LanguageToggle from '@/components/LanguageToggle';
import ListingCard, { ListingScope } from '@/components/ListingCard';

type Props = NativeStackScreenProps<HomeStackParamList, 'KathaVachanChapters'>;

export default function KathaVachanChaptersScreen({ navigation }: Props) {
  const { colors, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const { getChapterProgress } = useReadingProgress();
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.parchment }} edges={['top', 'left', 'right']}>
      <ReaderHeader variant="index" title={contentByLang(lang, 'कथा वाचन', 'Katha Vachan')} onBack={() => navigation.goBack()} />
      <View style={{ paddingBottom: spacing.md }}><LanguageToggle /></View>
      <FlatList
        data={kathaChapters}
        keyExtractor={item => String(item.chapter)}
        contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, gap: spacing.md, paddingBottom: 40 }}
        ListHeaderComponent={<ListingScope>{pick(lang, {
          hi: `${kathaCount} हिन्दी कथाएँ · हर कथा के साथ उसका पाठ-सन्दर्भ`,
          en: `${kathaCount} kathas narrated in Hindi, each with its scripture reference`,
          gu: `હિન્દીમાં ${kathaCount} કથાઓ, દરેક સાથે તેનો ગ્રંથસંદર્ભ`,
          kn: `ಹಿಂದಿಯಲ್ಲಿ ${kathaCount} ಕಥೆಗಳು, ಪ್ರತಿಯೊಂದಕ್ಕೂ ಗ್ರಂಥದ ಉಲ್ಲೇಖ`,
          mr: `हिंदीत ${kathaCount} कथा, प्रत्येकीसोबत तिचा ग्रंथ-संदर्भ`,
          te: `హిందీలో ${kathaCount} కథలు, ప్రతి దానికీ గ్రంథ ఉల్లేఖనం`,
        })}</ListingScope>}
        renderItem={({ item }) => {
          const saved = getChapterProgress(KATHA_VACHAN, item.chapter);
          const range = `${item.firstStory}–${item.firstStory + item.verseCount - 1}`;
          return <ListingCard testID={`katha-chapter-${item.chapter}`}
            eyebrow={contentByLang(lang, `खंड ${item.chapter}`, `Chapter ${item.chapter}`)}
            title={contentByLang(lang, item.titleHi, item.titleEn)}
            meta={contentByLang(lang, `कथाएँ ${range}`, `Kathas ${range}`)}
            wrapTitle
            fullHeightThumbnail
            thumbnail={<LibraryThumbnail source={kathaChapterThumbnails[item.chapter] ?? kathaVachanThumbnail} />}
            progress={saved && (saved.verseIndex + 1) / item.verseCount}
            onPress={() => navigation.navigate('KathaVachanReader', {
              chapter: item.chapter, initialIndex: saved?.verseIndex ?? 0,
            })} />;
        }}
      />
    </SafeAreaView>
  );
}
