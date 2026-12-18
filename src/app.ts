import { Hono, type Context } from 'hono';
import dataset from './data/dataset.json' with { type: 'json' };
import looks from './data/looks.json' with { type: 'json' };
import { byId, find, galaxies, planetCount, satellites, sorted, summary } from './lib/catalog.ts';
import { model, planets, separation } from './lib/distance.ts';
import { distance, metrics } from './lib/measure.ts';
import {
  extended,
  fields,
  findById,
  findObject,
  listObjects,
  objectMetrics,
  objectTypes,
  objectKinds,
  objectPrompt,
  objectRecord,
  promptNote,
  searchObjects,
  type Assets,
} from './lib/details.ts';
import { lookOf, parseLook, writtenLooks } from './lib/look.ts';
import { bodyPrompt, promptStyles, withStyle, type PromptStyle } from './lib/prompts.ts';
import { paginate } from './lib/pagination.ts';
import { docsCache, entityTag, matchesTag, referenceCache } from './lib/policy.ts';
import { galaxyCard, metricSources, record, systemCard, tree } from './lib/records.ts';
import { fold, search } from './lib/search.ts';
import { explore, gap, load, minJump, network, place, route as plan, type Net, type Stop } from './lib/travel.ts';
import type { Body, Kind, Options } from './lib/types.ts';
import { ApiError, choice, date, decimal, instant, integer, invalid, locale } from './lib/validation.ts';
import { chart, sky } from './lib/sky.ts';
import { mcp } from './mcp.ts';
import { openapi, version, origin, guide } from './openapi.ts';
import { page, contentSecurityPolicy } from './page.ts';
import { playPage, playStyles } from './play.ts';
import { playScript } from './play-script.ts';

type Environment = {
  Bindings: { RATE_LIMITER?: RateLimit; ASSETS?: Assets };
  Variables: { params: URLSearchParams; options: Options };
};
type Ctx = Context<Environment>;
const route =
  /^\/(?:play|explore(?:\/[a-z0-9.-]*)?|openapi\.json|llms\.txt|v1\/(?:health|dataset|fields|(?:planets|moons|stars)\/[^/]+\/details|(?:planets|stars)\/[^/]+\/solutions|compare|distance|route|explore|sky(?:\/catalog)?|search|galaxies|systems|asteroids|comets|deep-sky|pulsars|black-holes|(?:galaxies|systems|stars|planets|moons|asteroids|comets|deep-sky|pulsars|black-holes)\/[^/]+(?:\/prompt|\/look)?))?$/u;
function params(c: Ctx, ...allowed: string[]) {
  const p = c.get('params');
  for (const key of p.keys()) {
    if (!['locale', 'units', 'pretty', ...allowed].includes(key))
      throw new ApiError(400, 'UNKNOWN_PARAMETER', 'Unsupported query parameter.', key);
  }
  return p;
}
async function content(c: Ctx, body: string, type: string, policy = docsCache, security = contentSecurityPolicy) {
  const headers = new Headers({ 'Cache-Control': policy });
  if (type === 'text/html') headers.set('Content-Security-Policy', await security());
  const bytes = new TextEncoder().encode(body);
  if (policy !== 'no-store') {
    const tag = await entityTag(bytes);
    headers.set('ETag', tag);
    if (matchesTag(c.req.header('if-none-match'), tag)) return new Response(null, { status: 304, headers });
  }
  headers.set('Content-Type', type + '; charset=utf-8');
  return new Response(bytes, { headers });
}
// The Godot explorer that scripts/build-explore.mjs writes to assets/explore. The engine and its data pack
// are stored gzipped, because binary types are not compressed on the way out and the engine exceeds 25 MiB.
const explorer: Record<string, string> = {
  '': 'text/html; charset=utf-8',
  'boot.css': 'text/css; charset=utf-8',
  'boot.js': 'text/javascript; charset=utf-8',
  'index.js': 'text/javascript; charset=utf-8',
  'index.audio.worklet.js': 'text/javascript; charset=utf-8',
  'index.audio.position.worklet.js': 'text/javascript; charset=utf-8',
  'licenses.txt': 'text/plain; charset=utf-8',
  'index.icon.png': 'image/png',
  'index.apple-touch-icon.png': 'image/png',
  'index.wasm': 'application/wasm',
  'index.pck': 'application/octet-stream',
};
// Surface maps named by the hand-written look codes, fetched by the explorer when a body opens.
for (const code of Object.values(looks))
  for (const [, name] of code.matchAll(/\bmap=([a-z]+)/g)) explorer['map-' + name + '.jpg'] = 'image/jpeg';
