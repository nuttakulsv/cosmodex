import dictionary from '../data/fields.json' with { type: 'json' };
import dataset from '../data/dataset.json' with { type: 'json' };
import { byId, summary } from './catalog.ts';
import { LY } from './distance.ts';
import { distance } from './measure.ts';
import { cells, listPath, listSize, searchPath, shardPath, typesPath } from './shards.ts';
import { paginate } from './pagination.ts';
import { objectText, withStyle, type Cells, type PromptStyle } from './prompts.ts';
import { rank } from './text.ts';
import { ApiError, integer, invalid } from './validation.ts';
import type { Body, Options } from './types.ts';

type Table = keyof typeof dictionary.headers;
type Definition = {
  key: string;
  name: string;
  section: string;
  source: string;
  column: string;
  description: string;
  unit: string | null;
  numeric?: boolean;
  columns?: Record<string, string>;
};
type Field = Definition & { value: unknown; [key: string]: unknown };
type Sections = Record<string, Record<string, Field>>;
type Entry = {
  composite?: string;
  planet?: string;
  solutions?: string[];
  spectra?: string[];
  local?: Field[];
  tables?: Record<string, (string | null)[]>;
};
export type Assets = { fetch: (request: Request) => Promise<Response> };
const definitions = dictionary.fields as Definition[];
const sources = new Map(dataset.sources.map((x) => [x.id, { title: x.title, url: x.urls[0] }]));
const byTable = new Map(
  (Object.keys(dictionary.headers) as Table[]).map((t) => [t, definitions.filter((f) => f.source === t)]),
);
export function fields(params: URLSearchParams) {
  const source = params.get('source');
  const selected = source === null ? definitions : definitions.filter((f) => f.source === source);
  if (!selected.length) invalid('source', 'Choose a field source from the dictionary.');
  return { fields: selected, total: selected.length };
}
// A file that does not exist returns undefined. Inaccessible and stale files share a retryable error.
export async function readAsset<T>(assets: Assets | undefined, path: string) {
  let missing = false;
  try {
    const res = await assets?.fetch(new Request('https://assets.local' + path));
    missing = res?.status === 404;
    if (res?.ok && res.body) {
      const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
      const data = await new Response(stream).json<T & { version: string }>();
      if (data.version === dataset.version) return data;
    }
  } catch {
    /* Fall through to the retryable error. */
  }
  if (missing) return undefined;
  throw new ApiError(503, 'ASSET_UNAVAILABLE', 'The measurement record is temporarily unavailable.');
}
export const readRecord = async (assets: Assets | undefined, key: string) =>
  (await readAsset<{ bucket: Record<string, unknown> }>(assets, shardPath(key)))?.bucket[key];
async function readEntry(assets: Assets | undefined, b: Body) {
  const item = await readRecord(assets, b.id);
  if (item) return item as Entry;
  throw new ApiError(503, 'ASSET_UNAVAILABLE', 'The measurement record is temporarily unavailable.');
}

