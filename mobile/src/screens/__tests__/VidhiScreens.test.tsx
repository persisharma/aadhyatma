/**
 * Smoke + contract coverage for the Puja Vidhi surfaces (PRD-19, RULEBOOK
 * §4.10 / §18): catalog card, detail modes (samagri checklist + step list),
 * conduct pager (mantra box, hand-off card, quiet completion), and the
 * source-privacy boundary — `source`/`sourceUrl` are review-only data and must
 * never reach a rendered screen.
 *
 * Every renderer is unmounted in afterEach inside act(): the conduct screen
 * mounts a FlatList, and a VirtualizedList cell-batch timer that outlives its
 * suite fails the run with exit 1 under a green summary (see wiki overview
 * gotchas).
 */
import React, * as mockReact from 'react';
import { ShareProvider } from '@/utils/shareVerse';
import TestRenderer, { act } from 'react-test-renderer';
import { Share, View as mockView } from 'react-native';

import { GitaLanguageProvider } from '@/data/gita/language';
import { VIDHI_ENTRIES } from '@/data/vidhi';
import { satyanarayanPuja } from '@/data/vidhi/satyanarayan-puja';
import { shraddhaTarpanVidhi } from '@/data/vidhi/shraddha-tarpan-vidhi';
import { diwaliLakshmiGaneshPuja } from '@/data/vidhi/diwali-lakshmi-ganesh-puja';
import CachedArtwork from '@/components/CachedArtwork';
import { conductStepFor, loadVidhiState, vidhiDateKey } from '@/data/vidhi/checklistStore';

/**
 * `getState().routeNames` is how the shipped-text hand-off tells which stack the
 * conduct screen is mounted on — it is registered on both (PRD-19 back
 * navigation). Defaults to the Panchang mounting; the Home mounting is asserted
 * by overriding it in place.
 */
const PANCHANG_STACK_ROUTES = ['PanchangHome', 'VidhiCatalog', 'VidhiDetail', 'VidhiConduct'];
const HOME_STACK_ROUTES = [...PANCHANG_STACK_ROUTES.slice(1), 'Home', 'VratKathaReader'];

const mockNavigation = {
  goBack: jest.fn(),
  navigate: jest.fn(),
  getState: jest.fn(() => ({ routeNames: PANCHANG_STACK_ROUTES })),
};

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => mockNavigation,
  // Run focus effects like plain effects — good enough for hydration.
  useFocusEffect: (cb: () => void | (() => void)) => mockReact.useEffect(cb, [cb]),
}));

jest.mock('expo-haptics', () => ({
  ImpactFeedbackStyle: { Light: 'Light' },
  impactAsync: jest.fn(() => Promise.resolve()),
}));

jest.mock('expo-keep-awake', () => ({
  useKeepAwake: jest.fn(),
}));

// Exercise unavailable R2 art without network or native file-system work.
jest.mock('@/utils/backgroundAssetCache', () => ({
  subscribeBackgroundAsset: (_request: unknown, listener: (uri: string | null) => void) => {
    listener(null);
    return jest.fn();
  },
  evictBackgroundAsset: jest.fn(),
}));

