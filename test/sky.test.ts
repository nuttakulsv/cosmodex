import { describe, expect, it } from 'vitest';
import { byId } from '../src/lib/catalog.ts';
import { app, env, get } from './helpers.ts';

type Place = { altitude: number; azimuth: number; right_ascension: number; declination: number };
// Angle between two directions on the sky, in degrees.
function apart(a: Place, b: Place) {
  const r = Math.PI / 180;
  const c =
    Math.sin(a.altitude * r) * Math.sin(b.altitude * r) +
    Math.cos(a.altitude * r) * Math.cos(b.altitude * r) * Math.cos((a.azimuth - b.azimuth) * r);
  return Math.acos(Math.min(1, c)) / r;
}
const status = async (path: string) => (await app.request('/v1/' + path, {}, env)).status;

describe('sky', () => {
  it('puts Vega near the zenith of Greenwich at the J2000 epoch', async () => {
    // At 2000-01-01 12:00 UT, sidereal time at Greenwich is 18.697 h, one degree past Vega's right ascension.
    const sky = await get('sky?lat=51.4769&lon=0&at=2000-01-01T12:00Z&max_magnitude=0.1&limit=20');
    expect(sky.local_sidereal_time_hours).toBeCloseTo(18.6974, 3);
    const vega = sky.stars.find((s: { id: string }) => s.id === 'vega');
    expect(vega.altitude).toBeCloseTo(90 - (51.4769 - 38.7837), 0);
    expect(vega.azimuth).toBeGreaterThan(175);
    expect(vega.azimuth).toBeLessThan(195);
    expect(vega).toMatchObject({ direction: 'south', record_url: '/v1/systems/vega' });
  });
  it('follows the Moon through its phases in April 2024', async () => {
    const at = async (time: string) => (await get('sky?lat=0&lon=0&limit=0&at=' + time)).moon;
    const now = await at('2024-04-08T18:21Z');
    expect(now.illumination).toBeLessThan(0.01);
    expect(now.phase).toBe('new moon');
    const quarter = await at('2024-04-15T19:13Z');
    expect(quarter.illumination).toBeGreaterThan(0.45);
    expect(quarter.illumination).toBeLessThan(0.55);
    expect(quarter.phase).toBe('first quarter');
    const full = await at('2024-04-23T23:49Z');
    expect(full.illumination).toBeGreaterThan(0.99);
    expect(full.phase).toBe('full moon');
    expect(full.distance_km).toBeGreaterThan(356000);
    expect(full.distance_km).toBeLessThan(407000);
  });
  it('lines up the Sun and Moon over Dallas during the 2024 total eclipse', async () => {
    const sky = await get('sky?lat=32.78&lon=-96.8&at=2024-04-08T18:42Z&limit=0');
    expect(sky.sun.altitude).toBeGreaterThan(60);
    // Parallax moves the Moon by most of a degree. Without it the two would not touch.
    expect(apart(sky.sun, sky.moon)).toBeLessThan(0.3);
    expect(sky.daylight).toBe('day');
  });
  it('places the Sun at the equinox and Mars opposite it at opposition', async () => {
    // From the North Pole, altitude equals declination of date, which is zero at the equinox.
    const equinox = await get('sky?lat=90&lon=0&at=2024-03-20T03:06Z&limit=0');
    expect(Math.abs(equinox.sun.altitude)).toBeLessThan(0.02);
    // In J2000 coordinates the same moment sits 24 years of precession away from the equinox.
    expect(equinox.sun.declination).toBeCloseTo(-0.13, 1);
    const opposition = await get('sky?lat=0&lon=0&at=2025-01-16T03:00Z&limit=0');
    const mars = opposition.planets.find((p: { id: string }) => p.id === 'mars');
    // Distance from the Sun in right ascension: 180° at opposition.
    const gap = Math.abs(((mars.right_ascension - opposition.sun.right_ascension + 540) % 360) - 180);
    expect(gap).toBeGreaterThan(175);
    expect(mars.distance_au).toBeCloseTo(0.64, 1);
  });
  it('filters, orders and counts stars and lists the night', async () => {
    const sky = await get('sky?lat=13.7563&lon=100.5018&at=2026-12-12T14:00Z&max_magnitude=2&min_altitude=10&limit=4');
    expect(sky.stars).toHaveLength(4);
    expect(sky.star_count).toBeGreaterThan(4);
    for (const s of sky.stars) {
      expect(s.magnitude).toBeLessThanOrEqual(2);
      expect(s.altitude).toBeGreaterThanOrEqual(10);
    }
    expect(sky.stars.map((s: { magnitude: number }) => s.magnitude)).toEqual([...sky.stars.map((s: { magnitude: number }) => s.magnitude)].sort((a, b) => a - b));
    expect(sky.daylight).toBe('night');
    expect(sky.highlights.length).toBeGreaterThan(3);
    for (const d of sky.deep_sky) expect(d.altitude).toBeGreaterThanOrEqual(10);
    const thai = await get('sky?lat=13.7563&lon=100.5018&at=2026-12-12T14:00Z&limit=0&locale=th');
    expect(thai.moon).toMatchObject({ name_locale: 'th' });
  });
  it('rejects bad places and times and caches only fixed times', async () => {
    for (const q of ['lat=13', 'lon=100', 'lat=91&lon=0', 'lat=0&lon=181', 'lat=0&lon=0&at=2026-02-30T00:00Z', 'lat=0&lon=0&at=2026-12-12', 'lat=0&lon=0&at=2051-01-01T00:00Z', 'lat=0&lon=0&limit=-1', 'lat=0&lon=0&limit=501', 'lat=x&lon=0', 'lat=0&lon=0&zoom=2'])
      expect(await status('sky?' + q)).toBe(400);
    const fixed = await app.request('/v1/sky?lat=0&lon=0&at=2026-12-12T00:00Z', {}, env);
    expect(fixed.headers.get('cache-control')).not.toBe('no-store');
    const now = await app.request('/v1/sky?lat=0&lon=0', {}, env);
    expect(now.headers.get('cache-control')).toBe('no-store');
    expect(((await now.json()) as { at: string }).at).toBe('2026-12-12T23:59:59.000Z');
  });
  it('ships a chart catalog whose rows link to real records', async () => {
    const chart = await get('sky/catalog');
    expect(chart.stars).toHaveLength(9096);
    expect(chart.constellations).toHaveLength(88);
    expect(chart.deep_sky.map((d: unknown[]) => d[5])).toEqual(Array.from({ length: 110 }, (_, i) => i + 1));
    for (const [ra, dec, , , id] of chart.stars) {
      expect(byId.get(id)?.kind).toBe('system');
      expect(ra).toBeGreaterThanOrEqual(0);
      expect(ra).toBeLessThan(360);
      expect(Math.abs(dec)).toBeLessThanOrEqual(90);
    }
    for (const d of chart.deep_sky) expect(await status(d[6])).toBe(200);
    expect(chart.deep_sky[30]).toMatchObject([10.6848, 41.2691, 3.44, 'galaxy', 'Andromeda Galaxy', 31, 'galaxies/andromeda']);
  });
});
