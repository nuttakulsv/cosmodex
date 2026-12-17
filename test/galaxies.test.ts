import { expect, it } from 'vitest';
import { galaxies, systems, children, byId } from '../src/lib/catalog.ts';
import { get, app } from './helpers.ts';
import dataset from '../src/data/dataset.json' with { type: 'json' };

const messier = [
  31, 32, 33, 49, 51, 58, 59, 60, 61, 63, 64, 65, 66, 74, 77, 81, 82, 83, 84, 85, 86, 87, 88, 89, 90, 91, 94, 95, 96,
  98, 99, 100, 101, 102, 104, 105, 106, 108, 109, 110,
];
it.each(messier)('serves M%i with NASA and Wikidata provenance', async (n) => {
  const g = await get('galaxies/m' + n);
  expect(g.aliases).toContain('M' + n);
  expect(g.wikidata).toMatch(/^Q\d+$/);
  expect(g.constellation.value).toBeTruthy();
  expect(g.morphology.value).toBeTruthy();
  expect(g.apparent_magnitude).toMatchObject({ source: 'm' + n, unit: 'mag' });
  expect(g.distance_from_earth.light_years.reference.url).toContain('messier-' + n + '/');
  expect(g.discovery.year.value).toBeGreaterThan(0);
  expect(g.discovery.discoverer).toEqual(expect.any(String));
});
it('pages the galaxy catalog without omissions or duplicate names for cross-listed records', async () => {
  const ids: string[] = [];
  let cursor = '0';
  do {
    const page = await get('galaxies?limit=93&cursor=' + cursor);
    expect(page.total).toBe(824);
    expect(page.galaxies.length).toBeLessThanOrEqual(93);
    for (const g of page.galaxies) {
      ids.push(g.id);
      expect(g.distance_from_earth.light_years.reference.url).toMatch(/^https:\/\//);
      expect(g.distance_from_earth.light_years.value).toBeGreaterThan(0);
      expect(g.sources).toContain(g.type_source);
      expect(g.satellites_url).toBe('/v1/galaxies?parent=' + g.id);
      expect(g).not.toHaveProperty('children');
    }
    cursor = page.next_cursor;
  } while (cursor);
  expect(ids).toEqual(galaxies.map((g) => g.id));
  expect(new Set(ids).size).toBe(dataset.counts.galaxies);
  const qids = galaxies.map((g) => g.qid).filter(Boolean);
  expect(new Set(qids).size).toBe(qids.length);
});
it('round-trips every satellite through its parent, filtered list and paged child IDs', async () => {
  const edges = new Set<string>();
  for (const host of galaxies) {
    const expected = children(host)
      .filter((g) => g.kind === 'galaxy')
      .map((b) => b.id);
    if (!expected.length) continue;
    let cursor = '0';
    const found: string[] = [];
    do {
      const query = 'limit=7&cursor=' + cursor;
      const detail = await get('galaxies/' + host.id + '?' + query);
      const page = await get('galaxies?parent=' + host.id + '&' + query);
      expect(page.total).toBe(expected.length);
      expect(detail.satellite_count).toBe(page.total);
      expect(detail.next_cursor).toBe(page.next_cursor);
      expect(detail.children).toEqual(detail.satellites);
      expect(page.galaxies.map((g: { id: string }) => g.id)).toEqual(detail.children);
      for (const g of page.galaxies) {
        expect(g.parent).toBe(host.id);
        expect(g.orbits.value).toBe(host.id);
        expect(g.sources).toContain(g.orbits.source);
        found.push(g.id);
        edges.add(g.id);
      }
      cursor = detail.next_cursor;
    } while (cursor);
    expect(found).toEqual(expected);
  }
  expect(edges).toEqual(new Set(galaxies.filter((g) => g.parent).map((g) => g.id)));
  expect(edges.size).toBe(535);
});
it('separates Milky Way population estimates from browsable counts', async () => {
  const g = await get('galaxies/milky-way');
  expect(g.counts).toEqual({ systems: 13779, stars: 14259, planets: 6490, moons: 465 });
  expect(g.satellite_count).toBe(49);
  expect(g.systems_url).toBe('/v1/systems?galaxy=milky-way');
  expect(((await (await app.request(g.systems_url)).json()) as { total: number }).total).toBe(g.counts.systems);
  expect(JSON.stringify(g)).not.toContain('solar-system');
  expect(g.mass).toMatchObject({ value: 1.5e12, unit: 'solar masses' });
  expect(g.star_estimate).toMatchObject({ value: 1e11, upper_bound: 4e11, unit: 'stars' });
  expect(g.sun_distance_from_center).toMatchObject({ value: 26000, unit: 'ly' });
  expect(g.sun_distance_from_center).toEqual(g.distance_from_earth.light_years);
  expect(g.age.value).toBe(13.6e9);
  expect(g.diameter).toMatchObject({ value: 100000, unit: 'ly' });
  expect(g.apparent_magnitude).toBeUndefined();
  expect(g.constellation).toBeUndefined();
});
it('keeps the earliest known record and galaxy-specific scales', async () => {
  const g = await get('galaxies/andromeda?units=imperial');
  expect(g.discovery).toMatchObject({ year: { value: 964 }, discoverer: 'Abd al-Rahman al-Sufi', source: 'm31' });
  expect(g.discovery.method).toMatch(/written record/);
  expect(g.diameter).toMatchObject({ unit: 'ly', relative_to_milky_way: 2.2 });
  expect(g.mass.uncertainty.minus).toBe(-1e11);
  expect(g.distance_from_earth.miles.value).toBeGreaterThan(0);
  expect(g.satellite_count).toBe(40);
});
it('distinguishes adopted distances, measured sizes and separate mass estimates', async () => {
  const g = await get('galaxies/andromeda-xxxvi');
  expect(g.distance_from_earth.note).toMatch(/Adopted host/);
  expect(g.mass.value).toBeNull();
  expect(g.stellar_mass.unit).toBe('solar masses');
  expect(g.diameter.reason).toBeTruthy();
  expect(g.half_light_radius.unit).toBe('ly');
  const d = (await get('galaxies/andromeda-i')).distance_from_earth.light_years;
  expect(d.reference.title).toContain('Savino');
  expect(d.uncertainty.minus).toBeLessThan(0);
  expect(d.uncertainty.plus).toBeGreaterThan(0);
});
it.each([
  ['ngc-224', 'andromeda'],
  ['ngc-205', 'm110'],
  ['ngc-5194', 'm51'],
  ['ngc-5128', 'centaurus-a'],
  ['smc', 'small-magellanic-cloud'],
  ['lmc', 'large-magellanic-cloud'],
  ['andromeda-xxx', 'cassiopeia-ii'],
])('resolves the designation %s', async (alias, id) => {
  expect((await get('galaxies/' + alias)).id).toBe(id);
});
it.each([
  ['th', 'ทางช้างเผือก', 'milky-way'],
  ['ja', 'アンドロメダ銀河', 'andromeda'],
  ['ar', 'درب التبانة', 'milky-way'],
  ['th', 'ดาราจักรแอนดรอมิดา', 'andromeda'],
  ['ar', 'المرأة المسلسلة', 'andromeda'],
  ['ja', '銀河系', 'milky-way'],
])('finds the %s label %s', async (locale, name, id) => {
  const g = await get('galaxies/' + id + '?locale=' + locale);
  expect(g.name).toBe(name);
  expect(g.name_locale).toBe(locale);
  expect((await get('search?q=' + encodeURIComponent(name) + '&locale=' + locale)).results[0].id).toBe(id);
});
it('checks all system names against their canonical IDs, including the Atlas moon collision', async () => {
  const slug = (s: string) =>
    s
      .normalize('NFKD')
      .toLowerCase()
      .replace(/[\u0300-\u036f'ʻ]/gu, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
  expect(systems.filter((s) => slug(s.name) !== s.id).map((s) => s.id)).toEqual(['atlas-system']);
  expect(byId.get('atlas')?.kind).toBe('moon');
  expect((await get('systems/atlas')).id).toBe('atlas-system');
});
it('keeps the former system ID distinct from the Proxima star', async () => {
  const sys = await get('systems/alpha-centauri');
  expect(await get('systems/proxima-centauri')).toEqual(sys);
  expect(sys.name).toBe('Alpha Centauri');
  expect(sys.children).toContain('proxima-centauri-star');
  expect((await get('stars/proxima-centauri')).parent).toBe(sys.id);
  expect((await get('search?q=proxima-centauri')).results[0].id).toBe(sys.id);
  expect((await get('compare?ids=earth,proxima-centauri')).objects[1].id).toBe(sys.id);
});

it('classifies sky positions from ICRS coordinates when needed', async () => {
  expect((await get('galaxies/fornax-dwarf')).constellation).toEqual({ value: 'Fornax', source: 'constellations' });
  expect(galaxies.filter((b) => b.id !== 'milky-way' && !b.galaxy?.constellation)).toEqual([]);
});
it('converts enclosed dynamical mass and asymmetric log errors independently', async () => {
  const m = (await get('galaxies/aquarius-ii')).mass_within_half_light_radius;
  // Values keep six significant figures, so compare ratios.
  expect(m.value / 10 ** 6.39).toBeCloseTo(1, 5);
  expect((m.value + m.uncertainty.plus) / 10 ** 6.65).toBeCloseTo(1, 5);
  expect((m.value + m.uncertainty.minus) / 10 ** 6.05).toBeCloseTo(1, 5);
  expect((await get('galaxies/aquarius-iii')).mass_within_half_light_radius.limit).toBe('upper');
});

it('keeps qualitative counts and derived extents explicit', async () => {
  const giant = await get('galaxies/virgo-a');
  expect(giant.id).toBe('m87');
  expect(giant.star_estimate).toMatchObject({ value: null, description: 'several trillion', source: 'm87' });
  expect((await get('galaxies/m94')).diameter).toMatchObject({ value: 90000, unit: 'ly', source: 'm94' });
  expect((await get('galaxies/ngc-5866')).id).toBe('m102');
});
it('keeps subgroups distinct from direct hosts', async () => {
  expect((await get('galaxies/andromeda-xxii')).parent).toBe('m33');
  expect((await get('galaxies/m33')).parent).toBe('andromeda');
  expect((await get('galaxies/andromeda-xviii')).parent).toBeNull();
  expect((await get('galaxies/carina-ii')).parent).toBe('large-magellanic-cloud');
  expect((await get('galaxies/lmc')).parent).toBe('milky-way');
});

it('places galaxies on the sky and in space from the Sun', async () => {
  const m31 = await get('galaxies/andromeda');
  expect(m31.position).toMatchObject({ right_ascension_deg: 10.6839, declination_deg: 41.2657, source: 'lvdb' });
  expect(m31.position.galactic_longitude_deg).toBeCloseTo(121.17, 1);
  expect(m31.position.galactic_latitude_deg).toBeCloseTo(-21.57, 1);
  expect(Math.hypot(...m31.position.position_ly)).toBeCloseTo(m31.distance_from_earth.light_years.value, -1);
  const center = (await get('galaxies/milky-way')).position;
  expect(Math.min(center.galactic_longitude_deg, 360 - center.galactic_longitude_deg)).toBeLessThan(0.1);
  expect(Math.abs(center.galactic_latitude_deg)).toBeLessThan(0.1);
  expect(center.basis).toBe('Direction and distance of the galactic center from the Sun.');
  const m87 = await get('galaxies/m87');
  expect(m87.position.source).toBe('ngc');
  expect(m87.sources).toContain('ngc');
  expect(m87.sources[0]).toBe('m87');
  expect((await get('galaxies/cartwheel-galaxy')).position).toEqual({
    value: null,
    reason: 'No sky position in the included catalogs.',
  });
  expect(galaxies.filter((g) => !g.galaxy!.sky).map((g) => g.id)).toEqual(['cartwheel-galaxy']);
});
