import React, { useEffect, useRef } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { scriptBodyFont, scriptTitleFont } from '@/utils/langType';

type Props = {
  visible: boolean;
  /** The question, already localized. */
  title: string;
  /** What is affected — a name or label — shown under the title. */
  subject?: string;
  /** What will happen and what stays, already localized. */
  message?: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  onCancel: () => void;
  /** Prefix for `-dialog`, `-confirm`, `-cancel` and `-backdrop` test ids. */
  testID: string;
};

/**
 * The shared confirmation before an action that loses something (design.md
 * §12). Same shape as the Daan register's remove dialog (§78): a centred card
 * that names what goes, a saffron confirm, a plain-text cancel. Backdrop tap,
 * Android Back and the screen-reader escape gesture all cancel; nothing
 * happens until Confirm is pressed. Long text scrolls inside the card so both
 * actions stay reachable at large sizes.
 */
export default function ConfirmDialog({
  visible,
  title,
  subject,
  message,
  confirmLabel,
  cancelLabel,
  onConfirm,
  onCancel,
  testID,
}: Props) {
  const { colors, typography, radii, spacing } = useTheme();
  const { lang } = useGitaLanguage();
  // One confirmation per showing: a second tap that lands before the dialog
  // has closed must not run the action twice (a repeated Back pops two screens).
  const confirmed = useRef(false);
  useEffect(() => {
    if (visible) confirmed.current = false;
  }, [visible]);
  const confirmOnce = () => {
    if (confirmed.current) return;
    confirmed.current = true;
    onConfirm();
  };
  if (!visible) return null;
  const titleFont = scriptTitleFont(lang, typography.readerTitle.fontFamily);
  const bodyFont = scriptBodyFont(lang, typography.meaning.fontFamily);
  return (
    <Modal transparent animationType="fade" onRequestClose={onCancel}>
      <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
        <Pressable testID={`${testID}-backdrop`} accessible={false} style={StyleSheet.absoluteFill} onPress={onCancel} />
        <View
          testID={`${testID}-dialog`}
          accessibilityViewIsModal
          importantForAccessibility="yes"
          onAccessibilityEscape={onCancel}
          style={[styles.card, { backgroundColor: colors.parchment, borderColor: colors.cardActiveBorder, borderRadius: radii.lg }]}
        >
          <ScrollView style={styles.scroll} contentContainerStyle={styles.content}>
            <Text accessibilityRole="header" style={[styles.title, { fontFamily: titleFont, color: colors.ink }]}>
              {title}
            </Text>
            {subject ? (
              <Text testID={`${testID}-subject`} style={[styles.subject, { fontFamily: titleFont, color: colors.ink }]}>
                {subject}
              </Text>
            ) : null}
            {message ? (
              <Text style={[typography.meaning, styles.message, { fontFamily: bodyFont, color: colors.inkSoft, marginTop: subject ? spacing.md : 0 }]}>
                {message}
              </Text>
            ) : null}
          </ScrollView>
          <Pressable
            testID={`${testID}-confirm`}
            accessibilityRole="button"
            accessibilityLabel={confirmLabel}
            onPress={confirmOnce}
            style={({ pressed }) => [styles.primary, { backgroundColor: colors.saffron, borderRadius: radii.md }, pressed && { opacity: 0.85 }]}
          >
            <Text style={{ fontFamily: titleFont, fontSize: 16, color: colors.onPrimary, textAlign: 'center' }}>{confirmLabel}</Text>
          </Pressable>
          <Pressable
            testID={`${testID}-cancel`}
            accessibilityRole="button"
            accessibilityLabel={cancelLabel}
            onPress={onCancel}
            style={({ pressed }) => [styles.cancel, pressed && { opacity: 0.6 }]}
          >
            <Text style={{ fontFamily: bodyFont, fontSize: 15, color: colors.inkMuted, textAlign: 'center' }}>{cancelLabel}</Text>
          </Pressable>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  card: { width: '100%', maxWidth: 420, maxHeight: '90%', padding: 20, borderWidth: 1 },
  scroll: { flexGrow: 0, flexShrink: 1 },
  content: { paddingBottom: 20 },
  title: { fontSize: 20, lineHeight: 30, textAlign: 'center', marginBottom: 12 },
  subject: { fontSize: 16, lineHeight: 25, textAlign: 'center' },
  message: { textAlign: 'center' },
  primary: { minHeight: 48, paddingVertical: 12, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  cancel: { minHeight: 48, padding: 12, alignItems: 'center', justifyContent: 'center' },
});
