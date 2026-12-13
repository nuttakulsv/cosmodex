import { expect, it } from 'vitest';
import dataset from '../src/data/dataset.json' with { type: 'json' };
import { app, env, get } from './helpers.ts';

const collections = {
  asteroids: ['asteroid', '433', '433 Eros'],
  comets: ['comet', '1p', '1P/Halley'],
  'deep-sky': ['deep_sky', 'ngc-1976', 'NGC 1976'],
  pulsars: ['pulsar', 'psr-j0534-2200', 'PSR J0534+2200'],
  'black-holes': ['black_hole', 'gw150914', 'GW150914'],
} as const;
const status = async (path: string) => (await app.request('/v1/' + path, {}, env)).status;

it('pages every collection across list files', async () => {
  for (const [path, [kind]] of Object.entries(collections)) {
    const key = path.replace('-', '_');
    const first = await get(path + '?limit=3');
    expect(first.total).toBe(dataset.counts[key as keyof typeof dataset.counts]);
    expect(first[key]).toHaveLength(3);
    expect(first[key].every((o: { kind: string }) => o.kind === kind)).toBe(true);
    expect(first.next_cursor).toBe('3');
  }
  const ids = async (cursor: number, limit: number) =>
    (await get('asteroids?cursor=' + cursor + '&limit=' + limit)).asteroids.map((o: { id: string }) => o.id);
  expect(await ids(50, 100)).toEqual([...(await ids(50, 50)), ...(await ids(100, 50))]);
  expect(await status('asteroids?cursor=99999999')).toBe(400);
  expect(await status('asteroids?limit=101')).toBe(400);
});
it('reads records by ID, name or alias within one collection', async () => {
  for (const [path, [kind, id, name]] of Object.entries(collections)) {
    const o = await get(path + '/' + id);
    expect([o.id, o.kind, o.name]).toEqual([id, kind, name]);
    expect(o.field_count).toBeGreaterThan(5);
    expect(o.description).toMatch(/^\S/);
    expect(o.prompt_url).toBe('/v1/' + path + '/' + id + '/prompt');
  }
  expect((await get('comets/halley')).id).toBe('1p');
  expect((await get('asteroids/eros')).id).toBe('433');
  expect((await get('deep-sky/m42')).id).toBe('ngc-1976');
  expect((await get('pulsars/psr-b0531-21')).id).toBe('psr-j0534-2200');
  expect((await get('asteroids/433')).page.url).toMatch(/^https:\/\/ssd\.jpl\.nasa\.gov\//);
  expect(await status('comets/433')).toBe(404);
  expect(await status('asteroids/no-such-object')).toBe(404);
  expect(await status('comets/1p?depth=stars')).toBe(400);
});
it('writes an image prompt for every collection', async () => {
  const paths = [
    ...Object.entries(collections).map(([path, [, id]]) => path + '/' + id),
    'planets/mars',
    'planets/trappist-1-e',
    'moons/titan',
    'stars/betelgeuse',
    'systems/trappist-1',
    'galaxies/andromeda',
    'black-holes/sagittarius-a',
  ];
  for (const path of paths) {
    const p = await get(path + '/prompt');
    expect(p.prompt).toContain(p.name);
    expect(p.prompt).toContain('No text, labels, logos or watermark.');
    expect(p.prompt).not.toMatch(/undefined|null|NaN|catalogd/);
    expect(p.basis).toMatch(/\.$/);
    expect(p.note).toContain('artist’s impression');
    expect(Array.isArray(p.facts)).toBe(true);
  }
  expect((await get('stars/betelgeuse/prompt')).prompt).toContain('red-orange supergiant');
  expect((await get('systems/trappist-1/prompt')).prompt).toContain('red-orange main-sequence star');
  expect((await get('planets/mars/prompt')).prompt).toContain('Valles Marineris');
  expect((await get('comets/1p/prompt')).facts).toContain('Orbital period 75.9 years.');
  expect((await get('black-holes/gw150914/prompt')).facts.join(' ')).toContain('billion light-years');
});
it('searches bundled and asset objects together, exact matches first', async () => {
  const kinds = (await get('search?q=halley')).results.map((r: { kind: string }) => r.kind);
  expect(kinds.slice(0, 2).sort()).toEqual(['asteroid', 'comet']);
  expect((await get('search?q=mars')).results[0].id).toBe('mars');
  expect((await get('search?q=great%20orion%20nebula')).results[0].id).toBe('ngc-1976');
  expect((await get('search?q=433')).results[0].id).toBe('433');
  expect((await get('search?q=sagittarius%20a')).results.map((r: { id: string }) => r.id)).toContain('sagittarius-a');
});
it('merges naked-eye stars from the Bright Star Catalogue', async () => {
  const betelgeuse = await get('stars/betelgeuse');
  expect(betelgeuse.type).toBe('M1-2Ia-Iab');
  expect(betelgeuse.aliases).toEqual(expect.arrayContaining(['Alpha Orionis', '58 Orionis']));
  const details = await get('stars/hr-1/details');
  expect(details.sections.identity.bsc_name.value).toBe('HR 1');
  expect((await get('search?q=alpha%20orionis')).results[0].id).toBe('betelgeuse-star');
  const hr = (await get('search?q=hr%201')).results.map((r: { id: string }) => r.id);
  expect(hr.slice(0, 2).sort()).toEqual(['hr-1', 'hr-1-star']);
});
