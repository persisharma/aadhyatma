import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { PGlite } from '@electric-sql/pglite';
import { calendar, estimates, plan, report, sql } from './home-social.mjs';

test('real AppEvent schema, IST day boundaries, missing links and unique installs across retries and days', async () => {
  const db = new PGlite();
  try {
    await db.exec(readFileSync(new URL('../prisma/migrations/20261208000000_add_app_event_and_install/migration.sql', import.meta.url), 'utf8'));
    await db.exec(readFileSync(new URL('../prisma/migrations/20261214000000_add_analytics_install/migration.sql', import.meta.url), 'utf8'));
    const add = async (id, at, actions, screen = 'Home') => {
      for (const action of actions) {
        await db.query(`INSERT INTO "AppEvent" ("installId", "eventName", "screen", "params", "appVersion", "platform", "dayKey", "eventAt")
          VALUES ($1,'home_social',$2,$3,'test','ios','2026-12-01',$4)`, [id, screen, JSON.stringify({ action }), at]);
      }
    };
    await add('prior', '2026-12-01 18:29:59', ['banner_view']);
    await add('fixture-a', '2026-12-01 18:30', ['banner_view', 'instagram_view', 'facebook_view',
      'instagram_tap', 'instagram_failed', 'instagram_tap', 'instagram_opened', 'facebook_tap', 'facebook_opened']);
    await add('fixture-b', '2026-12-02 01:00', ['banner_view', 'instagram_view', 'media_tap', 'media_opened']);
    await add('fixture-c', '2026-12-02 02:00', ['banner_view', 'facebook_tap'], 'Settings');
    await add('fixture-a', '2026-12-03 02:00', ['banner_view', 'instagram_tap', 'dismiss']);
    await add('next', '2026-12-03 18:30', ['banner_view']);
    const args = ['2026-12-02', '2026-12-03', 'Asia/Kolkata'];
    await add('fixture-a', '2026-12-02 01:00', ['gallery_view','instagram_tap','instagram_opened',
      'instagram_reported_new','instagram_reported_new','facebook_reported_existing'], 'SocialGallery');
    const { rows } = await db.query(sql, [...args, 'Home']);
    const { rows: gallery } = await db.query(sql, [...args, 'SocialGallery']);
    assert.equal(gallery[0].viewers, 1);
    assert.equal(gallery[0].instagram_reported_new, 1);
    assert.equal(gallery[0].facebook_reported_new, 0);
    assert.equal(gallery[0].facebook_reported_existing, 1);
    assert.match(report(rows, ...args, undefined, gallery), /Gallery · Instagram/);
    assert.deepEqual(rows.map(r => [r.day, r.viewers]), [['Total', 2], ['2026-12-02', 2], ['2026-12-03', 1]]);
    assert.deepEqual(rows[0], { day: 'Total', viewers: 2, gallery_taps: 0,
      instagram_reported_new: 0, instagram_reported_existing: 0, instagram_later: 0,
      facebook_reported_new: 0, facebook_reported_existing: 0, facebook_later: 0, media_taps: 1, media_opens: 1, dismissals: 1, either_taps: 1,
      instagram_views: 2, instagram_taps: 1, instagram_opens: 1, instagram_failures: 1,
      facebook_views: 1, facebook_taps: 1, facebook_opens: 1, facebook_failures: 0 });
    const output = report(rows, ...args);
    assert.match(output, /50.0%/);
    assert.match(output, /100.0%/);
    assert.doesNotMatch(output, /fixture|NaN|Infinity/);
    assert.match(output, /Pending matched dates/);
    assert.match(report([], ...args), /No banner events/);
  } finally {
    await db.close();
  }
});

const start = '2026-12-01';
const end = '2026-12-28';

test('same-weekday pairs, signed estimates, unequal platform coverage and contaminated days', () => {
  const days = plan(start);
  assert.equal(days.length, 28);
  const rows = [];
  for (const [i, day] of days.entries()) {
    assert.equal(day.confirmed, false);
    if (i % 14 < 7) assert.notEqual(day.enabled, days[i + 7].enabled);
    day.confirmed = true;
    day.instagram = day.enabled ? 13 : 10;
    day.facebook = day.enabled ? 6 : 8;
    if (day.enabled) rows.push({ day: day.day, viewers: 15 });
  }
  assert.deepEqual(estimates(days, rows, start, end).map(r => r.estimatedExtraFollows), [42, -28]);
  days[0].confirmed = false;
  days[1].facebook = null;
  rows.push({ day: days.find(d => d.pair === 2 && !d.enabled).day, viewers: 1 });
  assert.deepEqual(estimates(days, rows, start, end).map(r => r.matched), [12, 11]);
  assert.equal(estimates(days, [], start, end)[0].estimatedExtraFollows, null);
  assert.throws(() => estimates([...days, days[0]], rows, start, end), /duplicate/);
  assert.throws(() => plan('2026-02-31'), /valid date/);
  assert.throws(() => plan(start, 0), /fortnight/);
  days[0].instagram = -3;
  assert.throws(() => estimates(days, rows, start, end), /gross/);
});

test('optional calendar uses local day boundaries, a cache buffer and a bounded KVS value', () => {
  const days = plan(start, 6);
  const encoded = calendar(days, 'Asia/Kolkata');
  assert.ok(Buffer.byteLength(encoded) <= 1024);
  const ranges = encoded.split(',');
  assert.equal(ranges.length, 42);
  const firstOff = days.find(d => !d.enabled);
  const midnight = Date.parse(firstOff.day + 'T00:00:00+05:30') / 1000;
  assert.equal(ranges[0], (midnight - 360) + '-' + (midnight + 86400));
  days[0].enabled = days[7].enabled;
  assert.throws(() => calendar(days, 'Asia/Kolkata'), /Invalid comparison plan/);
});
