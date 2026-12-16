import fs from 'node:fs';
import path from 'node:path';

describe('Home category grid', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'HomeScreen.tsx'), 'utf8');

  test('closes with a full-width Daan-Punya card and no duplicate Sadhana tile', () => {
    expect(source).not.toContain('const nityaSadhnaTile');
    expect(source).not.toContain('result.push(nityaSadhnaTile)');
    expect(source).toMatch(/const daanTile: TileItem = \{[\s\S]*?fullWidth: true,[\s\S]*?DaanPunya/);
    expect(source).toContain(
      'style={{ width: tile.fullWidth ? gridWidth : tileWidth }}'
    );
  });

  // W4 — the Kundali, Muhurat and Daan tiles carried a hardcoded NEW dot long
  // after launch. A tile's dot may only come from real new content.
  test('no tile hardcodes a NEW dot; only NewContent state can light one', () => {
    expect(source).not.toMatch(/hasNew:\s*true/);
    for (const tile of ['kundaliTile', 'muhuratTile', 'daanTile']) {
      const start = source.indexOf(`const ${tile}: TileItem = {`);
      expect(start).toBeGreaterThan(-1);
      const body = source.slice(start, source.indexOf('};', start));
      expect(body).not.toContain('hasNew');
    }
    // The real badges are untouched.
    expect(source).toContain("hasNew: c.status === 'active' ? hasNewInCategory(c.id) : undefined,");
    expect(source).toContain('hasNewInCategory(c.id)),onPress');
  });
});

describe('Home "और जानें" row', () => {
  const source = fs.readFileSync(path.resolve(__dirname, '..', 'HomeScreen.tsx'), 'utf8');
  const list = source.slice(source.indexOf('const spotlights'), source.indexOf('const shuffleSeed'));

  test('offers every discovery card, not a fixed pair', () => {
    const keys = [...list.matchAll(/key: '([a-z-]+)'/g)].map(match => match[1]);
    expect(keys).toEqual(['puja-vidhi', 'routine', 'daily-bhakti', 'daan-punya', 'sankalp',
      'pitru-smaran', 'jijnasa', 'theerth', 'home-widgets']);
    expect(source).toContain('testID="home-discover-carousel"');
    expect(source).toContain('testID={`home-discover-${item.key}`}');
  });

  test('reshuffles the cards once per app open and keeps the order while Home stays mounted', () => {
    expect(source).toContain('const shuffleSeed = React.useMemo(() => Date.now(), []);');
    expect(source).toContain('const orderedSpotlights = shuffleBySeed(spotlights, shuffleSeed);');
    expect(source).toContain('{orderedSpotlights.map(');
  });
});
