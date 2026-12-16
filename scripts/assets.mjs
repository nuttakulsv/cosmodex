import { gzipSync } from 'fflate';
import { listPath, listSize, searchPath, shardPath, typeSlug, typesPath } from '../src/lib/shards.ts';
import { keys } from '../src/lib/text.ts';
import { catalogFields } from './catalog-fields.mjs';
import { tables, lines } from './tables.mjs';
import { archiveFields } from './archive-fields.mjs';
import { localFields } from './solar-details.mjs';
import { raw, digest } from './sources.mjs';

// The core catalog is built first. Keep the bulky rows in their original CSV
// representation until a request selects a single object and solution page.
export function assets(catalog, version, bright, bulk, more = {}) {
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
  for (const [id, tables] of bright) byId.get(id).tables = tables;
  const extra = catalogFields();
  Object.assign(headers, extra.headers);
  fields.push(...extra.fields);
  // Asset-only objects: a card for summaries, the source cells and an optional page link.
  const files = {};
  const slugs = new Map();
  const searches = new Map();
  const lists = new Map();
  const put = (path, key, value) => {
    if (!buckets.has(path)) buckets.set(path, Object.create(null));
    if (key in buckets.get(path)) throw Error('Duplicate asset key ' + key);
    buckets.get(path)[key] = value;
  };
  const index = (id, names, card) => {
    for (const key of keys(names)) {
      const path = 'assets' + searchPath(key);
      if (!searches.has(path)) searches.set(path, new Map());
      const group = searches.get(path);
      if (!group.has(id)) group.set(id, [[], ...card]);
      group.get(id)[0].push(key);
    }
  };
  // The Worker searches bundled rows in memory, except those only the Bright Star Catalogue lists.
  for (const b of catalog.rows)
    if (b.sources[0] === 'bsc') index(b.id, [b.name, b.id, ...(b.aliases ?? [])], [b.name, b.kind, b.type, b.parent, b.sources]);
  for (const o of bulk) {
    const card = [o.name, o.kind, o.type, o.parent, o.sources];
    put('assets' + shardPath(o.id), o.id, { card, aliases: o.aliases, tables: o.tables, ...(o.link ? { link: o.link } : {}) });
    for (const name of [o.name, ...o.aliases]) {
      const slug = name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const key = '@' + o.kind + '/' + slug;
      if (slug && slug !== o.id) slugs.set(key, slugs.has(key) && slugs.get(key) !== o.id ? null : o.id);
    }
    index(o.id, [o.name, o.id, ...o.aliases], card);
    if (!lists.has(o.kind)) lists.set(o.kind, []);
    lists.get(o.kind).push([o.id, o.name, o.type, o.parent]);
  }
  // Within a collection, a name or alias that belongs to one object redirects to it.
  for (const [key, id] of slugs) if (id) put('assets' + shardPath(key), key, { to: id });
  for (const [path, group] of searches) {
    const entries = [...group].map(([id, [names, ...card]]) => [names, id, ...card]);
    files[path] = { version, entries };
  }
  const pages = (kind, items, type) => {
    for (let i = 0; i < items.length; i += listSize)
      files['assets' + listPath(kind, i / listSize, type)] = { version, total: items.length, items: items.slice(i, i + listSize) };
  };
  for (const [kind, items] of lists) {
    pages(kind, items);
    // Each type has its own list, and so does each family of types: galaxy holds galaxy (E), galaxy (Sc) and plain galaxy.
    const groups = new Map(),
      exact = new Map();
    const add = (name, item) => {
      const slug = typeSlug(name);
      if (!groups.has(slug)) groups.set(slug, { type: name, items: [] });
      groups.get(slug).items.push(item);
    };
    for (const item of items) {
      const type = item[2],
        slug = typeSlug(type);
      if (exact.has(slug) && exact.get(slug) !== type) throw Error('Types ' + type + ' and ' + exact.get(slug) + ' share a slug');
      exact.set(slug, type);
      add(type, item);
      if (type.includes(' (')) add(type.slice(0, type.indexOf(' (')), item);
    }
    for (const [slug, { items: members }] of groups) pages(kind, members, slug);
    const types = [...groups]
      .map(([slug, g]) => ({ type: g.type, slug, count: g.items.length }))
      .sort((a, b) => b.count - a.count || (a.slug < b.slug ? -1 : 1));
    files['assets' + typesPath(kind)] = { version, types };
  }
  const stats = { files: 0, bytes: 0, largest: 0 };
  for (const [path, bucket] of buckets) files[path] = { version, bucket };
  Object.assign(files, more);
  for (const [path, data] of Object.entries(files)) {
    // Binary files are served as they are. JSON shards use a fixed header time and a pinned JavaScript compressor.
    const records = Buffer.isBuffer(data) ? null : Buffer.from(JSON.stringify(data));
    const compressed = records ? Buffer.from(gzipSync(records, { level: 4, mtime: 0 })) : data;
    if (compressed.length >= 25 * 1024 * 1024 || records?.length > 4_000_000) throw Error('Oversized shard ' + path);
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