function citation(html: string) {
  const href = html.match(/href=["']?([^\s"'<>]+)/i)?.[1];
  let url;
  if (href) {
    try {
      const link = new URL(href.replaceAll('&amp;', '&'), 'https://exoplanetarchive.ipac.caltech.edu');
      if (['https:', 'http:'].includes(link.protocol)) url = link.href;
    } catch {
      /* A publication title is still useful without a link. */
    }
  }
  const title = html
    .replace(/<[^>]*>/g, '')
    .trim()
    .replace(/&(#\d+|\w+);/g, (all, key: string) => {
      const symbols: Record<string, string> = {
        amp: '&',
        plusmn: '±',
        Scaron: 'Š',
        scaron: 'š',
        ccedil: 'ç',
        ntilde: 'ñ',
        atilde: 'ã',
        nbsp: ' ',
        apos: "'",
        quot: '"',
      };
      const accents: Record<string, string> = { acute: '\u0301', grave: '\u0300', uml: '\u0308', circ: '\u0302' };
      if (key[0] === '#' && +key.slice(1) <= 0x10ffff) return String.fromCodePoint(+key.slice(1));
      if (accents[key.slice(1)]) return (key[0] + accents[key.slice(1)]).normalize('NFC');
      return symbols[key] ?? all;
    });
  return { title, url };
}
function row(table: Table, line: string | (string | null)[]) {
  const header = dictionary.headers[table],
    values = typeof line === 'string' ? cells(line, header.length) : line;
  const data: Record<string, string | null> = {};
  header.forEach((name, i) => (data[name] = values[i]));
  return data;
}
function numeric(value: string | null | undefined) {
  return value && Number.isFinite(+value) ? +value : null;
}
function expand(table: Table, data: Record<string, string | null>, starOnly = false) {
  const sections: Sections = {};
  const refs = new Map<string, ReturnType<typeof citation>>();
  for (const d of byTable.get(table)!) {
    const { columns: c, numeric: isNumber, ...field } = d;
    const k = d.column;
    if (starOnly && (/^(pl_|disc|default_flag|soltype)/.test(k) || d.section === 'discovery')) continue;
    const raw = data[k];
    const value = !raw ? null : isNumber ? numeric(raw) : k.endsWith('_refname') ? citation(raw).title : raw;
    const flag = numeric(data[c!.limit]);
    const link =
      data[c!.reference] ||
      (d.section === 'discovery'
        ? data.disc_refname
        : k.startsWith('st_')
          ? data.st_refname
          : k.startsWith('pl_')
            ? data.pl_refname
            : data.sy_refname);
    if (link && !refs.has(link)) refs.set(link, citation(link));
    const archive: Record<string, string | null> = {};
    for (const column of Object.values(c!)) archive[column] = data[column] || null;
    const result: Field = {
      ...field,
      value,
      uncertainty: { plus: numeric(data[c!.plus]), minus: numeric(data[c!.minus]) },
      limit: flag === 1 ? 'upper' : flag === -1 ? 'lower' : null,
      limit_flag: flag,
      reference: link ? refs.get(link) : value === null ? null : sources.get(table),
      archive,
      ...(value === null ? { reason: 'No value reported in this archive row.' } : {}),
    };
    (sections[d.section] ??= {})[d.key] = result;
  }
  return sections;
}
function spectrum(line: string) {
  const r = row('spectra', line);
  const reference = {
    title: citation(r.authors ?? '').title,
    bibcode: r.bibcode || null,
    url: r.bibcode ? 'https://ui.adsabs.harvard.edu/abs/' + encodeURIComponent(r.bibcode) + '/abstract' : undefined,
  };
  const fields = expand('spectra', r).spectroscopy;
  for (const f of Object.values(fields)) f.reference = reference;
  return { type: r.spec_type, instrument: r.instrument || null, facility: r.facility || null, reference, fields };
}
function includeDisplay(field: Field) {
  if (typeof field.value !== 'number' || !field.unit) return;
  const conversions: Record<string, [string, number, number?]> = {
    km: ['mi', 1 / 1.609344],
    m: ['ft', 1 / 0.3048],
    kg: ['lb', 1 / 0.45359237],
    'm/s': ['mph', 3.6 / 1.609344],
    'km/s': ['mi/s', 1 / 1.609344],
    'm/s²': ['ft/s²', 1 / 0.3048],
    K: ['°F', 1.8, -459.67],
    '°C': ['°F', 1.8, 32],
    bar: ['psi', 100000 / 6894.757293168],
    mbar: ['psi', 100 / 6894.757293168],
  };
  const conversion = conversions[field.unit];
  if (!conversion) return;
  const [unit, factor, offset = 0] = conversion;
  const error = field.uncertainty as { plus: number | null; minus: number | null };
  const scale = (v: number | null, add = 0) => (v == null ? null : Number((v * factor + add).toPrecision(11)));
  field.display = {
    unit,
    value: scale(field.value, offset),
    uncertainty: { plus: scale(error.plus), minus: scale(error.minus) },
  };
}
function describe(sections: Sections, options: Options) {
  let count = 0;
  const sources = new Set<string>();
  for (const group of Object.values(sections))
    for (const field of Object.values(group)) {
      if (options.imperial) includeDisplay(field);
      sources.add(field.source);
      count++;
    }
  return { sections, field_count: count, sources: [...sources] };
}
export async function extended(
  assets: Assets | undefined,
  b: Body,
  o: Options,
  p: URLSearchParams,
  solutions: boolean,
) {
  const entry = await readEntry(assets, b);
  const card = summary(b, o.locale);
  if (solutions) {
    const table = b.kind === 'star' ? 'stellarhosts' : 'ps';
    const { items, ...page } = paginate(entry.solutions ?? [], p, 2, 10);
    const records = items.map((line) => {
      const data = row(table, line);
      const ref = table === 'ps' ? data.pl_refname : data.st_refname;
      return {
        reference: ref ? citation(ref) : null,
        ...(!ref ? { reference_reason: 'This archive row has no stellar publication reference.' } : {}),
        ...(table === 'ps' ? { default: data.default_flag === '1' } : {}),
        ...describe(expand(table, data), o),
      };
    });
    return {
      ...card,
      ...page,
      solutions: records,
      sources: [...new Set([...b.sources, ...(records.length ? [table] : [])])],
    };
  }
  let sections: Sections = {};
  let basis;
  if (entry.composite) {
    sections = expand('pscomppars', row('pscomppars', entry.composite), b.kind === 'star');
    if (entry.planet) basis = 'Host and system columns from the composite row for ' + entry.planet + '.';
  } else if (entry.solutions?.length) {
    sections = expand('stellarhosts', row('stellarhosts', entry.solutions[0]));
    basis = 'First published set in snapshot order. See solutions for every set.';
  }
  for (const [table, cells] of Object.entries(entry.tables ?? {}))
    for (const [name, group] of Object.entries(expand(table as Table, row(table as Table, cells))))
      Object.assign((sections[name] ??= {}), group);
  for (const f of entry.local ?? []) (sections[f.section] ??= {})[f.key] = f;
  const result = describe(sections, o);
  const spectra = entry.spectra?.map(spectrum) ?? [];
  return {
    ...card,
    basis,
    ...result,
    ...(b.kind !== 'moon'
      ? { solution_count: entry.solutions?.length ?? 0, solutions_url: '/v1/' + b.kind + 's/' + b.id + '/solutions' }
      : {}),
    ...(b.type === 'exoplanet'
      ? {
          spectra,
          spectra_note: 'Spectra published in the archive. A spectrum alone does not establish a molecular detection.',
        }
      : {}),
    sources: [...new Set([...b.sources, ...result.sources, ...(spectra.length ? ['spectra'] : [])])],
  };
}

// Asteroids, comets, deep-sky objects, pulsars and black holes live only in static assets.
export const objectKinds = {
  asteroids: 'asteroid',
  comets: 'comet',
  'deep-sky': 'deep_sky',
  pulsars: 'pulsar',
  'black-holes': 'black_hole',
} as const;
export type ObjectKind = (typeof objectKinds)[keyof typeof objectKinds];
type Card = [string, ObjectKind, string, string | null, string[]];
type Item = { card: Card; aliases: string[]; tables: Cells; link?: [string, string] };
const routes = Object.fromEntries(Object.entries(objectKinds).map(([path, kind]) => [kind, path]));
export const pathOf = (kind: string) => routes[kind] ?? kind + (kind === 'galaxy' ? '' : 's');
const card = (id: string, [name, kind, type, parent, sources]: Card) => ({
  id,
  name,
  name_locale: 'en',
  kind,
  type,
  parent,
  sources,
});
const slug = (s: string) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
// Accept an ID, or a name or alias that belongs to one object, such as "Halley" or "M1".
export async function findObject(assets: Assets | undefined, id: string, kind: ObjectKind) {
  const key = slug(id);
  const alias = '@' + kind + '/';
  for (const candidate of new Set([key, alias + key, alias + key.replace(/([a-z])(?=\d)/g, '$1-')])) {
    let item = (await readRecord(assets, candidate)) as Item | { to: string } | undefined;
    let found = candidate;
    if (item && 'to' in item) {
      found = item.to;
      item = (await readRecord(assets, found)) as Item | undefined;
    }
    if (item && 'card' in item && item.card[1] === kind) return { id: found, item };
  }
  throw new ApiError(404, 'NOT_FOUND', 'No matching catalog object.', 'id');
}
export function objectRecord({ id, item }: { id: string; item: Item }, o: Options) {
  const sections: Sections = {};
  for (const [table, cells] of Object.entries(item.tables))
    for (const [name, group] of Object.entries(expand(table as Table, row(table as Table, cells))))
      Object.assign((sections[name] ??= {}), group);
  const [name, kind, type] = item.card;
  const { sections: groups, field_count } = describe(sections, o);
  return {
    ...card(id, item.card),
    aliases: item.aliases,
    description: objectText({ name, kind, type, tables: item.tables }).description,
    page: item.link ? { title: item.link[0], url: item.link[1] } : null,
    sections: groups,
    field_count,
    prompt_url: '/v1/' + pathOf(kind) + '/' + id + '/prompt',
  };
}
type Found = { id: string; item: Item };
// An asset object by its canonical ID, as search and lists return it, or as collection/name such as asteroids/vesta.
export async function findById(assets: Assets | undefined, id: string): Promise<Found | undefined> {
  // Without the asset binding only bundled bodies can be compared.
  if (!assets) return undefined;
  const [path, name] = id.split('/');
  if (name !== undefined) {
    const kind = Object.hasOwn(objectKinds, path) ? objectKinds[path as keyof typeof objectKinds] : undefined;
    if (!kind || !name || id.split('/').length > 2) return undefined;
    try {
      return await findObject(assets, name, kind);
    } catch (e) {
      if (e instanceof ApiError && e.status === 404) return undefined;
      throw e;
    }
  }
  const key = slug(id);
  const item = key ? ((await readRecord(assets, key)) as Item | { to: string } | undefined) : undefined;
  return item && typeof item === 'object' && 'card' in item ? { id: key, item } : undefined;
}
const KPC_LY = 3261.5637771;
// Values for /v1/compare, named and scaled like those of the bundled bodies.
export function objectMetrics({ id, item }: Found, o: Options) {
  const v: Record<string, number> = {};
  for (const [table, line] of Object.entries(item.tables))
    for (const [key, value] of Object.entries(row(table as Table, line))) {
      const x = numeric(value);
      if (x !== null) v[table + '.' + key] = x;
    }
  const source = item.card[4][0];
  const earth = byId.get('earth')!;
  const round = (x: number) => Number(x.toPrecision(11));
  const out: Record<string, object> = {};
  const far = (ly: number | undefined, note: string) => {
    if (ly && ly > 0) out.distance_from_earth = distance([ly * LY], source, note, o.imperial);
  };
  const versus = (x: number, base: number) => ({ relative_to_earth: round(x / base) });
  const diameter = v['smallbodies.diameter'],
    gm = v['smallbodies.GM'],
    rotation = v['smallbodies.rot_per'],
    period = v['smallbodies.per_y'];
  if (diameter)
    out.diameter = {
      value: round(o.imperial ? diameter / 1.609344 : diameter),
      unit: o.imperial ? 'mi' : 'km',
      source,
      ...versus(diameter, 2 * earth.radius![0]),
    };
  if (gm) {
    const kg = (gm * 1e9) / 6.6743e-11;
    out.mass = {
      value: round(o.imperial ? kg * 2.20462262185 : kg),
      unit: o.imperial ? 'lb' : 'kg',
      source,
      ...versus(kg, earth.mass![0]),
      basis: 'Derived from the measured GM with G = 6.6743×10^-11 m³/(kg s²).',
    };
  }
  if (rotation) out.day = { value: rotation, unit: 'h', source, ...versus(rotation, earth.day![0]), basis: 'rotation period' };
  if (period)
    out.year = { value: round(period * 365.25), unit: 'd', source, ...versus(period * 365.25, earth.year![0]), basis: 'orbital period' };
  const spin = v['psrcat.SPIN_PERIOD'];
  if (spin) out.day = { value: round(spin / 3600), unit: 'h', source, ...versus(spin / 3600, earth.day![0]), basis: 'spin period' };
  if (v['psrcat.DIST_A']) far(v['psrcat.DIST_A'] * KPC_LY, 'Catalog distance independent of the dispersion measure.');
  else if (v['psrcat.DIST_DM']) far(v['psrcat.DIST_DM'] * KPC_LY, 'Estimated from the dispersion measure with a model of the galaxy.');
  const solar = v['blackholes.mass'] ?? v['gwtc.final_mass_source'];
  if (solar)
    out.mass = {
      value: solar,
      unit: 'solar masses',
      source,
      ...(v['blackholes.mass'] ? {} : { basis: 'Remnant mass in the source frame.' }),
    };
  far(v['blackholes.distance'], 'Catalog distance.');
  if (v['gwtc.luminosity_distance']) far(v['gwtc.luminosity_distance'] * 1000 * KPC_LY, 'Luminosity distance of the merger.');
  const magnitude = v['ngc.V-Mag'] ?? v['ngc.B-Mag'];
  if (magnitude !== undefined)
    out.apparent_magnitude = { value: magnitude, unit: 'mag', source, basis: v['ngc.V-Mag'] !== undefined ? 'V band' : 'B band' };
  if (v['ngc.Pax']) far(KPC_LY / v['ngc.Pax'], 'From the parallax listed in OpenNGC.');
  return { ...card(id, item.card), ...out };
}
export const promptNote =
  'Paste the prompt into a text-to-image generator. The result is an artist’s impression, not an observation.';
export function objectPrompt({ id, item }: { id: string; item: Item }, style: PromptStyle = 'photo') {
  const [name, kind, type] = item.card;
  const { description, ...prompt } = objectText({ name, kind, type, tables: item.tables });
  return { ...card(id, item.card), ...withStyle(prompt, style), note: promptNote };
}
export async function listObjects(assets: Assets | undefined, kind: ObjectKind, p: URLSearchParams) {
  const limit = integer(p.get('limit') ?? '20', 'limit', 1, listSize);
  const offset = integer(p.get('cursor') ?? '0', 'cursor', 0, 10_000_000);
  const type = p.get('type') ?? undefined;
  const unknownType = () => invalid('type', 'Use a slug from GET /v1/' + pathOf(kind) + '/types.');
  if (type !== undefined && !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(type)) unknownType();
  type Page = { total: number; items: [string, string, string, string | null][] };
  const first = Math.floor(offset / listSize);
  const pages = await Promise.all(
    [first, ...((offset % listSize) + limit > listSize ? [first + 1] : [])].map((n) =>
      readAsset<Page>(assets, listPath(kind, n, type)),
    ),
  );
  if (type !== undefined && !offset && !pages[0]) unknownType();
  const total = pages[0]?.total ?? (offset ? undefined : 0);
  if (total === undefined || offset > total) invalid('cursor', 'Use a cursor from a previous response.');
  const start = offset % listSize;
  const items = pages.flatMap((page) => page?.items ?? []).slice(start, start + limit);
  return {
    items: items.map(([id, name, type, parent]) => ({ id, name, name_locale: 'en', kind, type, parent })),
    total,
    next_cursor: offset + limit < total ? String(offset + limit) : null,
  };
}
export async function objectTypes(assets: Assets | undefined, kind: ObjectKind) {
  type Index = { types: { type: string; slug: string; count: number }[] };
  const index = await readAsset<Index>(assets, typesPath(kind));
  if (!index) throw new ApiError(503, 'ASSET_UNAVAILABLE', 'The type index is temporarily unavailable.');
  return { types: index.types, total: index.types.length };
}
// Asset matches grouped by rank. Single characters match too many names to be useful.
export async function searchObjects(assets: Assets | undefined, q: string, limit: number) {
  const groups: ReturnType<typeof card>[][] = [[], [], [], []];
  if (!assets || q.length < 2) return groups;
  type Index = { entries: [string[], string, ...Card][] };
  for (const [keys, id, ...item] of (await readAsset<Index>(assets, searchPath(q)))?.entries ?? []) {
    const r = rank(q, keys);
    if (r < 4 && groups[r].length < limit) groups[r].push(card(id, item));
  }
  return groups;
}
