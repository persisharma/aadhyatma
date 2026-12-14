import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AccessibilityInfo, findNodeHandle, KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useGitaLanguage } from '@/data/gita/language';
import { useTheme } from '@/theme/ThemeContext';
import { cardFontByLang } from '@/utils/langType';
import { pick, type LocalizedStrings } from '@/utils/localize';
import { parseVerseNumber } from './GitaVerseJumpSheet';

export const PAGE_JUMP_LABEL = { hi: 'पृष्ठ पर जाएँ', en: 'Go to page', gu: 'પૃષ્ઠ પર જાઓ', kn: 'ಪುಟಕ್ಕೆ ಹೋಗಿ', mr: 'पृष्ठावर जा', te: 'పేజీకి వెళ్లండి' };
const PAGE = { hi: 'पृष्ठ', en: 'Page', gu: 'પૃષ્ઠ', kn: 'ಪುಟ', mr: 'पृष्ठ', te: 'పేజీ' };

/**
 * A text of up to this many pages draws one cell per page. A longer one (a
 * Valmiki kāṇḍa has 2,187–5,569) draws only a window of this many cells around
 * the chosen page: thousands of Pressables in one ScrollView stall a low-end
 * Android phone for seconds when the sheet opens.
 */
export const PAGE_GRID_LIMIT = 120;
const PAGE_GRID_WINDOW = 60;

/**
 * Named divisions of a long text (Valmiki: sargas). `starts[i]` is the 0-based
 * page where division `i + 1` begins, or -1 when it has no page. Both labels are
 * supplied by the reader, already authored in every reading language.
 */
export type PageJumpSections = {
  starts: readonly number[];
  label: LocalizedStrings;
  itemLabel: LocalizedStrings;
};

/** Divisions that really have a page, with their 1-based number, first page and length. */
export function resolveSections(starts: readonly number[], total: number): { number: number; start: number; count: number }[] {
  const valid = starts
    .map((start, index) => ({ number: index + 1, start }))
    .filter(({ start }) => Number.isSafeInteger(start) && start >= 0 && start < total)
    .sort((a, b) => a.start - b.start);
  return valid
    .map((section, index) => ({ ...section, count: (valid[index + 1]?.start ?? total) - section.start }))
    .filter((section) => section.count > 0);
}

/**
 * The page picker every paged reader opens from its counter (design.md §94).
 * It is the Gita verse sheet without the chapter field: choose a page from the
 * grid or type its number, then open it. A reader whose pages have names (a
 * short prose lesson) passes `titles` and gets one named row per page instead.
 *
 * Mounted per opening, so a cancelled draft never leaks into a later visit.
 */
