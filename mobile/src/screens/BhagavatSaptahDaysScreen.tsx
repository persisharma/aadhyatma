import { dynamicLabel } from '@/utils/dynamicLabel';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { saptahDayThumbnails, saptahThumbnail } from '@assets/library-thumbnails';
import LibraryThumbnail from '@/components/LibraryThumbnail';
import ReaderHeader from '@/components/ReaderHeader';
import LanguageToggle from '@/components/LanguageToggle';
import ListCard, { CardSingleTitle, CardThumb } from '@/components/ListCard';
import ListingCard, { ListingScope } from '@/components/ListingCard';
import { useReadingProgress } from '@/contexts/ReadingProgressContext';
import { SAPTAH_ID, saptahDays, saptahTitle } from '@/data/bhagavat-saptah';
import { useGitaLanguage } from '@/data/gita/language';
import type { RootStackParamList } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { contentByLang, pick } from '@/utils/localize';

type Props = NativeStackScreenProps<RootStackParamList, 'BhagavatSaptahDays'>;

export default function BhagavatSaptahDaysScreen({ navigation }: Props) {
  const { colors, radii, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const { getChapterProgress, getProgress, isLoading } = useReadingProgress();
  const last = getProgress(SAPTAH_ID);
  const text = (hi: string, en: string) => contentByLang(lang, hi, en);
  const open = (chapter: number, initialIndex: number) =>
    navigation.navigate('BhagavatSaptahReader', { chapter, initialIndex, openedBeforeHydration: isLoading });
  const resumeDay = last?.chapter;
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.parchment }]}>
      <ReaderHeader title={text(saptahTitle.hi, saptahTitle.en)} onBack={() => navigation.goBack()} variant="index" />
      <View style={{ paddingBottom: spacing.md }}><LanguageToggle /></View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, paddingBottom: 40, gap: spacing.md }}>
        <ListingScope>{pick(lang, {
          hi: 'वेदांश का मौलिक कथा-वाचन · सात दिन, छत्तीस प्रसंग और बीच-बीच में भागवत के मूल श्लोक।',
          en: 'An original Vedansh narration in seven sittings, with 36 stories and verses from the Bhāgavatam.',
          gu: 'વેદાંશનું કથાવાચન · સાત દિવસમાં ૩૬ પ્રસંગ અને ભાગવતના મૂળ શ્લોકો.',
          kn: 'ವೇದಾಂಶದ ಕಥಾವಾಚನ · ಏಳು ದಿನಗಳಲ್ಲಿ ೩೬ ಕಥೆಗಳು ಮತ್ತು ಭಾಗವತದ ಮೂಲ ಪದ್ಯಗಳು.',
          mr: 'वेदांशाचे कथावाचन · सात दिवसांत ३६ कथा आणि भागवताचे मूळ श्लोक.',
          te: 'వేదాంశ్ కథావాచనం · ఏడు రోజుల్లో ౩౬ కథలు, భాగవత మూల శ్లోకాలు.',
        })}</ListingScope>
        {last && resumeDay != null && saptahDays[resumeDay - 1] && (
          <ListCard testID="saptah-resume"
            style={styles.shortcut}
            leading={<CardThumb><LibraryThumbnail source={saptahDayThumbnails[resumeDay] ?? saptahThumbnail} borderRadius={radii.md} /></CardThumb>}
            onPress={() => open(resumeDay, last.verseIndex)}>
            <CardSingleTitle titleHi="कथा जारी रखें" titleEn="Continue the katha"
              meta={dynamicLabel(lang, `दिन ${last.chapter} · प्रसंग ${last.verseIndex + 1}`, `Day ${last.chapter} · Story ${last.verseIndex + 1}`, 'storyDay', resumeDay, last.verseIndex + 1)} />
          </ListCard>
        )}
        {saptahDays.map(day => {
          const saved = getChapterProgress(SAPTAH_ID, day.day);
          return <ListingCard key={day.day} testID={`saptah-day-${day.day}`}
            eyebrow={dynamicLabel(lang, `दिन ${day.day}`, `Day ${day.day}`, 'day', day.day)}
            title={text(day.listTitleHi, day.listTitleEn)} meta={dynamicLabel(lang, `${day.count} प्रसंग`, `${day.count} stories`, 'storyCount', day.count)}
            wrapTitle
            fullHeightThumbnail
            thumbnail={<LibraryThumbnail source={saptahDayThumbnails[day.day] ?? saptahThumbnail} />}
            progress={saved && (saved.verseIndex + 1) / day.count}
            onPress={() => open(day.day, saved?.verseIndex ?? 0)} />;
        })}
      </ScrollView>
    </SafeAreaView>
  );
}
const styles = StyleSheet.create({
  fill: { flex: 1 },
  shortcut: { marginBottom: 0 },
});
