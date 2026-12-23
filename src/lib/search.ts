import { catalog, labels } from './catalog.ts';
import { keys, rank } from './text.ts';
import type { Body } from './types.ts';

export { fold } from './text.ts';
// Rows that only the Bright Star Catalogue lists are searched in the asset index instead.
const build = () =>
  catalog.rows
    .filter((b) => b.sources[0] !== 'bsc')
    .map((b) => ({ b, names: keys([b.name, b.id, ...(b.aliases ?? []), ...Object.values(labels(b) ?? {})]) }));
// Built by the first search, not at startup: every cold start would pay for it, and few requests search.
let index: ReturnType<typeof build> | undefined;

// Matches grouped by rank, each group in catalog order.
export function search(q: string, limit: number) {
  const groups: Body[][] = [[], [], [], []];
  for (const { b, names } of (index ??= build())) {
    const r = rank(q, names);
    if (r < 4 && groups[r].length < limit) groups[r].push(b);
  }
  return groups;
}
