import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { FontScaleProvider } from '@/contexts/FontScaleContext';
import { ThemeProvider } from '@/theme/ThemeContext';
import { ScrollView } from 'react-native';
import CalendarDatePicker, { decadeStarts, monthChipLabel } from '../CalendarDatePicker';
import { transliterateDevanagari } from '@/utils/transliterate';

/**
 * The birth-date calendar emits the same `YYYY-MM-DD` string the old text field
 * did. Days are labelled "<d> <Month> <year>" in English for stable a11y/Maestro
 * targeting regardless of the reading language.
 */

async function renderPicker(props: Partial<React.ComponentProps<typeof CalendarDatePicker>> = {}) {
  const onSelect = jest.fn();
  const onClose = jest.fn();
  let tree!: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <FontScaleProvider>
        <ThemeProvider>
          <CalendarDatePicker
            visible
            value="1992-08-14"
            lang="en"
            minDate="1900-01-01"
            maxDate="2026-08-11"
            onSelect={onSelect}
            onClose={onClose}
            {...props}
          />
        </ThemeProvider>
      </FontScaleProvider>
    );
  });
  return { tree, onSelect, onClose };
}

function find(tree: TestRenderer.ReactTestRenderer, label: string) {
  return tree.root
    .findAll((n) => n.props.accessibilityLabel === label && typeof n.props.onPress === 'function')
    .at(0);
}

function exists(tree: TestRenderer.ReactTestRenderer, label: string): boolean {
  return tree.root.findAll((n) => n.props.accessibilityLabel === label).length > 0;
}

