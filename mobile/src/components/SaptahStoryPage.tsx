import React from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import AutoSlideScrollView from './AutoSlideScrollView';
import ProseParagraph from './ProseParagraph';
import ProseReadingCard from './ProseReadingCard';
import { readerIllustrationAsset } from '@/data/readerIllustrationAsset';
import { selectedVerseTarget, type SaptahStory } from '@/data/bhagavat-saptah';
import { useGitaLanguage } from '@/data/gita/language';
import type { GitaReaderParams } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { commentaryByLang, contentByLang, verseLinesByLang } from '@/utils/localize';
import { meaningToken, titleFontByLang } from '@/utils/langType';

type Props = {
  story: SaptahStory; first: boolean; width: number; onOpenVerse: (target: GitaReaderParams) => void;
  stopPlayback: () => void; onFinishDay?: () => void; finishLabel: string; dayHeading?: string;
};
export default function SaptahStoryPage({ story, first, width, onOpenVerse, stopPlayback, onFinishDay, finishLabel, dayHeading }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const text = (hi: string, en: string) => contentByLang(lang, hi, en);
  const body = { ...meaningToken(lang, typography), color: colors.ink };
  const link = [body, styles.link, { color: colors.saffronDeep }];
  const source = (path: string) => {
    stopPlayback();
    void Linking.openURL(`https://vedabase.io/en/library/sb/${path}/`).catch(() =>
      Alert.alert(text('स्रोत अभी नहीं खुल सका', 'Could not open the source')));
  };
  const art = story.art ?? (first ? 'category-granth-open-scripture' : undefined);
  return <View style={{ width, flex: 1 }}>
    <AutoSlideScrollView contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, paddingTop: 12, paddingBottom: 40 }}>
      {dayHeading && <Text style={[typography.listingScope, { color: colors.inkSoft, fontFamily: body.fontFamily }]}>
        {dayHeading}
      </Text>}
      <ProseReadingCard illustration={art ? readerIllustrationAsset(art) : undefined}
        heading={<Text accessibilityRole="header" style={[typography.readerTitle, { color: colors.ink, fontFamily: titleFontByLang(lang) }]}>
          {text(story.titleHi, story.titleEn)}
        </Text>}>
        {story.blocks.map((block, index) => {
          if (block.kind === 'narration') return commentaryByLang(lang, block.hi, block.en).map((paragraph, line) =>
            <ProseParagraph key={`${index}-${line}`} style={[body, styles.paragraph]}>{paragraph}</ProseParagraph>);
          const target = selectedVerseTarget(block.ref);
          return <View key={index} style={[styles.quote, { borderLeftColor: colors.gold }]}>
            {verseLinesByLang(lang, block.hi, block.en).map((line, n) =>
              <Text key={n} style={[body, { color: colors.saffronDeep }]}>{line}</Text>)}
            <Pressable accessibilityRole="link" onPress={() => target ? onOpenVerse(target) : source(block.path)}>
              <Text style={link}>{text(`श्रीमद्भागवत ${block.labelHi}`, `Bhāgavatam ${block.ref}${block.labelHi.includes(',') ? ' (mantra excerpt)' : ''}`)}</Text>
            </Pressable>
          </View>;
        })}
        <Pressable accessibilityRole="link" onPress={() => source(story.sourcePath)}>
          <Text style={link}>{text(`प्रसंग-स्रोत · श्रीमद्भागवत ${story.rangeHi}`,
            `Story source · Bhāgavatam ${story.rangeHi.replace(/[०-९]/g, n => String('०१२३४५६७८९'.indexOf(n))).replace(/और/g, 'and')}`)}</Text>
        </Pressable>
        {onFinishDay && <Pressable accessibilityRole="button" onPress={onFinishDay}><Text style={link}>{finishLabel}</Text></Pressable>}
      </ProseReadingCard>
    </AutoSlideScrollView>
  </View>;
}
const styles = StyleSheet.create({
  paragraph: { marginBottom: 14 },
  quote: { borderLeftWidth: 2, paddingLeft: 14, marginBottom: 18 },
  link: { paddingVertical: 10, textDecorationLine: 'underline' },
});