export default function PageJumpSheet({ current, total, titles, sections, onClose, onOpen }: {
  /** 1-based page on screen. */
  current: number;
  total: number;
  /** Already localized, one per page. Ignored unless there is one for every page. */
  titles?: string[];
  /** A division + item picker for a long text (sarga + shloka), beside the page number. */
  sections?: PageJumpSections;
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
  const divisions = useMemo(() => (named || !sections ? [] : resolveSections(sections.starts, total)), [named, sections, total]);
  // What the reader typed in the item field, until it is a valid item number.
  const [itemDraft, setItemDraft] = useState<string | null>(null);
  const page = parseVerseNumber(input, total);
  let division: (typeof divisions)[number] | undefined;
  if (page != null) for (const d of divisions) { if (d.start < page) division = d; else break; }
  const itemInvalid = itemDraft != null && (division == null || parseVerseNumber(itemDraft, division.count) == null);
  const selected = itemInvalid ? null : page;
  // The grid draws every page of a short text, and a fixed window of a long one.
  // The window moves only when the chosen page leaves it, so cells do not shift
  // under the finger while tapping.
  const [anchor, setAnchor] = useState(current);
  const windowed = total > PAGE_GRID_LIMIT;
  const first = windowed ? Math.max(1, Math.min(anchor - Math.floor(PAGE_GRID_WINDOW / 3), total - PAGE_GRID_WINDOW + 1)) : 1;
  const last = windowed ? Math.min(total, first + PAGE_GRID_WINDOW - 1) : total;
  useEffect(() => {
    if (windowed && page != null && (page < first || page > last)) setAnchor(page);
  }, [windowed, page, first, last]);
  const pages = useMemo(() => Array.from({ length: Math.max(0, last - first + 1) }, (_, index) => first + index), [first, last]);
  const revealSelection = useCallback(() => {
    const y = selected == null ? undefined : positions.current.get(selected);
    if (y != null) gridRef.current?.scrollTo({ y: Math.max(0, y - 60), animated: false });
  }, [selected]);
  useEffect(revealSelection, [revealSelection]);
  const body = { ...typography.catalogBody, fontFamily: cardFontByLang(lang), color: colors.ink };
  const label = { ...body, color: colors.inkMuted };
  const item = division && selected != null ? selected - division.start : null;
  const sectionWord = sections ? pick(lang, sections.label) : '';
  const itemWord = sections ? pick(lang, sections.itemLabel) : '';
  const place = division && item != null ? `${sectionWord} ${division.number} · ${itemWord} ${item}` : null;
  const openLabel = selected == null ? pick(lang, PAGE_JUMP_LABEL) : place != null ? pick(lang, {
    hi: `${place} खोलें`, en: `Open ${place}`, gu: `${place} ખોલો`, kn: `${place} ತೆರೆಯಿರಿ`, mr: `${place} उघडा`, te: `${place} తెరవండి`,
  }) : pick(lang, {
    hi: `पृष्ठ ${selected} खोलें`, en: `Open page ${selected}`, gu: `પૃષ્ઠ ${selected} ખોલો`, kn: `ಪುಟ ${selected} ತೆರೆಯಿರಿ`,
    mr: `पृष्ठ ${selected} उघडा`, te: `పేజీ ${selected} తెరవండి`,
  });
  const open = () => { if (selected != null) onOpen(selected); };

  return <Modal transparent animationType="fade" onRequestClose={onClose} onShow={() => {
    const node = findNodeHandle(titleRef.current);
    if (node != null) AccessibilityInfo.setAccessibilityFocus(node);
  }}>
    <KeyboardAvoidingView style={styles.overlay} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <Pressable testID="page-jump-backdrop" accessible={false} onPress={onClose} style={[StyleSheet.absoluteFill, { backgroundColor: colors.modalBackdrop }]} />
      <View testID="page-jump-sheet" accessibilityViewIsModal onAccessibilityEscape={onClose} style={[styles.sheet, { backgroundColor: colors.parchmentHighlight, borderColor: colors.divider, marginTop: insets.top + 12, paddingBottom: Math.max(insets.bottom, 12) }]}>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={styles.content}>
          <Text ref={titleRef} accessible accessibilityRole="header" style={[body, typography.catalogTitle, styles.heading]}>{pick(lang, PAGE_JUMP_LABEL)}</Text>
          {divisions.length > 0 && <View>
            <Text style={label}>{sectionWord} · 1–{divisions[divisions.length - 1].number}</Text>
            <ScrollView nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.sections}><View style={styles.grid}>
              {divisions.map(d => {
                const active = division?.number === d.number;
                return <Pressable key={d.number} testID={`page-jump-section-${d.number}`}
                  accessibilityRole="button" accessibilityLabel={`${sectionWord} ${d.number}`}
                  accessibilityState={{ selected: active }} onPress={() => { setItemDraft(null); setInput(String(d.start + 1)); }}
                  style={[styles.cell, { borderColor: colors.divider, backgroundColor: active ? colors.saffronDeep : colors.parchmentSoft }]}>
                  <Text style={[body, { color: active ? colors.onPrimary : colors.ink }]}>{d.number}</Text>
                </Pressable>;
              })}
            </View></ScrollView>
            {division && <>
              <Text style={[label, styles.fieldGap]}>{itemWord} · 1–{division.count}</Text>
              <TextInput testID="page-jump-item-input" accessibilityLabel={itemWord}
                value={itemDraft ?? String(page! - division.start)}
                onChangeText={text => {
                  const number = parseVerseNumber(text, division.count);
                  if (number == null) { setItemDraft(text); return; }
                  setItemDraft(null);
                  setInput(String(division.start + number));
                }}
                keyboardType="number-pad" returnKeyType="done" onSubmitEditing={open} maxLength={8} style={[body, styles.control, { borderColor: colors.saffronDeep }]} />
            </>}
          </View>}
          {!named && <View>
            <Text style={label}>{pick(lang, PAGE)} · 1–{total}</Text>
            <TextInput testID="page-jump-input" accessibilityLabel={pick(lang, PAGE)} value={input} onChangeText={text => { setItemDraft(null); setInput(text); }} keyboardType="number-pad" returnKeyType="done" onSubmitEditing={open} maxLength={8} style={[body, styles.control, { borderColor: colors.saffronDeep }]} />
          </View>}
          {selected == null && <Text accessibilityLiveRegion="polite" style={[body, { color: colors.avoidDeep }]}>{itemInvalid && division ? pick(lang, {
            hi: `1 से ${division.count} तक ${itemWord} संख्या डालें।`, en: `Enter a ${itemWord.toLowerCase()} from 1 to ${division.count}.`,
            gu: `1 થી ${division.count} સુધીનો ${itemWord} નંબર લખો.`, kn: `1 ರಿಂದ ${division.count} ರವರೆಗಿನ ${itemWord} ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.`,
            mr: `1 ते ${division.count} पर्यंत ${itemWord} क्रमांक टाका.`, te: `1 నుండి ${division.count} వరకు ${itemWord} సంఖ్యను నమోదు చేయండి.`,
          }) : pick(lang, {
            hi: `1 से ${total} तक पृष्ठ संख्या डालें।`, en: `Enter a page from 1 to ${total}.`,
            gu: `1 થી ${total} સુધીનો પૃષ્ઠ નંબર લખો.`, kn: `1 ರಿಂದ ${total} ರವರೆಗಿನ ಪುಟ ಸಂಖ್ಯೆ ನಮೂದಿಸಿ.`,
            mr: `1 ते ${total} पर्यंत पृष्ठ क्रमांक टाका.`, te: `1 నుండి ${total} వరకు పేజీ సంఖ్యను నమోదు చేయండి.`,
          })}</Text>}
          {divisions.length === 0 && <ScrollView ref={gridRef} nestedScrollEnabled keyboardShouldPersistTaps="handled" style={styles.choices} onContentSizeChange={revealSelection}><View style={styles.grid}>
            {pages.map(number => {
              const active = selected === number;
              return <Pressable key={number} testID={`page-jump-page-${number}`}
                onLayout={event => { positions.current.set(number, event.nativeEvent.layout.y); if (active) revealSelection(); }}
                accessibilityRole="button" accessibilityLabel={named ? `${pick(lang, PAGE)} ${number}. ${titles[number - 1]}` : `${pick(lang, PAGE)} ${number}`}
                accessibilityState={{ selected: active }} onPress={() => setInput(String(number))}
                style={[named ? styles.row : styles.cell, { borderColor: colors.divider, backgroundColor: active ? colors.saffronDeep : colors.parchmentSoft }]}>
                <Text style={[body, { color: active ? colors.onPrimary : colors.ink }]}>{named ? `${number} · ${titles[number - 1]}` : number}</Text>
              </Pressable>;
            })}
          </View></ScrollView>}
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
  sections: { maxHeight: 200, marginTop: 4 },
  fieldGap: { marginTop: 12 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  cell: { minWidth: 48, minHeight: 48, flexBasis: '21%', flexGrow: 1, padding: 8, borderWidth: 1, borderRadius: 10, alignItems: 'center', justifyContent: 'center' },
  row: { minHeight: 48, flexBasis: '100%', padding: 12, borderWidth: 1, borderRadius: 10, justifyContent: 'center' },
  action: { minHeight: 48, padding: 12, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
});
