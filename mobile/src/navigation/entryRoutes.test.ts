import assert from 'node:assert/strict';
import { library } from '@/data/texts';

import { formatLocation } from '@/utils/formatLocation';
import type { BookmarkRef } from '@/contexts/BookmarksContext';
import type { ReadingProgress } from '@/contexts/ReadingProgressContext';
import type { HomeRecord, HomeRoster } from '@/vastu/homeRecord';
import {
  navigateReadingLink,
  buildEntryStartTarget,
  buildBookmarkTarget,
  buildGharVastuDoorTarget,
  buildProgressTarget,
  navigateToBookmark,
  navigateToHomeStackTarget,
  navigateToProgress,
  navigateToRoutineItem,
} from './entryRoutes';
import type { HomeStackParamList } from './types';

type NavCall = { name: string; params: unknown };

function makeNav(): { nav: { navigate: (name: keyof HomeStackParamList, params?: unknown) => void }; calls: NavCall[] } {
  const calls: NavCall[] = [];
  return {
    calls,
    nav: {
      navigate: ((name: keyof HomeStackParamList, params?: unknown) => {
        calls.push({ name: String(name), params });
      }) as never,
    },
  };
}

const bm = (overrides: Partial<BookmarkRef>): BookmarkRef => ({
  id: 'x',
  sourceId: 'x',
  verseIndex: 0,
  savedAt: 0,
  previewHi: '',
  previewEn: '',
  ...overrides,
});

// Doha cards, saved positions and bookmarks retain the poet and exact page.
for (const sourceId of ['kabir-bhakti-dohe', 'rahim-bhakti-dohe']) {
  const entry = library.find(e => e.id === sourceId)!;
  assert.equal(entry.category, 'granth');
  assert.equal(entry.status, 'active');
  assert.deepEqual(entry.deities, []);
  assert.deepEqual(buildEntryStartTarget(entry), {
    screen: 'StutiReader', params: { initialIndex: 0, stutiId: sourceId },
  });
  const target = { screen: 'StutiReader', params: { initialIndex: 3, stutiId: sourceId } };
  assert.deepEqual(buildProgressTarget({ sourceId, verseIndex: 3 }), target);
  assert.deepEqual(buildBookmarkTarget(bm({ id: `${sourceId}::3`, sourceId, verseIndex: 3 })), target);
}

// दुर्गा सप्तशती is one granth card (like the Gita) that opens its chapters index.
{
  const entry = library.find(e => e.id === 'durga-saptashati-core')!;
  assert.equal(entry.category, 'granth');
  assert.deepEqual(entry.deities, ['durga']);
  assert.ok(!entry.hidden);
  assert.deepEqual(buildEntryStartTarget(entry), { screen: 'SaptashatiCore', params: {} });
}

// Sundarkand chaptered bookmark routes to SundarkandReader with chapter+initialIndex.
for (const [sourceId, screen, discriminator] of [
  ['krishna-stuti', 'StutiReader', 'stutiId'],
  ['lingashtakam', 'AshtakamReader', 'ashtakamId'],
  ['devi-suktam', 'SuktamReader', 'suktamId'],
  ['rama-raksha-stotra', 'KavachamReader', 'kavachamId'],
] as const) {
  const { nav, calls } = makeNav();
  const saved = bm({ id: `${sourceId}::2`, sourceId, verseIndex: 2 });
  assert.deepEqual(buildBookmarkTarget(saved), {
    screen, params: { initialIndex: 2, [discriminator]: sourceId },
  });
  assert.equal(navigateToBookmark(nav as never, saved), true);
  assert.deepEqual(calls, [{ name: screen, params: { initialIndex: 2, [discriminator]: sourceId } }]);
}

// Sundarkand chaptered bookmark routes to SundarkandReader with chapter+initialIndex.
{
  const { nav, calls } = makeNav();
  const ok = navigateToBookmark(nav as never, bm({
    id: 'sundarkand:12:4',
    sourceId: 'sundarkand',
    chapter: 12,
    verseIndex: 4,
  }));
  assert.equal(ok, true);
  assert.deepEqual(calls, [{ name: 'SundarkandReader', params: { chapter: 12, initialIndex: 4 } }]);
}

