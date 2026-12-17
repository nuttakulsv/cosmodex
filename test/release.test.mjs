import { verifyData } from '../scripts/verify-data.mjs';
import { expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { build } from '../scripts/import-data.mjs';

it('reproduces every ledger, catalog, field and compressed asset byte from the retained sources', () => {
  expect(verifyData(build())).toBeLessThanOrEqual(100_000_000);
}, 120000);

it('retains each confirmed LVDB dwarf and miscellaneous galaxy with a distance exactly once', async () => {
  const { parseCSV } = await import('../scripts/stars.mjs');
  const { galaxies } = await import('../src/lib/catalog.ts');
  const rows = parseCSV(readFileSync('data/raw/lvdb.csv', 'utf8')).filter(
    (r) => r.confirmed_galaxy === '1' && r.distance && (r.table === 'misc' || r.table.startsWith('dwarf')),
  );
  expect(rows).toHaveLength(795);
  const index = new Map(galaxies.map((g) => [g.galaxy.key, g]));
  expect(index.size).toBe(galaxies.length);
  for (const r of rows) {
    const galaxy = index.get(r.key);
    expect(galaxy).toBeDefined();
    if (r.host && r.key !== 'smc') expect(galaxy.parent).toBe(index.get(r.host).id);
  }
});

it('packs the explorer data from the same travel network as the API', async () => {
  const { godotData } = await import('../scripts/export-godot.mjs');
  const data = await godotData();
  expect(data.equals(readFileSync('godot/data/universe.bin'))).toBe(true);
  expect(data.toString('ascii', 0, 4)).toBe('CDXE');
  const { load } = await import('../src/lib/travel.ts');
  const { localAssets } = await import('../scripts/local-assets.mjs');
  const net = await load(localAssets);
  expect(data.readUInt32LE(8)).toBe(net.nodes.length);
  expect(data.readUInt32LE(12)).toBe(net.links.length);
}, 60000);

it('packs every galaxy, star, planet and moon with its look code for the close-up views', async () => {
  const { bodiesData } = await import('../scripts/export-godot.mjs');
  const data = await bodiesData();
  expect(data.equals(readFileSync('godot/data/bodies.bin'))).toBe(true);
  expect(data.toString('ascii', 0, 4)).toBe('CDXB');
  expect(data.readUInt32LE(4)).toBe(2);
  expect(data.readUInt32LE(8)).toBeGreaterThan(21000);
  expect(data.readUInt32LE(12)).toBe(9);
}, 60000);
