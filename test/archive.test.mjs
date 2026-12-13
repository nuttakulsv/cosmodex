import { expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { get } from './helpers.ts';
import { lines, rows } from '../scripts/tables.mjs';
import { cells, shardPath } from '../src/lib/shards.ts';
import { byId, catalog } from '../src/lib/catalog.ts';
import dataset from '../src/data/dataset.json' with { type: 'json' };

const excluded = {
  // No exclusions. Even display strings, solution identifiers and format
  // hints outside TAP_SCHEMA.columns must round-trip.
};
it.each([
  ['pscomppars', 704, 134],
  ['ps', 356, 125],
  ['stellarhosts', 137, 56],
  ['spectra', 13, 13],
])('maps the complete %s header once', async (source, n, groups) => {
  const header = lines(source).next().value.split(',');
  expect(header).toHaveLength(n);
  const data = await get('fields?source=' + source);
  const mapped = data.fields.flatMap((f) => Object.values(f.columns));
  const exclusions = source === 'pscomppars' ? Object.keys(excluded) : [];
  for (const name of exclusions) expect(excluded[name].trim().length).toBeGreaterThan(8);
  expect([...mapped, ...exclusions].sort()).toEqual(header.sort());
  expect(data.total).toBe(groups);
  for (const f of data.fields) {
    expect(f.name && f.section && f.description).toBeTruthy();
    expect(f.source).toBe(source);
    expect(f.column).toBe(f.columns.value);
    if (f.numeric) expect(f.unit).toBeTruthy();
    else expect(f.unit).toBeNull();
  }
});
const samples = [
  ['Kepler-452 b', 'kepler-452-b'],
  ['TRAPPIST-1 e', 'trappist-1-e'],
  ['Proxima Cen b', 'proxima-centauri-b'],
  ['TOI-1238 b', 'toi-1238-b'],
  ['GJ 508.2 b', 'gj-508-2-b'],
  ['HD 189733 b', 'hd-189733-b'],
];
let sampleRows;
function examples() {
  if (!sampleRows) {
    sampleRows = new Map();
    const wanted = new Set(samples.map(([name]) => name));
    const reader = lines('pscomppars');
    const columns = reader.next().value.split(',');
    for (const line of reader) {
      const name = line.split(',', 4)[3].slice(1, -1);
      if (!wanted.has(name)) continue;
      // Split at CSV boundaries, allowing quotation marks inside HTML attributes.
      const raw = Array.from((',' + line).matchAll(/,(?:"(.*?)"(?=,|$)|([^,]*))/g), (m) => m[1] ?? m[2]);
      expect(raw.length).toBe(columns.length);
      sampleRows.set(name, Object.fromEntries(columns.map((column, i) => [column, raw[i] || null])));
    }
  }
  return sampleRows;
}
it.each(samples)('matches every retained cell, signed error, flag and paper for %s', async (name, id) => {
  const r = examples().get(name);
  expect(r).toBeDefined();
  const { fields } = await get('fields?source=pscomppars');
  const details = await get('planets/' + id + '/details');
  expect(details.field_count).toBe(134);
  const all = {};
  for (const d of fields) {
    const field = details.sections[d.section][d.key];
    Object.assign(all, field.archive);
    const number = (col) => (r[col] == null ? null : Number(r[col]));
    if (d.numeric) expect(field.value, d.key).toBe(number(d.column));
    else if (!d.key.endsWith('_refname')) expect(field.value).toBe(r[d.column]);
    if (field.value === null) expect(field.reason).toBeTruthy();
    expect(field.uncertainty).toEqual({ plus: number(d.column + 'err1'), minus: number(d.column + 'err2') });
    const flag = number(d.column + 'lim');
    expect(field.limit_flag).toBe(flag);
    expect(field.limit).toBe(flag === 1 ? 'upper' : flag === -1 ? 'lower' : null);
    const link = r[d.column + '_reflink'];
    if (link) {
      expect(field.reference.title).toBeTruthy();
      expect(field.reference.title).not.toMatch(/<a\b/i);
      const url = link.match(/href=["']?(https?:[^"'> ]+)/i)?.[1];
      if (url) expect(field.reference.url).toBe(new URL(url).href);
    }
  }
  expect(all).toEqual(r);
});
it('keeps each planet, star and spectrum under the right key, preserving row order and counts', () => {
  const names = new Map();
  for (const b of catalog.rows)
    if (b.type === 'exoplanet') for (const n of [b.name, ...(b.aliases ?? [])]) names.set(n, b.id);
  const ids = new Set(),
    records = new Map();
  let extra = 0;
  for (const file of readdirSync('assets/records')) {
    const { bucket, version } = JSON.parse(gunzipSync(readFileSync('assets/records/' + file)));
    if (version !== dataset.version) throw Error('Wrong version ' + file);
    for (const [id, data] of Object.entries(bucket)) {
      if (shardPath(id) !== '/records/' + file || ids.has(id)) throw Error('Bad shard ' + id);
      ids.add(id);
      const b = byId.get(id);
      // Asset-only objects and alias redirects have no bundled body.
      if (!b) {
        if (!data.card && !data.to) throw Error('Unknown record ' + id);
        extra++;
        continue;
      }
      const table = b.kind === 'planet' ? 'ps' : 'stellarhosts';
      const host =
        { 'proxima-centauri-star': 'Proxima Cen', 'rigil-kentaurus-star': 'alf Cen A', 'toliman-star': 'alf Cen B' }[
          id
        ] ?? b.name;
      if (b.type === 'exoplanet' && !data.composite) throw Error('Missing ' + id);
      for (const [key, list] of [
        [table, data.solutions],
        ['spectra', data.spectra],
        ['pscomppars', b.kind === 'planet' && data.composite ? [data.composite] : []],
      ]) {
        if (!list?.length) continue;
        const name = key === 'stellarhosts' ? host : id;
        const k = key + ' ' + name;
        if (records.has(k)) throw Error('Duplicate ' + k);
        records.set(k, {
          count: list.length,
          hash: createHash('sha256')
            .update(list.join('\n') + '\n')
            .digest('hex'),
        });
      }
    }
  }
  expect(ids.size - extra).toBe(dataset.counts.moons + dataset.counts.planets + dataset.counts.stars);
  for (const t of ['ps', 'stellarhosts', 'spectra', 'pscomppars']) {
    const it = lines(t),
      columns = it.next().value.split(','),
      counts = new Map();
    const key = columns.indexOf(t === 'stellarhosts' ? 'hostname' : 'pl_name');
    let total = 0;
    for (const line of it) {
      const parsed = cells(line, columns.length);
      const name = t === 'stellarhosts' ? parsed[key] : names.get(parsed[key]);
      const k = t + ' ' + name;
      if (!counts.has(k)) counts.set(k, { count: 0, defaults: 0, hash: createHash('sha256') });
      const c = counts.get(k);
      c.hash.update(line + '\n');
      c.count++;
      total++;
      if (t === 'ps') c.defaults += Number(parsed[columns.indexOf('default_flag')]);
    }
    for (const [key, c] of counts) {
      const found = records.get(key);
      if (c.count !== found?.count || c.hash.digest('hex') !== found.hash || (t === 'ps' && c.defaults !== 1))
        throw Error('Row mismatch ' + key);
      records.delete(key);
    }
    expect(total).toBe(dataset.archive_rows[t]);
  }
  expect(records.size).toBe(0);
}, 90000);

it('reads HTML quoting, empty fields, embedded commas and doubled quotes', () => {
  expect(cells('"a,b","<span class="x">2</span>",,"a""b",', 5)).toEqual([
    'a,b',
    '<span class="x">2</span>',
    '',
    'a"b',
    '',
  ]);
  expect(() => cells('a,b', 3)).toThrow();
  expect(() => cells('"a,b', 1)).toThrow();
});

it('preserves individual references and the default flag across multiple pages', async () => {
  const expected = [];
  for (const r of rows('ps')) if (r.pl_name === 'TRAPPIST-1 e') expected.push(r);
  const seen = [];
  let cursor = '0';
  do {
    const page = await get('planets/trappist-1-e/solutions?limit=2&cursor=' + cursor);
    expect(page.total).toBe(expected.length);
    expect(page.solutions.length).toBeLessThanOrEqual(2);
    seen.push(...page.solutions);
    cursor = page.next_cursor;
  } while (cursor);
  expect(seen.filter((s) => s.default)).toHaveLength(1);
  expect(seen).toHaveLength(expected.length);
  seen.forEach((s, i) => {
    expect(s.sections.identity.pl_refname.archive.pl_refname).toBe(expected[i].pl_refname);
    expect(s.default).toBe(expected[i].default_flag === '1');
    expect(s.reference.title).toBeTruthy();
    expect(s.sections.orbit.pl_orbper.value).toBe(expected[i].pl_orbper ? +expected[i].pl_orbper : null);
  });
}, 30000);

it('preserves each JPL satellite table row, both ephemerides for Puck and NASA satellite rows', () => {
  const raw = (name) => JSON.parse(readFileSync('data/raw/' + name + '.json', 'utf8'));
  const saved = { orbits: [], discovery: [], satellite: [], moonsheets: [] };
  for (const file of readdirSync('assets/records')) {
    const { bucket } = JSON.parse(gunzipSync(readFileSync('assets/records/' + file)));
    for (const [id, data] of Object.entries(bucket)) {
      const b = byId.get(id);
      if (b?.kind !== 'moon') continue;
      for (const source of Object.keys(saved)) {
        const cells = data.local.filter((f) => f.source === source);
        const width = { orbits: 20, discovery: 6, satellite: 3 }[source];
        if (source === 'moonsheets') {
          for (const f of cells) if (['Mass', 'Semi-major axis'].includes(f.column)) saved.moonsheets.push(f.row);
          continue;
        }
        // A second ephemeris is kept as alternatives on the same fields.
        const variants =
          source === 'orbits'
            ? [...new Set(cells.flatMap((f) => [f.ephemeris, ...(f.alternatives ?? []).map((a) => a.ephemeris)]))]
            : [undefined];
        if (!cells.length) continue;
        expect(cells).toHaveLength(width);
        for (const e of variants) {
          const row = cells.map(
            (f) => (e === undefined ? f : ([f, ...(f.alternatives ?? [])].find((a) => a.ephemeris === e) ?? f)).reported,
          );
          if (source === 'orbits' && row[3] !== b.code) throw Error(id);
          if (source === 'satellite') row.unshift(b.code);
          saved[source].push(row);
        }
      }
    }
  }
  const ordered = (rows) => rows.map((r) => JSON.stringify(r)).sort();
  for (const source of ['orbits', 'discovery', 'satellite']) {
    const rows = raw(source)
      .slice(1)
      .map((row) => (source === 'satellite' ? row.slice(2) : row));
    expect(ordered(saved[source])).toEqual(ordered(rows));
  }
  const names = Object.values(raw('moonsheets'))
    .flat()
    .filter((r) => r[0] && r.length >= 4)
    .map((r) => r[0]);
  expect(saved.moonsheets.sort()).toEqual(names.sort());
}, 30000);