// Hanuman Chalisa flat bookmark routes to ChalisaReader with chalisaId.
{
  const { nav, calls } = makeNav();
  const ok = navigateToBookmark(nav as never, bm({
    id: 'hanuman-chalisa::7',
    sourceId: 'hanuman-chalisa',
    verseIndex: 7,
  }));
  assert.equal(ok, true);
  assert.deepEqual(calls, [{ name: 'ChalisaReader', params: { initialIndex: 7, chalisaId: 'hanuman-chalisa' } }]);
}

// Shiv Chalisa bookmark routes to ChalisaReader with shiv-chalisa.
{
  const { nav, calls } = makeNav();
  const ok = navigateToBookmark(nav as never, bm({
    id: 'shiv-chalisa::3',
    sourceId: 'shiv-chalisa',
    verseIndex: 3,
  }));
  assert.equal(ok, true);
  assert.deepEqual(calls, [{ name: 'ChalisaReader', params: { initialIndex: 3, chalisaId: 'shiv-chalisa' } }]);
}

// Aarti canonical sourceId routes to AartiReader.
{
  const { nav, calls } = makeNav();
  const ok = navigateToBookmark(nav as never, bm({
    id: 'aarti:0:5',
    sourceId: 'om-jai-jagdish',
    verseIndex: 5,
  }));
  assert.equal(ok, true);
  assert.deepEqual(calls, [{ name: 'AartiReader', params: { aartiIndex: 0, initialIndex: 5 } }]);
}

// Legacy aarti-N sourceId is migrated on the fly to canonical.
{
  const { nav, calls } = makeNav();
  const ok = navigateToBookmark(nav as never, bm({
    id: 'aarti:3:1',
    sourceId: 'aarti-3',
    verseIndex: 1,
  }));
  assert.equal(ok, true);
  assert.deepEqual(calls, [{ name: 'AartiReader', params: { aartiIndex: 3, initialIndex: 1 } }]);
}

// Ramcharitmanas/Vishnu/HanumanAshtak/RamStuti chaptered bookmarks all route correctly.
for (const sourceId of [
  'ramcharitmanas',
  'vishnu-sahasranama',
  'hanuman-ashtak',
  'ram-stuti',
  'valmiki-ramayan',
  'durga-stotram',
  'ganesh-stotram',
  'shiva-strotam',
  'bhagavad-gita',
] as const) {
  const { nav, calls } = makeNav();
  const ok = navigateToBookmark(nav as never, bm({
    id: `${sourceId}:2:0`,
    sourceId,
    chapter: 2,
    verseIndex: 0,
  }));
  assert.equal(ok, true, `expected route for ${sourceId}`);
  assert.equal(calls.length, 1);
  assert.deepEqual(calls[0]!.params, { chapter: 2, initialIndex: 0 });
}

// Unknown sourceId returns false and does not navigate.
{
  const { nav, calls } = makeNav();
  const ok = navigateToBookmark(nav as never, bm({
    id: 'who-knows:1:1',
    sourceId: 'who-knows',
    verseIndex: 0,
  }));
  assert.equal(ok, false);
  assert.deepEqual(calls, []);
}

// Chaptered bookmark with no chapter is a no-op (returns false), not a wrong-screen.
{
  const { nav, calls } = makeNav();
  const ok = navigateToBookmark(nav as never, bm({
    id: 'sundarkand-no-chapter',
    sourceId: 'sundarkand',
    verseIndex: 4,
  }));
  assert.equal(ok, false);
  assert.deepEqual(calls, []);
}

// buildBookmarkTarget returns a nested-navigator descriptor.
{
  const target = buildEntryStartTarget({
    id: 'vishnu-sahasranama',
    nameHi: 'विष्णु सहस्रनाम',
    nameEn: 'Vishnu Sahasranama',
    sub: '',
    subEn: '',
    thumb: '',
    status: 'active',
    category: 'stotram',
    deities: ['vishnu'],
  });
  assert.deepEqual(target, {
    screen: 'VishnuSahasranamaChapters',
    params: {},
  });
}

