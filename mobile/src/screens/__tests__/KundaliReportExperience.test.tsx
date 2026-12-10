import assert from 'node:assert/strict';
import { ShareProvider } from '@/utils/shareVerse';
import React, * as mockReact from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { Share, Text, View as mockView } from 'react-native';

import { GitaLanguageProvider } from '@/data/gita/language';
import { computeKundali, type KundaliChart } from '@/panchang/kundali';

const mockNavigation = {
  goBack: jest.fn(),
  navigate: jest.fn(),
};

const savedChart = computeKundali({
  date: new Date('1992-08-14T00:12:00.000Z'),
  latitude: 23.1765,
  longitude: 75.7885,
  elevation: 500,
  timezone: 'Asia/Kolkata',
});

let mockKundaliState: {
  profile: unknown;
  chart: KundaliChart | null;
  hydrated: boolean;
  loadState: 'loading' | 'guest' | 'saved' | 'error';
} = {
  profile: null,
  chart: null,
  hydrated: true,
  loadState: 'guest',
};

// Opening a share mounts the provider's festival-tag resolver; it reads the panchang engine this suite mocks.
jest.mock('@/components/TimelyTagsResolver', () => ({ __esModule: true, default: () => null }));
jest.mock('@react-navigation/native', () => ({
  useFocusEffect: (callback: () => void) => mockReact.useEffect(callback, [callback]),
  useNavigation: () => mockNavigation,
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));

jest.mock('react-native-view-shot', () => ({
  captureRef: jest.fn(() => Promise.resolve('file://jyotish-share.png')),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(() => Promise.resolve(true)),
  shareAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('@/panchang/useKundali', () => ({
  ...jest.requireActual('@/panchang/useKundali'),
  // The real hook always returns the roster; these cases have one person or none.
  useKundali: () => ({ people: [], activeId: null, selectPerson: jest.fn(), ...mockKundaliState }),
}));

const KundaliReportScreen = jest.requireActual<typeof import('../KundaliReportScreen')>(
  '../KundaliReportScreen'
).default;

function render(node: React.ReactElement): TestRenderer.ReactTestRenderer {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => {
    tree = TestRenderer.create(
      <GitaLanguageProvider initialLang="en"><ShareProvider>{node}</ShareProvider></GitaLanguageProvider>
    );
  });
  return tree;
}

function textOf(tree: TestRenderer.ReactTestRenderer): string {
  return tree.root
    .findAllByType(Text)
    .map((node) => node.props.children)
    .flat(Number.POSITIVE_INFINITY)
    .join(' ');
}

test('guest state explains the requirement and offers Create Kundali', () => {
  mockKundaliState = { profile: null, chart: null, hydrated: true, loadState: 'guest' };
  const tree = render(
    <KundaliReportScreen
      navigation={mockNavigation as any}
      route={{ key: 'KundaliReport-test', name: 'KundaliReport' } as any}
    />
  );
  const text = textOf(tree);
  assert.ok(text.includes('compiled from your birth chart'));
  assert.ok(tree.root.findByProps({ accessibilityLabel: 'Create Kundali' }));
  act(() => tree.unmount());
});

test('saved report renders every section in order with disclaimers at both ends', () => {
  mockKundaliState = {
    profile: { name: 'Aarav', date: '1992-08-14', time: '05:42', cityId: 'ujjain' },
    chart: savedChart,
    hydrated: true,
    loadState: 'saved',
  };
  const tree = render(
    <KundaliReportScreen
      navigation={mockNavigation as any}
      route={{ key: 'KundaliReport-test', name: 'KundaliReport' } as any}
    />
  );
  const text = textOf(tree);

  for (const heading of [
    'Your Kundali in sixty seconds',
    'Birth details and chart summary',
    'Lagna',
    'Inner rhythm',
    'What the placements say together',
    // The graha cards render (signed off 7 Oct 2026; RULEBOOK §14.7).
    'Your nine grahas, one by one',
    'Career and work',
    'Relationships',
    'Resources and gains',
    'Self and routine',
    'Home and learning',
    'Dharma and fortune',
    'Current classical observations',
    'Vimshottari Dasha — a dated life view',
  ]) {
    assert.ok(text.includes(heading), `section: ${heading}`);
  }
  assert.ok(text.includes('Aarav'));
  assert.ok(text.includes('Ujjain'));
  assert.ok(text.includes('Sade Sati'));
  assert.ok(text.includes('(current)'));
  // Mangal Dosha stays display-gated off (PRD-20 §4). "Mars (Mangal)" names
  // the graha on its card; the dosha copy itself must never render.
  assert.doesNotMatch(text, /Mangal (yoga|houses|Dosha)|मांगलिक/);
  assert.ok(!/kaal\s*sarp/i.test(text));

  // PRD-43: the top band is the dated as-of stamp; the full disclaimer
  // renders exactly once, at the foot — never per life area.
  const stamps = tree.root.findAllByType(Text).filter(
    (node) =>
      typeof node.props.children === 'string'
      && /^As of \d{1,2} [A-Z][a-z]{2} \d{4} · traditional guidance/.test(node.props.children)
  );
  assert.equal(stamps.length, 1, 'one as-of stamp at the top');
  const disclaimers = tree.root.findAllByType(Text).filter(
    (node) =>
      typeof node.props.children === 'string'
      && node.props.children.includes('not a basis for medical, financial, or legal decisions')
  );
  assert.equal(disclaimers.length, 1, 'full disclaimer exactly once');
  assert.ok(!text.includes('structural view of the houses'), 'per-area disclaimer gone');
  assert.doesNotMatch(text, /\b[123]th bhava/, 'ordinal grammar');
  // Every interpretive section renders its आधार chain.
  const chains = tree.root.findAll((node) => typeof node.props.testID === 'string' && node.props.testID.startsWith('basis-'));
  assert.ok(chains.length >= 9, `basis chains rendered: ${chains.length}`);
  assert.ok(tree.root.findAll((node) => node.props.testID === 'basis-combinations').length > 0);
  // Dates first, age second.
  assert.match(text, /active at birth → \d{1,2} [A-Z][a-z]{2} \d{4}/);
  act(() => tree.unmount());
});

test('one Share button offers both the card and the warned full-text export', async () => {
  mockKundaliState = {
    profile: { name: 'Aarav', date: '1992-08-14', time: '05:42', cityId: 'ujjain' },
    chart: savedChart,
    hydrated: true,
    loadState: 'saved',
  };
  const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: 'sharedAction' } as any);

  const tree = render(
    <KundaliReportScreen
      navigation={mockNavigation as any}
      route={{ key: 'KundaliReport-test', name: 'KundaliReport', params: { prashnaContext: { purposeId: 'naukri', questionId: 'job-switch' } } } as any}
    />
  );
  // The single header Share opens the sheet; nothing text-share related
  // renders on the page itself.
  assert.equal(
    tree.root.findAll((node) => node.props.accessibilityLabel === 'Share the full reading as text').length,
    0,
    'detail action lives only inside the sheet'
  );
  act(() => {
    tree.root.findByProps({ accessibilityLabel: 'Share chart summary' }).props.onPress();
  });

  // The sheet is the warning surface for BOTH actions.
  const text = textOf(tree);
  assert.ok(text.includes('Both the card and the full text include the chart name, birth date, time, and city'));
  assert.ok(tree.root.findByProps({ accessibilityLabel: 'Share to other apps' }), 'card share stays primary');
  assert.ok(text.includes('for notes or an AI assistant'));

  act(() => {
    tree.root
      .findAllByProps({ accessibilityLabel: 'Share the full reading as text' })
      .find((node) => typeof node.props.onPress === 'function')!
      .props.onPress();
  });
  // The provider closes its sheet first; the hand-off presents once the modal is gone.
  await act(async () => { await new Promise((resolve) => setTimeout(resolve, 400)); });

  // The payload is the complete export: birth facts, chart table, dasha
  // dates, every section, and the machine-readable JSON model.
  const message = String(shareSpy.mock.calls[0]?.[0]?.message ?? '');
  assert.ok(message.includes('Jyotish) chart export'));
  assert.ok(message.includes('Name: Aarav'));
  assert.ok(message.includes('Birth place: Ujjain'));
  assert.ok(message.includes('Lagna (ascendant):'));
  assert.ok(message.includes('Vimshottari Mahadasha table'));
  assert.ok(message.includes('## Vimshottari Dasha — a dated life view'));
  assert.ok(message.includes('Basis: '));
  assert.ok(message.includes('```json'));
  assert.ok(message.includes('"reportVersion":3'));
  // The graha cards print one by one, each with its own basis.
  assert.ok(message.includes('## Your nine grahas, one by one'));
  assert.ok(message.includes('### Jupiter (Guru) — '));
  assert.ok(message.includes('Considering a job switch'));
  assert.ok(message.includes('Machine-readable question context'));
  assert.ok(text.includes('selected question and guidance'));

  shareSpy.mockRestore();
  act(() => tree.unmount());
});

test('sharing the summary goes through the warned Kundali path', () => {
  mockKundaliState = {
    profile: { name: 'Aarav', date: '1992-08-14', time: '05:42', cityId: 'ujjain' },
    chart: savedChart,
    hydrated: true,
    loadState: 'saved',
  };
  const tree = render(
    <KundaliReportScreen
      navigation={mockNavigation as any}
      route={{ key: 'KundaliReport-test', name: 'KundaliReport' } as any}
    />
  );
  act(() => {
    tree.root.findByProps({ accessibilityLabel: 'Share chart summary' }).props.onPress();
  });
  assert.ok(
    textOf(tree).includes('include the chart name, birth date, time, and city'),
    'the Kundali-style birth-details warning is visible'
  );
  act(() => tree.unmount());
});

test('graha cards open one at a time into the narrative reading, upay and an on-demand basis (RULEBOOK §14.7)', () => {
  mockKundaliState = {
    profile: { name: 'Aarav', date: '1992-08-14', time: '05:42', cityId: 'ujjain' },
    chart: savedChart,
    hydrated: true,
    loadState: 'saved',
  };
  mockNavigation.navigate.mockClear();
  const tree = render(
    <KundaliReportScreen
      navigation={mockNavigation as any}
      route={{ key: 'KundaliReport-test', name: 'KundaliReport' } as any}
    />
  );
  // Nine rows, all collapsed: name, house and label only.
  const rows = tree.root.findAll((node) => typeof node.props.testID === 'string' && node.props.testID.startsWith('graha-row-') && typeof node.props.onPress === 'function');
  assert.equal(rows.length, 9);
  assert.equal(tree.root.findAll((node) => typeof node.props.testID === 'string' && node.props.testID.startsWith('graha-card-')).length, 0);
  const collapsed = textOf(tree);
  assert.ok(collapsed.includes('Tap a graha to open its full reading.'));
  // The intro is bullets, not paragraphs (review note, 3 Oct 2026).
  assert.ok(collapsed.includes('Each graha (planet) looks after one part of life'));
  // Empty houses follow the rows, each read through its lord (review note, 4 Oct 2026).
  assert.ok(collapsed.includes('Empty houses'));
  assert.ok(collapsed.includes('Being empty does not make a house weak — its matters follow its lord'));
  assert.match(collapsed, /house \([^)]+\) — ruled by (?:the )?[A-Z]/);
  assert.match(collapsed, /Helps you|Mixed|Needs care/);
  assert.doesNotMatch(collapsed, /What it gives/);

  act(() => {
    tree.root.findAll((node) => node.props.testID === 'graha-row-jupiter' && typeof node.props.onPress === 'function')[0].props.onPress();
  });
  const open = textOf(tree);
  // In a dev build the narrative voice renders (design.md §78): a written lead
  // reading + one line to tend, in place of the legacy About/Friends/gives/care
  // bullets; the upay panel and the आधार toggle are unchanged.
  assert.ok(open.includes('One thing to tend'), 'the narrative tend line shows');
  assert.doesNotMatch(open, /What it gives/, 'the legacy bullets are replaced by the narrative');
  for (const heading of ['Upay · ', 'Day', 'Daan', 'Seva', 'Mantra']) {
    assert.ok(open.includes(heading), `card shows ${heading}`);
  }
  assert.ok(open.includes('Thursday'));
  assert.ok(open.includes('Om Graam Greem Graum Sah Gurave Namah'));
  assert.doesNotMatch(open, /\b[123]th (?:house|bhava)/, 'ordinal grammar');
  // The basis is one tap away, never in the way.
  assert.equal(tree.root.findAll((node) => node.props.testID === 'basis-graha-jupiter').length, 0);
  act(() => {
    tree.root.findAll((node) => node.props.testID === 'graha-basis-toggle-jupiter' && typeof node.props.onPress === 'function')[0].props.onPress();
  });
  assert.ok(tree.root.findAll((node) => node.props.testID === 'basis-graha-jupiter').length > 0);

  // The paath opens the shipped library text.
  act(() => {
    tree.root.findAll((node) => node.props.accessibilityLabel === 'Open Vishnu Sahasranama practice' && typeof node.props.onPress === 'function')[0].props.onPress();
  });
  assert.equal(mockNavigation.navigate.mock.calls.at(-1)?.[0], 'HomeTab');
  act(() => tree.unmount());
});
