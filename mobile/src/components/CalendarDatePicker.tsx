import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Keyboard,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';

import type { Lang } from '@/data/gita/language';
import { buildCalendarMonth, calendarWeeks } from '@/panchang/calendarGrid';
import { useTheme } from '@/theme/ThemeContext';
import { fontFamilies } from '@/theme/typography';
import { contentByLang, isDevanagariLang } from '@/utils/localize';
import { scriptTitleFont } from '@/utils/langType';
import { transliterateDevanagari } from '@/utils/transliterate';

type Props = {
  visible: boolean;
  /** Current value as `YYYY-MM-DD`, or '' when unset. */
  value: string;
  lang: Lang;
  /** Localized sheet title. Defaults to the birth-date wording used by Jyotish. */
  title?: string;
  minDate?: string;
  maxDate?: string;
  onSelect: (date: string) => void;
  onClose: () => void;
  /**
   * `month` is the month-and-year jump the Panchang month title opens
   * (design.md §33): the sheet shows only the month chips and the year list,
   * and choosing a month reports its first day (`YYYY-MM-01`) and closes. No
   * day is chosen here, so there is no day grid and no Confirm.
   */
  mode?: 'date' | 'month';
};

// English month names are the a11y/Maestro anchor (stable across languages, §3.0).
const MONTHS_EN = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
const MONTHS_HI = [
  'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
];
// Authored short names for the month chips. Each stops on a whole akshara: a
// fixed-length slice of the full name cut conjuncts in half (अक्टूबर → "अक्")
// and dropped the anusvara from its syllable (सितंबर → "सित").
const MONTHS_SHORT_HI = [
  'जन', 'फ़र', 'मार्च', 'अप्रैल', 'मई', 'जून',
  'जुला', 'अग', 'सितं', 'अक्टू', 'नवं', 'दिसं',
];
const WEEKDAYS_EN = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];
const WEEKDAYS_HI = ['र', 'सो', 'मं', 'बु', 'गु', 'शु', 'श'];

function todayKey(): string {
  // The IST civil day — consistent with the rest of the Jyotish stack.
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
}

function monthLabel(monthIndex: number, lang: Lang): string {
  if (lang === 'en') return MONTHS_EN[monthIndex];
  if (isDevanagariLang(lang)) return MONTHS_HI[monthIndex];
  return transliterateDevanagari(MONTHS_HI[monthIndex], lang);
}

/** The label on a month chip in the month-and-year view. */
export function monthChipLabel(monthIndex: number, lang: Lang): string {
  if (lang === 'en') return MONTHS_EN[monthIndex].slice(0, 3);
  if (isDevanagariLang(lang)) return MONTHS_SHORT_HI[monthIndex];
  return transliterateDevanagari(MONTHS_SHORT_HI[monthIndex], lang);
}

/** The first year of each decade in range, newest first — the year list's jump chips. */
export function decadeStarts(minYear: number, maxYear: number): number[] {
  const decades: number[] = [];
  for (let decade = Math.floor(maxYear / 10) * 10; decade + 9 >= minYear; decade -= 10) decades.push(decade);
  return decades;
}

function parseKey(key: string): { year: number; month: number; day: number } | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  return { year: Number(match[1]), month: Number(match[2]) - 1, day: Number(match[3]) };
}

