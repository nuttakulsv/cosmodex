// Keep the partition independent of locale, insertion order and catalog size.
function bucket(key: string, size: number) {
  let hash = 2166136261;
  for (let i = 0; i < key.length; i++) hash = Math.imul(hash ^ key.charCodeAt(i), 16777619);
  return (hash & (size - 1)).toString(16).padStart(3, '0');
}
export const shardPath = (id: string) => '/records/' + bucket(id, 2048) + '.bin';
// Asset search keys are grouped by their first two folded characters, or four
// for numbers and designations, which share leading digits by the thousand.
export const searchPath = (key: string) => '/search/' + bucket(key.slice(0, /^\d\d/.test(key) ? 4 : 2), 1024) + '.bin';
export const listPath = (kind: string, page: number) => '/lists/' + kind + '/' + page + '.bin';
export const listSize = 100;

// These TAP exports have one record per line, with doubled quotes in quoted cells.
export function cells(line: string, width: number) {
  const values: string[] = [];
  // TAP also emits unescaped quotes in HTML class attributes. A closing
  // quote must be followed by the field delimiter or the end of the row.
  let start = 0;
  while (start <= line.length) {
    if (line[start] === '"') {
      let end = start;
      do {
        end = line.indexOf('"', end + 1);
        if (end < 0) throw Error('Unclosed TAP text cell');
      } while (end + 1 < line.length && line[end + 1] !== ',');
      values.push(line.slice(start + 1, end).replaceAll('""', '"'));
      start = end + 2;
    } else {
      const i = line.indexOf(',', start);
      if (i === -1) {
        values.push(line.slice(start));
        break;
      }
      values.push(line.slice(start, i));
      start = i + 1;
    }
  }
  if (values.length !== width) throw Error('Unexpected TAP column count');
  return values;
}
