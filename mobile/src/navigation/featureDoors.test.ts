import assert from 'node:assert/strict';
import { test } from 'node:test';
import fs from 'node:fs';
import path from 'node:path';
import { FEATURE_DOORS, FEATURE_TOOL_DOORS, matchFeatureDoors, openFeatureDoor } from './featureDoors';

// A node:test file beside the module (see routeGraph.test.ts for why).
const SRC = path.resolve(import.meta.dirname, '..');
const read = (rel: string) => fs.readFileSync(path.join(SRC, rel), 'utf8');
const registered = (navigator: string) =>
  new Set([...read(`navigation/${navigator}.tsx`).matchAll(/name="(\w+)"/g)].map((m) => m[1]));

const door = (id: string) => FEATURE_DOORS.find((d) => d.id === id)!;
const ids = (q: string) => matchFeatureDoors(q).map((d) => d.id);

test('the words the audit named open a door, in Hindi and in English', () => {
  const cases: [string, string][] = [
    ['Rashifal', 'rashifal'], ['राशिफल', 'rashifal'], ['rashi', 'rashifal'],
    ['Guna Milan', 'guna-milan'], ['गुण मिलान', 'guna-milan'], ['kundali milan', 'guna-milan'],
    ['Namkaran', 'namkaran'], ['नामकरण', 'namkaran'], ['baby names', 'namkaran'],
    ['alarm', 'japam-alarms'], ['अलार्म', 'japam-alarms'], ['set alarm', 'japam-alarms'],
    ['reminder', 'reminders'], ['स्मरण', 'reminders'], ['notifications', 'reminders'],
    ['widget', 'widgets'], ['विजेट', 'widgets'],
    ['language', 'language'], ['भाषा', 'language'], ['hindi', 'language'],
    ['reading size', 'reading-size'], ['font size', 'reading-size'], ['पाठ का आकार', 'reading-size'],
    ['kundali', 'kundali'], ['कुंडली', 'kundali'], ['muhurat', 'muhurat'], ['मुहूर्त', 'muhurat'],
    ['saved verses', 'saved-verses'], ['संग्रह', 'saved-verses'], ['bookmarks', 'saved-verses'],
    ['settings', 'settings'], ['panchang', 'panchang'], ['पंचांग', 'panchang'],
  ];
  for (const [query, id] of cases) {
    assert.ok(ids(query).includes(id), `"${query}" should offer the ${id} door, got [${ids(query)}]`);
  }
});

test('a plain library query does not pull in unrelated doors', () => {
  assert.deepEqual(ids(''), []);
  assert.deepEqual(ids('a'), []);
  assert.deepEqual(ids('zzzqqq'), []);
  assert.deepEqual(ids('hanuman chalisa'), []);
  // Solo keywords never fire inside a longer query.
  assert.ok(!ids('gita in hindi').includes('language'));
  assert.ok(!ids('aaj ki tithi kya hai').includes('panchang'));
  assert.ok(matchFeatureDoors('a'.repeat(5000)).length === 0);
  assert.ok(matchFeatureDoors('sa').length <= 4);
});

test('door ids are unique and every label and keyword is non-empty', () => {
  assert.equal(new Set(FEATURE_DOORS.map((d) => d.id)).size, FEATURE_DOORS.length);
  for (const d of FEATURE_DOORS) {
    assert.ok(d.hi.trim() && d.en.trim(), d.id);
    for (const k of [...d.keywords, ...(d.soloKeywords ?? [])]) assert.ok(k.trim(), `${d.id} has an empty keyword`);
  }
});

test('every door opens a route its stack really registers', () => {
  const stacks = {
    home: registered('HomeStackNavigator'),
    panchang: registered('PanchangStackNavigator'),
    more: registered('MoreStackNavigator'),
  };
  const tabs = new Set([...read('navigation/TabNavigator.tsx').matchAll(/name="(\w+Tab)"/g)].map((m) => m[1]));
  for (const d of FEATURE_DOORS) {
    const t = d.target;
    if (t.kind === 'sheet') continue;
    if (t.kind === 'tab') assert.ok(tabs.has(t.tab), `${d.id}: ${t.tab} is not a tab`);
    else assert.ok(stacks[t.kind].has(t.screen), `${d.id}: ${t.screen} is not on the ${t.kind} stack`);
  }
});