// Baked 1024×512 color textures of every hand-written planet and moon, for games (scripts/bake-textures.mjs).
const textured = new Set(Object.entries(looks).filter(([, code]) => /^(rock|gas) /.test(code)).map(([id]) => id));
for (const id of textured) explorer['texture-' + id + '.jpg'] = 'image/jpeg';
const explorerPolicy =
  "default-src 'none'; script-src 'self' 'wasm-unsafe-eval'; style-src 'self'; img-src 'self' blob:; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
async function explorerFile(c: Ctx, file: string) {
  params(c);
  if (!Object.hasOwn(explorer, file)) throw new ApiError(404, 'NOT_FOUND', 'This route does not exist.');
  const packed = file === 'index.wasm' || file === 'index.pck';
  const tag = c.req.header('if-none-match');
  let res: Response | undefined;
  try {
    res = await c.env?.ASSETS?.fetch(
      new Request('https://assets.local/explore/' + file + (packed ? '.gz' : ''), {
        headers: tag ? { 'If-None-Match': tag } : {},
      }),
    );
  } catch {
    /* Fall through to the retryable error. */
  }
  if (!res || (res.status !== 200 && res.status !== 304))
    throw new ApiError(503, 'ASSET_UNAVAILABLE', 'The explorer is temporarily unavailable.');
  const headers = new Headers({ 'Cache-Control': docsCache, 'Content-Type': explorer[file] });
  const etag = res.headers.get('ETag');
  if (etag) headers.set('ETag', etag);
  if (packed) headers.set('Content-Encoding', 'gzip');
  if (!file) headers.set('Content-Security-Policy', explorerPolicy);
  return new Response(res.status === 304 ? null : res.body, {
    status: res.status,
    headers,
    encodeBody: packed ? 'manual' : 'automatic',
  });
}
// The look code that draws a body, split into its settings, for games and renderers.
function look(b: Body) {
  const code = lookOf(b);
  const { form, settings } = parseLook(code);
  const map = settings.find(([key]) => key === 'map')?.[1][0];
  return {
    look: code,
    form,
    settings: settings.map(([key, values]) => ({ key, values })),
    written: b.id in writtenLooks,
    map_url: map ? origin + '/explore/map-' + map + '.jpg' : null,
    texture_url: textured.has(b.id) ? origin + '/explore/texture-' + b.id + '.jpg' : null,
    explore_url: origin + '/explore/#' + b.id,
    format_url: 'https://github.com/nuttakulsv/cosmodex/blob/main/docs/look-codes.md',
  };
}
const promptStyle = (p: URLSearchParams) =>
  choice(p.get('style') ?? 'photo', Object.keys(promptStyles) as PromptStyle[], 'style');