{
  const target = buildBookmarkTarget(bm({
    id: 'shiv-chalisa::3',
    sourceId: 'shiv-chalisa',
    verseIndex: 3,
  }));
  assert.deepEqual(target, {
    screen: 'ChalisaReader',
    params: { initialIndex: 3, chalisaId: 'shiv-chalisa' },
  });
}

{
  const target = buildBookmarkTarget(bm({
    id: 'aarti:3:1',
    sourceId: 'aarti-3',
    verseIndex: 1,
  }));
  assert.deepEqual(target, {
    screen: 'AartiReader',
    params: { aartiIndex: 3, initialIndex: 1 },
  });
}

{
  const target = buildBookmarkTarget(bm({
    id: 'unknown:1',
    sourceId: 'unknown',
    verseIndex: 0,
  }));
  assert.equal(target, null);
}

// Resume from progress for legacy aarti-N migrates to canonical.
{
  const { nav, calls } = makeNav();
  const progress: ReadingProgress = {
    sourceId: 'aarti-2',
    verseIndex: 3,
    updatedAt: 0,
  };
  const ok = navigateToProgress(nav as never, progress);
  assert.equal(ok, true);
  assert.deepEqual(calls, [{ name: 'AartiReader', params: { aartiIndex: 2, initialIndex: 3 } }]);
}

// Resume into a chaptered source pushes the chapter index under the reader so
// back lands on the subsection list.
{
  const { nav, calls } = makeNav();
  const progress: ReadingProgress = {
    sourceId: 'sundarkand',
    chapter: 3,
    verseIndex: 7,
    updatedAt: 0,
  };
  const ok = navigateToProgress(nav as never, progress);
  assert.equal(ok, true);
  assert.deepEqual(calls, [
    { name: 'SundarkandChapters', params: undefined },
    { name: 'SundarkandReader', params: { chapter: 3, initialIndex: 7 } },
  ]);
}

// buildProgressTarget routes a chaptered notification payload correctly.
{
  const target = buildProgressTarget({
    sourceId: 'bhagavad-gita',
    chapter: 2,
    verseIndex: 46,
  });
  assert.deepEqual(target, {
    screen: 'GitaReader',
    params: { chapter: 2, initialIndex: 46 },
  });
}

// buildProgressTarget routes a chalisa notification payload.
{
  const target = buildProgressTarget({
    sourceId: 'hanuman-chalisa',
    verseIndex: 8,
  });
  assert.deepEqual(target, {
    screen: 'ChalisaReader',
    params: { initialIndex: 8, chalisaId: 'hanuman-chalisa' },
  });
}

// buildProgressTarget returns null when a chaptered source has no chapter.
{
  const target = buildProgressTarget({
    sourceId: 'sundarkand',
    verseIndex: 4,
  });
  assert.equal(target, null);
}

