import { dynamicLabel } from '@/utils/dynamicLabel';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import AutoSlideScrollView from './AutoSlideScrollView';
import ProseParagraph from './ProseParagraph';
import ProseReadingCard from './ProseReadingCard';
import { readerIllustrationAsset } from '@/data/readerIllustrationAsset';
import { saptahRelatedVerse, type SaptahStory } from '@/data/bhagavat-saptah';
import { bhagavatamVerseTarget } from '@/data/bhagavatam';
import { useGitaLanguage } from '@/data/gita/language';
import type { GitaReaderParams } from '@/navigation/types';
import { useTheme } from '@/theme/ThemeContext';
import { commentaryByLang, contentByLang, pick, verseLinesByLang } from '@/utils/localize';
import { transliterateDevanagari } from '@/utils/transliterate';
import { meaningToken, titleFontByLang } from '@/utils/langType';

type Props = {
  story: SaptahStory; first: boolean; width: number; onOpenVerse: (target: GitaReaderParams) => void;
  onFinishDay?: () => void; finishLabel: string; dayHeading?: string;
};
export default function SaptahStoryPage({ story, first, width, onOpenVerse, onFinishDay, finishLabel, dayHeading }: Props) {
  const { colors, spacing, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const text = (hi: string, en: string) => contentByLang(lang, hi, en);
  const body = { ...meaningToken(lang, typography), color: colors.ink };
  const link = [body, styles.link, { color: colors.saffronDeep }];
  const range = story.rangeHi.replace(/और/g, pick(lang, {
    hi: 'और', en: 'and', gu: 'અને', kn: 'ಮತ್ತು', mr: 'आणि', te: 'మరియు',
  }));
  const displayRange = lang === 'en'
    ? range.replace(/[०-९]/g, n => String('०१२३४५६७८९'.indexOf(n)))
    : lang === 'hi' ? range : transliterateDevanagari(range, lang);
  const relatedRef = saptahRelatedVerse[story.id];
  const related = relatedRef && bhagavatamVerseTarget(relatedRef);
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
          const target = bhagavatamVerseTarget(block.ref);
          const citation = dynamicLabel(lang, `श्रीमद्भागवत ${block.labelHi}`, `Bhāgavatam ${block.ref}${block.labelHi.includes(',') ? ' (mantra excerpt)' : ''}`, block.labelHi.includes(',') ? 'mantraRef' : 'bhagavatRef', block.ref);
          return <View key={index} style={[styles.quote, { borderLeftColor: colors.gold }]}>
            {verseLinesByLang(lang, block.hi, block.en).map((line, n) =>
              <Text key={n} style={[body, { color: colors.saffronDeep }]}>{line}</Text>)}
            {target ? <Pressable accessibilityRole="link" onPress={() => onOpenVerse(target)}>
              <Text style={link}>{citation}</Text>
            </Pressable> : <Text style={body}>{citation}</Text>}
          </View>;
        })}
        <ProseParagraph style={body}>{dynamicLabel(lang, `श्रीमद्भागवत ${story.rangeHi}`,
          `Bhāgavatam ${displayRange}`, 'bhagavatRef', displayRange)}</ProseParagraph>
        {related && <Pressable accessibilityRole="link" onPress={() => onOpenVerse(related)}>
          <Text style={link}>{dynamicLabel(lang, `वेदांश में पढ़ें · श्रीमद्भागवत ${relatedRef}`, `Read in Vedansh · Bhāgavatam ${relatedRef}`, 'readingRef', relatedRef)}</Text>
        </Pressable>}
        {onFinishDay && <Pressable accessibilityRole="button" onPress={onFinishDay}><Text style={link}>{finishLabel}</Text></Pressable>}
      </ProseReadingCard>
    </AutoSlideScrollView>
  </View>;
}
const styles = StyleSheet.create({
  paragraph: { marginBottom: 14 },
  quote: { borderLeftWidth: 2, paddingLeft: 14, marginBottom: 18 },
  link: { minHeight: 48, paddingVertical: 10, textDecorationLine: 'underline' },
});