function json(c: Ctx, data: object, cache = referenceCache) {
  const p = c.get('params'),
    o = c.get('options');
  const requested = p.get('locale') ?? 'en';
  const value = {
    ...data,
    locale: o.locale,
    locale_requested: requested !== o.locale ? requested : undefined,
    units: o.imperial ? 'imperial' : 'metric',
  };
  return content(c, JSON.stringify(value, null, p.has('pretty') ? 2 : undefined), 'application/json', cache);
}
function lookup(id: string, kind?: Kind, field = 'id') {
  const b = find(id, kind);
  if (!b) throw new ApiError(404, 'NOT_FOUND', 'No matching catalog object.', field);
  return b;
}
// A star, planet or moon stands for the system that contains it.
function systemOf(id: string | null, field: string) {
  const fail = () => invalid(field, 'Use the ID of a star system, star, planet or moon.');
  let b = id ? lookup(id, undefined, field) : fail();
  while (b.kind !== 'system') b = (b.kind !== 'galaxy' && b.parent && byId.get(b.parent)) || fail();
  return b;
}
function jumpLimit(value: string | null) {
  if (value === null) return Infinity;
  if (!/^\d+(?:\.\d+)?$/.test(value) || !(+value > 0) || +value > 100000)
    invalid('max_jump_ly', 'Use a positive distance in light-years up to 100000.');
  return +value;
}
const travelSources = ['pscomppars', 'archive', 'wgsn', 'starlabels', 'bsc', 'hipnew', 'ssun', 'near'];
const ly = (v: number) => Math.round(v * 100) / 100;
const stop = (net: Net, s: Stop, locale: string) => ({
  ...summary(net.nodes[s.node], locale),
  distance_from_sun_ly: ly(gap(net, 0, s.node)),
  jump_ly: s.via < 0 ? 0 : ly(gap(net, s.via, s.node)),
  travel_ly: ly(s.travel),
  jumps: s.jumps,
  position_ly: [0, 1, 2].map((k) => ly(net.xyz[3 * s.node + k])),
});
export function createApp(now: () => Date = () => new Date()) {
  const app = new Hono<Environment>();
  app.use('*', async (c, next) => {
    await next();
    const h = c.res.headers;
    h.set('Access-Control-Allow-Origin', '*');
    h.set('Access-Control-Expose-Headers', 'Retry-After, ETag');
    h.set('X-Content-Type-Options', 'nosniff');
    h.set('Referrer-Policy', 'no-referrer');
    // Only the sky playground may ask for a location, and only for itself.
    h.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=(' + (c.req.path === '/play' ? 'self' : '') + '), payment=(), usb=()');
    if (!h.has('Content-Security-Policy'))
      h.set('Content-Security-Policy', "default-src 'none'; base-uri 'none'; frame-ancestors 'none'");
  });
  app.use('*', async (c, next) => {
    const { method, path } = c.req;
    if ((path.startsWith('/v1/') || path === '/mcp') && method !== 'OPTIONS' && !(method === 'GET' && path === '/v1/health')) {
      let limited = false;
      try {
        const result = await c.env?.RATE_LIMITER?.limit({ key: c.req.header('cf-connecting-ip') || 'anonymous' });
        limited = result?.success === false;
      } catch {
        /* Keep serving the snapshot during limiter outages. */
      }
      if (limited) throw new ApiError(429, 'RATE_LIMITED', 'Too many requests. Try again in a minute.');
    }
    if (method === 'OPTIONS')
      return new Response(null, {
        status: 204,
        headers: {
          'Access-Control-Allow-Methods': path === '/mcp' ? 'POST, OPTIONS' : 'GET, OPTIONS',
          'Access-Control-Allow-Headers':
            path === '/mcp' ? 'Content-Type, Accept, Mcp-Protocol-Version, Mcp-Session-Id' : 'Content-Type, If-None-Match',
          'Access-Control-Max-Age': '86400',
          'Cache-Control': 'no-store',
        },
      });
    if (c.req.url.length > 4096) throw new ApiError(413, 'URL_TOO_LONG', 'Use a URL of at most 4096 characters.');
    // Tools for AI assistants. Each call runs a GET route as the caller, so the rate limit still applies per address.
    if (path === '/mcp') {
      const ip = c.req.header('cf-connecting-ip');
      return mcp(c.req.raw, (to) => app.request('/v1/' + to, { headers: ip ? { 'cf-connecting-ip': ip } : {} }, c.env));
    }
    if (!route.test(path)) throw new ApiError(404, 'NOT_FOUND', 'This route does not exist.');
    if (method !== 'GET') throw new ApiError(405, 'METHOD_NOT_ALLOWED', 'Use GET for this route.');
    const p = new URL(c.req.url).searchParams;
    const seen = new Set();
    for (const k of p.keys()) {
      if (seen.has(k)) throw new ApiError(400, 'DUPLICATE_PARAMETER', 'Provide each parameter once.', k);
      seen.add(k);
    }
    if (p.has('pretty')) choice(p.get('pretty'), ['1'], 'pretty');
    c.set('params', p);
    c.set('options', {
      date: now().toISOString().slice(0, 10),
      locale: locale(p.get('locale') ?? 'en'),
      imperial: choice(p.get('units') ?? 'metric', ['metric', 'imperial'], 'units') === 'imperial',
    });
    await next();
  });
  app.onError((err, c) => {
    const e =
      err instanceof ApiError ? err : new ApiError(500, 'INTERNAL_ERROR', 'The request could not be completed.');
    return new Response(
      JSON.stringify({
        error: { code: e.code, message: e.message, field: e.field, pointer: e.field, docs: origin + '/openapi.json' },
      }),
      {
        status: e.status,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 'no-store',
          ...(e.status === 405 ? { Allow: 'GET, OPTIONS' } : {}),
          ...(e.status === 429 ? { 'Retry-After': '60' } : {}),
        },
      },
    );
  });
  app.notFound(() => {
    throw new ApiError(404, 'NOT_FOUND', 'This route does not exist.');
  });
  app.get('/', (c) => {
    params(c);
    return content(c, page, 'text/html');
  });
  app.get('/play', (c) => {
    params(c);
    return content(c, playPage, 'text/html', docsCache, () => contentSecurityPolicy(playScript, playStyles));
  });
  app.get('/explore', (c) => {
    params(c);
    return c.redirect('/explore/', 301);
  });
  app.get('/explore/', (c) => explorerFile(c, ''));
  app.get('/explore/:file', (c) => explorerFile(c, c.req.param('file')!));
  app.get('/llms.txt', (c) => {
    params(c);
    return content(c, guide, 'text/plain');
  });
  app.get('/openapi.json', (c) =>
    content(c, JSON.stringify(openapi, null, params(c).has('pretty') ? 2 : undefined), 'application/json'),
  );
  app.get('/v1/health', (c) => {
    params(c);
    return json(c, { status: 'ok', version }, 'no-store');
  });
  app.get('/v1/dataset', (c) => {
    params(c);
    return json(c, { ...dataset, api_version: version });
  });
  app.get('/v1/fields', (c) => json(c, fields(params(c, 'source'))));
  for (const kind of ['planet', 'star', 'moon'] as const) {
    for (const action of ['details', 'solutions']) {
      if (kind === 'moon' && action === 'solutions') continue;
      app.get('/v1/' + kind + 's/:id/' + action, async (c) => {
        const solutions = action === 'solutions';
        const p = params(c, ...(solutions ? ['limit', 'cursor'] : []));
        const b = lookup(c.req.param('id')!, kind);
        return json(c, await extended(c.env?.ASSETS, b, c.get('options'), p, solutions));
      });
    }
  }
  app.get('/v1/galaxies', (c) => {
    const p = params(c, 'limit', 'cursor', 'parent');
    const rows = p.has('parent') ? satellites.get(lookup(p.get('parent')!, 'galaxy', 'parent').id)! : galaxies;
    const { items, ...page } = paginate(rows, p);
    return json(c, { galaxies: items.map((b) => galaxyCard(b, c.get('options'))), ...page });
  });
  app.get('/v1/systems', (c) => {
    const p = params(c, 'galaxy', 'has_planets', 'within_ly', 'sort', 'limit', 'cursor');
    const galaxy = lookup(p.get('galaxy') ?? 'milky-way', 'galaxy', 'galaxy');
    const has = p.has('has_planets') ? choice(p.get('has_planets'), ['true', 'false'], 'has_planets') : null;
    const within = p.get('within_ly');
    if (within !== null && (!/^\d+(?:\.\d+)?$/.test(within) || !Number.isFinite(+within)))
      invalid('within_ly', 'Use a nonnegative distance in light-years.');
    const sort = choice(p.get('sort') ?? 'distance', ['distance', 'name', 'planets'] as const, 'sort');
    const rows = sorted[sort].filter(
      (b) =>
        b.parent === galaxy.id &&
        (has === null || Boolean(planetCount.get(b.id)) === (has === 'true')) &&
        (within === null || (b.distance && b.distance[0] <= +within)),
    );
    const { items, ...page } = paginate(rows, p);
    return json(c, {
      systems: items.map((b) => systemCard(b, c.get('options'))),
      ...page,
    });
  });
  for (const [path, kind] of Object.entries({
    galaxies: 'galaxy',
    systems: 'system',
    stars: 'star',
    planets: 'planet',
    moons: 'moon',
  } as const)) {
    app.get('/v1/' + path + '/:id', (c) => {
      const p = params(
        c,
        ...(kind === 'system' ? ['depth'] : kind === 'planet' || kind === 'galaxy' ? ['limit', 'cursor'] : []),
      );
      const b = lookup(c.req.param('id')!, kind);
      const o = c.get('options');
      if (kind === 'system')
        return json(c, tree(b, o, choice(p.get('depth') ?? 'planets', ['stars', 'planets', 'moons'], 'depth')));
      return json(
        c,
        record(b, o, p),
        b.parent === 'sun' || b.kind === 'moon' || b.id === 'sun' ? 'public, max-age=60' : referenceCache,
      );
    });
    app.get('/v1/' + path + '/:id/prompt', (c) => {
      const style = promptStyle(params(c, 'style'));
      const b = lookup(c.req.param('id')!, kind);
      return json(c, { ...summary(b, c.get('options').locale), ...withStyle(bodyPrompt(b), style), note: promptNote });
    });
    if (kind !== 'system')
      app.get('/v1/' + path + '/:id/look', (c) => {
        params(c);
        const b = lookup(c.req.param('id')!, kind);
        return json(c, { ...summary(b, c.get('options').locale), ...look(b) });
      });
  }
  for (const [path, kind] of Object.entries(objectKinds)) {
    app.get('/v1/' + path, async (c) => {
      const { items, ...page } = await listObjects(c.env?.ASSETS, kind, params(c, 'limit', 'cursor', 'type'));
      return json(c, { [path.replace('-', '_')]: items, ...page });
    });
    app.get('/v1/' + path + '/types', async (c) => {
      params(c);
      return json(c, await objectTypes(c.env?.ASSETS, kind));
    });
    app.get('/v1/' + path + '/:id', async (c) => {
      params(c);
      return json(c, objectRecord(await findObject(c.env?.ASSETS, c.req.param('id')!, kind), c.get('options')));
    });
    app.get('/v1/' + path + '/:id/prompt', async (c) => {
      const style = promptStyle(params(c, 'style'));
      return json(c, objectPrompt(await findObject(c.env?.ASSETS, c.req.param('id')!, kind), style));
    });
  }
  app.get('/v1/search', async (c) => {
    const p = params(c, 'q', 'limit'),
      q = fold(p.get('q') ?? '');
    if ((p.get('q') ?? '').length > 80 || !q) invalid('q', 'Use 1 to 80 characters including a letter or number.');
    const limit = integer(p.get('limit') ?? '10', 'limit', 1, 50);
    const locale = c.get('options').locale;
    const more = await searchObjects(c.env?.ASSETS, q, limit);
    // Exact matches first, then prefixes, near spellings and substrings. Bundled objects lead each rank.
    const results = search(q, limit)
      .flatMap((group, r) => [...group.map((b) => summary(b, locale)), ...more[r]])
      .slice(0, limit);
    return json(c, { results }, 'no-store');
  });
  app.get('/v1/compare', async (c) => {
    const ids = params(c, 'ids').get('ids')?.split(',') ?? [];
    if (ids.length < 2 || ids.length > 8 || ids.some((id) => !id) || new Set(ids).size !== ids.length)
      invalid('ids', 'Use 2 to 8 distinct comma-separated IDs.');
    const o = c.get('options');
    // Bundled bodies first, then asteroids, comets, deep-sky objects, pulsars and black holes by canonical ID.
    const objects = await Promise.all(
      ids.map(async (id) => find(id) ?? (await findById(c.env?.ASSETS, id)) ?? lookup(id, undefined, 'ids')),
    );
    if (new Set(objects.map((x) => ('item' in x ? '@' : '') + x.id)).size !== objects.length)
      invalid('ids', 'Choose distinct catalog objects.');
    return json(
      c,
      {
        objects: objects.map((b) => {
          if ('item' in b) return objectMetrics(b, o);
          const values = metrics(b, o);
          return { ...summary(b, o.locale), ...values, sources: metricSources(b, values) };
        }),
      },
      'public, max-age=60',
    );
  });
  app.get('/v1/route', async (c) => {
    const p = params(c, 'from', 'to', 'max_jump_ly');
    const from = systemOf(p.get('from'), 'from'),
      to = systemOf(p.get('to'), 'to'),
      jump = jumpLimit(p.get('max_jump_ly'));
    const net = await load(c.env?.ASSETS);
    const a = place(net, from, 'from'),
      b = place(net, to, 'to'),
      least = minJump(net, a, b);
    // The tree settles feasibility, so A* only runs when a route exists.
    const { path, visited } = jump >= least ? plan(net, a, b, jump) : { path: null, visited: 0 };
    const locale = c.get('options').locale;
    return json(c, {
      from: summary(from, locale),
      to: summary(to, locale),
      algorithm: 'A*',
      max_jump_ly: Number.isFinite(jump) ? jump : null,
      min_jump_ly: Math.ceil(least * 100) / 100,
      straight_line_ly: ly(gap(net, a, b)),
      travel_ly: path ? ly(path.at(-1)!.travel) : null,
      jumps: path ? path.length - 1 : null,
      visited,
      path: path?.map((s) => stop(net, s, locale)) ?? null,
      note: path ? undefined : 'No route keeps every jump within max_jump_ly. Use at least min_jump_ly.',
      network,
      sources: travelSources,
    });
  });
  app.get('/v1/explore', async (c) => {
    const p = params(c, 'from', 'max_jump_ly', 'has_planets', 'limit');
    const from = systemOf(p.get('from'), 'from'),
      jump = jumpLimit(p.get('max_jump_ly'));
    const has = p.has('has_planets') ? choice(p.get('has_planets'), ['true', 'false'], 'has_planets') : null;
    const limit = integer(p.get('limit') ?? '20', 'limit', 1, 100);
    const net = await load(c.env?.ASSETS);
    const keep = (b: Body) => has === null || Boolean(planetCount.get(b.id)) === (has === 'true');
    const { found, visited } = explore(net, place(net, from, 'from'), jump, limit, keep);
    const locale = c.get('options').locale;
    return json(c, {
      from: summary(from, locale),
      algorithm: 'Dijkstra',
      max_jump_ly: Number.isFinite(jump) ? jump : null,
      visited,
      systems: found.map((s) => ({
        ...stop(net, s, locale),
        planets: planetCount.get(net.nodes[s.node].id) ?? 0,
        via: net.nodes[s.via].id,
      })),
      network,
      sources: travelSources,
    });
  });
  app.get('/v1/sky', async (c) => {
    const p = params(c, 'lat', 'lon', 'at', 'max_magnitude', 'min_altitude', 'limit');
    if (!p.has('lat') || !p.has('lon')) invalid(p.has('lat') ? 'lon' : 'lat', 'Give both lat and lon in degrees.');
    const o = c.get('options');
    const body = await sky(c.env?.ASSETS, {
      lat: decimal(p.get('lat')!, 'lat', -90, 90),
      lon: decimal(p.get('lon')!, 'lon', -180, 180),
      at: p.has('at') ? instant(p.get('at')!) : now(),
      maxMagnitude: decimal(p.get('max_magnitude') ?? '6.5', 'max_magnitude', -2, 7),
      minAltitude: decimal(p.get('min_altitude') ?? '0', 'min_altitude', -90, 90),
      limit: integer(p.get('limit') ?? '50', 'limit', 0, 500),
      locale: o.locale,
    });
    return json(c, body, p.has('at') ? referenceCache : 'no-store');
  });
  app.get('/v1/sky/catalog', async (c) => {
    params(c);
    return json(c, await chart(c.env?.ASSETS));
  });
  app.get('/v1/distance', (c) => {
    const p = params(c, 'from', 'to', 'at');
    const from = choice(p.get('from'), planets, 'from'),
      to = choice(p.get('to'), planets, 'to');
    const at = date(p.get('at') ?? c.get('options').date);
    return json(
      c,
      {
        from,
        to,
        distance: distance([separation(from, to, at)], 'elements', model, c.get('options').imperial, at),
        sources: ['elements', 'constants'],
      },
      p.has('at') ? referenceCache : 'no-store',
    );
  });
  return app;
}