// ── Single-chapter texts open their reader, not a one-row chapters index ─────
// Regression: every "open this text" surface (Home FOR TODAY row, By-Purpose
// discovery lists, search, category/deity lists) routes through
// buildEntryStartTarget. Sending a single-chapter text to its chapters screen
// showed a list with exactly one row, so opening the text took two taps.
{
  const entry = (id: string): Parameters<typeof buildEntryStartTarget>[0] => ({
    id,
    nameHi: '',
    nameEn: '',
    sub: '',
    subEn: '',
    thumb: '',
    status: 'active',
    category: 'stotram',
    deities: [],
  });

  // One chapter → straight into the reader at its first verse.
  for (const [id, screen] of [
    ['hanuman-ashtak', 'HanumanAshtakReader'],
    ['bajrang-baan', 'BajrangBaanReader'],
    ['ram-stuti', 'RamStutiReader'],
    // ram-aarti reuses the Ram Stuti content, so it inherits the same route.
    ['ram-aarti', 'RamStutiReader'],
  ] as const) {
    assert.deepEqual(
      buildEntryStartTarget(entry(id)),
      { screen, params: { chapter: 1, initialIndex: 0 } },
      `${id} should open its reader directly`
    );
  }

  // More than one chapter → the index still leads, because there is a choice.
  for (const [id, screen] of [
    ['ramcharitmanas', 'RamcharitmanasChapters'],
    ['sundarkand', 'SundarkandChapters'],
    ['bhagavad-gita', 'GitaChapters'],
    ['vishnu-sahasranama', 'VishnuSahasranamaChapters'],
    ['shiva-strotam', 'ShivaStrotamChapters'],
    ['durga-stotram', 'DurgaStotramChapters'],
    ['ganesh-stotram', 'GaneshStotramChapters'],
    ['saraswati-stotram', 'SaraswatiStotramChapters'],
    ['krishna-stotram', 'KrishnaStotramChapters'],
    ['valmiki-ramayan', 'ValmikiRamayanChapters'],
    ['garud-puran', 'GarudPuranChapters'],
    ['gita-saar', 'GitaSaarChapters'],
  ] as const) {
    assert.deepEqual(
      buildEntryStartTarget(entry(id)),
      { screen, params: {} },
      `${id} should keep its chapters index`
    );
  }
}

// Resuming a single-chapter text goes straight to its reader — no one-row
// chapters index pushed underneath (pressing back would strand the user on it).
{
  const { nav, calls } = makeNav();
  const ok = navigateToProgress(nav as never, {
    sourceId: 'bajrang-baan',
    chapter: 1,
    verseIndex: 6,
    updatedAt: 0,
  });
  assert.equal(ok, true);
  assert.deepEqual(calls, [
    { name: 'BajrangBaanReader', params: { chapter: 1, initialIndex: 6 } },
  ]);
}

// A multi-chapter text keeps the index under the reader (sibling chapters).
{
  const { nav, calls } = makeNav();
  const ok = navigateToProgress(nav as never, {
    sourceId: 'vishnu-sahasranama',
    chapter: 2,
    verseIndex: 3,
    updatedAt: 0,
  });
  assert.equal(ok, true);
  assert.deepEqual(calls, [
    { name: 'VishnuSahasranamaChapters', params: undefined },
    { name: 'VishnuSahasranamaReader', params: { chapter: 2, initialIndex: 3 } },
  ]);
}

// PRD-19 back-navigation contract. The vidhi flow is registered on the Home
// stack as well as the Panchang one, so a routine item opens VidhiDetail IN
// PLACE. A cross-tab `navigate('PanchangTab', …)` here left back popping to the
// Panchang calendar — a tab the user never chose, and one whose default mode
// carries no vidhi door to re-enter from.
{
  const { nav, calls } = makeNav();
  const ok = navigateToRoutineItem(nav as never, {
    id: 'r1',
    kind: 'vidhi',
    sourceId: 'satyanarayan-puja',
    titleHi: 'श्री सत्यनारायण पूजा',
    titleEn: 'Shri Satyanarayan Puja',
  } as never);
  assert.equal(ok, true);
  assert.deepEqual(calls, [
    { name: 'VidhiDetail', params: { vidhiId: 'satyanarayan-puja' } },
  ]);
}

// navigateToHomeStackTarget: the conduct screen's shipped-text hand-off. The
// readers live only on the Home stack, and the conduct screen can be mounted on
// either — push in place when the enclosing stack already owns the route.
{
  const { nav, calls } = makeNav();
  navigateToHomeStackTarget(
    {
      navigate: nav.navigate as never,
      getState: () => ({ routeNames: ['Home', 'VidhiConduct', 'VratKathaReader'] }),
    },
    { screen: 'VratKathaReader', params: { kathaId: 'satyanarayana-vrat-katha' } }
  );
  assert.deepEqual(calls, [
    { name: 'VratKathaReader', params: { kathaId: 'satyanarayana-vrat-katha' } },
  ]);
}

