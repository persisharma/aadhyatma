import { devotionalScenes, devotionalSceneArt } from '../devotionalScenes';
import { devotionalArtForVerse, devotionalArtRequest } from '../devotionalShareArt';
import { getVersePool } from '../versePool';
import { dailyBhaktiVerse, devotionalVerseShareable } from '@/utils/dailyBhaktiShare';

it('matches only existing daily verses, once each, with a published-manifest request for every scene', () => {
  const pool = getVersePool();
  const covered = new Set<string>();
  const art = new Set<string>();
  for (const [sourceId, ranges] of Object.entries(devotionalScenes)) {
    for (const range of ranges) {
      const { chapter, from, through } = range;
      expect(from).toBeLessThanOrEqual(through);
      for (let verseIndex = from; verseIndex <= through; verseIndex++) {
        const key = [sourceId, chapter, verseIndex].join(':');
        expect(covered.has(key)).toBe(false);
        covered.add(key);
        const verse = pool.find(v => v.sourceId === sourceId && v.chapter === chapter && v.verseIndex === verseIndex);
        expect(verse).toBeDefined();
        expect(devotionalArtForVerse(verse!)).toBe(range.art);
        art.add(range.art);
      }
    }
  }
  for (const scene of Object.values(devotionalSceneArt)) {
    expect(art.has(scene)).toBe(true);
    expect(devotionalArtRequest(scene)?.remoteUrl).toMatch(/\/devotional-share\/[a-f0-9]{16}\.webp$/);
  }
});

it('distinguishes the same index across chapters and never treats stanza as chapter', () => {
  const sourceId = 'sundarkand', verseIndex = 0;
  for (const [chapter, expected] of [[7, 'sita-hanuman'], [11, 'hanuman-ocean'], [12, 'rama-lakshmana-hanuman']] as const) {
    const verse = getVersePool().find(v => v.sourceId === sourceId && v.chapter === chapter && v.verseIndex === verseIndex)!;
    const share = { ...dailyBhaktiVerse(verse), stanza: 15 };
    expect(devotionalVerseShareable(share).scopes[0].prepared!.hi.pages[0].devotional!.art).toBe(expected);
  }
  expect(devotionalArtForVerse({ sourceId, verseIndex })).toBe('hanuman');
  expect(devotionalArtForVerse({ sourceId, chapter: 7 })).toBe('hanuman');
  expect(devotionalArtForVerse({ sourceId, chapter: 7, verseIndex: 12 })).toBe('hanuman');
  expect(devotionalArtForVerse({ sourceId: 'rama-raksha-stotra', chapter: 1, verseIndex: 30 })).toBe('rama');
});

it('reserves the namam for the three invocations of Vishnu with shankha and chakra', () => {
  const matches = getVersePool().filter(v => devotionalArtForVerse(v) === 'tirupati-namam');
  expect(matches.map(v => [v.sourceId, v.chapter, v.verseIndex].join(':')).sort()).toEqual([
    'achyutashtakam::2', 'krishna-stuti::2', 'vishnu-sahasranama:2:7',
  ]);
  for (const v of matches) expect(v.meaningEn).toMatch(/conch.*discus/i);
});
