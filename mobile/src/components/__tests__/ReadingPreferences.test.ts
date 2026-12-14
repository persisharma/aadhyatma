import { readingFor } from '../study/reading';
import { localStore, nextUnread } from '../study/localStore';
import { queuedTimes } from '@/notifications/scheduleAudit';
import AsyncStorage from '@react-native-async-storage/async-storage';

test('prefer actual translations and identify missing languages', () => {
  const verse = { meaningEn: 'work', meaningHi: 'कर्म', meaningGu: 'કર્મ' };
  expect(readingFor(verse, 'en', { script: 'hi', meaning: 'gu', fallback: 'en' })).toEqual({
    script: 'hi',
    actual: 'gu',
    meaning: 'કર્મ',
    substituted: false,
  });
  expect(readingFor(verse, 'hi', { script: 'te', meaning: 'kn', fallback: 'en' })).toEqual({
    script: 'te',
    actual: 'en',
    meaning: 'work',
    substituted: true,
  });
  expect(
    readingFor({ ...verse, meaningEn: 'कर्म' }, 'en', { script: 'en', meaning: 'te', fallback: 'en' }),
  ).toMatchObject({ actual: 'hi', substituted: true });
});
test('stable page ids skip previously read pages after a reorder, then wrap', () => {
  const pages = ['one', 'five', 'two', 'three'].map((id) => ({ id }));
  expect(nextUnread(pages, { page: 'two', visited: ['two', 'three', 'one'] })).toEqual({ id: 'five' });
  expect(nextUnread(pages, { page: 'two', visited: pages.map((x) => x.id) })).toBeUndefined();
});
test('rapid async edits preserve other books and both visits', async () => {
  const key = 'test-positions';
  const store = localStore<string[]>(key, Array.isArray);
  await Promise.all(['a', 'b', 'a'].map((id, i) => store.change(id, (old) => [...(old ?? []), String(i)])));
  expect(JSON.parse((await AsyncStorage.getItem(key))!)).toEqual({ a: ['0', '2'], b: ['1'] });
});
test('the next alert is never inferred from a countdown or another family', () => {
  const queue = [
    { identifier: 'vrat-reminder:x', content: { data: { fireAt: 105 } } },
    { identifier: 'vrat-reminder:y', trigger: { seconds: 55 }, content: {} },
    { identifier: 'festive-reminder:z', content: { data: { fireAt: 101 } } },
  ];
  expect(queuedTimes(queue as never, 'vrat-reminder', 100)).toEqual({
    first: 105,
    last: 105,
    count: 2,
    unknown: true,
  });
});