// …and cross-tab when it does not (the Panchang-stack mounting).
{
  const { nav, calls } = makeNav();
  navigateToHomeStackTarget(
    {
      navigate: nav.navigate as never,
      getState: () => ({ routeNames: ['PanchangHome', 'VidhiConduct'] }),
    },
    { screen: 'VratKathaReader', params: { kathaId: 'satyanarayana-vrat-katha' } }
  );
  assert.deepEqual(calls, [
    {
      name: 'HomeTab',
      params: {
        screen: 'VratKathaReader',
        params: { kathaId: 'satyanarayana-vrat-katha' },
      },
    },
  ]);
}

// ——— गृह प्रवेश → मेरा घर door (PRD-24 Phase 2 Part D / US-16) ———

const home = (overrides: Partial<HomeRecord>): HomeRecord => ({
  id: 'home-1',
  version: 1,
  label: 'हमारा घर',
  kind: 'flat',
  template: 'flat-3bhk',
  role: 'considering',
  facing: null,
  doorPada: null,
  rooms: [],
  createdAt: '2026-09-07T00:00:00.000Z',
  updatedAt: '2026-09-07T00:00:00.000Z',
  ...overrides,
});

// An empty roster opens setup for the home being entered.
{
  const roster: HomeRoster = { version: 1, homes: [], livingId: null };
  assert.deepEqual(buildGharVastuDoorTarget(roster), {
    screen: 'GharVastuSetup',
    params: { role: 'living' },
  });
}

// A roster with a living home opens that home's reading.
{
  const roster: HomeRoster = {
    version: 1,
    homes: [home({ id: 'home-a', role: 'living' }), home({ id: 'home-b' })],
    livingId: 'home-a',
  };
  assert.deepEqual(buildGharVastuDoorTarget(roster), {
    screen: 'GharVastu',
    params: { homeId: 'home-a' },
  });
}

// Considering-only homes are not "the living home" — still setup.
{
  const roster: HomeRoster = {
    version: 1,
    homes: [home({ id: 'home-a' }), home({ id: 'home-b' })],
    livingId: null,
  };
  assert.deepEqual(buildGharVastuDoorTarget(roster), {
    screen: 'GharVastuSetup',
    params: { role: 'living' },
  });
}

// A stale livingId (home deleted) degrades to setup, never a crash.
{
  const roster: HomeRoster = { version: 1, homes: [home({ id: 'home-a' })], livingId: 'gone' };
  assert.deepEqual(buildGharVastuDoorTarget(roster), {
    screen: 'GharVastuSetup',
    params: { role: 'living' },
  });
}

// Selected prose keeps its last reading/page through search, saved progress and bookmarks.
{
  const progress = { sourceId: 'garud-puran', chapter: 12, verseIndex: 1, updatedAt: 1 };
  const target = { screen: 'GarudPuranReader', params: { chapter: 12, initialIndex: 1 } };
  assert.deepEqual(buildProgressTarget(progress), target);
  assert.deepEqual(buildBookmarkTarget({ ...progress, id: 'garud-12-1', savedAt: 1, previewHi: '', previewEn: '' }), target);
  assert.deepEqual(formatLocation(progress), { hi: 'पाठ 12 · पृष्ठ 2', en: 'Reading 12 · Page 2' });
}


// A2: listing, resume and saved verse all resolve to the same flat reader.
{
  const sourceId = 'vaishno-devi-chalisa';
  const entry = library.find(e => e.id === sourceId)!;
  assert.deepEqual(buildEntryStartTarget(entry), { screen: 'ChalisaReader', params: { chalisaId: sourceId, initialIndex: 0 } });
  const target = { screen: 'ChalisaReader', params: { chalisaId: sourceId, initialIndex: 39 } };
  assert.deepEqual(buildProgressTarget({ sourceId, verseIndex: 39 }), target);
  assert.deepEqual(buildBookmarkTarget(bm({ id: `${sourceId}::39`, sourceId, verseIndex: 39 })), target);
}