export default function CalendarDatePicker({
  visible,
  value,
  lang,
  title,
  minDate = '1900-01-01',
  maxDate,
  onSelect,
  onClose,
  mode = 'date',
}: Props) {
  const monthMode = mode === 'month';
  const { colors, typography, spacing, radii } = useTheme();
  const resolvedMax = maxDate ?? todayKey();
  const minYear = Number(minDate.slice(0, 4));
  const maxYear = Number(resolvedMax.slice(0, 4));

  const [visibleYear, setVisibleYear] = useState(0);
  const [visibleMonth, setVisibleMonth] = useState(0);
  const [selectedKey, setSelectedKey] = useState('');
  const [yearListOpen, setYearListOpen] = useState(false);
  const decades = useMemo(() => decadeStarts(minYear, maxYear), [minYear, maxYear]);
  // Measured, not assumed: a row grows with enlarged system text.
  const yearRowHeight = useRef(48);
  const yearListRef = useRef<ScrollView>(null);
  // The list opens on the year in view. One jump per opening: a later layout
  // pass (rotation, font change) must not pull the list back while it is used.
  const yearListPlaced = useRef(false);
  useEffect(() => {
    // Month mode keeps the list open, so closing the sheet must reset it too.
    if (!yearListOpen || !visible) yearListPlaced.current = false;
  }, [yearListOpen, visible]);

  // Reset to the value's month each time the sheet opens (empty → land on max).
  useEffect(() => {
    if (!visible) return;
    const anchor = parseKey(value) ?? parseKey(resolvedMax)!;
    setVisibleYear(anchor.year);
    setVisibleMonth(anchor.month);
    setSelectedKey(parseKey(value) ? value : '');
    setYearListOpen(monthMode);
  }, [visible, value, resolvedMax, monthMode]);

  const cells = useMemo(() => {
    const visibleMonthDate = new Date(visibleYear, visibleMonth, 1);
    const selected = parseKey(selectedKey);
    const selectedDate = selected
      ? new Date(selected.year, selected.month, selected.day)
      : visibleMonthDate;
    return buildCalendarMonth({ visibleMonth: visibleMonthDate, selectedDate, today: new Date() });
  }, [visibleYear, visibleMonth, selectedKey]);
  // Weeks, not one wrapping 42-cell row — see `calendarWeeks`.
  const weeks = useMemo(() => calendarWeeks(cells), [cells]);

  const goMonth = (delta: number) => {
    const next = new Date(visibleYear, visibleMonth + delta, 1);
    setVisibleYear(next.getFullYear());
    setVisibleMonth(next.getMonth());
  };

  const confirmable = Boolean(selectedKey) && selectedKey >= minDate && selectedKey <= resolvedMax;

  const monthTitle = `${monthLabel(visibleMonth, lang)} ${visibleYear}`;
  const monthTitleEn = `${MONTHS_EN[visibleMonth]} ${visibleYear}`;
  const weekdays = lang === 'en'
    ? WEEKDAYS_EN
    : isDevanagariLang(lang)
      ? WEEKDAYS_HI
      : WEEKDAYS_HI.map((d) => transliterateDevanagari(d, lang));

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={onClose}
      onDismiss={Keyboard.dismiss}
      accessibilityViewIsModal
    >
      <View style={[styles.backdrop, { backgroundColor: colors.modalBackdrop }]}>
        <SafeAreaView
          edges={['bottom']}
          style={[
            styles.sheet,
            { backgroundColor: colors.parchment, borderTopLeftRadius: radii.lg, borderTopRightRadius: radii.lg },
          ]}
        >
          <View style={[styles.header, { paddingHorizontal: spacing.xxl, borderBottomColor: colors.divider }]}>
            <Text style={{ color: colors.ink, fontFamily: scriptTitleFont(lang, typography.readerTitle.fontFamily), fontSize: 18 }}>
              {title ?? contentByLang(lang, 'जन्म तिथि चुनें', 'Choose birth date')}
            </Text>
            <Pressable onPress={onClose} accessibilityRole="button" accessibilityLabel="Close date picker" hitSlop={10}>
              <Text style={{ color: colors.saffronDeep, fontSize: 24 }}>×</Text>
            </Pressable>
          </View>

          <View style={[styles.body, { paddingHorizontal: spacing.xxl }]}>
            <View style={styles.navRow}>
              <Pressable
                onPress={() => goMonth(-1)}
                disabled={yearListOpen}
                accessibilityRole="button"
                accessibilityLabel="Previous month"
                hitSlop={10}
                style={({ pressed }) => [styles.navArrow, pressed && { opacity: 0.5 }]}
              >
                <Text style={[styles.navArrowText, { color: colors.saffronDeep }]}>‹</Text>
              </Pressable>
              <Pressable
                onPress={() => setYearListOpen((open) => !open)}
                disabled={monthMode}
                accessibilityRole="button"
                accessibilityLabel={monthMode ? monthTitleEn : `${monthTitleEn}, tap to change year`}
                style={({ pressed }) => [styles.monthTitle, pressed && { opacity: 0.6 }]}
              >
                <Text style={{ color: colors.ink, fontFamily: fontFamilies.interSemiBold, fontSize: 16 }}>
                  {monthTitle}{monthMode ? '' : yearListOpen ? ' ▴' : ' ▾'}
                </Text>
              </Pressable>
              <Pressable
                onPress={() => goMonth(1)}
                disabled={yearListOpen}
                accessibilityRole="button"
                accessibilityLabel="Next month"
                hitSlop={10}
                style={({ pressed }) => [styles.navArrow, pressed && { opacity: 0.5 }]}
              >
                <Text style={[styles.navArrowText, { color: colors.saffronDeep }]}>›</Text>
              </Pressable>
            </View>

            {yearListOpen ? (
              <>
                <View style={styles.monthStrip}>
                  {MONTHS_EN.map((name, index) => {
                    const selected = index === visibleMonth;
                    return (
                      <Pressable
                        key={name}
                        testID={`calendar-month-${index + 1}`}
                        onPress={() => {
                          setVisibleMonth(index);
                          if (!monthMode) return;
                          onSelect(`${visibleYear}-${String(index + 1).padStart(2, '0')}-01`);
                          onClose();
                        }}
                        accessibilityRole="button"
                        accessibilityLabel={`Month ${name}`}
                        accessibilityState={{ selected }}
                        style={({ pressed }) => [
                          styles.monthChip,
                          monthMode && styles.monthChipLarge,
                          { borderColor: selected ? colors.saffron : colors.divider, borderRadius: radii.pill },
                          selected && { backgroundColor: colors.saffronTint },
                          pressed && { opacity: 0.7 },
                        ]}
                      >
                        <Text
                          style={{
                            color: selected ? colors.saffronDeep : colors.inkMuted,
                            fontFamily: fontFamilies.interSemiBold,
                            fontSize: 12,
                          }}
                        >
                          {monthChipLabel(index, lang)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
                {/* A birth year decades back is one tap away instead of a long scroll.
                    The month jump spans about two decades, so it needs no strip. */}
                {!monthMode && <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  keyboardShouldPersistTaps="handled"
                  style={styles.decadeStrip}
                  contentContainerStyle={styles.decadeStripContent}
                >
                  {decades.map((decade) => {
                    const from = Math.max(decade, minYear);
                    const to = Math.min(decade + 9, maxYear);
                    const selected = visibleYear >= from && visibleYear <= to;
                    return (
                      <Pressable
                        key={decade}
                        testID={`calendar-decade-${decade}`}
                        onPress={() => yearListRef.current?.scrollTo({ y: (maxYear - to) * yearRowHeight.current, animated: false })}
                        accessibilityRole="button"
                        accessibilityLabel={`Years ${from} to ${to}`}
                        accessibilityState={{ selected }}
                        style={({ pressed }) => [
                          styles.decadeChip,
                          { borderColor: selected ? colors.saffron : colors.divider, borderRadius: radii.pill },
                          selected && { backgroundColor: colors.saffronTint },
                          pressed && { opacity: 0.7 },
                        ]}
                      >
                        <Text
                          style={{
                            color: selected ? colors.saffronDeep : colors.inkMuted,
                            fontFamily: fontFamilies.interSemiBold,
                            fontSize: 12,
                          }}
                        >
                          {`${from}–${String(to).slice(2)}`}
                        </Text>
                      </Pressable>
                    );
                  })}
                </ScrollView>}
                <ScrollView ref={yearListRef} testID="calendar-year-list" style={styles.yearList} keyboardShouldPersistTaps="handled">
                {Array.from({ length: maxYear - minYear + 1 }, (_, i) => maxYear - i).map((year) => {
                  const selected = year === visibleYear;
                  return (
                    <Pressable
                      key={year}
                      testID={`calendar-year-${year}`}
                      onPress={() => {
                        setVisibleYear(year);
                        // Month mode keeps the list open: the month chip is the choice.
                        if (!monthMode) setYearListOpen(false);
                      }}
                      onLayout={selected ? (event) => {
                        const { y, height } = event.nativeEvent.layout;
                        if (height > 0) yearRowHeight.current = height;
                        if (yearListPlaced.current) return;
                        yearListPlaced.current = true;
                        // Open on the year in view, with one row of context above it.
                        yearListRef.current?.scrollTo({ y: Math.max(0, y - height), animated: false });
                      } : undefined}
                      accessibilityRole="button"
                      accessibilityLabel={`Year ${year}`}
                      accessibilityState={{ selected }}
                      style={({ pressed }) => [
                        styles.yearRow,
                        { borderBottomColor: colors.divider },
                        selected && { backgroundColor: colors.saffronTint },
                        pressed && { opacity: 0.7 },
                      ]}
                    >
                      <Text
                        style={{
                          color: selected ? colors.saffronDeep : colors.ink,
                          fontFamily: selected ? fontFamilies.interSemiBold : fontFamilies.inter,
                          fontSize: 16,
                          textAlign: 'center',
                        }}
                      >
                        {year}
                      </Text>
                    </Pressable>
                  );
                })}
                </ScrollView>
              </>
            ) : (
              <>
                <View style={styles.weekRow}>
                  {weekdays.map((day, index) => (
                    <Text key={index} style={[styles.weekday, { color: colors.inkMuted }]}>
                      {day}
                    </Text>
                  ))}
                </View>
                {weeks.map((week, weekIndex) => (
                <View key={week[0].key} testID={`calendar-week-${weekIndex}`} style={styles.dayRow}>
                  {week.map((cell) => {
                    if (!cell.isCurrentMonth) {
                      return <View key={cell.key} style={styles.cell} />;
                    }
                    const disabled = cell.key < minDate || cell.key > resolvedMax;
                    const selected = cell.key === selectedKey;
                    return (
                      <Pressable
                        key={cell.key}
                        testID={`calendar-day-${cell.key}`}
                        onPress={() => setSelectedKey(cell.key)}
                        disabled={disabled}
                        accessibilityRole="button"
                        accessibilityState={{ selected, disabled }}
                        accessibilityLabel={`${cell.date.getDate()} ${MONTHS_EN[cell.date.getMonth()]} ${cell.date.getFullYear()}${cell.isToday ? ', Today' : ''}`}
                        style={styles.cell}
                      >
                        <View
                          style={[
                            styles.dayPill,
                            selected && { backgroundColor: colors.saffronTint, borderRadius: radii.pill },
                          ]}
                        >
                          <Text
                            style={{
                              color: disabled ? colors.divider : selected ? colors.saffronDeep : colors.ink,
                              fontFamily: selected ? fontFamilies.interSemiBold : fontFamilies.inter,
                              fontSize: 15,
                            }}
                          >
                            {cell.date.getDate()}
                          </Text>
                        </View>
                      </Pressable>
                    );
                  })}
                </View>
                ))}
              </>
            )}

            <View style={styles.footer}>
              <Pressable
                onPress={onClose}
                accessibilityRole="button"
                accessibilityLabel="Cancel"
                style={styles.cancel}
              >
                <Text style={{ color: colors.saffronDeep, fontFamily: fontFamilies.interSemiBold, fontSize: 14 }}>
                  {contentByLang(lang, 'रद्द करें', 'Cancel')}
                </Text>
              </Pressable>
              {!monthMode && <Pressable
                onPress={() => {
                  if (!confirmable) return;
                  onSelect(selectedKey);
                  onClose();
                }}
                disabled={!confirmable}
                accessibilityRole="button"
                accessibilityLabel="Confirm date"
                style={({ pressed }) => [
                  styles.confirm,
                  { backgroundColor: colors.saffronDeep, borderRadius: radii.pill },
                  (pressed || !confirmable) && { opacity: 0.6 },
                ]}
              >
                <Text style={{ color: colors.onPrimary, fontFamily: fontFamilies.interSemiBold, fontSize: 14 }}>
                  {contentByLang(lang, 'चुनें', 'Confirm')}
                </Text>
              </Pressable>}
            </View>
          </View>
        </SafeAreaView>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, justifyContent: 'flex-end' },
  sheet: { overflow: 'hidden' },
  header: {
    minHeight: 58,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  body: { paddingTop: 12, paddingBottom: 8 },
  navRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10 },
  navArrow: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  navArrowText: { fontSize: 26, includeFontPadding: false },
  monthTitle: { flex: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center' },
  // Seven `flex: 1` columns per row — see the note on `dateCell` in PanchangScreen
  // and `calendarWeeks`. A `100 / 7` percentage inside a wrapping row can round up
  // past the container in Yoga's 32-bit float and drop a cell onto the next line,
  // which slides every date off its weekday column (this picker on a 375 dp phone).
  weekRow: { flexDirection: 'row' },
  weekday: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fontFamilies.interSemiBold,
    fontSize: 11,
    letterSpacing: 0.5,
    paddingVertical: 6,
  },
  dayRow: { flexDirection: 'row' },
  cell: { flex: 1, height: 44, alignItems: 'center', justifyContent: 'center' },
  dayPill: { width: 36, height: 36, alignItems: 'center', justifyContent: 'center' },
  monthStrip: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, justifyContent: 'center', marginBottom: 10 },
  monthChip: { minHeight: 36, minWidth: 52, paddingHorizontal: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  // The month jump's chips are the primary action there: a full 44pt target.
  monthChipLarge: { minHeight: 44, minWidth: 64 },
  yearList: { maxHeight: 220 },
  decadeStrip: { flexGrow: 0, marginBottom: 8 },
  decadeStripContent: { gap: 6, paddingRight: 6 },
  decadeChip: { minHeight: 44, minWidth: 68, paddingHorizontal: 10, borderWidth: 1, alignItems: 'center', justifyContent: 'center' },
  yearRow: { minHeight: 48, alignItems: 'center', justifyContent: 'center', borderBottomWidth: StyleSheet.hairlineWidth },
  footer: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8, marginTop: 12 },
  cancel: { minHeight: 44, paddingHorizontal: 16, alignItems: 'center', justifyContent: 'center' },
  confirm: { minHeight: 44, paddingHorizontal: 22, alignItems: 'center', justifyContent: 'center' },
});
