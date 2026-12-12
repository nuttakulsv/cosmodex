import { expect, it } from 'vitest';
import { app, get } from './helpers.ts';

it.each([
  ['mras', 'mars'],
  ['proxmia', 'alpha-centauri'],
  ['Terra', 'earth'],
  ['M31', 'andromeda'],
  ['ดาวอังคาร', 'mars'],
  ['地球', 'earth'],
  ['الأرض', 'earth'],
  ['kepler452b', 'kepler-452-b'],
  ['HIP 70890', 'proxima-centauri-star'],
  ['S/2010 J 1', 's-2010-j-1'],
])('matches %s', async (q, id) => {
  const { results } = await get('search?q=' + encodeURIComponent(q));
  expect(results.map((r: { id: string }) => r.id)).toContain(id);
});
it.each(['en', 'th', 'ja', 'zh', 'es', 'fr', 'de', 'ar', 'hi', 'pt', 'ru'])(
  'uses an Earth label in %s',
  async (locale) => {
    const e = await get('planets/earth?locale=' + locale);
    expect(e.name_locale).toBe(locale);
    expect(e.locale).toBe(locale);
    expect(e.locale_requested).toBeUndefined();
  },
);
it('reports tag lookup and per-object fallback separately', async () => {
  expect(await get('planets/earth?locale=th-TH')).toMatchObject({
    locale: 'th',
    locale_requested: 'th-TH',
    name: 'โลก',
  });
  expect(await get('moons/moon?locale=zz-ZZ')).toMatchObject({ locale: 'en', locale_requested: 'zz-ZZ', name: 'Moon' });
  expect(await get('planets/11-com-b?locale=ar')).toMatchObject({ locale: 'ar', name_locale: 'en' });
});
it.each([
  ['galaxies?limit=0', 400, 'limit'],
  ['galaxies?limit=101', 400, 'limit'],
  ['galaxies?cursor=1.5', 400, 'cursor'],
  ['galaxies?cursor=9999', 400, 'cursor'],
  ['galaxies?parent=earth', 404, 'parent'],
  ['galaxies?parent=m31&cursor=41', 400, 'cursor'],
  ['galaxies/milky-way?limit=1&limit=1', 400, 'limit'],
  ['galaxies/m31?cursor=-3', 400, 'cursor'],
  ['galaxies/m32?cursor=1', 400, 'cursor'],
  ['galaxies/andromeda?parent=m31', 400, 'parent'],
  ['galaxies/unknown', 404, 'id'],
  ['planets/earth?cursor=2', 400, 'cursor'],
  ['planets/saturn?limit=', 400, 'limit'],
  ['systems?within_ly=0&cursor=2', 400, 'cursor'],
  ['stars/sun?cursor=0', 400, 'cursor'],
  ['moons/moon?limit=10', 400, 'limit'],
  ['compare?ids=m31,andromeda', 400, 'ids'],
  ['compare?ids=alpha-centauri,proxima-centauri', 400, 'ids'],
  ['search', 400, 'q'],
  ['search?q=---', 400, 'q'],
  ['search?q=' + 'x'.repeat(81), 400, 'q'],
  ['search?q=x&limit=51', 400, 'limit'],
  ['systems?limit=101', 400, 'limit'],
  ['systems?cursor=-1', 400, 'cursor'],
  ['systems?sort=valueOf', 400, 'sort'],
  ['systems?within_ly=1e999', 400, 'within_ly'],
  ['systems?has_planets=1', 400, 'has_planets'],
  ['systems?galaxy=sun', 404, 'galaxy'],
  ['systems/solar-system?depth=4', 400, 'depth'],
  ['distance?from=moon&to=mars', 400, 'from'],
  ['distance?from=mars', 400, 'to'],
  ['distance?from=earth&to=mars&at=2025-02-29', 400, 'at'],
  ['distance?from=earth&to=mars&at=2051-01-01', 400, 'at'],
  ['compare?ids=earth', 400, 'ids'],
  ['compare?ids=earth,earth', 400, 'ids'],
  ['compare?ids=a,b,c,d,e,f,g,h,i', 400, 'ids'],
  ['compare?ids=earth,invalid', 404, 'ids'],
  ['planets/sun', 404, 'id'],
  ['stars/earth', 404, 'id'],
  ['planets/mars?units=x', 400, 'units'],
  ['dataset?pretty=2', 400, 'pretty'],
  ['health?locale=en_US', 400, 'locale'],
  ['health?locale=fr&locale=es', 400, 'locale'],
  ['dataset?oops=1', 400, 'oops'],
  ['missing', 404, null],
  ['search?q=' + 'a'.repeat(4096), 413, null],
] as const)('rejects %.64s', async (path, status, field) => {
  const res = await app.request('/v1/' + path);
  expect(res.status).toBe(status);
  expect(res.headers.get('cache-control')).toBe('no-store');
  expect(res.headers.get('access-control-allow-origin')).toBe('*');
  expect(await res.json()).toMatchObject({
    error: {
      code: expect.any(String),
      message: expect.any(String),
      field,
      pointer: field,
      docs: expect.stringMatching(/openapi/),
    },
  });
});
it('returns 405 with Allow and answers CORS preflight', async () => {
  const path = '/v1/planets/earth';
  const post = await app.request(path, { method: 'POST' });
  expect(post.status).toBe(405);
  expect(post.headers.get('allow')).toBe('GET, OPTIONS');
  const pre = await app.request(path, { method: 'OPTIONS' });
  expect(pre.status).toBe(204);
  expect(pre.headers.get('access-control-allow-headers')).toContain('If-None-Match');
});
it('rate limits by IP and fails open on outages', async () => {
  let key = '';
  const denied = {
    RATE_LIMITER: {
      limit: async (input: { key: string }) => {
        key = input.key;
        return { success: false };
      },
    },
  };
  const res = await app.request('/v1/dataset', { headers: { 'cf-connecting-ip': '192.0.2.7' } }, denied);
  expect(key).toBe('192.0.2.7');
  expect(res.status).toBe(429);
  expect(res.headers.get('Retry-After')).toBe('60');
  expect((await app.request('/v1/health', {}, denied)).status).toBe(200);
  expect((await app.request('/v1/search', { method: 'OPTIONS' }, denied)).status).toBe(204);
  const outage = {
    RATE_LIMITER: {
      limit: async () => {
        throw Error('offline');
      },
    },
  };
  expect((await app.request('/v1/galaxies', {}, outage)).status).toBe(200);
  expect((await app.request('/v1/galaxies')).status).toBe(200);
});
it.each(['/', '/openapi.json', '/llms.txt', '/v1/planets/earth', '/v1/distance?from=earth&to=mars&at=2000-01-01'])(
  'uses strong validators for %s',
  async (path) => {
    const r = await app.request(path);
    const tag = r.headers.get('etag')!;
    expect(tag).toMatch(/^"[^"]+"$/);
    expect(r.headers.get('cache-control')).toContain('public');
    const unchanged = await app.request(path, { headers: { 'if-none-match': '"no", W/' + tag } });
    expect(unchanged.status).toBe(304);
    expect(await unchanged.text()).toBe('');
    expect(unchanged.headers.get('ETag')).toBe(tag);
    expect(unchanged.headers.get('Access-Control-Allow-Origin')).toBe('*');
  },
);
it('keys validators by representation and avoids caching search, health and live calculations', async () => {
  const a = await app.request('/v1/dataset');
  expect(a.headers.get('etag')).not.toBe((await app.request('/v1/dataset?pretty=1')).headers.get('etag'));
  for (const path of ['health', 'search?q=sun', 'distance?from=earth&to=mars']) {
    const r = await app.request('/v1/' + path);
    expect(r.headers.get('etag')).toBeNull();
    expect(r.headers.get('cache-control')).toBe('no-store');
  }
});
