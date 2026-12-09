import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Text } from 'react-native';
import type { Lang } from '@/data/gita/language';
import StorageReadNotice from '../StorageReadNotice';

let mockLang: Lang = 'en';
jest.mock('@/data/gita/language', () => ({ useGitaLanguage: () => ({ lang: mockLang }) }));

const SCRIPT: Record<Lang, RegExp> = { en: /^[\x20-\x7E“”’—]+$/, hi: /[ऀ-ॿ]/, gu: /[઀-૿]/, kn: /[ಀ-೿]/, mr: /[ऀ-ॿ]/, te: /[ఀ-౿]/ };
const REPORT_LABEL: Record<Lang, string> = { en: 'Report an Error', hi: 'त्रुटि सूचित करें', gu: 'ભૂલ જણાવો', kn: 'ದೋಷ ವರದಿ ಮಾಡಿ', mr: 'त्रुटी कळवा', te: 'లోపాన్ని నివేదించండి' };

function render(kind: 'japam' | 'daan', unreadable: boolean, onRetry = jest.fn()) {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => { tree = TestRenderer.create(<StorageReadNotice kind={kind} unreadable={unreadable} onRetry={onRetry} />); });
  const texts = tree.root.findAllByType(Text).map((n) => [n.props.children].flat().join(''));
  return { tree, alert: texts[0], retry: texts[1] };
}

describe.each(['en', 'hi', 'gu', 'kn', 'mr', 'te'] as const)('StorageReadNotice in %s', (lang) => {
  beforeEach(() => { mockLang = lang; });

  test.each(['japam', 'daan'] as const)('%s: unreadable copy names the Settings report path; read failure copy does not', (kind) => {
    const unreadable = render(kind, true);
    const failed = render(kind, false);
    for (const copy of [unreadable.alert, failed.alert, unreadable.retry]) expect(copy).toMatch(SCRIPT[lang]);
    expect(unreadable.alert).toContain(REPORT_LABEL[lang]);
    expect(failed.alert).not.toContain(REPORT_LABEL[lang]);
    expect(unreadable.alert).not.toEqual(failed.alert);
    expect(unreadable.tree.root.findAll((n) => n.props.accessibilityRole === 'alert' && n.type === Text)).toHaveLength(1);
  });
});

test('Retry re-reads through the supplied callback', () => {
  mockLang = 'en';
  const onRetry = jest.fn();
  const { tree, retry } = render('daan', false, onRetry);
  expect(retry).toBe('Retry');
  act(() => { tree.root.findByProps({ testID: 'storage-read-retry' }).props.onPress(); });
  expect(onRetry).toHaveBeenCalledTimes(1);
});