jest.mock('expo-linear-gradient', () => ({
  LinearGradient: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));

jest.mock('react-native-safe-area-context', () => ({
  SafeAreaView: ({ children, ...props }: React.PropsWithChildren<Record<string, unknown>>) =>
    mockReact.createElement(mockView, props, children),
}));

/* eslint-disable @typescript-eslint/no-require-imports */
const VidhiCatalogScreen = require('@/screens/VidhiCatalogScreen').default;
const VidhiDetailScreen = require('@/screens/VidhiDetailScreen').default;
const VidhiConductScreen = require('@/screens/VidhiConductScreen').default;
/* eslint-enable @typescript-eslint/no-require-imports */

const nav = mockNavigation as never;
const renderers: TestRenderer.ReactTestRenderer[] = [];

function render(el: React.ReactElement): TestRenderer.ReactTestRenderer {
  let renderer!: TestRenderer.ReactTestRenderer;
  act(() => {
    renderer = TestRenderer.create(<GitaLanguageProvider><ShareProvider>{el}</ShareProvider></GitaLanguageProvider>);
  });
  renderers.push(renderer);
  return renderer;
}

/** Flush the async AsyncStorage hydration effects. */
async function settle() {
  await act(async () => {
    await new Promise((resolve) => setTimeout(resolve, 20));
  });
}

const texts = (renderer: TestRenderer.ReactTestRenderer): string =>
  JSON.stringify(renderer.toJSON());

test.each([
  ['ganesh-upachara', 'ganesha-snana', 'ganesha-upachara'],
  ['lakshmi-snana', 'lakshmi-metal-snana', 'lakshmi-symbolic-snana'],
])('paired %s keeps both authored clauses when R2 is unavailable', async (stepId, firstArt, secondArt) => {
  const index = diwaliLakshmiGaneshPuja.steps.findIndex(step => step.id === stepId);
  const step = diwaliLakshmiGaneshPuja.steps[index];
  const r = render(<VidhiConductScreen navigation={nav} route={{
    key: `paired-${stepId}`, name: 'VidhiConduct', params: { vidhiId: diwaliLakshmiGaneshPuja.id, initialStep: index },
  } as never} />);
  await settle();
  const page = r.root.findByProps({ testID: `vidhi-timeline-page-${stepId}` });
  expect(page.findByProps({ testID: `vidhi-step-art-${stepId}` }).findByType(CachedArtwork).props.source)
    .toEqual({ kind: 'vidhi-artwork', stem: firstArt });
  expect(page.findByProps({ testID: `vidhi-step-art-${stepId}-1` }).findByType(CachedArtwork).props.source)
    .toEqual({ kind: 'vidhi-artwork', stem: secondArt });
  const split = step.instructionHi.indexOf(';');
  expect(texts(r)).toContain(step.instructionHi.slice(0, split + 1));
  expect(texts(r)).toContain(step.instructionHi.slice(split + 1).trimStart());
});

afterEach(() => {
  // Unmount inside act() so VirtualizedList's scheduled timers are torn down
  // with the tree (exit-1-under-green-summary gotcha).
  while (renderers.length > 0) {
    const renderer = renderers.pop()!;
    act(() => renderer.unmount());
  }
  mockNavigation.navigate.mockClear();
  mockNavigation.goBack.mockClear();
  mockNavigation.getState.mockReturnValue({ routeNames: PANCHANG_STACK_ROUTES });
});

test('VidhiCatalogScreen lists all seven cards without publishing provenance and opens detail', () => {
  const r = render(<VidhiCatalogScreen navigation={nav} route={{ key: 'k', name: 'VidhiCatalog' } as never} />);
  const body = texts(r);
  expect(body).toContain('श्री सत्यनारायण पूजा');
  expect(body).toContain('Shri Satyanarayan Puja');
  expect(body).toContain('16 चरण');
  expect(body).toContain('लगभग 60 मिनट');
  expect(body).toContain('दीपावली लक्ष्मी-गणेश पूजन');
  expect(body).toContain('गणेश चतुर्थी स्थापना');
  expect(body).toContain('नवरात्रि घटस्थापना');
  expect(body).toContain('करवा चौथ पूजन');
  expect(body).toContain('महाशिवरात्रि पूजन');
  expect(body).toContain('पितृ तिल-तर्पण स्मरण');
  for (const vidhi of VIDHI_ENTRIES) {
    r.root.findByProps({ testID: `vidhi-card-${vidhi.id}` });
  }
  expect(body).not.toContain('~60 min');
  expect(body).not.toContain('स्रोत-प्रमाणित');
  expect(body).not.toContain('source-verified');
  act(() => {
    r.root.findByProps({ testID: 'vidhi-card-satyanarayan-puja' }).props.onPress();
  });
  expect(mockNavigation.navigate).toHaveBeenCalledWith('VidhiDetail', {
    vidhiId: 'satyanarayan-puja',
  });
});

test('VidhiCatalogScreen thumbs are painted art: the first tagged deity, else the Puja Vidhi art', () => {
  /* eslint-disable @typescript-eslint/no-require-imports */
  const DeityIcon = require('@/components/DeityIcon').default;
  const StoryIcon = require('@/components/StoryIcon').default;
  const { deityIconKeyFor } = require('@/data/deities');
  /* eslint-enable @typescript-eslint/no-require-imports */
  const r = render(<VidhiCatalogScreen navigation={nav} route={{ key: 'k', name: 'VidhiCatalog' } as never} />);
  for (const vidhi of VIDHI_ENTRIES) {
    const card = r.root.findByProps({ testID: `vidhi-card-${vidhi.id}` });
    const deityArt = card.findAllByType(DeityIcon);
    if (vidhi.deities.length) {
      expect(deityArt[0].props.iconKey).toBe(deityIconKeyFor(vidhi.deities[0]));
    } else {
      expect(deityArt).toHaveLength(0);
      expect(card.findAllByType(StoryIcon)[0].props.name).toBe('vrat');
    }
  }
  expect(shraddhaTarpanVidhi.deities).toHaveLength(0);
});

test('VidhiDetailScreen: routine-style samagri checklist, private provenance, share, and steps mode', async () => {
  const shareSpy = jest.spyOn(Share, 'share').mockResolvedValue({ action: Share.dismissedAction });
  const r = render(
    <VidhiDetailScreen
      navigation={nav}
      route={{ key: 'k', name: 'VidhiDetail', params: { vidhiId: 'satyanarayan-puja' } } as never}
    />
  );
  await settle();

  // Only duration is public. The source/tradition stays review-only data.
  expect(texts(r)).not.toContain(satyanarayanPuja.conventionLineHi);
  expect(texts(r)).not.toContain(satyanarayanPuja.conventionLineEn);
  expect(texts(r)).toContain('60');

  // तैयारी mode: the Today's Practice summary/accordion opens with its ledger
  // visible, and completion updates both the row and summary.
  const summary = r.root.findByProps({ testID: 'vidhi-samagri-summary' });
  expect(summary.props.accessibilityState.expanded).toBe(true);
  expect(texts(r)).toContain(`0 / ${satyanarayanPuja.samagri.length}`);
  r.root.findByProps({ testID: 'vidhi-samagri-ledger' });
  expect(texts(r)).toContain('पंचामृत (दूध, दही, घी, शहद, शक्कर)');
  // PRD-23: sourced guidance sits beside preparation, and its additive
  // groceries use the same occurrence-scoped checklist store.
  r.root.findByProps({ testID: 'vidhi-bhog-panel' });
  expect(texts(r)).toContain('श्री सत्यनारायण प्रसाद');
  r.root.findByProps({ testID: 'vidhi-bhog-shopping-ledger' });
  const grocery = r.root.findByProps({ testID: 'vidhi-bhog-shopping-semolina-flour' });
  expect(grocery.props.accessibilityState.checked).toBe(false);
  act(() => grocery.props.onPress());
  expect(
    r.root.findByProps({ testID: 'vidhi-bhog-shopping-semolina-flour' }).props.accessibilityState.checked
  ).toBe(true);
  // Grocery completion does not corrupt the base-samagri progress total.
  expect(texts(r)).toContain(`0 / ${satyanarayanPuja.samagri.length}`);
  const firstItem = satyanarayanPuja.samagri[0];
  const row = r.root.findByProps({ testID: `vidhi-samagri-${firstItem.itemEn}` });
  expect(row.props.accessibilityState.checked).toBe(false);
  expect(row.props.accessibilityLabel).toBe(firstItem.itemHi);
  expect(texts(r)).not.toContain('Checklist state');
  act(() => row.props.onPress());
  expect(
    r.root.findByProps({ testID: `vidhi-samagri-${firstItem.itemEn}` }).props.accessibilityState.checked
  ).toBe(true);
  expect(texts(r)).toContain(`1 / ${satyanarayanPuja.samagri.length}`);

  act(() => summary.props.onPress());
  expect(r.root.findByProps({ testID: 'vidhi-samagri-summary' }).props.accessibilityState.expanded).toBe(false);
  expect(r.root.findAllByProps({ testID: 'vidhi-samagri-ledger' })).toHaveLength(0);
  act(() => r.root.findByProps({ testID: 'vidhi-samagri-summary' }).props.onPress());

  // Plain-text share — the family shopping message (PRD-19 §5.1).
  act(() => {
    r.root.findByProps({ testID: 'vidhi-share-list' }).props.onPress();
  });
  expect(shareSpy).toHaveBeenCalledTimes(1);
  const message = shareSpy.mock.calls[0][0].message as string;
  expect(message).toContain('श्री सत्यनारायण पूजा');
  expect(message).toContain(firstItem.itemHi);
  expect(message).toContain('भोग और रसोई');
  expect(message).toContain('सूजी या गेहूँ का आटा');
  // The list, then only the download + Instagram lines every share carries (design.md §39.10).
  const [list, links] = message.split('\n\nVedansh ऐप पर पढ़ें: ');
  expect(list).not.toContain('http');
  expect(links).toBe('https://vedansh.app/get\nInstagram पर फ़ॉलो करें: https://www.instagram.com/vedansh.app');

  // पूजा mode: phase-grouped steps, and "पूजा प्रारम्भ" enters conduct at step 0.
  act(() => {
    r.root.findByProps({ testID: 'vidhi-mode-steps' }).props.onPress();
  });
  const body = texts(r);
  expect(body).toContain('आरम्भ');
  expect(body).toContain('मुख्य पूजा');
  expect(body).toContain('समापन');
  expect(body).toContain('ध्यान');
  act(() => {
    r.root.findByProps({ testID: 'vidhi-begin' }).props.onPress();
  });
  expect(mockNavigation.navigate).toHaveBeenCalledWith(
    'VidhiConduct',
    expect.objectContaining({ vidhiId: 'satyanarayan-puja', initialStep: 0 })
  );

  // Tapping a specific step enters conduct at that index.
  act(() => {
    r.root.findByProps({ testID: 'vidhi-step-dhyana' }).props.onPress();
  });
  expect(mockNavigation.navigate).toHaveBeenCalledWith(
    'VidhiConduct',
    expect.objectContaining({ initialStep: 3 })
  );
  shareSpy.mockRestore();
});

test('VidhiConductScreen: mantra step renders Devanagari + IAST in the reading card', async () => {
  const dhyanaIndex = satyanarayanPuja.steps.findIndex((step) => step.id === 'dhyana');
  const r = render(
    <VidhiConductScreen
      navigation={nav}
      route={{
        key: 'k',
        name: 'VidhiConduct',
        params: { vidhiId: 'satyanarayan-puja', initialStep: dhyanaIndex },
      } as never}
    />
  );
  await settle();
  const body = texts(r);
  expect(body).toContain('ध्यायेत् सत्यं गुणातीतं गुणत्रयसमन्वितम्।');
  expect(body).toContain('dhyāyet satyaṁ guṇātītaṁ');
  // The card uses the same shared ornament as the current readers.
  expect(body).toContain('॥');
  // Counter is step-scoped: 4 / 16.
  expect(body).toContain(`${dhyanaIndex + 1} / ${satyanarayanPuja.steps.length}`);
  // The illustrated timeline keeps the reader's swipe interaction; neighbouring
  // rows supply direct access rather than a duplicate previous/next button bar.
  r.root.findByProps({ testID: 'vidhi-reading-card-dhyana' });
  const pager = r.root.findByProps({ testID: 'vidhi-conduct-pager' });
  expect(pager.props.horizontal).toBe(true);
  expect(pager.props.pagingEnabled).toBe(true);
  r.root.findByProps({ testID: 'reading-progress-fill' });
  r.root.findByProps({ testID: 'vidhi-timeline-page-dhyana' });
  expect(r.root.findAllByProps({ testID: 'vidhi-prev' })).toHaveLength(0);
  expect(r.root.findAllByProps({ testID: 'vidhi-next' })).toHaveLength(0);
  expect(body).not.toContain('Swipe');
  expect(body).not.toContain('swipe');
});

test('illustrated neighbours open the exact step and save it for resume', async () => {
  const index = diwaliLakshmiGaneshPuja.steps.findIndex((step) => step.id === 'lakshmi-pushpa');
  const r = render(<VidhiConductScreen navigation={nav} route={{
    key: 'timeline', name: 'VidhiConduct',
    params: { vidhiId: diwaliLakshmiGaneshPuja.id, initialStep: index },
  } as never} />);
  await settle();
  const page = r.root.findByProps({ testID: 'vidhi-timeline-page-lakshmi-pushpa' });
  const previous = page.findByProps({ testID: `vidhi-timeline-step-${index - 1}` });
  const next = page.findByProps({ testID: `vidhi-timeline-step-${index + 1}` });
  expect(previous.props.accessibilityLabel).toContain('वस्त्र व शृंगार');
  expect(next.props.accessibilityLabel).toContain('धूप व दीप');
  page.findByProps({ testID: 'vidhi-step-art-lakshmi-pushpa' });
  act(() => next.props.onPress());
  await settle();
  expect(texts(r)).toContain('14 / 20');
  expect(conductStepFor(await loadVidhiState(), diwaliLakshmiGaneshPuja.id, vidhiDateKey(new Date()))).toBe(index + 1);
});

test('opening a step directly saves resume before the first page turn', async () => {
  const index = 5;
  render(<VidhiConductScreen navigation={nav} route={{
    key: 'direct-step', name: 'VidhiConduct',
    params: { vidhiId: shraddhaTarpanVidhi.id, initialStep: index },
  } as never} />);
  await settle();
  expect(conductStepFor(await loadVidhiState(), shraddhaTarpanVidhi.id, vidhiDateKey(new Date()))).toBe(index);
});

test('failed artwork leaves the complete step instruction and reader hand-off usable', async () => {
  const index = satyanarayanPuja.steps.findIndex((step) => step.id === 'katha');
  const r = render(<VidhiConductScreen navigation={nav} route={{
    key: 'failed-art', name: 'VidhiConduct', params: { vidhiId: satyanarayanPuja.id, initialStep: index },
  } as never} />);
  await settle();
  const page = r.root.findByProps({ testID: 'vidhi-timeline-page-katha' });
  page.findByProps({ testID: 'vidhi-step-art-katha' });
  expect(texts(r)).toContain(satyanarayanPuja.steps[index].instructionHi);
  act(() => page.findByProps({ testID: 'vidhi-handoff-katha' }).props.onPress());
  expect(mockNavigation.navigate).toHaveBeenCalledWith('HomeTab', {
    screen: 'VratKathaReader', params: { kathaId: 'satyanarayana-vrat-katha' },
  });
});

test('the final timeline action reaches quiet completion and clears saved resume', async () => {
  const index = satyanarayanPuja.steps.length - 1;
  const r = render(<VidhiConductScreen navigation={nav} route={{
    key: 'finish', name: 'VidhiConduct', params: { vidhiId: satyanarayanPuja.id, initialStep: index },
  } as never} />);
  await settle();
  const page = r.root.findByProps({ testID: 'vidhi-timeline-page-kshama-prasad' });
  act(() => page.findByProps({ testID: 'vidhi-timeline-finish' }).props.onPress());
  await settle();
  expect(texts(r)).toContain('पूजा सम्पन्न');
  expect(conductStepFor(await loadVidhiState(), satyanarayanPuja.id, vidhiDateKey(new Date()))).toBeNull();
});

test('VidhiConductScreen: ref step hands off to the shipped katha reader and back', async () => {
  const kathaIndex = satyanarayanPuja.steps.findIndex((step) => step.id === 'katha');
  const r = render(
    <VidhiConductScreen
      navigation={nav}
      route={{
        key: 'k',
        name: 'VidhiConduct',
        params: { vidhiId: 'satyanarayan-puja', initialStep: kathaIndex },
      } as never}
    />
  );
  await settle();
  expect(texts(r)).toContain('कथा पढ़कर यहीं लौटें');
  expect(texts(r)).not.toContain('shipped text');
  act(() => {
    r.root.findByProps({ testID: 'vidhi-handoff-katha' }).props.onPress();
  });
  expect(mockNavigation.navigate).toHaveBeenCalledWith('HomeTab', {
    screen: 'VratKathaReader',
    params: { kathaId: 'satyanarayana-vrat-katha' },
  });
});

test('VidhiConductScreen: the katha hand-off pushes in place when opened from Home', async () => {
  // Same conduct screen, mounted on the Home stack (the DISCOVER card / search /
  // routine doors). The reader is already a sibling route here, so the hand-off
  // must push rather than bounce through HomeTab — otherwise back from the katha
  // rebuilds the stack and loses the puja the user was mid-way through.
  mockNavigation.getState.mockReturnValue({ routeNames: HOME_STACK_ROUTES });
  const kathaIndex = satyanarayanPuja.steps.findIndex((step) => step.id === 'katha');
  const r = render(
    <VidhiConductScreen
      navigation={nav}
      route={{
        key: 'k',
        name: 'VidhiConduct',
        params: { vidhiId: 'satyanarayan-puja', initialStep: kathaIndex },
      } as never}
    />
  );
  await settle();
  act(() => {
    r.root.findByProps({ testID: 'vidhi-handoff-katha' }).props.onPress();
  });
  expect(mockNavigation.navigate).toHaveBeenCalledWith('VratKathaReader', {
    kathaId: 'satyanarayana-vrat-katha',
  });
  expect(mockNavigation.navigate).not.toHaveBeenCalledWith('HomeTab', expect.anything());
});

test('Shraddha guide: Gita hand-off opens the exact chapter without retyping it', async () => {
  const gitaIndex = shraddhaTarpanVidhi.steps.findIndex((step) => step.id === 'gita-15');
  const r = render(
    <VidhiConductScreen
      navigation={nav}
      route={{
        key: 'k',
        name: 'VidhiConduct',
        params: { vidhiId: 'shraddha-tarpan-vidhi', initialStep: gitaIndex },
      } as never}
    />
  );
  await settle();
  expect(texts(r)).toContain('भगवद् गीता — अध्याय 15');
  expect(texts(r)).toContain('पाठ पूर्ण कर यहीं लौटें');
  act(() => {
    r.root.findByProps({ testID: 'vidhi-handoff-gita-15' }).props.onPress();
  });
  expect(mockNavigation.navigate).toHaveBeenCalledWith('HomeTab', {
    screen: 'GitaReader',
    params: { chapter: 15 },
  });
});

test('VidhiConductScreen: completion page is a quiet static ॐ seal without repeated actions', async () => {
  const r = render(
    <VidhiConductScreen
      navigation={nav}
      route={{
        key: 'k',
        name: 'VidhiConduct',
        params: { vidhiId: 'satyanarayan-puja', initialStep: satyanarayanPuja.steps.length },
      } as never}
    />
  );
  await settle();
  const body = texts(r);
  expect(body).toContain('पूजा सम्पन्न');
  expect(body).toContain('ॐ');
  // Quiet by design: no celebration component in the tree (the routine
  // celebration mechanism is deliberately not wired here).
  expect(body).not.toContain('pushpa-varsha');
  expect(body).not.toContain(satyanarayanPuja.conventionLineHi);
  expect(body).not.toContain(satyanarayanPuja.conventionLineEn);
  expect(r.root.findAllByProps({ testID: 'vidhi-pager-dots' })).toHaveLength(0);
  expect(r.root.findAllByProps({ testID: 'vidhi-completion-katha' })).toHaveLength(0);
  expect(body).not.toContain('व्रत कथा पढ़ें');
});

test('source/sourceUrl fields never render on any vidhi screen (review-only data)', async () => {
  const screens: React.ReactElement[] = [
    <VidhiCatalogScreen key="c" navigation={nav} route={{ key: 'k', name: 'VidhiCatalog' } as never} />,
  ];
  // Every detail and conduct page across the complete registry — none may
  // leak citation or convention metadata.
  for (const vidhi of VIDHI_ENTRIES) {
    screens.push(
      <VidhiDetailScreen
        key={`d-${vidhi.id}`}
        navigation={nav}
        route={{ key: 'k', name: 'VidhiDetail', params: { vidhiId: vidhi.id } } as never}
      />
    );
    for (let i = 0; i <= vidhi.steps.length; i += 1) {
      screens.push(
        <VidhiConductScreen
          key={`${vidhi.id}-${i}`}
          navigation={nav}
          route={{
            key: 'k',
            name: 'VidhiConduct',
            params: { vidhiId: vidhi.id, initialStep: i },
          } as never}
        />
      );
    }
  }

  const forbidden = [
    'http://',
    'https://',
    'drikpanchang',
    'archive.org',
    'canonicalEdition',
    'referenceUrls',
    'retrievedOn',
    ...VIDHI_ENTRIES.flatMap((vidhi) => [
      vidhi.source.canonicalEditionStatus,
      vidhi.conventionLineHi,
      vidhi.conventionLineEn,
      ...vidhi.source.referenceUrls,
      ...vidhi.steps.flatMap((step) => (step.mantra ? [step.mantra.sourceUrl] : [])),
    ]),
  ];

  for (const el of screens) {
    const r = render(el);
    await settle();
    // Detail: check both modes.
    const bodies = [texts(r)];
    const modeSteps = r.root.findAllByProps({ testID: 'vidhi-mode-steps' });
    if (modeSteps.length > 0) {
      act(() => modeSteps[0].props.onPress());
      bodies.push(texts(r));
    }
    for (const body of bodies) {
      for (const needle of forbidden) {
        expect(body).not.toContain(needle);
      }
    }
  }
}, 30_000);

test.each([false, true])('Satyanarayan aarti handoff selects dedicated reader (Home=%s)', async (home) => {
  if (home) mockNavigation.getState.mockReturnValue({ routeNames: [...HOME_STACK_ROUTES, 'AartiReader'] });
  const initialStep = satyanarayanPuja.steps.findIndex(step => step.id === 'aarti');
  const r = render(<VidhiConductScreen navigation={nav} route={{ key: 'b1', name: 'VidhiConduct', params: { vidhiId: 'satyanarayan-puja', initialStep } } as never} />);
  await settle();
  expect(texts(r)).toContain('जय लक्ष्मी रमणा');
  expect(texts(r)).not.toContain('ॐ जय जगदीश हरे');
  act(() => r.root.findByProps({ testID: 'vidhi-handoff-aarti' }).props.onPress());
  if (home) expect(mockNavigation.navigate).toHaveBeenCalledWith('AartiReader', { aartiIndex: 22 });
  else expect(mockNavigation.navigate).toHaveBeenCalledWith('HomeTab', { screen: 'AartiReader', params: { aartiIndex: 22 } });
});

test('rapid preparation checks survive Start Puja, Back and detail re-entry', async () => {
  const params = { vidhiId: satyanarayanPuja.id, dateMs: new Date(2031, 0, 5).getTime() };
  const openDetail = () => render(<VidhiDetailScreen navigation={nav} route={{
    key: 'preparation', name: 'VidhiDetail', params,
  } as never} />);
  const detail = openDetail();
  await settle();
  const rows = satyanarayanPuja.samagri.slice(0, 2).map(item => `vidhi-samagri-${item.itemEn}`);
  act(() => {
    for (const testID of rows) detail.root.findByProps({ testID }).props.onPress();
    detail.root.findByProps({ testID: 'vidhi-mode-steps' }).props.onPress();
  });
  act(() => detail.root.findByProps({ testID: 'vidhi-begin' }).props.onPress());
  const [name, conductParams] = mockNavigation.navigate.mock.calls[mockNavigation.navigate.mock.calls.length - 1];
  expect(name).toBe('VidhiConduct');
  const conduct = render(<VidhiConductScreen navigation={nav} route={{
    key: 'conduct', name, params: conductParams,
  } as never} />);
  act(() => conduct.root.find(node => typeof node.props.onBack === 'function').props.onBack());
  expect(mockNavigation.goBack).toHaveBeenCalled();
  const reopened = openDetail();
  await settle();
  for (const testID of rows) {
    expect(reopened.root.findByProps({ testID }).props.accessibilityState.checked).toBe(true);
  }
  expect(conductStepFor(await loadVidhiState(), params.vidhiId, vidhiDateKey(new Date()))).toBe(0);
});