describe('CalendarDatePicker', () => {
  test('lands on the value’s month and marks the selected day', async () => {
    const { tree } = await renderPicker();
    expect(exists(tree, 'August 1992, tap to change year')).toBe(true);
    const day = find(tree, '14 August 1992');
    expect(day).toBeTruthy();
    expect(day!.props.accessibilityState.selected).toBe(true);
    await act(async () => tree.unmount());
  });

  test('selecting a day and confirming emits YYYY-MM-DD', async () => {
    const { tree, onSelect } = await renderPicker();
    await act(async () => find(tree, '20 August 1992')!.props.onPress());
    await act(async () => find(tree, 'Confirm date')!.props.onPress());
    expect(onSelect).toHaveBeenCalledWith('1992-08-20');
    await act(async () => tree.unmount());
  });

  test('the month arrows page forward', async () => {
    const { tree } = await renderPicker();
    await act(async () => find(tree, 'Next month')!.props.onPress());
    expect(exists(tree, 'September 1992, tap to change year')).toBe(true);
    await act(async () => tree.unmount());
  });

  test('the year jump moves the calendar across decades', async () => {
    const { tree, onSelect } = await renderPicker();
    await act(async () => find(tree, 'August 1992, tap to change year')!.props.onPress());
    await act(async () => find(tree, 'Year 1970')!.props.onPress());
    expect(exists(tree, 'August 1970, tap to change year')).toBe(true);
    await act(async () => find(tree, '15 August 1970')!.props.onPress());
    await act(async () => find(tree, 'Confirm date')!.props.onPress());
    expect(onSelect).toHaveBeenCalledWith('1970-08-15');
    await act(async () => tree.unmount());
  });

  test('the month strip jumps within the chosen year', async () => {
    const { tree, onSelect } = await renderPicker();
    await act(async () => find(tree, 'August 1992, tap to change year')!.props.onPress()); // open overlay
    await act(async () => find(tree, 'Month February')!.props.onPress()); // month -> Feb, overlay stays open
    await act(async () => find(tree, 'Year 1992')!.props.onPress()); // year -> close overlay
    expect(exists(tree, 'February 1992, tap to change year')).toBe(true);
    await act(async () => find(tree, '10 February 1992')!.props.onPress());
    await act(async () => find(tree, 'Confirm date')!.props.onPress());
    expect(onSelect).toHaveBeenCalledWith('1992-02-10');
    await act(async () => tree.unmount());
  });

  test('days after maxDate are disabled and non-selectable', async () => {
    const { tree, onSelect } = await renderPicker({ value: '2026-08-05' });
    const future = tree.root
      .findAll((n) => n.props.accessibilityLabel === '12 August 2026')
      .at(0);
    expect(future!.props.accessibilityState.disabled).toBe(true);
    expect(future!.props.disabled).toBe(true);
    // Confirm without a fresh pick keeps the original in-range value.
    await act(async () => find(tree, 'Confirm date')!.props.onPress());
    expect(onSelect).toHaveBeenCalledWith('2026-08-05');
    await act(async () => tree.unmount());
  });

  test('the leap day is reachable in a leap year', async () => {
    const { tree, onSelect } = await renderPicker({ value: '1992-02-10' });
    await act(async () => find(tree, '29 February 1992')!.props.onPress());
    await act(async () => find(tree, 'Confirm date')!.props.onPress());
    expect(onSelect).toHaveBeenCalledWith('1992-02-29');
    await act(async () => tree.unmount());
  });

  test('the month renders six rows of exactly seven columns', async () => {
    // The grid used to be one wrapping 42-cell row whose cells were `100 / 7`
    // percent wide. Yoga resolves percentages in 32-bit float, so on some widths
    // seven cells sum past the container and the seventh wraps — six columns
    // under a seven-column header, every date one weekday off. Rows of seven make
    // the column count structural.
    const { tree } = await renderPicker();
    const weeks = tree.root.findAll((n) => typeof n.props.testID === 'string' && n.props.testID.startsWith('calendar-week-'));
    // Composite + host node per row.
    const rows = weeks.filter((n) => typeof n.type === 'string');
    expect(rows).toHaveLength(6);
    rows.forEach((row) => expect(row.props.children).toHaveLength(7));
    await act(async () => tree.unmount());
  });

  test('each day sits under its own weekday column', async () => {
    const { tree } = await renderPicker();
    const rows = tree.root
      .findAll((n) => typeof n.type === 'string' && typeof n.props.testID === 'string' && n.props.testID.startsWith('calendar-week-'));
    const seen: string[] = [];
    rows.forEach((row) => {
      (row.props.children as { props: { accessibilityLabel?: string } }[]).forEach((cell, column) => {
        const label = cell.props.accessibilityLabel;
        if (!label) return; // padding cell from an adjacent month
        const day = new Date(label.replace(/,.*$/, ''));
        expect(day.getDay()).toBe(column);
        seen.push(label);
      });
    });
    expect(seen).toHaveLength(31); // every day of August 1992
    await act(async () => tree.unmount());
  });

  test('today has a stable calendar accessibility suffix for native automation', async () => {
    const today = new Date();
    const key = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const { tree } = await renderPicker({ value: key, maxDate: key });
    const labels = tree.root.findAll((n) => typeof n.props.accessibilityLabel === 'string').map((n) => n.props.accessibilityLabel);
    expect(labels.some((label) => label.endsWith(', Today'))).toBe(true);
    await act(async () => tree.unmount());
  });

  // ── W5: month chips and the year list ──────────────────────────────────────

  const MONTHS_HI = [
    'जनवरी', 'फ़रवरी', 'मार्च', 'अप्रैल', 'मई', 'जून',
    'जुलाई', 'अगस्त', 'सितंबर', 'अक्टूबर', 'नवंबर', 'दिसंबर',
  ];
  const fullMonth = (index: number, lang: 'hi' | 'mr' | 'gu' | 'kn' | 'te') =>
    lang === 'hi' || lang === 'mr' ? MONTHS_HI[index] : transliterateDevanagari(MONTHS_HI[index], lang);

  test.each(['hi', 'mr', 'gu', 'kn', 'te'] as const)(
    'month chips in %s never stop inside a letter',
    (lang) => {
      for (let index = 0; index < 12; index += 1) {
        const chip = monthChipLabel(index, lang);
        const full = fullMonth(index, lang);
        expect(chip.length).toBeGreaterThan(0);
        // The chip is the start of the month's own name…
        expect(full.startsWith(chip)).toBe(true);
        // …and it ends on a whole akshara: no dangling virama, and the next
        // character of the full name is not a vowel sign, anusvara or nukta that
        // belongs to the chip's last consonant.
        expect(/\p{M}/u.test(chip.at(-1)!) && /[\u094D\u0ACD\u0CCD\u0C4D]/.test(chip.at(-1)!)).toBe(false);
        const next = full.slice(chip.length, chip.length + 1);
        expect(next === '' || !/\p{M}/u.test(next)).toBe(true);
      }
    }
  );

  test('the old three-character slice is exactly what the chips no longer do', () => {
    // अक्टूबर cut to "अक्" (a bare virama) and सितंबर to "सित" (anusvara dropped).
    expect(MONTHS_HI[9].slice(0, 3)).toBe('अक्');
    expect(monthChipLabel(9, 'hi')).toBe('अक्टू');
    expect(monthChipLabel(8, 'hi')).toBe('सितं');
    expect(monthChipLabel(0, 'en')).toBe('Jan');
  });

  function yearList(tree: TestRenderer.ReactTestRenderer) {
    // The host ScrollView instance behind the picker's ref.
    return tree.root.findAll((n) => n.type === ScrollView && n.props.testID === 'calendar-year-list')[0];
  }

  test('the year list opens on the selected year, not the current one', async () => {
    const { tree } = await renderPicker();
    await act(async () => find(tree, 'August 1992, tap to change year')!.props.onPress());
    const scrollTo = jest.spyOn(yearList(tree).instance as { scrollTo: (o: object) => void }, 'scrollTo');
    const selectedRow = tree.root.findAll(
      (n) => n.props.testID === 'calendar-year-1992' && typeof n.props.onLayout === 'function'
    )[0];
    expect(selectedRow).toBeTruthy();
    // Only the selected row measures itself.
    expect(
      tree.root.findAll((n) => n.props.testID === 'calendar-year-1991' && typeof n.props.onLayout === 'function')
    ).toHaveLength(0);
    // 1992 is 34 rows below 2026.
    await act(async () => selectedRow.props.onLayout({ nativeEvent: { layout: { y: 34 * 48, height: 48 } } }));
    expect(scrollTo).toHaveBeenCalledWith({ y: 33 * 48, animated: false });
    // A later layout pass must not pull the list back while it is being scrolled.
    await act(async () => selectedRow.props.onLayout({ nativeEvent: { layout: { y: 34 * 48, height: 48 } } }));
    expect(scrollTo).toHaveBeenCalledTimes(1);
    await act(async () => tree.unmount());
  });

  test('with no date yet the list stays at the top (the current year)', async () => {
    const { tree } = await renderPicker({ value: '' });
    await act(async () => find(tree, 'August 2026, tap to change year')!.props.onPress());
    const scrollTo = jest.spyOn(yearList(tree).instance as { scrollTo: (o: object) => void }, 'scrollTo');
    const selectedRow = tree.root.findAll(
      (n) => n.props.testID === 'calendar-year-2026' && typeof n.props.onLayout === 'function'
    )[0];
    await act(async () => selectedRow.props.onLayout({ nativeEvent: { layout: { y: 0, height: 48 } } }));
    expect(scrollTo).toHaveBeenCalledWith({ y: 0, animated: false });
    await act(async () => tree.unmount());
  });

  test('a decade chip brings a far birth year into view in one tap', async () => {
    const { tree } = await renderPicker({ value: '' });
    await act(async () => find(tree, 'August 2026, tap to change year')!.props.onPress());
    const scrollTo = jest.spyOn(yearList(tree).instance as { scrollTo: (o: object) => void }, 'scrollTo');
    await act(async () => find(tree, 'Years 1950 to 1959')!.props.onPress());
    // 1959 heads the visible list: 2026 − 1959 = 67 rows down.
    expect(scrollTo).toHaveBeenLastCalledWith({ y: 67 * 48, animated: false });
    // 1958 is then the second row; choosing it works as before.
    await act(async () => find(tree, 'Year 1958')!.props.onPress());
    expect(exists(tree, 'August 1958, tap to change year')).toBe(true);
    await act(async () => tree.unmount());
  });

  test('decades cover the whole range, newest first, clipped to the limits', async () => {
    expect(decadeStarts(1900, 2026)).toEqual([2020, 2010, 2000, 1990, 1980, 1970, 1960, 1950, 1940, 1930, 1920, 1910, 1900]);
    expect(decadeStarts(1995, 2003)).toEqual([2000, 1990]);
    const { tree } = await renderPicker({ value: '' });
    await act(async () => find(tree, 'August 2026, tap to change year')!.props.onPress());
    expect(exists(tree, 'Years 2020 to 2026')).toBe(true);
    expect(exists(tree, 'Years 1900 to 1909')).toBe(true);
    await act(async () => tree.unmount());
  });
});

