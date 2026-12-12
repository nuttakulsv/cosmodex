import { gzipSync } from 'fflate';
import { shardPath } from '../src/lib/shards.ts';
import { tables, lines } from './tables.mjs';
import { archiveFields } from './archive-fields.mjs';
import { localFields } from './solar-details.mjs';
import { raw, digest } from './sources.mjs';

// The core catalog is built first. Keep the bulky rows in their original CSV
// representation until a request selects a single object and solution page.
export function assets(catalog, version) {
  const buckets = new Map(),
    hosts = new Map(),
    planets = new Map(),
    headers = {},
    fields = [],
    local = new Map();
  const counts = { pscomppars: 0, ps: 0, stellarhosts: 0, spectra: 0 };
  const byId = new Map();
  for (const b of catalog.rows) {
    if (!['moon', 'planet', 'star'].includes(b.kind)) continue;
    const path = 'assets' + shardPath(b.id);
    if (!buckets.has(path)) buckets.set(path, Object.create(null));
    const object = {};
    buckets.get(path)[b.id] = object;
    byId.set(b.id, object);
    if (b.kind === 'star') {
      const name =
        { 'proxima-centauri-star': 'Proxima Cen', 'rigil-kentaurus-star': 'alf Cen A', 'toliman-star': 'alf Cen B' }[
          b.id
        ] ?? b.name;
      hosts.set(name, b.id);
    }
    if (b.type === 'exoplanet') {
      for (const n of [b.name, ...(b.aliases ?? [])]) planets.set(n, b);
    }
  }
  for (const table of tables) {
    const iterator = lines(table);
    const header = iterator.next().value.split(',');
    headers[table] = header;
    fields.push(...archiveFields(table, header, raw.tapcolumns));
    const host = table === 'stellarhosts';
    const key = header.indexOf(host ? 'hostname' : 'pl_name');
    for (const line of iterator) {
      // Only the composite table has leading ID columns before the name.
      const match = (key === 0 ? /^"([^"]+)",/ : /^(?:"[^"]*",){3}"([^"]+)",/).exec(line);
      if (!match) throw Error('Unexpected ' + table + ' record prefix ' + line.slice(0, 80));
      const name = match[1];
      const body = host ? null : planets.get(name);
      const id = host ? hosts.get(name) : body?.id;
      const target = byId.get(id);
      if (!target) throw Error('Unmapped ' + table + ' name ' + name);
      if (table === 'pscomppars') {
        if (target.composite) throw Error('Duplicate composite ' + name);
        target.composite = line;
        // One catalog representative per host. Published stellar solutions are
        // separately available without merging parameters across papers.
        const star = byId.get(body.parent);
        if (!star.composite || name < star.planet) {
          star.composite = line;
          star.planet = name;
        }
      } else {
        const key = table === 'spectra' ? 'spectra' : 'solutions';
        (target[key] ??= []).push(line);
      }
      counts[table]++;
    }
  }
  for (const b of catalog.rows) {
    const entry = byId.get(b.id);
    if (!entry) continue;
    if (b.type === 'exoplanet' && (!entry.composite || !entry.solutions))
      throw Error('Missing measurements for ' + b.id);
    if (b.official || (!entry.composite && !entry.solutions)) {
      entry.local = localFields(b, local);
    }
  }
  fields.push(...local.values());
  const files = {};
  const stats = { files: 0, bytes: 0, largest: 0 };
  for (const [path, bucket] of buckets) {
    const records = Buffer.from(JSON.stringify({ version, bucket }));
    // Fixed header time and a pinned JavaScript compressor avoid platform zlib differences.
    const compressed = Buffer.from(gzipSync(records, { level: 4, mtime: 0 }));
    if (compressed.length >= 25 * 1024 * 1024 || records.length > 4_000_000) throw Error('Oversized shard ' + path);
    files[path] = compressed;
    stats.files++;
    stats.bytes += compressed.length;
    stats.largest = Math.max(stats.largest, compressed.length);
  }
  if (stats.files >= 20000) throw Error('Too many static assets');
  const hashes = Object.keys(files)
    // Code-unit order keeps the digest identical on every platform.
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))
    .map((key) => key + ' ' + digest(files[key]))
    .join('\n');
  files['src/data/fields.json'] = JSON.stringify({ headers, fields }) + '\n';
  return { files, counts, stats: { ...stats, sha256: digest(hashes) } };
}