test('cross-tab doors keep the destination stack root (RULEBOOK §6.0)', () => {
  const calls: unknown[][] = [];
  const tabs = { navigate: (...a: unknown[]) => calls.push(a) };
  const stackCalls: unknown[][] = [];
  const nav = {
    navigate: (...a: unknown[]) => stackCalls.push(a),
    push: (...a: unknown[]) => stackCalls.push(['push', ...a]),
    getParent: () => tabs,
  };
  assert.equal(openFeatureDoor(nav as never, door('widgets')), true);
  assert.deepEqual(calls.pop(), ['MoreTab', { screen: 'WidgetGallery', params: undefined, initial: false }]);
  assert.equal(openFeatureDoor(nav as never, door('pitru-smaran')), true);
  assert.deepEqual(calls.pop(), ['MoreTab', { screen: 'PitruSmaranList', params: undefined, initial: false }]);
  assert.equal(openFeatureDoor(nav as never, door('guna-milan')), true);
  assert.deepEqual(calls.pop(), ['PanchangTab', { screen: 'GunaMilan', params: undefined, initial: false }]);
  // Rashifal is hosted on the Home stack too, so its door pushes in place.
  assert.equal(openFeatureDoor(nav as never, door('rashifal')), true);
  assert.deepEqual(stackCalls.pop(), ['Rashifal', undefined]);
  assert.equal(openFeatureDoor(nav as never, door('kundali')), true);
  assert.deepEqual(calls.pop(), ['PanchangTab', { screen: 'PanchangHome', params: { initialTab: 'jyotish' }, initial: false }]);
  assert.equal(openFeatureDoor(nav as never, door('daily-bhakti')), true);
  assert.deepEqual(calls.pop(), ['DailyBhaktiTab']);
  // Home-stack doors push in place.
  assert.equal(openFeatureDoor(nav as never, door('sankalp')), true);
  assert.deepEqual(stackCalls.pop(), ['SadhanaPrograms', undefined]);
  assert.equal(openFeatureDoor(nav as never, door('library'), true), true);
  assert.deepEqual(stackCalls.pop(), ['push', 'ReadingLibrary', undefined]);
  // A sheet door is the host's to show; a missing tab navigator fails soft.
  assert.equal(openFeatureDoor(nav as never, door('language')), false);
  assert.equal(openFeatureDoor({ navigate: () => {} } as never, door('widgets')), false);
  assert.equal(calls.length, 0);
});

test('the Library grid keeps the tools it shipped with, in order, then the new ones', () => {
  assert.deepEqual(
    FEATURE_TOOL_DOORS.slice(0, 11).map((d) => d.en),
    ['Library', 'Japmala', 'Kundali', 'Muhurat', 'By purpose', 'Daily routine', 'Practice programs', 'Giving', 'Daily Bhakti', 'Family remembrance', 'Widgets'],
  );
  assert.ok(FEATURE_TOOL_DOORS.every((d) => d.target.kind !== 'sheet' && d.group === 'tool'));
});

test('only the two lazily-loaded screens import the registry — never Home or the index build', () => {
  const importers: string[] = [];
  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (entry.name !== '__tests__' && entry.name !== 'node_modules') walk(full);
      } else if (/\.tsx?$/.test(entry.name) && !/\.test\.tsx?$/.test(entry.name)) {
        if (/from\s+['"](@\/navigation|\.)\/featureDoors['"]/.test(fs.readFileSync(full, 'utf8'))) {
          importers.push(path.relative(SRC, full));
        }
      }
    }
  };
  walk(SRC);
  assert.deepEqual(importers.sort(), ['screens/ReadingLibraryScreen.tsx', 'screens/SearchScreen.tsx']);
});
