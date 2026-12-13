export function fold(s: string) {
  return s
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/gu, '')
    .replace(/[^\p{L}\p{N}\p{M}]/gu, '');
}
// Search keys for a name: the whole name and each word of five or more characters.
export function keys(names: string[]) {
  const words = names.flatMap((name) => name.split(/\s+/).filter((word) => word.length >= 5));
  return [...new Set([...names, ...words].map(fold))].filter(Boolean);
}
// At most one insertion, deletion, substitution or adjacent transposition.
export function near(a: string, b: string): boolean {
  if (a.length > b.length) return near(b, a);
  if (b.length - a.length > 1) return false;
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length < b.length) return a.slice(i) === b.slice(i + 1);
  return (
    a.slice(i + 1) === b.slice(i + 1) || (a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2))
  );
}
// Rank 0 exact, 1 prefix, 2 one edit, 3 substring, 4 no match.
export function rank(q: string, names: string[]) {
  let best = 4;
  for (const name of names) {
    if (name === q) return 0;
    if (name.startsWith(q)) best = Math.min(best, 1);
    else if (best > 1 && q.length >= 3 && near(q, name)) best = 2;
    else if (best > 2 && name.includes(q)) best = 3;
  }
  return best;
}
