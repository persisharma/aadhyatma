import React from 'react';
import { Alert, Linking, Pressable, Text, View } from 'react-native';
import AutoSlideScrollView from './AutoSlideScrollView';
import ProseReadingCard from './ProseReadingCard';
import ProseParagraph from './ProseParagraph';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import type { KathaStory } from '@/data/katha-vachan';
import { meaningToken, scriptTitleFont } from '@/utils/langType';
import { pick } from '@/utils/localize';

export default function KathaVachanPage({ story, number, width, children }: {
  story: KathaStory; number: number; width: number; children?: React.ReactNode;
}) {
  const { colors, typography, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const prose = { ...meaningToken('hi', typography), color: colors.ink, marginBottom: spacing.md };
  const openSource = () => {
    void Linking.openURL(story.sourceUrl).catch(() => Alert.alert(pick(lang, {
      hi: 'स्रोत अभी नहीं खुल पाया', en: 'Unable to open the source', gu: 'સ્રોત ખોલી શકાયો નથી', kn: 'ಮೂಲವನ್ನು ತೆರೆಯಲು ಸಾಧ್ಯವಾಗಲಿಲ್ಲ',
      mr: 'स्रोत उघडता आला नाही', te: 'మూలాన్ని తెరవలేకపోయాం',
    }), story.reference));
  };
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
        <ProseParagraph style={{ ...prose, color: colors.inkMuted }}>{`पाठ-सन्दर्भ · ${story.reference}`}</ProseParagraph>
        <Pressable accessibilityRole="link" onPress={openSource} style={{ minHeight: 48, justifyContent: 'center' }}>
          <Text style={{ color: colors.saffronDeep, textDecorationLine: 'underline' }}>{pick(lang, {
            hi: 'स्रोत खोलें', en: 'Open source', gu: 'સ્રોત ખોલો', kn: 'ಮೂಲವನ್ನು ತೆರೆಯಿರಿ',
            mr: 'स्रोत उघडा', te: 'మూలాన్ని తెరవండి',
          })}</Text>
        </Pressable>
        {children}
      </ProseReadingCard>
    </AutoSlideScrollView>
  </View>;
}
