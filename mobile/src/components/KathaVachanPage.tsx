import React from 'react';
import { Pressable, Text, View } from 'react-native';
import AutoSlideScrollView from './AutoSlideScrollView';
import ProseReadingCard from './ProseReadingCard';
import ProseParagraph from './ProseParagraph';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { pick } from '@/utils/localize';
import type { KathaStory } from '@/data/katha-vachan';
import { meaningToken, scriptTitleFont } from '@/utils/langType';

export default function KathaVachanPage({ story, number, width, reading, children }: {
  story: KathaStory; number: number; width: number;
  reading?: { label: string; open: () => void }; children?: React.ReactNode;
}) {
  const { colors, typography, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const readInVedansh = pick(lang, {
    hi: 'वेदांश में पढ़ें', en: 'Read in Vedansh', gu: 'વેદાંશમાં વાંચો', kn: 'ವೇದಾಂಶದಲ್ಲಿ ಓದಿ',
  });
  const prose = { ...meaningToken('hi', typography), color: colors.ink, marginBottom: spacing.md };
  return <View style={{ width, flex: 1 }} testID={story.id}>
    <AutoSlideScrollView contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, paddingTop: spacing.md, paddingBottom: 40 }}>
      <ProseReadingCard heading={<>
        <Text style={{ color: colors.saffronDeep, ...typography.versePill }}>कथा {number}</Text>
        <Text accessibilityRole="header" style={{ ...typography.readerTitle, fontFamily: scriptTitleFont('hi', typography.readerTitle.fontFamily), color: colors.ink, marginVertical: spacing.md }}>{story.titleHi}</Text>
      </>}>
        {story.bodyHi.map((paragraph, i) => <React.Fragment key={i}>
          <ProseParagraph style={[prose, i === story.verseIndex && { color: colors.saffronDeep }]}>{paragraph}</ProseParagraph>
          {i === story.verseIndex && story.verseRef ? <Text style={prose}>{story.verseRef}</Text> : null}
        </React.Fragment>)}
        <ProseParagraph style={{ ...prose, color: colors.inkMuted }}>{story.reference}</ProseParagraph>
        {reading && <Pressable testID={`katha-reading-${story.id}`} accessibilityRole="link" onPress={reading.open}
          style={{ minHeight: 48, justifyContent: 'center' }}>
          <Text style={{ ...prose, color: colors.saffronDeep, textDecorationLine: 'underline' }}>{`${readInVedansh} · ${reading.label}`}</Text>
        </Pressable>}
        {children}
      </ProseReadingCard>
    </AutoSlideScrollView>
  </View>;
}
