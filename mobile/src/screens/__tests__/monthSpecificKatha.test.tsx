import React from 'react';
import TestRenderer, { act } from 'react-test-renderer';
import { PixelRatio, Text } from 'react-native';
import { backLabel } from '@/utils/a11yLabels';
import { contentByLang } from '@/utils/localize';
import { getKathaContent } from '@/panchang/kathaContent';
import type { Lang } from '@/data/gita/language';
import { GitaLanguageProvider } from '@/data/gita/language';
import { ShareProvider } from '@/utils/shareVerse';
import OccasionSection from '@/components/OccasionSection';
import ObservanceDetailScreen from '../ObservanceDetailScreen';
import { readKathaLabel } from '@/panchang/kathaLanguage';
import { localizedKathaShareable } from '@/panchang/kathaShare';
import type { CalendarSystem } from '@/panchang/types';
import KathaLibraryScreen from '../KathaLibraryScreen';
import VratKathaReaderScreen from '../VratKathaReaderScreen';
import { prepareOccasionTimings } from '@/panchang/occasionTimingWork';
import { resolveObservancesForYearLive } from '@/panchang/festivalEngine';
import { setStoredObservanceYear } from '@/panchang/observanceStore';
import { dateKeyFor } from '@/panchang/panchangDayStore';
import { getCityById, toPanchangLocation } from '@/panchang/locations';

const mockNavigation = { goBack: jest.fn(), navigate: jest.fn() };
jest.mock('@react-navigation/native', () => ({
  ...jest.requireActual('@react-navigation/native'), useNavigation: () => mockNavigation,
}));
jest.mock('@/contexts/PanchangLocationContext', () => ({
  usePanchangLocation: () => ({
    location: mockCity, isLoading: false,
  }),
}));
jest.mock('@/contexts/VratFollowContext', () => ({
  useVratFollows: () => ({ follows: [], isFollowing: () => false, reminderDefault: { advanceDays: 1, dayOf: true } }),
}));
jest.mock('@/contexts/NotificationPreferencesContext', () => ({
  useNotificationPreferences: () => ({ permissionStatus: 'granted' }),
}));
jest.mock('@/panchang/useArcChoices', () => ({
  useArcChoices: () => ({ choices: {}, hydrated: true }),
}));

const city = toPanchangLocation(getCityById('delhi')!, 'city');
let mockCity = city;
let mockCalendar: CalendarSystem = 'purnimant';
jest.mock('@/panchang/usePanchang', () => ({
  ...jest.requireActual('@/panchang/usePanchang'), usePanchangCalendarSystem: () => [mockCalendar, jest.fn()],
}));
beforeEach(() => { mockCity = city; mockCalendar = 'purnimant'; });
const options = { calendarSystem: 'purnimant' as const, location: city };
const nav = mockNavigation as never;
beforeAll(() => {
  const rows = resolveObservancesForYearLive(2026, 'purnimant', city);
  setStoredObservanceYear('delhi', 'purnimant', 2026, rows.map(row => [row.rule.id, dateKeyFor(row.date)]));
}, 120000);
function mount(element: React.ReactElement, lang: Lang = 'en') {
  let tree!: TestRenderer.ReactTestRenderer;
  act(() => { tree = TestRenderer.create(
    <GitaLanguageProvider initialLang={lang}><ShareProvider>{element}</ShareProvider></GitaLanguageProvider>
  ); });
  return tree;
}
test.each([
  ['2026-11-27', 'sankashti-chaturthi-vrat', 'Ganadhipa', 'ganadhipa-sankashti-katha', 'Shravana stopped'],
  ['2026-08-31', 'sankashti-chaturthi-vrat', 'Heramba', 'heramba-sankashti-katha', 'After Nala lost'],
  ['2026-08-31', 'bahula-chaturthi', 'Bahula', 'bahula-chauth-katha', 'a cow named Bahula'],
  ['2026-12-13', 'vinayaka-chaturthi-vrat', 'Shukla', 'krichchhra-vinayaka-katha', 'Ajatashatru of Kashi'],
  ['2026-09-14', 'ganesh-chaturthi', 'Ganesh', 'ganesha-chaturthi-vrat-katha', 'Krishna'],
])('Delhi %s · %s opens its own text', async (key, ruleId, title, target, words) => {
  const date = new Date(key + 'T00:00:00');
  const items = (await prepareOccasionTimings(date, options, new Set()))!;
  const item = items.find(row => row.ruleId === ruleId)!;
  expect(item.nameEn).toContain(title);
  const openDetail = jest.fn();
  const occasion = mount(<OccasionSection presentation="illustrated" items={items} date={date}
    place="दिल्ली" placeEn="Delhi" onOpenVrat={() => undefined} onOpenDetail={openDetail} />);
  act(() => occasion.root.findAll(n => n.props.testID === 'occasion-detail-' + item.id && typeof n.props.onPress === 'function')[0].props.onPress());
  expect(openDetail).toHaveBeenCalledWith(ruleId, date);
  const [id, selected] = openDetail.mock.calls[0];
  const detail = mount(<ObservanceDetailScreen navigation={nav} route={{ key: 'detail', name: 'ObservanceDetail', params: { ruleId: id, dateMs: +selected } }} />);
  const read = detail.root.findAll(n => n.props.accessibilityLabel?.startsWith?.('Read katha ') && typeof n.props.onPress === 'function')[0];
  act(() => read.props.onPress());
  expect(mockNavigation.navigate).toHaveBeenLastCalledWith('HomeTab', { screen: 'VratKathaReader', params: { kathaId: target } });
  const [, destination] = mockNavigation.navigate.mock.calls[mockNavigation.navigate.mock.calls.length - 1];
  const reader = mount(<VratKathaReaderScreen navigation={nav} route={{ key: 'katha', name: 'VratKathaReader', params: destination.params }} />);
  const rendered = reader.root.findAllByType(Text).flatMap(n => n.props.children).join(' ');
  expect(rendered).toContain(words);
  act(() => { reader.unmount(); detail.unmount(); occasion.unmount(); });
}, 90000);

