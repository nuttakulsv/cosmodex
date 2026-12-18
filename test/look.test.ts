import { describe, expect, it } from 'vitest';
import { byId, catalog } from '../src/lib/catalog.ts';
import { lookOf, parseLook, planetClass, writtenLooks } from '../src/lib/look.ts';
import { app, get } from './helpers.ts';

const body = (id: string) => {
  const b = byId.get(id);
  if (!b) throw new Error('No ' + id);
  return b;
};

describe('look codes', () => {
  it('gives every galaxy, star, planet and moon a code the explorer can read', () => {
    const forms: Record<string, Set<string>> = {};
    for (const b of catalog.rows) {
      if (b.kind === 'system') continue;
      const { form } = parseLook(lookOf(b));
      (forms[b.kind] ??= new Set()).add(form);
    }
    expect(forms).toEqual({
      galaxy: new Set(['galaxy']),
      star: new Set(['star', 'gas']),
      planet: new Set(['rock', 'gas']),
      moon: new Set(['rock', 'gas']),
    });
  });

  it('uses the hand-written code for each notable body', () => {
    for (const [id, code] of Object.entries(writtenLooks)) {
      expect(lookOf(body(id))).toBe(code);
      expect(parseLook(code).form === 'galaxy').toBe(body(id).kind === 'galaxy');
    }
    expect(parseLook(writtenLooks.saturn).settings.filter(([key]) => key === 'ring')).toHaveLength(3);
    expect(parseLook(writtenLooks.pluto).settings).toContainEqual(['tilt', ['122.53']]);
  });

  it('classes exoplanets by size, mass and temperature', () => {
    expect(planetClass(body('wasp-12-b'))).toBe('ultra-hot-jupiter');
    expect(planetClass(body('hd-209458-b'))).toBe('hot-jupiter');
    expect(planetClass(body('gj-1214-b'))).toBe('sub-neptune');
    expect(planetClass(body('55-cnc-e'))).toBe('lava-world');
    expect(planetClass(body('kepler-452-b'))).toBe('super-earth');
    expect(planetClass(body('trappist-1-e'))).toBe('rocky-planet');
    expect(lookOf(body('hd-209458-b'))).toMatch(/^gas colors=\S+ bands=\d+ warp=.6 glow=ff5a2a,.3 /);
    expect(lookOf(body('trappist-1-e'))).toMatch(/^rock .* caps=\d+,eef2f6 seed=\d+$/);
  });

  it('derives stars and galaxies from their types', () => {
    expect(lookOf(body('betelgeuse-star'))).toMatch(/^star temp=\d+ cells=6 spots=0 corona=1 seed=\d+$/);
    expect(lookOf(body('proxima-centauri-star'))).toMatch(/^star temp=2900 cells=1 spots=0.35 /);
    expect(lookOf(body('m110'))).toMatch(/^galaxy form=elliptical round=0.5 seed=\d+$/);
    expect(lookOf(body('m95'))).toMatch(/^galaxy form=spiral arms=2 bar=0.5 bulge=0.3 /);
    expect(lookOf(body('sculptor'))).toMatch(/^galaxy form=dwarf /);
    expect(lookOf(body('m110'))).toBe(lookOf(body('m110')));
  });

  it('rejects codes the explorer would misread', () => {
    for (const code of [
      'cube colors=ffffff,000000',
      'rock colour=ffffff,000000',
      'rock colors=fff,000',
      'rock tilt=1 tilt=2',
      'rock spot=1,2,3,zz0000',
      'rock seed',
      'rock seed=1=2',
      'galaxy form=box',
      'star ring=1,2,.5,ffffff',
      'rock ' + Array(9).fill('spot=0,0,5,ffffff').join(' '),
    ])
      expect(() => parseLook(code), code).toThrow();
  });

  it('serves the look code of any galaxy, star, planet or moon', async () => {
    const mars = await get('planets/mars/look');
    expect(mars).toMatchObject({ id: 'mars', look: writtenLooks.mars, form: 'rock', written: true });
    expect(mars.map_url).toBe('https://cosmodex.nuttakul-sv.workers.dev/explore/map-mars.jpg');
    expect(mars.settings).toContainEqual({ key: 'map', values: ['mars'] });
    expect(mars.texture_url).toBe('https://cosmodex.nuttakul-sv.workers.dev/explore/texture-mars.jpg');
    const far = await get('planets/kepler-452-b/look');
    expect(far).toMatchObject({ look: lookOf(body('kepler-452-b')), written: false, map_url: null, texture_url: null });
    expect((await get('galaxies/andromeda/look')).texture_url).toBeNull();
    for (const path of ['galaxies/andromeda', 'stars/sun', 'moons/europa']) expect((await get(path + '/look')).look).toBeTruthy();
    for (const path of ['systems/trappist-1/look', 'asteroids/433/look', 'planets/nowhere/look'])
      expect((await app.request('/v1/' + path)).status).toBe(404);
  });
});
