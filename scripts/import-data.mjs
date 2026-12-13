import { galaxies } from './galaxies.mjs';
import { assets } from './assets.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { raw, sources, markdown, digest } from './sources.mjs';
import { solar } from './solar.mjs';
import { stars } from './stars.mjs';
import { brightStars, bulkObjects, messier } from './catalogs.mjs';
import { network } from './travel.mjs';

const au = 149597870.7,
  ly = 299792.458 * 86400 * 365.25;
const slug = (s) =>
  s
    .normalize('NFKD')
    .toLowerCase()
    .replace(/[\u0300-\u036f'ʻ]/gu, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
export function build() {
  const nodes = new Map(),
    refs = [];
  const add = (kind, name, parent, sources, fields) => {
    const node = {
      kind,
      name,
      parent,
      sources,
      id: slug(name),
      aliases: [],
      type: kind === 'system' ? 'star system' : kind,
      ...fields,
    };
    if (kind === 'system' && nodes.get(node.id)?.kind === 'moon') node.id += '-system';
    if (!node.id || nodes.has(node.id)) throw Error('Duplicate ID ' + node.id + ' ' + name);
    nodes.set(node.id, node);
    return node;
  };
  const labels = {};
  galaxies({ raw, add, refs, labels, slug, au, ly, sources });
  solar({ raw, add, slug, ly, au });
  stars({ raw, add, slug, ly, au, refs });
  const bright = brightStars({ add, nodes, slug, ly });
  const counts = { galaxies: 0, systems: 0, stars: 0, planets: 0, moons: 0, exoplanets: 0, dwarf_planets: 0 };

  const keys = new Map(Object.keys(raw.labels).map((k) => [slug(k).replaceAll('-', ''), k]));
  for (const node of nodes.values()) {
    if (node.parent && !nodes.has(node.parent)) throw Error('Orphan ' + node.id);
    // The composite distance conflicts with NASA Science for Lalande 21185.
    if (node.id === 'gj-411' || node.parent === 'gj-411' || node.parent === 'gj-411-star') {
      node.archiveDistance = node.distance;
      node.distance = [raw.near['GJ 411'][0]];
      node.sources.push('near');
    }
    counts[node.kind === 'galaxy' ? 'galaxies' : node.kind + 's']++;
    if (node.type === 'exoplanet') counts.exoplanets++;
    if (node.type === 'dwarf planet') counts.dwarf_planets++;
    node.aliases = [...new Set(node.aliases.filter((a) => a !== node.name))];
    const title = node.official ?? node.name;
    const key =
      (node.kind === 'star' || node.kind === 'system') && nodes.get(slug(title))?.kind === 'moon'
        ? undefined
        : keys.get(slug(title).replaceAll('-', ''));
    const label = key ? raw.labels[key] : raw.starlabels[title];
    if (label && node.kind !== 'galaxy') {
      node.qid = label[0];
      labels[node.qid] = label[1];
      node.sources.push(key ? 'labels' : 'starlabels');
    }
    node.sources = [...new Set(node.sources)];
    if (!node.aliases.length) delete node.aliases;
  }
  const bulk = bulkObjects({ raw, nodes, slug, ly });
  for (const o of bulk) counts[o.kind === 'deep_sky' ? 'deep_sky' : o.kind + 's'] = (counts[o.kind === 'deep_sky' ? 'deep_sky' : o.kind + 's'] ?? 0) + 1;
  const elements = {};
  for (let i = 0; i < raw.elements.length; i += 2) {
    const [name, ...parts] = raw.elements[i].replace('EM Bary', 'Earth').split(/\s+/);
    elements[name.toLowerCase()] = [...parts, ...raw.elements[i + 1].trim().split(/\s+/)].map(Number);
  }
  const version = digest(JSON.stringify(sources)).slice(0, 16);
  const serialize = (data) =>
    JSON.stringify(data, (_, value) => {
      if (typeof value === 'number' && !Number.isFinite(value)) throw Error('Nonfinite measurement');
      return value;
    }) + '\n';
  const catalog = { rows: [...nodes.values()], labels, refs };
  const detail = assets(catalog, version, bright.details, bulk, {
    'assets/travel.bin': network(catalog.rows, version),
    'assets/sky.bin': { version, ...bright.sky, deep_sky: messier(nodes) },
  });
  return {
    ...detail.files,
    'data/SOURCES.md': markdown,
    'src/data/dataset.json': serialize({ version, counts, sources, archive_rows: detail.counts, assets: detail.stats }),
    'src/data/elements.json': serialize(elements),
    'src/data/catalog.json': serialize(catalog),
  };
}
if (import.meta.main) {
  for (const [file, bytes] of Object.entries(build())) {
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, bytes);
  }
}
