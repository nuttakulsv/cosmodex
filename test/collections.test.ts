import { describe, expect, it } from 'vitest';
import { promptStyles } from '../src/lib/prompts.ts';
import { typeSlug } from '../src/lib/shards.ts';
import { app, env, get } from './helpers.ts';

const status = async (path: string) => {
  const res = await app.request('/v1/' + path, {}, env);
  return [res.status, (await res.json()) as { error?: { field?: string } }] as const;
};

describe('prompt styles', () => {
  it('swaps only the closing sentence and reports the style', async () => {
    for (const path of ['planets/earth/prompt', 'comets/1p/prompt', 'galaxies/milky-way/prompt']) {
      const photo = await get(path);
      expect(photo.style).toBe('photo');
      expect(photo.prompt.endsWith(promptStyles.photo + ' No text, labels, logos or watermark.')).toBe(true);
      const body = photo.prompt.slice(0, -(promptStyles.photo.length + 37));
      for (const name of Object.keys(promptStyles) as (keyof typeof promptStyles)[]) {
        const styled = await get(path + '?style=' + name);
        expect(styled.style).toBe(name);
        expect(styled.prompt).toBe(body + promptStyles[name] + ' No text, labels, logos or watermark.');
        expect(styled.facts).toEqual(photo.facts);
      }
    }
  });

  it('rejects unknown styles', async () => {
    const [code, body] = await status('stars/sun/prompt?style=oil');
    expect(code).toBe(400);
    expect(body.error?.field).toBe('style');
  });
});

describe('type filters', () => {
  it('spells out bars and uncertain classes so case-sensitive Hubble types stay distinct', () => {
    expect(typeSlug('galaxy (SBc)')).toBe('galaxy-barred-sc');
    expect(typeSlug('galaxy (Sbc)')).toBe('galaxy-sbc');
    expect(typeSlug('galaxy (SABm)')).toBe('galaxy-weakly-barred-sm');
    expect(typeSlug('galaxy (E?)')).toBe('galaxy-e-uncertain');
    expect(typeSlug('near-Earth asteroid (Apollo group)')).toBe('near-earth-asteroid-apollo-group');
  });

  it('lists each type with its count, and families add up their members', async () => {
    const { types, total } = await get('deep-sky/types');
    expect(total).toBe(types.length);
    const count = (slug: string) => types.find((t: { slug: string }) => t.slug === slug)?.count;
    const galaxies = types.filter((t: { type: string }) => /^galaxy \(/.test(t.type));
    expect(count('galaxy')).toBe(galaxies.reduce((n: number, t: { count: number }) => n + t.count, 0) + 344);
    expect(count('galaxy-barred-sc')).toBe(270);
    expect(count('galaxy-sbc')).toBe(717);
    const asteroids = await get('asteroids/types');
    expect(asteroids.types[0]).toEqual({ type: 'main-belt asteroid', slug: 'main-belt-asteroid', count: 135976 });
  });

  it('filters a collection by exact type or family and pages through it', async () => {
    const barred = await get('deep-sky?type=galaxy-barred-sc&limit=100');
    expect(barred.total).toBe(270);
    expect(new Set(barred.deep_sky.map((x: { type: string }) => x.type))).toEqual(new Set(['galaxy (SBc)']));
    const next = await get('deep-sky?type=galaxy-barred-sc&limit=100&cursor=' + barred.next_cursor);
    expect(next.deep_sky[0].id).not.toBe(barred.deep_sky[0].id);
    const near = await get('asteroids?type=near-earth-asteroid&limit=100&cursor=3500');
    expect(near.total).toBe(3528);
    expect(near.next_cursor).toBeNull();
    for (const a of near.asteroids) expect(a.type).toMatch(/^near-Earth asteroid \(/);
    const plain = await get('comets?limit=3');
    expect(plain.total).toBe(4095);
  });

  it('rejects unknown and malformed types', async () => {
    for (const q of ['asteroids?type=nope', 'asteroids?type=Main-Belt', 'pulsars?type=pulsar--x', 'comets?type='])
      expect(await status(q)).toEqual([400, expect.objectContaining({ error: expect.objectContaining({ field: 'type' }) })]);
  });
});

describe('compare with asset objects', () => {
  it('lines up asteroids, comets, black holes, pulsars and deep-sky objects with bundled bodies', async () => {
    const { objects } = await get(
      'compare?ids=earth,asteroids/vesta,1p,black-holes/sgr-a,gw150914,psr-j0002-6216,deep-sky/m42',
    );
    expect(objects.map((o: { id: string }) => o.id)).toEqual([
      'earth', '4', '1p', 'sagittarius-a', 'gw150914', 'psr-j0002-6216', 'ngc-1976',
    ]);
    const [, vesta, halley, sgr, merger, pulsar, orion] = objects;
    expect(vesta.diameter).toMatchObject({ value: 522.77, unit: 'km' });
    expect(vesta.diameter.relative_to_earth).toBeCloseTo(522.77 / 12742.0168, 9);
    expect(vesta.mass.value / 2.59e20).toBeCloseTo(1, 2);
    expect(halley.year.value / 365.25).toBeCloseTo(75.9, 6);
    expect(sgr.mass).toMatchObject({ value: 4020000, unit: 'solar masses' });
    expect(sgr.distance_from_earth.light_years.value).toBe(26000);
    expect(merger.mass.basis).toMatch(/Remnant/);
    expect(pulsar.day.value * 3600).toBeCloseTo(0.1153635683, 9);
    expect(pulsar.distance_from_earth.light_years.value).toBeCloseTo(6.357 * 3261.5637771, 3);
    expect(orion.apparent_magnitude).toMatchObject({ value: 4, unit: 'mag', basis: 'V band' });
  });

  it('uses miles and pounds in imperial units', async () => {
    const { objects } = await get('compare?ids=earth,asteroids/vesta&units=imperial');
    expect(objects[1].diameter).toMatchObject({ unit: 'mi' });
    expect(objects[1].mass.unit).toBe('lb');
  });

  it('treats two spellings of one object as a duplicate and unknown objects as missing', async () => {
    expect((await status('compare?ids=4,asteroids/vesta'))[0]).toBe(400);
    expect((await status('compare?ids=earth,asteroids/nope'))[0]).toBe(404);
    expect((await status('compare?ids=earth,planets/mars'))[0]).toBe(404);
    expect((await status('compare?ids=earth,asteroids/vesta/x'))[0]).toBe(404);
  });
});