// A1: listing, resume and saved verse all resolve to the same flat reader.
{
  const sourceId = 'shani-chalisa';
  const entry = library.find(e => e.id === sourceId)!;
  assert.deepEqual(buildEntryStartTarget(entry), { screen: 'ChalisaReader', params: { chalisaId: sourceId, initialIndex: 0 } });
  const target = { screen: 'ChalisaReader', params: { chalisaId: sourceId, initialIndex: 42 } };
  assert.deepEqual(buildProgressTarget({ sourceId, verseIndex: 42 }), target);
  assert.deepEqual(buildBookmarkTarget(bm({ id: `${sourceId}::42`, sourceId, verseIndex: 42 })), target);
}

// A3: listing, resume and saved verse all resolve to the same flat reader.
{
  const sourceId = 'santoshi-mata-chalisa';
  const entry = library.find(e => e.id === sourceId)!;
  assert.deepEqual(buildEntryStartTarget(entry), { screen: 'ChalisaReader', params: { chalisaId: sourceId, initialIndex: 0 } });
  const target = { screen: 'ChalisaReader', params: { chalisaId: sourceId, initialIndex: 39 } };
  assert.deepEqual(buildProgressTarget({ sourceId, verseIndex: 39 }), target);
  assert.deepEqual(buildBookmarkTarget(bm({ id: `${sourceId}::39`, sourceId, verseIndex: 39 })), target);
}
// A4: listing, resume and saved verse all resolve to the same flat reader.
{
  const sourceId = 'kali-chalisa';
  const entry = library.find(e => e.id === sourceId)!;
  assert.deepEqual(buildEntryStartTarget(entry), { screen: 'ChalisaReader', params: { chalisaId: sourceId, initialIndex: 0 } });
  const target = { screen: 'ChalisaReader', params: { chalisaId: sourceId, initialIndex: 56 } };
  assert.deepEqual(buildProgressTarget({ sourceId, verseIndex: 56 }), target);
  assert.deepEqual(buildBookmarkTarget(bm({ id: `${sourceId}::56`, sourceId, verseIndex: 56 })), target);
}

// A5: listing, resume and saved verse all resolve to the same flat reader.
{
  const sourceId = 'radha-chalisa';
  const entry = library.find(e => e.id === sourceId)!;
  assert.deepEqual(buildEntryStartTarget(entry), { screen: 'ChalisaReader', params: { chalisaId: sourceId, initialIndex: 0 } });
  const target = { screen: 'ChalisaReader', params: { chalisaId: sourceId, initialIndex: 42 } };
  assert.deepEqual(buildProgressTarget({ sourceId, verseIndex: 42 }), target);
  assert.deepEqual(buildBookmarkTarget(bm({ id: `${sourceId}::42`, sourceId, verseIndex: 42 })), target);
}

// Discovery doors retain the existing canonical reader and location.
for (const [id,screen,params] of [
 ['ganesh-atharvashirsha','GaneshStotramReader',{chapter:2,initialIndex:0}],
] as const) {
 const {nav,calls}=makeNav(); assert.equal(navigateReadingLink(nav as never,id),true);
 assert.deepEqual(calls,[{name:screen,params}]);
}
for(const [id,screen,key,last] of [
 ['aditya-hridayam','StutiReader','stutiId',30],
 ['kanakadhara-stotram','StutiReader','stutiId',21],
 ['gopala-stotram','StutiReader','stutiId',16],
 ['lalita-sahasranama','StutiReader','stutiId',182],
 ['hanuman-bahuk','StutiReader','stutiId',43],
 ['shri-suktam','SuktamReader','suktamId',15],
 ['kalabhairav-ashtakam','AshtakamReader','ashtakamId',8],
] as const) {
 const entry=library.find(e=>e.id===id)!;
 assert.deepEqual(buildEntryStartTarget(entry),{screen,params:{initialIndex:0,[key]:id}});
 assert.deepEqual(buildBookmarkTarget(bm({sourceId:id,verseIndex:last})),{screen,params:{initialIndex:last,[key]:id}});
 assert.deepEqual(buildProgressTarget({sourceId:id,verseIndex:last}),{screen,params:{initialIndex:last,[key]:id}});
}
