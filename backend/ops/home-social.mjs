import { randomInt } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const platforms = ['instagram', 'facebook'];
const dayMs = 86400000;
export const sql = readFileSync(new URL('./home-social.sql', import.meta.url), 'utf8');

function dateMs(day) {
  const ms = Date.parse(day + 'T00:00:00Z');
  if (!Number.isFinite(ms) || new Date(ms).toISOString().slice(0, 10) !== day) {
    throw new Error('Expected a valid date in YYYY-MM-DD format');
  }
  return ms;
}

// Randomize which day in each same-weekday pair shows the card. Creating
// a plan never changes Cloudflare, contacts Meta or reads the database.
export function plan(start, blocks = 2) {
  if (!Number.isInteger(blocks) || blocks < 1 || blocks > 6) throw new Error('Choose 1 to 6 fortnight blocks');
  const first = dateMs(start);
  return Array.from({ length: blocks * 14 }, (_, i) => {
    const pair = Math.floor(i / 14) * 7 + i % 7;
    return { day: new Date(first + i * dayMs).toISOString().slice(0, 10), pair, enabled: false,
      confirmed: false, instagram: null, facebook: null };
  }).map((row, i, rows) => {
    row.enabled = i % 14 < 7 ? Boolean(randomInt(2)) : !rows[i - 7].enabled;
    return row;
  });
}

// Expire even the most recent mobile display permission before a control day.
// Derive both midnights in the Insights reporting zone to handle DST.
export function calendar(days, zone) {
  new Intl.DateTimeFormat('en', { timeZone: zone });
  const previous = process.env.TZ;
  try {
    process.env.TZ = zone;
    if (!Array.isArray(days) || days.length < 14 || days.length > 84 || days.length % 14) {
      throw new Error('Expected complete fortnight blocks');
    }
    const first = dateMs(days[0].day);
    const ranges = [];
    for (const [i, row] of days.entries()) {
      if (dateMs(row.day) !== first + i * dayMs || typeof row.enabled !== 'boolean' ||
          row.pair !== Math.floor(i / 14) * 7 + i % 7 ||
          (i % 14 >= 7 && row.enabled === days[i - 7].enabled)) throw new Error('Invalid comparison plan');
      if (row.enabled) continue;
      const midnight = new Date(row.day + 'T00:00:00');
      const from = midnight.getTime() / 1000 - 360;
      midnight.setDate(midnight.getDate() + 1);
      ranges.push(from + '-' + midnight.getTime() / 1000);
    }
    return ranges.join(',');
  } finally {
    if (previous === undefined) delete process.env.TZ;
    else process.env.TZ = previous;
  }
}

export function estimates(days, rows, start, end) {
  const dates = new Set();
  const pairs = new Map();
  const views = new Map(rows.map(row => [row.day, row.viewers]));
  for (const day of days) {
    dateMs(day.day);
    if (dates.has(day.day) || day.day < start || day.day > end || typeof day.enabled !== 'boolean' ||
        !Number.isSafeInteger(day.pair) || typeof day.confirmed !== 'boolean') throw new Error('Invalid or duplicate experiment day');
    dates.add(day.day);
    for (const platform of platforms) {
      const count = day[platform];
      if (count !== null && (!Number.isSafeInteger(count) || count < 0)) throw new Error('Enter gross new follows or null');
    }
    const pair = pairs.get(day.pair) ?? {};
    const arm = day.enabled ? 'on' : 'off';
    if (pair[arm]) throw new Error('Duplicate experiment arm');
    pair[arm] = day;
    pairs.set(day.pair, pair);
  }
  return platforms.map(platform => {
    const differences = [];
    for (const { on, off } of pairs.values()) {
      if (!on || !off || !on.confirmed || !off.confirmed || on[platform] === null || off[platform] === null) continue;
      if (Math.abs(dateMs(on.day) - dateMs(off.day)) !== 7 * dayMs) throw new Error('Match the same weekday one week apart');
      if (!(views.get(on.day) > 0) || views.get(off.day) > 0) continue;
      differences.push(on[platform] - off[platform]);
    }
    const n = differences.length;
    const sum = differences.reduce((a, b) => a + b, 0);
    return { platform, matched: n, excluded: pairs.size - n, estimatedExtraFollows: n >= 7 ? sum : null,
      meanPerOnDay: n >= 7 ? (sum / n).toFixed(1) : null };
  });
}

