import React from 'react';
import fs from 'fs';
import path from 'path';
import TestRenderer, { act } from 'react-test-renderer';
import { StyleSheet } from 'react-native';
import { ThemeProvider } from '@/theme/ThemeContext';
import { StepperColumn } from '@/components/StepperColumn';

/**
 * Touch-target sweep (W19, design.md §12): every control named by the audit reaches
 * 44pt through its box plus hitSlop, and carries a role and a label.
 */
type Slop = number | { top?: number; bottom?: number; left?: number; right?: number } | undefined;
const side = (slop: Slop, key: 'top' | 'bottom' | 'left' | 'right') => (typeof slop === 'number' ? slop : slop?.[key] ?? 0);
function target(node: TestRenderer.ReactTestInstance) {
  const raw = typeof node.props.style === 'function' ? node.props.style({ pressed: false }) : node.props.style;
  const style = StyleSheet.flatten(raw) ?? {};
  const slop = node.props.hitSlop as Slop;
  return {
    width: Number(style.width ?? style.minWidth ?? 0) + side(slop, 'left') + side(slop, 'right'),
    height: Number(style.height ?? style.minHeight ?? 0) + side(slop, 'top') + side(slop, 'bottom'),
  };
}
const read = (file: string) => fs.readFileSync(path.join(__dirname, '..', '..', file), 'utf8');

test('stepper chevrons are 44×44 targets that do not reach into each other', () => {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(<ThemeProvider>
      <StepperColumn label="Hour" valueText="06" onUp={() => {}} onDown={() => {}} accentColor="#000" chevronColor="#000" />
    </ThemeProvider>);
  });
  const chevrons = tree.root.findAll((n) => typeof n.props.onPress === 'function' && typeof n.props.onLongPress === 'function');
  expect(chevrons.map((c) => c.props.accessibilityLabel)).toEqual(['Increase Hour', 'Decrease Hour']);
  for (const chevron of chevrons) {
    expect(target(chevron).width).toBeGreaterThanOrEqual(44);
    expect(target(chevron).height).toBeGreaterThanOrEqual(44);
    expect(chevron.props.accessibilityRole).toBe('button');
  }
  // The value between them is 30pt tall (28 line + margins): 6 + 6 of slop leaves a gap.
  expect(side(chevrons[0].props.hitSlop, 'bottom') + side(chevrons[1].props.hitSlop, 'top')).toBeLessThan(30);
  act(() => tree.unmount());
});

test('the docked player strip is 44pt tall and each control has a 44pt target', () => {
  const src = read('components/video/DockedYouTubePlayer.tsx');
  expect(src).toMatch(/const STRIP_SLOP = \{ top: 9, bottom: 9, left: 9, right: 9 \};/);
  expect(src.match(/hitSlop=\{STRIP_SLOP\}/g)).toHaveLength(3);
  expect(src).not.toMatch(/hitSlop=\{8\}\s+style=\{\[?styles\.(ppBtn|openBtn|closeBtn)/);
  expect(src).toMatch(/strip: \{[^}]*paddingVertical: 9,/);
  expect(src).toMatch(/ppBtn: \{ width: 26, height: 26,/);
  expect(src).toMatch(/openBtn: \{ minWidth: 26, minHeight: 26,/);
  expect(src).toMatch(/closeBtn: \{ minWidth: 26, minHeight: 26,/);
});

test('Profile: labelled Back, and range tabs that are 44pt and not colour-only', () => {
  const src = read('screens/ProfileScreen.tsx');
  expect(src).toMatch(/onPress=\{\(\) => navigation\.goBack\(\)\}\s+accessibilityRole="button"\s+accessibilityLabel=\{backLabel\(lang\)\}/);
  expect(src).toMatch(/accessibilityRole="tablist"/);
  expect(src).toMatch(/accessibilityRole="tab"\s+accessibilityState=\{\{ selected: active \}\}\s+accessibilityLabel=\{tabLabel\}/);
  expect(src).toMatch(/\{active \? '✓ ' : ''\}/);
  expect(src).toMatch(/tabItem: \{[^}]*minHeight: 44,/);
});

test('Kundali: the city-sheet close and the Share pills reach 44pt', () => {
  const kundali = read('screens/KundaliScreen.tsx');
  expect(kundali).toMatch(/accessibilityLabel="Close city picker" hitSlop=\{8\} style=\{styles\.cityClose\}/);
  expect(kundali).toMatch(/cityClose: \{ minWidth: 44, minHeight: 44,/);
  expect(kundali).toMatch(/accessibilityLabel="Share your Kundali"\s+hitSlop=\{PILL_SLOP\}/);
  expect(kundali).toMatch(/const PILL_SLOP = \{ top: 5, bottom: 5,/); // 34 + 5 + 5
  // The same 36pt pill on the sibling Jyotish screens: 36 + 4 + 4.
  for (const file of ['screens/KundaliReportScreen.tsx', 'screens/RashifalScreen.tsx']) {
    const src = read(file);
    expect(src).toMatch(/hitSlop=\{\{ top: 4, bottom: 4, left: 4, right: 4 \}\}/);
    expect(src).toMatch(/sharePill: \{\s+minHeight: 36,/);
  }
});
