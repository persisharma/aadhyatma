import React from 'react';
import { Pressable, Text, View } from 'react-native';
import AutoSlideScrollView from './AutoSlideScrollView';
import ProseReadingCard from './ProseReadingCard';
import ProseParagraph from './ProseParagraph';
import { useTheme } from '@/theme/ThemeContext';
import type { KathaStory } from '@/data/katha-vachan';
import { meaningToken, scriptTitleFont } from '@/utils/langType';

export default function KathaVachanPage({ story, number, width, reading, children }: {
  story: KathaStory; number: number; width: number;
  reading?: { label: string; open: () => void }; children?: React.ReactNode;
}) {
  const { colors, typography, spacing } = useTheme();
  const prose = { ...meaningToken('hi', typography), color: colors.ink, marginBottom: spacing.md };
  const inlineReference = story.verseIndex !== undefined ? story.verseRef : undefined;
  const referenceLink = reading && (
    <Pressable testID={`katha-reading-${story.id}`} accessibilityRole="link" onPress={reading.open}
      style={{ minHeight: 48, justifyContent: 'center', marginBottom: spacing.md }}>
      <ProseParagraph style={{ ...prose, marginBottom: 0, color: colors.saffronDeep, textDecorationLine: 'underline' }}>
        {inlineReference ?? reading.label}
      </ProseParagraph>
    </Pressable>
  );
  return <View style={{ width, flex: 1 }} testID={story.id}>
    <AutoSlideScrollView contentContainerStyle={{ paddingHorizontal: spacing.readingGutter, paddingTop: spacing.md, paddingBottom: 40 }}>
      <ProseReadingCard heading={<>
        <Text style={{ color: colors.saffronDeep, ...typography.versePill }}>कथा {number}</Text>
        <Text accessibilityRole="header" style={{ ...typography.readerTitle, fontFamily: scriptTitleFont('hi', typography.readerTitle.fontFamily), color: colors.ink, marginVertical: spacing.md }}>{story.titleHi}</Text>
      </>}>
        {story.bodyHi.map((paragraph, i) => <React.Fragment key={i}>
          <ProseParagraph style={[prose, i === story.verseIndex && { color: colors.saffronDeep }]}>{paragraph}</ProseParagraph>
          {i === story.verseIndex && inlineReference && (referenceLink ?? <Text style={prose}>{inlineReference}</Text>)}
        </React.Fragment>)}
        <ProseParagraph style={{ ...prose, color: colors.inkMuted }}>{story.reference}</ProseParagraph>
        {!inlineReference && referenceLink}
        {children}
      </ProseReadingCard>
    </AutoSlideScrollView>
  </View>;
}
