import React, { useCallback, useEffect, useRef, useState } from 'react';
import { AccessibilityInfo, findNodeHandle, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, useWindowDimensions, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { cardFontByLang } from '@/utils/langType';
import { pick } from '@/utils/localize';
import { parseVerseNumber } from './GitaVerseJumpSheet';

export const PAGE_JUMP_LABEL = { hi: 'पृष्ठ पर जाएँ', en: 'Go to page', gu: 'પૃષ્ઠ પર જાઓ', kn: 'ಪುಟಕ್ಕೆ ಹೋಗಿ', mr: 'पृष्ठावर जा', te: 'పేజీకి వెళ్లండి' };
// Short readers retain individually measured cells. Long grids measure rows arithmetically.
const FULL_GRID_LIMIT = 48;
const GRID_HEIGHT = 240;
const OVERSCAN_ROWS = 3;
const PAGE = { hi: 'पृष्ठ', en: 'Page', gu: 'પૃષ્ઠ', kn: 'ಪುಟ', mr: 'पृष्ठ', te: 'పేజీ' };

/**
 * The page picker every paged reader opens from its counter (design.md §94).
 * It is the Gita verse sheet without the chapter field: choose a page from the
 * grid or type its number, then open it. A reader whose pages have names (a
 * short prose lesson) passes `titles` and gets one named row per page instead.
 *
 * Mounted per opening, so a cancelled draft never leaks into a later visit.
 */
export default function PageJumpSheet({ current, total, titles, onClose, onOpen }: {
  /** 1-based page on screen. */
  current: number;
  total: number;
  /** Already localized, one per page. Ignored unless there is one for every page. */
  titles?: string[];
  onClose: () => void;
  /** Called with a 1-based page. */
  onOpen: (page: number) => void;
}) {
  const { lang } = useGitaLanguage();
  const { colors, typography } = useTheme();
  const insets = useSafeAreaInsets();
  const [input, setInput] = useState(String(current));
  const titleRef = useRef<Text>(null);
  const gridRef = useRef<ScrollView>(null);
  const positions = useRef(new Map<number, number>());
  const named = titles != null && titles.length === total;
  const selected = parseVerseNumber(input, total);
  const windowed = !named && total > FULL_GRID_LIMIT;
  const { width, fontScale } = useWindowDimensions();
  const body = { ...typography.catalogBody, fontFamily: cardFontByLang(lang), color: colors.ink };
  const scale = fontScale || 1;
  const [measuredWidth, setMeasuredWidth] = useState(0);
  const gridWidth = measuredWidth || Math.max(48, width - 70);
  const minCellWidth = Math.max(48, String(total).length * body.fontSize * scale + 18);
  const columns = Math.max(1, Math.min(4, Math.floor((gridWidth + 8) / (minCellWidth + 8))));
  const cellWidth = (gridWidth + 8) / columns - 8;
  const stride = Math.max(48, Math.ceil((body.lineHeight ?? body.fontSize * 1.5) * scale) + 18) + 8;
  const rows = Math.ceil(total / columns);
  const offsetFor = (page: number) => Math.min(Math.max(0, rows * stride - GRID_HEIGHT),
    Math.max(0, (Math.floor((page - 1) / columns) - 1) * stride));
  const [viewportRow, setViewportRow] = useState(() => Math.floor(offsetFor(current) / stride));
  const pendingPage = useRef(current);
  const firstRow = Math.max(0, viewportRow - OVERSCAN_ROWS);
  const lastRow = Math.min(rows, viewportRow + Math.ceil(GRID_HEIGHT / stride) + 1 + OVERSCAN_ROWS);
  const first = windowed ? firstRow * columns + 1 : 1;
  const count = windowed ? Math.max(0, Math.min(total + 1 - first, (lastRow - firstRow) * columns)) : total;
  const scrollToPage = (page: number) => {
    const y = offsetFor(page);
    setViewportRow(Math.floor(y / stride));
    gridRef.current?.scrollTo({ y, animated: false });
  };
  const edit = (value: string) => {
    setInput(value);
    const page = parseVerseNumber(value, total);
    if (windowed && page != null) {
      pendingPage.current = page;
      scrollToPage(page);
    }
  };
  const revealSelection = useCallback(() => {
    const y = selected == null ? undefined : positions.current.get(selected);
    if (y != null) gridRef.current?.scrollTo({ y: Math.max(0, y - 60), animated: false });
  }, [selected]);
  useEffect(revealSelection, [revealSelection]);
  const label = { ...body, color: colors.inkMuted };
  const openLabel = selected == null ? pick(lang, PAGE_JUMP_LABEL) : pick(lang, {
    hi: `पृष्ठ ${selected} खोलें`, en: `Open page ${selected}`, gu: `પૃષ્ઠ ${selected} ખોલો`, kn: `ಪುಟ ${selected} ತೆರೆಯಿರಿ`,
    mr: `पृष्ठ ${selected} उघडा`, te: `పేజీ ${selected} తెరవండి`,
  });
  const open = () => { if (selected != null) onOpen(selected); };

  const grid = <View style={windowed ? [styles.grid, { height: rows * stride }] : styles.grid}>
    {Array.from({ length: count }, (_, index) => {
      const number = first + index;
      const active = selected === number;
      return <Pressable key={number} testID={`page-jump-page-${number}`}
        onLayout={windowed ? undefined : event => { positions.current.set(number, event.nativeEvent.layout.y); if (active) revealSelection(); }}
        accessibilityRole="button" accessibilityLabel={named ? `${pick(lang, PAGE)} ${number}. ${titles[number - 1]}` : `${pick(lang, PAGE)} ${number}`}
        accessibilityState={{ selected: active }} onPress={() => { pendingPage.current = number; setInput(String(number)); }}
        style={[named ? styles.row : styles.cell, windowed && {
          position: 'absolute', left: ((number - 1) % columns) * (cellWidth + 8),
          top: Math.floor((number - 1) / columns) * stride, width: cellWidth, height: stride - 8, paddingHorizontal: 4,
        }, { borderColor: colors.divider, backgroundColor: active ? colors.saffronDeep : colors.parchmentSoft }]}>
        <Text style={[body, { color: active ? colors.onPrimary : colors.ink }]}>{named ? `${number} · ${titles[number - 1]}` : number}</Text>
      </Pressable>;
    })}
  </View>;

  return <Modal transparent animationType="fade" onRequestClose={onClose} onShow={() => {
    const node = findNodeHandle(titleRef.current);
    if (node != null) AccessibilityInfo.setAccessibilityFocus(node);
  }}>
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Pressable testID="page-jump-backdrop" accessible={false} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.modalBackdrop }]} />
      <View testID="page-jump-sheet" accessibilityViewIsModal onAccessibilityEscape={onClose} style={[styles.sheet, { backgroundColor: colors.parchmentHighlight, borderColor: colors.divider, marginTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 12) }]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text ref={titleRef} accessible accessibilityRole="header" style={[body, typography.catalogTitle, styles.heading]}>{pick(lang, PAGE_JUMP_LABEL)}</Text>
          {!named && <View>
            <Text style={label}>{pick(lang, PAGE)} · 1–{total}</Text>
            <TextInput testID="page-jump-input" accessibilityLabel={pick(lang, PAGE)} value={input} onChangeText={edit} keyboardType="number-pad" returnKeyType="done" onSubmitEditing={open} maxLength={8} style={[body, styles.control, { borderColor: colors.saffronDeep }]} />
          </View>}
          {selected == null && <Text accessibilityLiveRegion="polite" style={[body, { color: colors.avoidDeep }]}>{pick(lang, {
            hi: `1 से ${total} तक पृष्ठ संख्या डालें।`, en: `Enter a page from 1 to ${total}.`,
            gu: `1 થી ${total} સુધીનો પૃષ્ઠ નંબર લખો.`, kn: `1 ರಿಂದ ${total} ರವರೆಗಿನ ಪುಟ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.`,
            mr: `1 ते ${total} पर्यंत पृष्ठ क्रमांक टाका.`, te: `1 నుండి ${total} వరకు పేజీ సంఖ్యను నమోదు చేయండి.`,
          })}</Text>}
          {windowed ? <ScrollView testID="page-jump-grid" ref={gridRef} nestedScrollEnabled keyboardShouldPersistTaps="handled"
            style={{ height: GRID_HEIGHT }} onLayout={event => setMeasuredWidth(event.nativeEvent.layout.width)} scrollEventThrottle={16}
            onContentSizeChange={() => scrollToPage(selected ?? pendingPage.current)}
            onScroll={event => {
              const y = Math.max(0, Math.min(rows * stride - GRID_HEIGHT, event.nativeEvent.contentOffset.y));
              setViewportRow(Math.floor(y / stride));
            }}>{grid}</ScrollView> : <ScrollView ref={gridRef} nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.choices} onContentSizeChange={revealSelection}>{grid}</ScrollView>}
          <Pressable testID="page-jump-open" accessibilityRole="button" accessibilityState={{ disabled: selected == null }} disabled={selected == null} onPress={open} style={[styles.action, { backgroundColor: colors.saffronDeep, opacity: selected == null ? 0.5 : 1 }]}>
            <Text style={[body, { color: colors.onPrimary, textAlign: 'center' }]}>{openLabel}</Text>
          </Pressable>
          <Pressable testID="page-jump-cancel" accessibilityRole="button" onPress={onClose} style={styles.action}>
            <Text style={[body, { color: colors.saffronDeep }]}>{pick(lang, { hi: 'रद्द करें', en: 'Cancel', gu: 'રદ કરો', kn: 'ರದ್ದುಮಾಡಿ', mr: 'रद्द करा', te: 'రద్దు చేయండి' })}</Text>
          </Pressable>
        </ScrollView>
      </View>
    </KeyboardAvoidingView>
  </Modal>;
}

// Same geometry as GitaVerseJumpSheet, so the two pickers read as one control.
const styles = StyleSheet.create({
  overlay: { flex: 1, justifyContent: 'center', padding: 16 },
  sheet: { maxHeight: '90%', borderWidth: 1, borderRadius: 22 },
  content: { padding: 18, gap: 12 },
  heading: { textAlign: 'center' },
  control: { minHeight: 48, borderWidth: 1, borderRadius: 14, padding: 12, justifyContent: 'center', marginTop: 4 },
  choices: { maxHeight: 240 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { minWidth: 48, minHeight: 48, flexBasis: '21%', flexGrow: 1, padding: 8, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 48, flexBasis: '100%', padding: 12, borderWidth: 1, borderRadius: 10, justifyContent: 'center' },
  action: { minHeight: 48, padding: 12, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
