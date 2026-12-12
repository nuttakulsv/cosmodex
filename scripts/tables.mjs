import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { cells } from '../src/lib/shards.ts';

export const tables = ['pscomppars', 'ps', 'stellarhosts', 'spectra'];
export function* lines(source) {
  let header;
  for (const part of source === 'ps' ? ['ps', 'ps2'] : [source]) {
    const bytes = gunzipSync(readFileSync('data/raw/' + part + '.csv.gz'));
    let start = 0;
    while (start < bytes.length) {
      const newline = bytes.indexOf(10, start);
      const end = newline === -1 ? bytes.length : newline;
      const line = bytes.toString('utf8', start, bytes[end - 1] === 13 ? end - 1 : end);
      if (start === 0) {
        if (!header) {
          header = line;
          yield header;
        } else if (line !== header) throw Error('Different headers in ' + part);
      } else if (line) yield line;
      start = end + 1;
    }
  }
}
export function* rows(source) {
  const it = lines(source);
  const names = it.next().value.split(',');
  for (const line of it) {
    const v = cells(line, names.length);
    const row = {};
    for (let i = 0; i < names.length; i++) row[names[i]] = v[i];
    yield row;
  }
}
