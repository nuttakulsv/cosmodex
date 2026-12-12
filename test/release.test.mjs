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
