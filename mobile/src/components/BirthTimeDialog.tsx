import React, { useState } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { Lang } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { scriptBodyFont } from '@/utils/langType';
import ClockTimePicker from './ClockTimePicker';

const copy = {
  en: { title: 'Birth time · IST', cancel: 'Cancel', use: (time: string) => `Use ${time}` },
  hi: { title: 'जन्म समय · IST', cancel: 'रद्द करें', use: (time: string) => `${time} चुनें` },
  gu: { title: 'જન્મ સમય · IST', cancel: 'રદ કરો', use: (time: string) => `${time} પસંદ કરો` },
  kn: { title: 'ಜನನ ಸಮಯ · IST', cancel: 'ರದ್ದುಮಾಡಿ', use: (time: string) => `${time} ಆಯ್ಕೆಮಾಡಿ` },
  mr: { title: 'जन्म वेळ · IST', cancel: 'रद्द करा', use: (time: string) => `${time} निवडा` },
  te: { title: 'జనన సమయం · IST', cancel: 'రద్దు చేయండి', use: (time: string) => `${time} ఎంచుకోండి` },
};

// Mounted once per edit so dismissing the modal also discards its preview.
export default function BirthTimeDialog({ value, label, lang, onConfirm, onClose }: {
  value: string;
  label: string;
  lang: Lang;
  onConfirm: (time: string) => void;
  onClose: () => void;
}) {
  const [preview, setPreview] = useState(/^([01]\d|2[0-3]):[0-5]\d$/.test(value) ? value : '06:00');
  const { colors, typography, radii } = useTheme();
  const strings = copy[lang];
  const font = { fontFamily: scriptBodyFont(lang, typography.meaning.fontFamily), color: colors.ink, fontSize: 16 };
  return (
    <Modal transparent animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay} accessibilityViewIsModal>
        <Pressable accessible={false} style={StyleSheet.absoluteFill} onPress={onClose} />
        <ScrollView style={[styles.card, { backgroundColor: colors.parchmentSoft, borderRadius: radii.lg }]} contentContainerStyle={styles.content}>
          <Text accessibilityRole="header" style={font}>{strings.title}</Text>
          <ClockTimePicker lang={lang} label={label} value={preview} onChange={setPreview} />
          <Pressable testID="birth-time-confirm" accessibilityRole="button" accessibilityLabel={strings.use(preview)} style={styles.action} onPress={() => onConfirm(preview)}>
            <Text style={[font, { color: colors.saffronDeep }]}>{strings.use(preview)}</Text>
          </Pressable>
          <Pressable accessibilityRole="button" accessibilityLabel={strings.cancel} style={styles.action} onPress={onClose}>
            <Text style={font}>{strings.cancel}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24, backgroundColor: 'rgba(0,0,0,0.4)' },
  card: { flexGrow: 0, width: '100%', maxWidth: 360, maxHeight: '90%' },
  content: { padding: 20, gap: 8 },
  action: { minHeight: 48, justifyContent: 'center' },
});
