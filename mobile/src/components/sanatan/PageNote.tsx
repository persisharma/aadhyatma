import React, { useEffect, useRef, useState } from 'react';
import { Alert, KeyboardAvoidingView, Modal, Platform, ScrollView, TextInput, View } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { useTheme } from '@/theme/ThemeContext';
import { useGitaLanguage } from '@/data/gita/language';
import { meaningToken } from '@/utils/langType';
import { Action, Copy, Panel, TermHead, useSanatanText } from './Primitives';

/** Mounted with a per-page key. Notes never enter the lesson, playback or share data. */
export default function PageNote({ topicId, page, onEdit }: {
  topicId: string; page: number; onEdit: () => void;
}) {
  const key = `@vedansh/sanatan-note-v1/${topicId}/${page}`;
  const t = useSanatanText();
  const { colors, typography } = useTheme();
  const { lang } = useGitaLanguage();
  const [value, setValue] = useState<string>();
  const [draft, setDraft] = useState<string>();
  const [attempt, retry] = useState(0);
  const [failed, setFailed] = useState(false);
  const [busy, setBusy] = useState(false);
  const writing = useRef(false);
  const mounted = useRef(false);
  useEffect(() => {
    mounted.current = true;
    let active = true;
    setFailed(false);
    AsyncStorage.getItem(key).then(result => {
      if (active) setValue(result ?? '');
    }).catch(() => { if (active) setFailed(true); });
    return () => { active = false; mounted.current = false; };
  }, [key, attempt]);
  if (failed) return <Action label={t(['टिप्पणी फिर लोड करें', 'Retry loading note'])} onPress={() => retry(n => n + 1)} />;
  if (value === undefined) return null;
  const close = () => { if (!writing.current) setDraft(undefined); };
  const save = async () => {
    if (writing.current || draft === undefined) return;
    writing.current = true;
    setBusy(true);
    const trimmed = draft.trim();
    try {
      if (trimmed) await AsyncStorage.setItem(key, trimmed);
      else await AsyncStorage.removeItem(key);
      if (mounted.current) { setValue(trimmed); setDraft(undefined); }
    } catch {
      if (mounted.current) Alert.alert(t(['टिप्पणी सहेजी नहीं गई', 'Could not save note']), t(['फिर प्रयास करें।', 'Please try again.']));
    } finally {
      writing.current = false;
      if (mounted.current) setBusy(false);
    }
  };
  const title = t(['मेरी टिप्पणी', 'My note']);
  return <View style={{ gap: 8 }}>
    {!!value && <Panel><TermHead>{title}</TermHead><Copy>{value}</Copy></Panel>}
    <Action testID="sanatan-edit-note" label={t(value ? ['टिप्पणी बदलें','Edit note'] : ['टिप्पणी जोड़ें','Add note'])}
      onPress={() => { onEdit(); setDraft(value); }} />
    {draft !== undefined && <Modal transparent visible onRequestClose={close} animationType="slide">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={{ flex: 1, backgroundColor: colors.modalBackdrop, justifyContent: 'flex-end' }}>
        <ScrollView keyboardShouldPersistTaps="handled" style={{ flexGrow: 0, backgroundColor: colors.parchmentHighlight,
          borderTopLeftRadius: 22, borderTopRightRadius: 22 }} contentContainerStyle={{ padding: 24, gap: 14, paddingBottom: 40 }}>
          <TermHead>{title}</TermHead>
          <TextInput autoFocus multiline editable={!busy} testID="sanatan-note-input" accessibilityLabel={title}
            maxLength={1500} value={draft} onChangeText={setDraft} textAlignVertical="top"
            style={{ ...meaningToken(lang, typography), minHeight: 120, maxHeight: 240, color: colors.ink,
              backgroundColor: colors.parchmentSoft, borderColor: colors.divider, borderWidth: 1, borderRadius: 12, padding: 12 }} />
          <View style={{ flexDirection: 'row', gap: 8 }}>
            <Action testID="sanatan-note-cancel" disabled={busy} style={{ flex: 1 }} label={t(['रद्द करें','Cancel'])} onPress={close} />
            <Action testID="sanatan-note-save" selected style={{ flex: 1 }} disabled={busy || (!draft.trim() && !value)}
              label={t(!draft.trim() && value ? ['हटाएँ','Delete note'] : ['सहेजें','Save'])} onPress={save} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>}
  </View>;
}
