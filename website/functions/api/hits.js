// Visit counter for Cloudflare Pages — same contract as the Netlify version in
// netlify-functions/hits.mjs, so script.js does not care which host serves it.
//
// Integers in a D1 table bound as DB: a site total and one count per real
// page. Nothing about the visitor is stored. D1 rather than KV because KV
// caches reads per location for up to a minute, so a burst of visitors (a
// shared post) all read the same number and overwrite each other's +1. Here
// the increment happens inside SQLite, so no visit is lost.

const PAGES = new Set([
  '/', '/privacy/', '/terms/', '/support/', '/get/',
  '/hi/', '/hi/privacy/', '/hi/terms/', '/hi/support/',
  '/gu/', '/gu/privacy/', '/gu/terms/', '/gu/support/',
  '/kn/', '/kn/privacy/', '/kn/terms/', '/kn/support/',
  '/mr/', '/mr/privacy/', '/mr/terms/', '/mr/support/',
  '/te/', '/te/privacy/', '/te/terms/', '/te/support/',
  '/mandir/', // the temple-walk site, live beside the classic one
  // The comparison pages, in all six languages.
  '/compare/', '/compare/sri-mandir-alternative/', '/compare/drik-panchang-alternative/',
  '/hi/compare/', '/hi/compare/sri-mandir-alternative/', '/hi/compare/drik-panchang-alternative/',
  '/gu/compare/', '/gu/compare/sri-mandir-alternative/', '/gu/compare/drik-panchang-alternative/',
  '/kn/compare/', '/kn/compare/sri-mandir-alternative/', '/kn/compare/drik-panchang-alternative/',
  '/mr/compare/', '/mr/compare/sri-mandir-alternative/', '/mr/compare/drik-panchang-alternative/',
  '/te/compare/', '/te/compare/sri-mandir-alternative/', '/te/compare/drik-panchang-alternative/',
]);

const HEADERS = { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' };

const BUMP = 'INSERT INTO hits (k, n) VALUES (?1, 1) ON CONFLICT(k) DO UPDATE SET n = n + 1 RETURNING n';
const READ = 'SELECT n FROM hits WHERE k = ?1';
const SOURCE = /^[a-z0-9][a-z0-9_.-]{0,39}$/;
const IST_OFFSET_MS = 330 * 60000;

export async function onRequest({ request, env, waitUntil }) {
  if (request.method !== 'GET' && request.method !== 'POST') {
    return new Response(null, { status: 405, headers: { allow: 'GET, POST' } });
  }
  if (!env.DB) {
    return new Response(JSON.stringify({ error: 'counter storage not bound' }), { status: 503, headers: HEADERS });
  }

  const params = new URL(request.url).searchParams;

  // The stats page: every row, totals first, then pages, then campaign sources.
  if (request.method === 'GET' && params.has('all')) {
    const { results } = await env.DB.prepare('SELECT k, n FROM hits ORDER BY n DESC').all();
    const pick = (prefix) => results.filter((r) => r.k.startsWith(prefix))
      .map((r) => ({ name: r.k.slice(prefix.length), count: Number(r.n) }));
    const total = Number((results.find((r) => r.k === 'total') || { n: 0 }).n);
    const days = pick('day:').sort((a, b) => a.name.localeCompare(b.name));
    const daySources = pick('dsrc:').map(({ name, count }) => {
      const [date, kind, source] = name.split(':');
      return { date, kind, source, count };
    });
    return new Response(JSON.stringify({ total, pages: pick('page:'), sources: pick('src:'), siteSources: pick('site:'), days, daySources }), { status: 200, headers: HEADERS });
  }

  const raw = params.get('p') || '/';
  const page = PAGES.has(raw) ? raw : null;
  const keys = page ? ['total', `page:${page}`] : ['total'];
  const sql = request.method === 'POST' ? BUMP : READ;

  // Campaign source (utm_source) of a counted visit, on its own row: `src:` for
  // the /get/ download link, `site:` for a landing on any other page, so the two
  // stay separate on /stats/. Short slugs only, so a stray link cannot fill the
  // table with junk keys.
  const src = (params.get('src') || '').toLowerCase();
  if (page && request.method === 'POST' && SOURCE.test(src)) keys.push(`${page === '/get/' ? 'src' : 'site'}:${src}`);

  // Daily visits for /stats/: every counted visit also lands on its India-time
  // date (`day:YYYY-MM-DD`), so the day rows always add up to the total, and on
  // that date's source row (`dsrc:YYYY-MM-DD:get|site:<utm_source or direct>`),
  // so each day can be split by where its visits came from. Same slug rule.
  if (request.method === 'POST') {
    const day = new Date(Date.now() + IST_OFFSET_MS).toISOString().slice(0, 10);
    keys.push(`day:${day}`, `dsrc:${day}:${page === '/get/' ? 'get' : 'site'}:${SOURCE.test(src) ? src : 'direct'}`);
  }

  const results = await env.DB.batch(keys.map((k) => env.DB.prepare(sql).bind(k)));

  // Keep the privacy policy's 30-day promise for the separate website_events
  // table (website/app /stats/): purge expired rows in the background on each
  // counted visit. Best effort — a missing table or a failure never affects
  // the count. A daily scheduled job guarantees it when there is no traffic.
  if (request.method === 'POST' && waitUntil) {
    waitUntil(env.DB.prepare('DELETE FROM website_events WHERE ts < ?1').bind(Date.now() - 30 * 86400000).run().catch(() => {}));
  }
  const [total, count] = results.map((r) => (r.results[0] ? Number(r.results[0].n) : 0));

  return new Response(JSON.stringify({ total, page, count: page ? count : null }), { status: 200, headers: HEADERS });
}
