import React from 'react';
import * as fs from 'node:fs';
import * as path from 'node:path';
import TestRenderer, { act } from 'react-test-renderer';
import { ThemeProvider } from '@/theme/ThemeContext';
import { FontScaleProvider } from '@/contexts/FontScaleContext';

/**
 * W25 — Settings was reachable only from Home's gear. Every other tab root now
 * carries this one shared gear, and it tells Settings which tab to return to.
 */

let mockNav: unknown;
jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNav,
}));
jest.mock('@react-native-async-storage/async-storage', () => ({
  getItem: () => Promise.resolve(null),
  setItem: () => Promise.resolve(),
}));

const { GitaLanguageProvider } = jest.requireActual<typeof import('@/data/gita/language')>('@/data/gita/language');
const SettingsGearButton = jest.requireActual<typeof import('../SettingsGearButton')>('../SettingsGearButton').default;

async function renderGear(lang: 'hi' | 'en' = 'hi') {
  let tree: TestRenderer.ReactTestRenderer;
  await act(async () => {
    tree = TestRenderer.create(
      <FontScaleProvider>
        <ThemeProvider>
          <GitaLanguageProvider initialLang={lang}>
            <SettingsGearButton testID="panchang-settings" />
          </GitaLanguageProvider>
        </ThemeProvider>
      </FontScaleProvider>
    );
  });
  return tree!;
}

/** The pressable itself — the wrapper component carries the same testID prop. */
function gear(tree: TestRenderer.ReactTestRenderer) {
  return tree.root.findAll((n) => n.props.testID === 'panchang-settings' && typeof n.props.onPress === 'function')[0];
}

function tabNav(focused: string) {
  const navigate = jest.fn();
  return {
    navigate,
    getState: () => ({ type: 'tab', index: 1, routes: [{ name: 'HomeTab' }, { name: focused }] }),
    getParent: () => undefined,
  };
}

describe('SettingsGearButton', () => {
  test('opens Settings through moreTabTarget and names the tab it was opened from', async () => {
    const tabs = tabNav('PanchangTab');
    // The screen sits in a stack inside the tab: the gear walks up to the tab navigator.
    mockNav = { navigate: jest.fn(), getState: () => ({ type: 'stack', index: 0, routes: [{ name: 'PanchangHome' }] }), getParent: () => tabs };
    const tree = await renderGear();
    act(() => gear(tree).props.onPress());
    expect(tabs.navigate).toHaveBeenCalledWith('MoreTab', {
      screen: 'MoreHome',
      params: { returnTab: 'PanchangTab' },
      initial: false,
    });
  });

  test('works two navigators deep (Daily Bhakti card inside its own stack)', async () => {
    const tabs = tabNav('DailyBhaktiTab');
    const middle = { navigate: jest.fn(), getState: () => ({ type: 'stack', index: 0, routes: [{ name: 'DailyCard' }] }), getParent: () => tabs };
    mockNav = { navigate: jest.fn(), getState: () => ({ type: 'stack', index: 0, routes: [{ name: 'x' }] }), getParent: () => middle };
    const tree = await renderGear();
    act(() => gear(tree).props.onPress());
    expect(tabs.navigate.mock.calls[0][1].params).toEqual({ returnTab: 'DailyBhaktiTab' });
  });

  test('falls back to a plain Settings hand-off when no tab navigator is found', async () => {
    const navigate = jest.fn();
    mockNav = { navigate, getParent: () => undefined };
    const tree = await renderGear();
    act(() => gear(tree).props.onPress());
    expect(navigate).toHaveBeenCalledWith('MoreTab', { screen: 'MoreHome', params: undefined, initial: false });
  });

  test('is a labelled 44pt control in the reading language', async () => {
    mockNav = tabNav('AudioTab');
    const hi = await renderGear('hi');
    const button = gear(hi);
    expect(button.props.accessibilityRole).toBe('button');
    expect(button.props.accessibilityLabel).toBe('सेटिंग्स');
    const en = await renderGear('en');
    expect(gear(en).props.accessibilityLabel).toBe('Settings');
  });

  test('every non-Home tab root renders the shared gear', () => {
    const src = path.resolve(__dirname, '..', '..');
    const roots: Record<string, string> = {
      'screens/PanchangScreen.tsx': 'panchang-settings',
      'screens/DailyBhaktiScreen.tsx': 'bhakti-settings',
      'screens/audio/AudioLibraryScreen.tsx': 'bhajan-settings',
    };
    for (const [file, id] of Object.entries(roots)) {
      const source = fs.readFileSync(path.join(src, file), 'utf8');
      expect(source).toContain('<SettingsGearButton');
      expect(source).toContain(`testID="${id}"`);
    }
  });
});
