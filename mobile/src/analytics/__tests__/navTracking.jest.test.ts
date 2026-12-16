import { deriveNavDepthEvents, dwellBucket } from '../navTracking';

describe('dwellBucket', () => {
  it.each([
    [-5, 'unknown'],
    [0, '0-2s'],
    [1999, '0-2s'],
    [2000, '2-5s'],
    [4999, '2-5s'],
    [5000, '5-15s'],
    [14999, '5-15s'],
    [15000, '15-60s'],
    [59999, '15-60s'],
    [60000, '1-5m'],
    [299999, '1-5m'],
    [300000, '5m+'],
  ])('buckets %dms as %s', (ms, expected) => {
    expect(dwellBucket(ms)).toBe(expected);
  });

  it('is safe on non-finite input', () => {
    expect(dwellBucket(NaN)).toBe('unknown');
    expect(dwellBucket(Infinity)).toBe('5m+');
  });
});

describe('deriveNavDepthEvents', () => {
  it('emits nothing on the first route change (no previous screen)', () => {
    expect(deriveNavDepthEvents(undefined, undefined, 'HomeTab', 3000)).toEqual([]);
  });

  it('emits screen_dwell for the screen just left', () => {
    const events = deriveNavDepthEvents('Home', 'HomeTab', 'HomeTab', 7000);
    expect(events).toEqual([
      { name: 'screen_dwell', fields: { screen: 'Home', params: { ms_bucket: '5-15s' } } },
    ]);
  });

  it('adds tab_switch when the active tab changed', () => {
    const events = deriveNavDepthEvents('Home', 'HomeTab', 'PanchangTab', 1500);
    expect(events).toEqual([
      { name: 'screen_dwell', fields: { screen: 'Home', params: { ms_bucket: '0-2s' } } },
      { name: 'tab_switch', fields: { params: { from: 'HomeTab', to: 'PanchangTab' } } },
    ]);
  });

  it('does not emit tab_switch for same-tab navigation', () => {
    const events = deriveNavDepthEvents('PanchangHome', 'PanchangTab', 'PanchangTab', 20000);
    expect(events.map(e => e.name)).toEqual(['screen_dwell']);
  });

  it('skips tab_switch when a tab is unknown', () => {
    expect(deriveNavDepthEvents('Home', undefined, 'PanchangTab', 1000).map(e => e.name)).toEqual([
      'screen_dwell',
    ]);
  });
});
