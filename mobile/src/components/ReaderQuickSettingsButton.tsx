import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import AppIcon, { type AppIconName } from './AppIcon';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { pick } from '@/utils/localize';
import { cardFontByLang, eyebrowTextStyle } from '@/utils/langType';

/**
 * Reader quick settings (design.md §43, §56.5): the "Aa" circle on a reader's
 * control row. It opens a two-row menu — text size, read-aloud voice — and each
 * row opens the sheet that More → Settings already uses, so a reader can change
 * either without leaving the page.
 *
 * Nothing is mounted until it is opened: the menu modal exists only while open,
 * and the two settings sheets are `require`d on first use, so a reader's first
 * render and its pager pay nothing for this control. One modal is on screen at a
 * time; the chosen sheet opens after the menu's dismissal (the same wait the
 * share picker uses), and the timer is released on unmount.
 */

type Open = 'menu' | 'size' | 'voice' | null;
const MENU_DISMISS_MS = 350;

const LABEL = { hi: 'पाठ सेटिंग', en: 'Reader settings', gu: 'વાંચન સેટિંગ', kn: 'ಓದುವ ಸೆಟ್ಟಿಂಗ್', mr: 'वाचन सेटिंग', te: 'పఠన సెట్టింగ్‌లు' };
const SIZE = { hi: 'पाठ का आकार', en: 'Reading size', gu: 'વાંચન કદ', kn: 'ಓದುವ ಗಾತ್ರ', mr: 'वाचन आकार', te: 'చదివే పరిమాణం' };
const SIZE_SUB = { hi: 'श्लोक व अर्थ के अक्षरों का आकार', en: 'Verse & meaning text size', gu: 'શ્લોક અને અર્થનું કદ', kn: 'ಶ್ಲೋಕ ಮತ್ತು ಅರ್ಥದ ಗಾತ್ರ', mr: 'श्लोक व अर्थाचा आकार', te: 'శ్లోకం మరియు అర్థం పరిమాణం' };
const VOICE = { hi: 'पाठ सुनें — आवाज़ व गति', en: 'Read aloud — voice & speed', gu: 'પાઠ સાંભળો — અવાજ અને ગતિ', kn: 'ಪಾಠ ಕೇಳಿ — ಧ್ವನಿ ಮತ್ತು ವೇಗ', mr: 'पाठ ऐका — आवाज व गती', te: 'పాఠం వినండి — స్వరం మరియు వేగం' };
const VOICE_SUB = { hi: 'गति, अर्थ पढ़ना और आवाज़ की जाँच', en: 'Speed, reading the meaning, voice check', gu: 'ગતિ, અર્થ વાંચન અને અવાજની ચકાસણી', kn: 'ವೇಗ, ಅರ್ಥ ಓದುವಿಕೆ ಮತ್ತು ಧ್ವನಿ ಪರಿಶೀಲನೆ', mr: 'गती, अर्थ वाचन आणि आवाज तपासणी', te: 'వేగం, అర్థం చదవడం మరియు స్వరం తనిఖీ' };
const CLOSE = { hi: 'बंद करें', en: 'Close', gu: 'બંધ કરો', kn: 'ಮುಚ್ಚಿ', mr: 'बंद करा', te: 'మూసివేయండి' };

export default function ReaderQuickSettingsButton() {
  const { colors, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  const [open, setOpen] = useState<Open>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  const close = useCallback(() => { clearTimeout(timer.current); setOpen(null); }, []);
  const choose = useCallback((next: 'size' | 'voice') => {
    setOpen(null);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setOpen(next), MENU_DISMISS_MS);
  }, []);
  const titleFont = cardFontByLang(lang);

  const row = (icon: AppIconName, title: string, sub: string, target: 'size' | 'voice', divider: boolean) => (
    <Pressable
      onPress={() => choose(target)}
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityHint={sub}
      testID={`reader-settings-${target}`}
      style={({ pressed }) => [
        styles.row,
        divider && { borderBottomWidth: 1, borderBottomColor: colors.divider },
        pressed && { opacity: 0.7 },
      ]}
    >
      <AppIcon name={icon} size={22} color={colors.saffron} />
      <View style={styles.rowText}>
        <Text style={{ fontFamily: titleFont, fontSize: 17, color: colors.ink }}>{title}</Text>
        <Text style={[eyebrowTextStyle(lang, 12), { color: colors.inkMuted }]}>{sub}</Text>
      </View>
      <AppIcon name="next" size={16} color={colors.inkMuted} />
    </Pressable>
  );

  return (
    <>
      <Pressable
        onPress={() => setOpen('menu')}
        accessibilityRole="button"
        accessibilityLabel={pick(lang, LABEL)}
        testID="reader-settings-button"
        hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
        style={({ pressed }) => [
          styles.circle,
          { backgroundColor: colors.parchmentSoft, borderColor: colors.divider },
          pressed && { opacity: 0.6 },
        ]}
      >
        <AppIcon name="textSize" size={18} color={colors.iconInk} />
      </Pressable>
      {open === 'menu' && (
        <Modal visible animationType="slide" transparent onRequestClose={close}>
          <Pressable accessible={false} style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]} onPress={close}>
            <Pressable
              accessible={false}
              onPress={(e) => e.stopPropagation()}
              style={[styles.sheet, { backgroundColor: colors.parchmentHighlight, paddingHorizontal: spacing.xxl }]}
            >
              <View style={[styles.grabber, { backgroundColor: colors.divider }]} />
              <Text accessibilityRole="header" style={{ fontFamily: titleFont, fontSize: 18, color: colors.ink, textAlign: 'center', marginBottom: spacing.sm }}>
                {pick(lang, LABEL)}
              </Text>
              {row('textSize', pick(lang, SIZE), pick(lang, SIZE_SUB), 'size', true)}
              {row('voice', pick(lang, VOICE), pick(lang, VOICE_SUB), 'voice', false)}
              <Pressable onPress={close} accessibilityRole="button" accessibilityLabel={pick(lang, CLOSE)} style={styles.close}>
                <Text style={{ fontFamily: titleFont, fontSize: 15, color: colors.inkMuted }}>{pick(lang, CLOSE)}</Text>
              </Pressable>
            </Pressable>
          </Pressable>
        </Modal>
      )}
      {open === 'size' && <LazySheet which="size" onClose={close} />}
      {open === 'voice' && <LazySheet which="voice" onClose={close} />}
    </>
  );
}

/** The existing More sheets, loaded on first open so no reader imports them up front. */
function LazySheet({ which, onClose }: { which: 'size' | 'voice'; onClose: () => void }) {
  type SheetType = React.ComponentType<{ visible: boolean; onClose: () => void }>;
  /* eslint-disable @typescript-eslint/no-require-imports */
  const Sheet: SheetType = which === 'size'
    ? (require('./ReadingSizePickerSheet') as { default: SheetType }).default
    : (require('./ReadAloudSettingsSheet') as { default: SheetType }).default;
  /* eslint-enable @typescript-eslint/no-require-imports */
  return <Sheet visible onClose={onClose} />;
}

const styles = StyleSheet.create({
  // 34pt visual, 46pt target with hitSlop (design.md §12) — the ShareButton circle.
  circle: { width: 34, height: 34, borderRadius: 17, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { borderTopLeftRadius: 22, borderTopRightRadius: 22, paddingTop: 10, paddingBottom: 28 },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, marginBottom: 12 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 14, minHeight: 60, paddingVertical: 10 },
  rowText: { flex: 1, gap: 2 },
  close: { alignSelf: 'center', minHeight: 44, minWidth: 88, alignItems: 'center', justifyContent: 'center', marginTop: 6 },
});
