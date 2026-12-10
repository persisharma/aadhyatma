import * as fs from 'node:fs';
import * as path from 'node:path';

describe('Pitru Smaran standing discovery', () => {
  test('All features includes the family remembrance ledger before the first entry', () => {
    // All features renders the shared feature-door registry (design.md §36.1).
    const screen = fs.readFileSync(path.resolve(__dirname, '..', 'ReadingLibraryScreen.tsx'), 'utf8');
    expect(screen).toContain('FEATURE_TOOL_DOORS.map');
    const source = fs.readFileSync(path.resolve(__dirname, '..', '..', 'navigation', 'featureDoors.ts'), 'utf8');
    expect(source).toMatch(/en: 'Family remembrance'[^\n]*group: 'tool', target: more\('PitruSmaranList'\)/);
    expect(source).toContain("moreTabTarget(t.screen");
  });

  test('the Panchang ledger invitation cannot be dismissed while empty', () => {
    const source = fs.readFileSync(path.resolve(__dirname, '..', 'PanchangScreen.tsx'), 'utf8');
    expect(source).toMatch(/Pitru Smaran\. \$\{entries\.length > 0/);
    expect(source).not.toMatch(/pitru-ledger-invitation-dismissed|Dismiss Pitru Smaran invitation/);
  });
});