function table(headers, data) {
  const line = cells => '| ' + cells.join(' | ') + ' |';
  return [line(headers), line(headers.map(() => '---')), ...data.map(line)].join('\n');
}

export function report(rows, start, end, zone, days, gallery = []) {
  const lines = ['# Vedansh Home social banner', start + ' through ' + end + ' · ' + zone,
    'Distinct app installs per row. The total deduplicates across days. Opens count successful OS handoffs.'];
  if (!rows.length) lines.push('No banner events received for this period.');
  else {
    lines.push(table(['Day', 'Banner viewers', 'Gallery taps', 'Media taps', 'Media opens', 'Either Follow tapped', 'Dismissed'],
      rows.map(r => [r.day, r.viewers, r.gallery_taps, r.media_taps, r.media_opens, r.either_taps, r.dismissals])));
  }
  lines.push('## Reels and posts', table(['Day', 'Gallery visitors', 'Media taps', 'Media opens'],
    gallery.map(r => [r.day, r.viewers, r.media_taps, r.media_opens])));
  for (const [surface, data] of [['Home', rows], ['Gallery', gallery]]) {
    for (const p of platforms) {
      lines.push('## ' + surface + ' · ' + (p === 'instagram' ? 'Instagram' : 'Facebook'));
      lines.push(table(['Day', 'Button viewers', 'Follow taps', 'Tap rate', 'Profile opens', 'Failed opens',
        'Self-reported new', 'Already following', 'Later'],
        data.map(r => {
          const views = r[p + '_views'];
          const taps = r[p + '_taps'];
          return [r.day, views, taps, views ? (100 * taps / views).toFixed(1) + '%' : '—',
            r[p + '_opens'], r[p + '_failures'], r[p + '_reported_new'], r[p + '_reported_existing'], r[p + '_later']];
        })));
    }
  }
  lines.push('## Estimated additional followers',
    'Responses are voluntary and counted on the response date. Do not sum surfaces. Profile taps do not confirm follows. Estimates use account-wide new follows on matched days. Ads, viral posts and delayed follows can affect the result.');
  if (days) {
    const results = estimates(days, rows, start, end);
    lines.push(table(['Platform', 'Matched pairs', 'Excluded pairs', 'Estimated extra follows on included days', 'Mean per enabled day'],
      results.map(r => [r.platform, r.matched, r.excluded, r.estimatedExtraFollows ?? 'Pending', r.meanPerOnDay ?? 'Pending'])),
    'At least seven usable pairs are required for a directional estimate. This threshold does not establish statistical significance.');
  } else lines.push('Pending matched dates and daily gross new follower counts from Insights.');
  return lines.join('\n\n') + '\n';
}

async function main([start, end, file]) {
  if (start === 'plan') {
    console.log(JSON.stringify(plan(end, file ? Number(file) : 2), null, 2));
    return;
  }
  const zone = process.env.SOCIAL_REPORT_TZ || 'Asia/Kolkata';
  if (start === 'calendar') {
    console.log(calendar(JSON.parse(readFileSync(end, 'utf8')), zone));
    return;
  }
  const span = dateMs(end) - dateMs(start);
  if (span < 0 || span >= 90 * dayMs) throw new Error('Select 1 to 90 days');
  const days = file ? JSON.parse(readFileSync(file, 'utf8')) : undefined;
  const { PrismaClient } = await import('@prisma/client');
  const db = new PrismaClient();
  try {
    // Constant read-only SQL. All input values are bound as PostgreSQL parameters.
    const rows = await db.$queryRawUnsafe(sql, start, end, zone, 'Home');
    const gallery = await db.$queryRawUnsafe(sql, start, end, zone, 'SocialGallery');
    process.stdout.write(report(rows, start, end, zone, days, gallery));
  } finally {
    await db.$disconnect();
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main(process.argv.slice(2)).catch(error => {
    console.error('Home report failed.', error.code || error.message);
    process.exitCode = 1;
  });
}
