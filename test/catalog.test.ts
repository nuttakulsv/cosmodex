import { describe, it, expect } from 'vitest';
import { byId, catalog, children, galaxies, systems } from '../src/lib/catalog.ts';
import dataset from '../src/data/dataset.json' with { type: 'json' };
import { get } from './helpers.ts';

describe('bundled snapshot', () => {
  it('has unique navigable IDs, reciprocal links, valid sources and no cycles', () => {
    const sources = new Set(dataset.sources.map((s) => s.id));
    expect(byId.size).toBe(catalog.rows.length);
    const problems: string[] = [];
    for (const b of catalog.rows) {
      if (!/^[a-z0-9-]+$/.test(b.id) || !b.sources.length || b.sources.some((s) => !sources.has(s)))
        problems.push(b.id);
      const path = new Set<string>();
      let node = b;
      while (node.parent) {
        const parent = byId.get(node.parent);
        if (!parent || path.has(node.id)) {
          problems.push(b.id);
          break;
        }
        path.add(node.id);
        node = parent;
      }
      if (
        node.kind !== 'galaxy' ||
        children(b).some((child) => child.parent !== b.id) ||
        (b.parent && !children(byId.get(b.parent)!).includes(b))
      )
        problems.push(b.id);
      for (const m of [b.mass, b.radius, b.gravity, b.year, b.temp, b.day]) {
        if (m && (!(m[0] > 0) || (m[4] != null && !catalog.refs[m[4]]))) problems.push(b.id);
      }
    }
    expect(problems).toEqual([]);
  });
  it('counts the imported populations and separates dwarf planets', () => {
    expect(galaxies.length).toBe(dataset.counts.galaxies);
    expect(systems.length).toBe(dataset.counts.systems);
    expect(catalog.rows.filter((b) => b.type === 'exoplanet')).toHaveLength(6477);
    expect(dataset.counts.planets).toBe(dataset.counts.exoplanets + 13);
    expect(catalog.rows.filter((b) => b.type === 'dwarf planet')).toHaveLength(5);
    expect(catalog.rows.filter((b) => b.kind === 'moon')).toHaveLength(dataset.counts.moons);
    expect(catalog.rows.filter((b) => b.kind === 'star')).toHaveLength(dataset.counts.stars);
  });
  it('publishes the complete ledger', async () => {
    const d = await get('dataset');
    expect(d.counts).toEqual(dataset.counts);
    for (const s of d.sources) {
      expect(s.sha256).toMatch(/^[a-f0-9]{64}$/);
      expect(['2026-12-12', '2026-12-13']).toContain(s.retrieved);
      expect(s.license && s.citation && s.urls.every((u: string) => u.startsWith('https://'))).toBe(true);
    }
  });
  it('preserves the galaxy hierarchy', async () => {
    const d = await get('galaxies');
    expect(d.galaxies).toHaveLength(20);
    const mw = await get('galaxies/milky-way');
    expect(mw.satellites).toEqual(expect.arrayContaining(['large-magellanic-cloud', 'small-magellanic-cloud']));
    expect(mw.system_count).toBe(systems.length);
    expect(mw.children).toEqual(mw.satellites);
    expect((await get('galaxies/m31')).satellites).toEqual(expect.arrayContaining(['m32', 'm110']));
    expect((await get('galaxies/m32')).parent).toBe('andromeda');
  });
  it('lists solar planets and moons once', async () => {
    const system = await get('systems/solar-system?depth=moons');
    const planets = system.stars[0].planets;
    expect(planets).toHaveLength(13);
    expect(planets.reduce((n: number, p: { moon_count: number }) => n + p.moon_count, 0)).toBe(dataset.counts.moons);
    expect((await get('moons/puck')).orbit.ephemeris).toBe('URA184');
    expect((await get('moons/nereid')).mass.source).toBe('moonsheets');
  });
  it('groups hosts without inventing exomoons', async () => {
    expect((await get('systems/proxima-centauri?depth=stars')).stars).toHaveLength(3);
    expect((await get('systems/trappist-1?depth=stars')).stars[0].planets).toBeUndefined();
    const star = (await get('systems/trappist-1?depth=moons')).stars[0];
    expect(star.planets).toHaveLength(7);
    expect(star.planets[0].moons).toEqual([]);
    expect(star.planets[0].moon_note).toMatch(/confirmed/);
    expect((await get('stars/trappist-1')).id).toBe(star.id);
    expect((await get('planets/trappist-1-b')).parent).toBe(star.id);
  });
  it('filters, orders and pages systems without overlap', async () => {
    const first = await get('systems?limit=1');
    expect(first.systems[0].id).toBe('solar-system');
    const next = await get('systems?limit=1&cursor=' + first.next_cursor);
    expect(next.systems[0].id).toBe('alpha-centauri');
    const nearby = await get('systems?has_planets=false&within_ly=10');
    expect(nearby.systems.some((s: { id: string }) => s.id === 'sirius')).toBe(true);
    expect(nearby.systems.every((s: { planet_count: number }) => !s.planet_count)).toBe(true);
    expect((await get('systems?galaxy=andromeda')).total).toBe(0);
    expect((await get('systems?sort=planets&has_planets=true')).systems[0].planet_count).toBe(13);
    const names = (await get('systems?sort=name')).systems.map((b: { name: string }) => b.name);
    expect(names).toEqual([...names].sort());
  });
});

it('renders every object with finite numbers, measurement units, reasons and resolvable sources', async () => {
  const { record } = await import('../src/lib/records.ts');
  const issues = new Set<string>();
  for (const b of catalog.rows) {
    const data = record(b, { imperial: false, locale: 'en', date: '2026-12-12' });
    JSON.stringify(data, (key, v) => {
      if (typeof v === 'number' && !Number.isFinite(v)) issues.add(b.id + ' ' + key);
      if (v?.source && !data.sources.includes(v.source)) issues.add(b.id + ' source ' + v.source);
      if (v?.value === null && !v.reason) issues.add(b.id + ' reason ' + key);
      if (typeof v?.value === 'number' && !v.unit) issues.add(b.id + ' unit ' + key);
      return v;
    });
  }
  expect([...issues].slice(0, 10)).toEqual([]);
});
