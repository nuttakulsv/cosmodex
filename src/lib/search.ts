import { catalog, labels } from './catalog.ts';

export function fold(s: string) {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/gu, '')
    .replace(/[^\p{L}\p{N}\p{M}]/gu, '');
}
const entries = catalog.rows.map((b) => {
  const names = [b.name, b.id, ...(b.aliases ?? []), ...Object.values(labels(b) ?? {})];
  const words = names.flatMap((name) => name.split(/\s+/).filter((word) => word.length >= 5));
  return [...new Set([...names, ...words].map(fold))];
});

// At most one insertion, deletion, substitution or adjacent transposition.
function near(a: string, b: string) {
  if (a.length > b.length) return near(b, a);
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}
export function search(query: string, limit: number) {
  const q = fold(query);
  const groups: number[][] = [[], [], [], []];
  for (let i = 0; i < entries.length; i++) {
    let rank = 4;
    for (const name of entries[i]) {
      if (name === q) {
        rank = 0;
        break;
      }
      if (name.startsWith(q)) rank = Math.min(rank, 1);
      else if (rank > 1 && q.length >= 3 && near(q, name)) rank = 2;
      else if (rank > 2 && name.includes(q)) rank = 3;
    }
    if (rank < 4 && groups[rank].length < limit) groups[rank].push(i);
  }
  return groups
    .flat()
    .slice(0, limit)
    .map((i) => catalog.rows[i]);
}
