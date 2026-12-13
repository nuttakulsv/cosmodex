import { catalog, labels } from './catalog.ts';
import { keys, rank } from './text.ts';
import type { Body } from './types.ts';

export { fold } from './text.ts';
// Rows that only the Bright Star Catalogue lists are searched in the asset index instead.
const rows = catalog.rows.filter((b) => b.sources[0] !== 'bsc');
const entries = rows.map((b) => keys([b.name, b.id, ...(b.aliases ?? []), ...Object.values(labels(b) ?? {})]));

// Matches grouped by rank, each group in catalog order.
export function search(q: string, limit: number) {
  const groups: Body[][] = [[], [], [], []];
  for (let i = 0; i < entries.length; i++) {
    const r = rank(q, entries[i]);
    if (r < 4 && groups[r].length < limit) groups[r].push(rows[i]);
  }
  return groups;
}
