import { expect, it } from 'vitest';
import { get, app } from './helpers.ts';
import { byId, children } from '../src/lib/catalog.ts';

const surface = ['atmosphere', 'weather', 'solar_day'];
const local = [...surface, 'day', 'year', 'gravity', 'temperature', 'radius'];
it.each([
  ['galaxies/andromeda', local],
  ['galaxies/milky-way', [...local, 'discovery']],
  ['systems/trappist-1', [...local, 'diameter', 'mass', 'discovery']],
  ['stars/sun', ['solar_day', 'moons']],
  ['stars/trappist-1', [...surface, 'year']],
  ['moons/io', ['solar_day', 'moons']],
  ['planets/earth', ['orbits', 'star_estimate', 'stellar_mass']],
] as const)('omits inapplicable fields from %s', async (path, fields) => {
  const record = await get(path);
  for (const field of fields) expect(record).not.toHaveProperty(field);
});
it('uses the same kind-specific metrics in comparisons', async () => {
  const {
    objects: [g, s, star, e],
  } = await get('compare?ids=m31,solar-system,sun,earth');
  for (const key of local) expect(g).not.toHaveProperty(key);
  expect(JSON.stringify(g)).not.toContain('relative_to_earth');
  expect(s).not.toHaveProperty('mass');
  expect(star.temperature.value).toBeGreaterThan(0);
  expect(e.mass.relative_to_earth).toBe(1);
});
it('retains sourced solar observations without solid surface pressure', async () => {
  const sun = await get('stars/sun');
  expect(sun.atmosphere.source).toBeTruthy();
  expect(sun.weather.sources.length).toBeGreaterThan(0);
  expect(sun.atmosphere).not.toHaveProperty('surface_pressure');
});
it.each([
  ['moons/moon', 'seconds', 1],
  ['planets/mars', 'minutes', 60],
  ['planets/neptune', 'hours', 3600],
  ['stars/proxima-centauri', 'years', 31557600],
  ['galaxies/m31', 'years', 31557600],
] as const)('scales light time for %s', async (path, unit, factor) => {
  const t = (await get(path)).distance_from_earth.light_travel_time;
  expect(t.unit).toBe('s');
  expect(t.human.unit).toBe(unit);
  expect(t.human.source).toBe(t.source);
  expect(t.value / (t.human.value * factor)).toBeCloseTo(1, 8);
});
it('keeps zero light time finite', async () => {
  const t = (await get('distance?from=earth&to=earth')).distance.light_travel_time;
  expect(t.human).toMatchObject({ unit: 'seconds', value: 0 });
});
it('follows truncated moon lists to the end with locale and units intact', async () => {
  const tree = await get('systems/solar-system?depth=moons&locale=ja&units=imperial');
  const ids: string[] = [];
  for (const planet of tree.stars[0].planets) {
    expect(planet.moons.length).toBeLessThanOrEqual(20);
    let page = planet;
    const found = planet.moons.map((moon: { id: string }) => moon.id);
    while (page.next_cursor) {
      const url =
        page.next_url ?? '/v1/planets/' + planet.id + '?cursor=' + page.next_cursor + '&locale=ja&units=imperial';
      page = await (await app.request(url)).json();
      expect(page.locale).toBe('ja');
      expect(page.units).toBe('imperial');
      expect(page.children).toEqual(page.moons);
      found.push(...page.moons);
    }
    expect(found).toEqual(children(byId.get(planet.id)!).map((m) => m.id));
    expect(found).toHaveLength(planet.moon_count);
    ids.push(...found);
  }
  expect(new Set(ids).size).toBe(464);
});
it('uses distinct strong validators for pages and revalidates each page', async () => {
  const path = '/v1/galaxies?limit=5';
  const res = await app.request(path);
  const tag = res.headers.get('etag')!;
  expect(tag).toMatch(/^".+"$/);
  const headers = { 'If-None-Match': tag };
  expect((await app.request(path, { headers })).status).toBe(304);
  expect((await app.request(path + '&cursor=5', { headers })).status).toBe(200);
});
