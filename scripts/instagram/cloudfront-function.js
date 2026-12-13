import cf from 'cloudfront';

const store = cf.kvs();
const path = '/mobile/social/instagram-latest.json';
const enabledKey = 'home-social-banner-enabled';
const key = 'instagram-latest-v1';

async function handler(event) {
  const request = event.request;
  if (request.uri !== path) return request;
  if (request.method !== 'GET' && request.method !== 'HEAD') {
    return { statusCode: 405, headers: { allow: { value: 'GET, HEAD' } } };
  }
  try {
    if (!(await store.exists(enabledKey)) || (await store.get(enabledKey)) !== 'true' ||
        !(await store.exists(key))) {
      return { statusCode: 204, headers: { 'cache-control': { value: 'no-store' } } };
    }
    const value = await store.get(key);
    const response = {
      statusCode: 200,
      headers: {
        'cache-control': { value: 'no-store' },
        'content-type': { value: 'application/json; charset=utf-8' },
      },
    };
    if (request.method === 'GET') response.body = { encoding: 'text', data: value };
    return response;
  } catch {
    return { statusCode: 503, headers: { 'cache-control': { value: 'no-store' } } };
  }
}
