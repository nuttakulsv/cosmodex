import { it, expect } from 'vitest';
import { app, get, env } from './helpers.ts';
import { shardPath } from '../src/lib/shards.ts';
type Metric = {
  column: string;
  source: string;
  value: unknown;
  unit: string | null;
  reference: { url: string };
  uncertainty: { plus: number | null; minus: number | null };
  reason?: string;
};
function flat(data: { sections: Record<string, Record<string, Metric>> }) {
  return Object.values(data.sections).flatMap((group) => Object.values(group));
}
function field(data: Parameters<typeof flat>[0], source: string, label: string) {
  const f = flat(data).find((f) => f.source === source && f.column === label);
  if (!f) throw Error('Missing ' + label);
  return f;
}
it.each([
  'mercury',
  'venus',
  'earth',
  'mars',
  'jupiter',
  'saturn',
  'uranus',
  'neptune',
  'ceres',
  'pluto',
  'eris',
  'haumea',
  'makemake',
])('returns sourced measurements for %s', async (id) => {
  const result = await get('planets/' + id + '/details');
  const values = flat(result);
  expect(values).toHaveLength(result.field_count);
  expect(values.filter((f) => f.source === 'physical')).toHaveLength(10);
  expect(values.some((f) => f.source === 'planetclaims')).toBe(true);
  for (const f of values) {
    if (
      !result.sources.includes(f.source) ||
      !f.reference?.url ||
      !f.uncertainty ||
      !('limit' in f) ||
      !('description' in f)
    )
      throw Error(id + ' ' + f.column);
    if (f.value === null) expect(f.reason).toBeTruthy();
    if (typeof f.value === 'number') expect(f.unit).toBeTruthy();
  }
  expect(result.spectra).toBeUndefined();
  expect(result.solution_count).toBe(0);
});
it('keeps scales, trace constituents, surface pressure and climate measurements distinct', async () => {
  const e = await get('planets/earth/details?units=imperial');
  expect(field(e, 'sheets', 'Surface pressure')).toMatchObject({ unit: 'bar', value: 1.014, display: { unit: 'psi' } });
  expect(field(e, 'sheets', 'Dry air by volume · CO2')).toMatchObject({ unit: 'ppm', value: 420 });
  expect(field(e, 'sheets', 'Wind speeds').value).toEqual([0, 100]);
  expect(field(e, 'sheets', 'Diurnal temperature range').value).toEqual([283, 293]);
  expect(field(e, 'sheets', 'Black-body temperature (K)').unit).toBe('K');
  expect(field(e, 'sheets', 'GM (x 10^6 km^3/s^2)')).toMatchObject({ unit: 'km³/s²', value: 398600 });
  expect(field(e, 'sheets', 'Scale height').value).toBe(8.5);
  const mars = await get('planets/mars/details');
  expect(field(mars, 'sheets', 'Surface density')).toMatchObject({
    value: 0.016,
    uncertainty: { plus: 0.006, minus: -0.006 },
  });
  expect(field(mars, 'sheets', 'Atmospheric abundance by volume · Xe').value).toBe(0.08);
  expect(field(mars, 'sheets', 'Wind speeds at Viking sites · dust storms').value).toEqual([17, 30]);
  const mer = await get('planets/mercury/details');
  expect(field(mer, 'sheets', 'Surface pressure')).toMatchObject({ limit: 'upper', value: 5e-15 });
});
it('does not shift ring columns when cells span multiple columns', async () => {
  const s = await get('planets/saturn/details');
  expect(field(s, 'rings', 'saturn · Titan ringlet · Surf. Density (g/cm 2 )').value).toBe(17);
  expect(field(s, 'rings', 'saturn · Titan ringlet · Eccentricity').value).toBe(0.00026);
  expect(field(s, 'rings', 'saturn · Titan ringlet · Albedo').value).toBeNull();
  const j = await get('planets/jupiter/details');
  expect(field(j, 'sheets', 'Wind speed (>30 degrees latitude)').value).toBe(40);
  expect(field(j, 'sheets', 'Atmospheric abundance by volume · NH3').uncertainty.plus).toBe(40);
  expect(field(j, 'sheets', 'Dipole field strength').value).toBe(4.3);
});
it('retains both Puck ephemerides and every mean element', async () => {
  const puck = await get('moons/puck/details');
  const rows = flat(puck).filter((f) => f.source === 'orbits');
  expect(rows).toHaveLength(20);
  const ephemeris = rows.find((f) => f.column === 'Ephemeris') as Metric & { alternatives: Metric[] };
  expect([ephemeris.value, ...ephemeris.alternatives.map((a) => a.value)]).toEqual(['URA184', 'URA182']);
  const moon = await get('moons/moon/details');
  expect(field(moon, 'satellite', 'GM (km 3 /s 2 )')).toMatchObject({
    value: 4902.8,
    unit: 'km³/s²',
    uncertainty: { plus: 0.001, minus: -0.001 },
  });
  const io = await get('moons/io/details');
  expect(field(io, 'moonsheets', 'Visual geometric albedo').value).toBe(0.62);
  expect(field(io, 'discovery', 'year discovered').value).toBe(1610);
  expect(field(await get('moons/phobos/details'), 'sheets', 'Visual magnitude V(1,0)').value).toBe(11.8);
});
it('shows published spectra without implying a detection, including the TOI-836 alias', async () => {
  const d = await get('planets/hd-189733-b/details');
  expect(d.spectra).toHaveLength(68);
  expect(d.spectra_note).toMatch(/Spectra published/);
  for (const s of d.spectra) {
    expect(s.type && s.instrument && s.facility && s.reference.title).toBeTruthy();
    expect(s).not.toHaveProperty('molecules');
  }
  expect((await get('planets/toi-836-01/details')).spectra).toHaveLength(3);
  expect((await get('planets/kepler-452-b/details')).spectra).toEqual([]);
});
it('includes companions and paginates stellar papers independently', async () => {
  const host = await get('stars/kepler-11/solutions?limit=10&cursor=50');
  expect(host.total).toBe(55);
  expect(host.next_cursor).toBeNull();
  expect(host.solutions).toHaveLength(5);
  expect(host.solutions[0].default).toBeUndefined();
  expect(host.solutions[0].sections.host_star.st_teff).toHaveProperty('reference');
  expect((await get('stars/11-com-b/details')).solution_count).toBe(1);
  const hostDetails = await get('stars/trappist-1/details');
  expect(hostDetails.sections).not.toHaveProperty('physical');
  expect(hostDetails.sections.host_star.st_teff.unit).toBe('K');
  expect((await get('stars/sun/solutions')).solutions).toEqual([]);
  expect((await get('planets/mars/solutions')).solutions).toEqual([]);
});
it('leaves the compact route independent of static assets', async () => {
  const response = await app.request('/v1/planets/mars');
  expect(response.status).toBe(200);
  expect(await response.json()).not.toHaveProperty('sections');
});
it.each([
  'planets/mars/details',
  'moons/titan/details',
  'stars/sun/details',
  'planets/kepler-452-b/solutions',
  'stars/trappist-1/solutions',
  'fields',
])('revalidates %s', async (path) => {
  const url = '/v1/' + path;
  const response = await app.request(url, {}, env);
  expect(response.status).toBe(200);
  const tag = response.headers.get('etag')!;
  expect(tag).toMatch(/^".+"$/);
  const hit = await app.request(url, { headers: { 'if-none-match': tag } }, env);
  expect(hit.status).toBe(304);
  expect(await hit.text()).toBe('');
});
it.each([
  ['planets/earth/solutions?limit=11', 400],
  ['planets/earth/details?limit=1', 400],
  ['stars/sun/solutions?cursor=1', 400],
  ['stars/sun/solutions?cursor=x', 400],
  ['planets/earth/solutions?limit=0', 400],
  ['moons/titan/solutions', 404],
  ['planets/sun/details', 404],
  ['stars/bogus/solutions', 404],
  ['fields?source=unknown', 400],
  ['fields?source=', 400],
  ['fields?limit=1', 400],
  ['galaxies/m31/details', 404],
] as const)('rejects %s', async (path, status) => {
  const response = await app.request('/v1/' + path, {}, env);
  expect(response.status).toBe(status);
  expect(response.headers.get('cache-control')).toBe('no-store');
  expect(await response.json()).toHaveProperty('error.code');
});
it('reads exactly one private shard and rejects direct asset requests', async () => {
  const fetched: string[] = [];
  const binding = {
    fetch(request: Request) {
      fetched.push(new URL(request.url).pathname);
      return env.ASSETS.fetch(request);
    },
  };
  expect((await app.request('/v1/stars/proxima-centauri/details', {}, { ASSETS: binding })).status).toBe(200);
  expect(fetched).toEqual([shardPath('proxima-centauri-star')]);
  expect((await app.request(fetched[0], {}, env)).status).toBe(404);
});
it('reports missing bindings, invalid shards and failed asset reads as uncached service errors', async () => {
  for (const binding of [
    undefined,
    { fetch: async () => new Response('missing', { status: 404 }) },
    { fetch: async () => new Response('bad gzip') },
    {
      fetch: async () => {
        throw Error('offline');
      },
    },
  ]) {
    const r = await app.request('/v1/planets/earth/details', {}, { ASSETS: binding });
    expect(r.status).toBe(503);
    expect(r.headers.get('cache-control')).toBe('no-store');
    expect(await r.json()).toHaveProperty('error.code', 'ASSET_UNAVAILABLE');
  }
});
it('retains unrecognized limit codes without assigning a direction', async () => {
  const result = await get('planets/toi-431-d/details');
  expect(result.sections.physical.pl_dens).toMatchObject({ value: 1.36, limit_flag: 9, limit: null });
});
it('keeps stellar rows without a publication and explains the missing reference', async () => {
  const page = await get('stars/hd-185269-ba/solutions');
  expect(page.solutions[0].reference).toBeNull();
  expect(page.solutions[0].reference_reason).toBeTruthy();
});
it('distinguishes the Saturn ring moonlet from satellites with JPL elements', async () => {
  const m = await get('moons/s-2009-s-1');
  expect(m.orbit.semimajor_axis).toMatchObject({ source: 'moonsheets', value: 117000 });
  expect(m.discovery.year.value).toBe(2009);
  expect(m.radius.value).toBe(0.3);
  const s = await get('moons/s-2004-s-7/details');
  expect(field(s, 'moonsheets', 'Radius').value).toBe(3);
});

it('uses one clean key, name and canonical unit per Solar System field', async () => {
  const earth = await get('planets/earth/details');
  const all = flat(earth) as (Metric & { key: string; name: string; section: string })[];
  expect(new Set(all.map((f) => f.key)).size).toBe(all.length);
  for (const f of all.filter((f) => f.source !== 'rings')) {
    expect(f.name).not.toMatch(/\*|\((?:x )?10 |\((?:km|kg|hrs|days|deg|C)\)$/);
    expect(f.unit ?? '').not.toMatch(/^10\^|gram|metre|kelvin|degree/);
  }
  const mass = all.find((f) => f.key === 'sheets_mass')!;
  expect(mass).toMatchObject({ unit: 'kg', value: 5.9722e24, reported: '5.9722' });
  expect(all.find((f) => f.key === 'sheets_right_ascension')?.section).toBe('position');
  expect(all.find((f) => f.key === 'summary_length_of_day')?.section).toBe('physical');
  const { fields } = await get('fields?source=sheets');
  for (const f of fields as { key: string }[]) expect(f.key).not.toMatch(/_[2-9]$|_(\w+)_\1$/);
});
