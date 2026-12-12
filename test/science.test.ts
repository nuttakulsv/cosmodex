import { expect, it } from 'vitest';
import { AU, C, LY, planets, separation } from '../src/lib/distance.ts';
import horizons from '../data/raw/horizons.json' with { type: 'json' };
import { get } from './helpers.ts';

it.each([
  ['venus', 0.0001],
  ['mars', 0.0002],
  ['jupiter', 0.003],
  ['pluto', 0.006],
] as const)('matches the Horizons %s vector range within %s AU', async (id, tolerance) => {
  const { distance: d } = await get('distance?from=earth&to=' + id + '&at=2026-12-12');
  expect(Math.abs(d.au.value - Number(horizons[id].split(',')[9]))).toBeLessThan(tolerance);
  expect(d.km.value / AU).toBeCloseTo(d.au.value, 7);
  expect(d.km.value / C).toBeCloseTo(d.light_travel_time.value, 4);
  expect(d.km.value / LY).toBeCloseTo(d.light_years.value, 12);
});
it.each(['1800-01-01', '2000-02-29', '2050-12-31'])('is finite, symmetric and reflexive at %s', (at) => {
  expect(planets).toHaveLength(9);
  for (const a of planets) {
    expect(separation(a, a, at)).toBe(0);
    for (const b of planets) {
      const d = separation(a, b, at);
      expect(d).toBe(separation(b, a, at));
      expect(Number.isFinite(d)).toBe(true);
      if (a !== b) expect(d).toBeGreaterThan(0);
    }
  }
});
it('uses today in UTC and labels the approximation', async () => {
  const { distance } = await get('distance?from=mars&to=earth');
  expect(distance.at).toBe('2026-12-12');
  expect(distance.note).toMatch(/barycenter/);
  expect((await get('planets/mars')).distance_from_earth.km).toEqual(distance.km);
  expect((await get('planets/ceres')).distance_from_earth.note).toContain('TDB');
  expect((await get('moons/moon')).distance_from_earth.km.value).toBe(384400);
});
it('converts length, time, acceleration, mass, pressure, wind and temperature', async () => {
  const e = await get('planets/earth'),
    us = await get('planets/earth?units=imperial');
  expect(e.day.value).toBeCloseTo(23.934, 3);
  expect(e.solar_day.value).toBe(24);
  expect(us.diameter.value * 1.609344).toBeCloseTo(e.diameter.value);
  expect(us.gravity.value * 0.3048).toBeCloseTo(e.gravity.value);
  expect((us.mass.value * 0.45359237) / e.mass.value).toBeCloseTo(1, 8);
  expect(us.atmosphere.surface_pressure.value * 6894.757293168).toBeCloseTo(e.atmosphere.surface_pressure.value);
  expect((us.weather.wind_up_to.value * 1.609344) / 3.6).toBeCloseTo(e.weather.wind_up_to.value);
  expect(us.temperature.value).toBeCloseTo(58.73);
  expect(us.mass.relative_to_earth).toBe(1);
  expect(us.distance_from_earth.miles.value).toBe(0);
});
it('keeps archive limits, estimates, uncertainties and column citations', async () => {
  const a = await get('planets/kepler-452-b');
  expect(a.mass.basis).toBe('M-R relationship');
  expect(a.radius.relative_to_earth).toBe(1.63);
  expect(a.radius.uncertainty.minus).toBeCloseTo(-0.2 * 6371.0084);
  expect(a.radius.reference.title).toContain('Jenkins');
  expect(a.temperature.basis).toBe('equilibrium');
  expect(a.gravity.value).toBeNull();
  expect(a.weather.reason).toMatch(/detection/);
  expect(a.atmosphere.value).toBeNull();
  const b = await get('planets/proxima-centauri-b');
  expect(b.mass.basis).toBe('Msini');
  expect(b.discovery.paper).toContain('Anglada-Escudé');
  expect(b.distance_from_earth.light_years.value).toBeCloseTo(4.24, 2);
});
it('reports different environments and cites their evidence', async () => {
  expect((await get('planets/venus')).weather.description).toContain('sulfuric acid');
  expect((await get('planets/jupiter')).atmosphere.surface_pressure).toBeUndefined();
  const titan = await get('moons/titan');
  expect(titan.weather.description).toContain('methane rain');
  expect(titan.weather.sources).toContain('titan');
  expect(titan.gravity.value).toBeCloseTo(1.35, 2);
  expect(titan.discovery.year.value).toBe(1655);
  expect((await get('stars/sun')).mass.relative_to_sun).toBe(1);
});
it('compares in input order with Earth ratios', async () => {
  const { objects } = await get('compare?ids=mars,earth,kepler-452-b&units=imperial');
  expect(objects[0].mass.relative_to_earth).toBeCloseTo(0.107, 3);
  expect(objects[1].gravity.relative_to_earth).toBe(1);
  expect(objects[2].radius.unit).toBe('mi');
});
it('shows both conflicting GJ 411 distances with their sources', async () => {
  const { distance_from_earth: d } = await get('systems/gj-411');
  expect(d.light_years).toMatchObject({ source: 'near', value: 8.3 });
  expect(d.archive_light_years.source).toBe('archive');
  expect(d.archive_light_years.uncertainty.plus).toBeGreaterThan(0);
});
it('keeps synchronous spin distinct from the solar day', async () => {
  const io = await get('moons/io');
  expect(io.day.basis).toBe('synchronous rotation');
  expect(io.day.value).toBeCloseTo(24 * io.year.value, 5);
  expect(io.solar_day).toBeUndefined();
  expect(io.temperature.source).toBe('galilean');
});
