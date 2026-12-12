import dictionary from '../data/fields.json' with { type: 'json' };
import dataset from '../data/dataset.json' with { type: 'json' };
import { summary } from './catalog.ts';
import { cells, shardPath } from './shards.ts';
import { paginate } from './pagination.ts';
import { ApiError, invalid } from './validation.ts';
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
type Entry = { composite?: string; planet?: string; solutions?: string[]; spectra?: string[]; local?: Field[] };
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
async function readEntry(assets: Assets | undefined, b: Body) {
  try {
    const res = await assets?.fetch(new Request('https://assets.local' + shardPath(b.id)));
    if (res?.ok && res.body) {
      const stream = res.body.pipeThrough(new DecompressionStream('gzip'));
      const data = await new Response(stream).json<{ version: string; bucket: Record<string, Entry> }>();
      const item = data.bucket[b.id];
      if (data.version === dataset.version && item) return item;
    }
  } catch {
    /* Missing, inaccessible and stale records share a retryable response. */
  }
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
function row(table: Table, line: string) {
  const header = dictionary.headers[table],
    values = cells(line, header.length);
  const data: Record<string, string> = {};
  header.forEach((name, i) => (data[name] = values[i]));
  return data;
}
function numeric(value: string | undefined) {
  return value && Number.isFinite(+value) ? +value : null;
}
function expand(table: Table, data: Record<string, string>, starOnly = false) {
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
    title: citation(r.authors).title,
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