test.each<Lang>(['hi', 'en', 'gu', 'kn'])('bundled Heramba text and Back in %s with large font settings', lang => {
  const scale = jest.spyOn(PixelRatio, 'getFontScale').mockReturnValue(2);
  const entry = getKathaContent('heramba-sankashti-katha')!;
  const reader = mount(<VratKathaReaderScreen navigation={nav} route={{ key: 'katha', name: 'VratKathaReader', params: { kathaId: entry.id } }} />, lang);
  try {
    const first = entry.sections[0];
    const text = reader.root.findAllByType(Text).flatMap(n => n.props.children).join(' ');
    expect(text).toContain(contentByLang(lang, first.bodyHi[0], first.bodyEn[0]));
    const back = reader.root.findAll(n => n.props.accessibilityLabel === backLabel(lang) && typeof n.props.onPress === 'function')[0];
    act(() => back.props.onPress());
    expect(mockNavigation.goBack).toHaveBeenCalled();
  } finally {
    scale.mockRestore();
    act(() => reader.unmount());
  }
});

const ghaunlo = getKathaContent('bol-choth-ghaunlo-katha')!;
const bahula = getKathaContent('bahula-chauth-katha')!;

test.each(['amanta', 'purnimant'] as const)('Ahmedabad · 31 August · %s offers both household readings', async (system) => {
  const date = new Date(2026, 7, 31);
  mockCity = toPanchangLocation(getCityById('ahmedabad')!, 'city');
  mockCalendar = system;
  const rows = resolveObservancesForYearLive(2026, system, mockCity);
  setStoredObservanceYear('ahmedabad', system, 2026, rows.map(row => [row.rule.id, dateKeyFor(row.date)]));
  const items = (await prepareOccasionTimings(date, { location: mockCity, calendarSystem: system }, new Set()))!;
  expect(items.filter(row => row.ruleId === 'bahula-chaturthi')).toHaveLength(1);
  const item = items.find(row => row.ruleId === 'bahula-chaturthi')!;
  const openDetail = jest.fn();
  const occasion = mount(<OccasionSection presentation="illustrated" items={items} date={date}
    place="अहमदाबाद" placeEn="Ahmedabad" onOpenVrat={() => undefined} onOpenDetail={openDetail} />);
  act(() => occasion.root.findAll(n => n.props.testID === 'occasion-detail-' + item.id && typeof n.props.onPress === 'function')[0].props.onPress());
  expect(openDetail).toHaveBeenCalledWith('bahula-chaturthi', date);
  const [ruleId, selected] = openDetail.mock.calls[0];
  const detail = mount(<ObservanceDetailScreen navigation={nav} route={{ key: 'detail', name: 'ObservanceDetail',
    params: { ruleId, dateMs: +selected } }} />);
  for (const entry of [bahula, ghaunlo]) {
    const button = detail.root.findAll(n => n.props.accessibilityLabel === readKathaLabel('en', entry) && typeof n.props.onPress === 'function')[0];
    act(() => button.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('HomeTab', { screen: 'VratKathaReader', params: { kathaId: entry.id } });
  }
  act(() => { detail.unmount(); occasion.unmount(); });
}, 120000);

test.each<Lang>(['gu', 'hi', 'en', 'kn'])('Bol Choth library opens the authored %s reading and Back', lang => {
  const library = mount(<KathaLibraryScreen navigation={nav} route={{ key: 'library', name: 'KathaLibrary' }} />, lang);
  for (const query of ['Bol Choth', 'બોળ ચોથ', 'બોળચોથ']) {
    act(() => library.root.findAll(n => n.props.testID === 'katha-search' && typeof n.props.onChangeText === 'function')[0].props.onChangeText(query));
    const button = library.root.findAll(n => n.props.accessibilityLabel === readKathaLabel(lang, ghaunlo) && typeof n.props.onPress === 'function')[0];
    act(() => button.props.onPress());
    expect(mockNavigation.navigate).toHaveBeenLastCalledWith('HomeTab', { screen: 'VratKathaReader', params: { kathaId: ghaunlo.id } });
  }
  const reader = mount(<VratKathaReaderScreen navigation={nav} route={{ key: 'reader', name: 'VratKathaReader', params: { kathaId: ghaunlo.id } }} />, lang);
  const rendered = reader.root.findAllByType(Text).flatMap(n => n.props.children).join(' ');
  const first = ghaunlo.sections[0];
  const body = lang === 'gu' ? first.bodyGu! : lang === 'kn' ? first.bodyKn! : lang === 'hi' ? first.bodyHi : first.bodyEn;
  expect(rendered).toContain(body[0]);
  const pages = localizedKathaShareable(ghaunlo, 0).scopes[0].prepared![lang].pages;
  expect(pages.flatMap(page => page.blocks.map(b => b.text)).join(' ')).toContain(body[0].split(' ').slice(0, 4).join(' '));
  const back = reader.root.findAll(n => n.props.accessibilityLabel === backLabel(lang) && typeof n.props.onPress === 'function')[0];
  act(() => back.props.onPress());
  expect(mockNavigation.goBack).toHaveBeenCalled();
  act(() => { reader.unmount(); library.unmount(); });
});