// W11: the Panchang month title opens the same sheet as a month-and-year jump.
describe('CalendarDatePicker month mode', () => {
  const month = { mode: 'month' as const, value: '2026-12-01', minDate: '2016-01-01', maxDate: '2036-12-31' };

  test('opens on the month chips and year list, with no day grid and no Confirm', async () => {
    const { tree } = await renderPicker(month);
    expect(exists(tree, 'December 2026')).toBe(true);
    expect(exists(tree, 'Month October')).toBe(true);
    expect(exists(tree, 'Year 2027')).toBe(true);
    expect(exists(tree, 'Confirm date')).toBe(false);
    expect(tree.root.findAll((n) => /^calendar-day-/.test(n.props.testID ?? ''))).toHaveLength(0);
    expect(find(tree, 'Month December')!.props.accessibilityState.selected).toBe(true);
    await act(async () => tree.unmount());
  });

  test('choosing a year keeps the sheet open; choosing a month reports its first day and closes', async () => {
    const { tree, onSelect, onClose } = await renderPicker(month);
    await act(async () => find(tree, 'Year 2027')!.props.onPress());
    expect(onSelect).not.toHaveBeenCalled();
    expect(exists(tree, 'Month October')).toBe(true);
    await act(async () => find(tree, 'Month October')!.props.onPress());
    expect(onSelect).toHaveBeenCalledWith('2027-10-01');
    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => tree.unmount());
  });

  test('month chips are 44pt targets, and Cancel changes nothing', async () => {
    const { StyleSheet } = jest.requireActual('react-native');
    const { tree, onSelect, onClose } = await renderPicker(month);
    const chip = find(tree, 'Month March')!;
    expect(StyleSheet.flatten(chip.props.style({ pressed: false }))).toMatchObject({ minHeight: 44 });
    await act(async () => find(tree, 'Cancel')!.props.onPress());
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalledTimes(1);
    await act(async () => tree.unmount());
  });

  test('the birth-date picker is unchanged: a month chip there does not select or close', async () => {
    const { tree, onSelect, onClose } = await renderPicker();
    await act(async () => find(tree, 'August 1992, tap to change year')!.props.onPress());
    await act(async () => find(tree, 'Month March')!.props.onPress());
    expect(onSelect).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
    await act(async () => find(tree, 'Year 1990')!.props.onPress());
    expect(exists(tree, 'March 1990, tap to change year')).toBe(true);
    await act(async () => tree.unmount());
  });
});

