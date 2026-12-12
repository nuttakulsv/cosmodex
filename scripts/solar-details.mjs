import { factSheets } from './fact-sheets.mjs';
import { raw, sources } from './sources.mjs';

import { satelliteKey as normalize } from './solar.mjs';
const index = (rows) => new Map(rows.slice(1).map((row) => [row[2], row]));
const physical = index(raw.satellite);
const discovery = new Map();
for (const r of raw.discovery.slice(1))
  for (const n of [r[1], ...r[2].split(' = ')]) if (n) discovery.set(normalize(n), r);
const satellites = new Map();
for (const [page, table] of Object.entries(raw.moonsheets)) {
  let spin = false;
  for (const row of table) {
    if (!row[0] && /Rotation/.test(row.join(' '))) spin = true;
    if (!row[0] || row.length < 4) continue;
    for (const n of [row[0].split(' (')[0], ...(row[0].match(/S[/]\d{4} [JSUN]\d+/g) ?? [])]) {
      const key = normalize(n);
      if (!satellites.has(key)) satellites.set(key, { page });
      satellites.get(key)[spin ? 'orbit' : 'bulk'] = row;
    }
  }
}
const pages = {
  sheets: Object.keys(raw.sheets),
  moonsheets: Object.keys(raw.moonsheets),
  rings: Object.keys(raw.rings),
  sbdb: Object.keys(raw.sbdb),
};
const sourceIndex = new Map(sources.map((s) => [s.id, s]));
export const fieldKey = (s) =>
  s
    .toLowerCase()
    .normalize('NFKD')
    .replaceAll('μ', 'micro')
    .replaceAll('%', 'percent')
    .replaceAll('ω', 'argument_of_periapsis')
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_|_$/g, '');
const atom = '[+-]?(?:\\d+\\.?\\d*|\\.\\d+)(?:e[+-]?\\d+)?';
const numeric = new RegExp('^' + atom + '$', 'i');
const range = new RegExp('^(' + atom + ')\\s*-\\s*(' + atom + ')$', 'i');
function measure(input, unit, options) {
  let value = input ?? null,
    limit = null,
    error = options.error;
  if (typeof input === 'string') {
    const text = input.trim();
    if (!text || /^(?:unknown\*?|n\/?a|[-–—]+|\?)$/i.test(text)) value = null;
    else if (unit !== null) {
      const cleaned = text
        .replace(/(?<=\d),(?=\d{3}\b)/g, '')
        .replace(/\*+$/, '')
        .trim()
        .replace(/\s*\[[^\]]+\]/g, '');
      limit = cleaned.startsWith('<') ? 'upper' : cleaned.startsWith('>') ? 'lower' : null;
      const [n, sigma] = cleaned.replace(/^[<>~ ]+/, '').split(/\s*(?:±|\+\/-)\s*/);
      if (sigma && numeric.test(sigma)) error = Number(sigma);
      const interval = n.match(range);
      if (unit === 'calendar year' && /^\d{4}, \d{4}$/.test(n)) value = n.split(', ').map(Number);
      else if (numeric.test(n)) value = Number(n);
      else if (interval) value = interval.slice(1).map(Number);
      else if (n.includes(' x ') && n.split(' x ').every((v) => numeric.test(v))) value = n.split(' x ').map(Number);
    }
  }
  const uncertainty = options.uncertainty ?? { plus: error ?? null, minus: error == null ? null : -error };
  return {
    value,
    uncertainty,
    limit,
    ...(value === null ? { reason: 'No value reported in this source.' } : {}),
    ...(typeof input === 'string' && input.startsWith('~') ? { approximate: true } : {}),
  };
}
function jpl(b, put) {
  const planet = raw.physical.find((r) => r[0] === b.name);
  if (planet)
    planet.forEach((cell, i) => {
      if (i === 0) return;
      const unit = [
        '',
        'km',
        'km',
        b.type === 'dwarf planet' ? '10^18 kg' : '10^24 kg',
        'g/cm³',
        'd',
        'yr',
        'mag',
        '1',
        'm/s²',
        'km/s',
      ][i];
      put(
        'physical',
        i === 6 ? 'orbit' : i === 7 ? 'observing_photometry' : 'physical',
        raw.physical[0][i],
        unit,
        cell,
        { code: cell.match(/\[ (.+?) \]/)?.[1] },
      );
    });
  const small = raw.sbdb[b.id];
  if (small) {
    put('sbdb', 'orbit', 'epoch', 'JD TDB', small.epoch, { page: b.id, code: small.orbit_id });
    for (const item of [...small.elements, ...small.physical]) {
      const orbit = small.elements.includes(item);
      const unit =
        item.units ?? (['H', 'BV', 'UB'].includes(item.name) ? 'mag' : item.name.startsWith('spec') ? null : '1');
      put('sbdb', orbit ? 'orbit' : 'physical', item.name, unit, item.value, {
        page: b.id,
        code: item.ref ?? small.orbit_id,
        name: item.title,
        description: item.desc ?? item.title,
        error: item.sigma && numeric.test(item.sigma) ? +item.sigma : undefined,
        sigma: item.sigma,
      });
    }
  }
  if (b.kind !== 'moon') return;
  const phys = physical.get(b.code);
  if (phys)
    for (const i of [3, 4, 5]) {
      const [v, sig, code] = phys[i].split(' ');
      put(
        'satellite',
        'physical',
        raw.satellite[0][i],
        ['km³/s²', 'km', 'g/cm³'][i - 3],
        i === 3 && +v === 0 ? null : v,
        { reported: phys[i], error: numeric.test(sig) && +v !== 0 ? +sig : undefined, code: code ?? sig },
      );
    }
  for (const r of raw.orbits
    .slice(1)
    .filter((r) => r[3] === b.code)
    .sort((a, c) => Number(c[4] === b.ephemeris) - Number(a[4] === b.ephemeris))) {
    const units = [
      null,
      null,
      null,
      null,
      null,
      null,
      'TDB',
      'km',
      '1',
      'deg',
      'deg',
      'deg',
      'deg',
      'd',
      'yr',
      'yr',
      'deg',
      'deg',
      'deg',
      null,
    ];
    r.forEach((cell, i) =>
      put('orbits', 'orbit', raw.orbits[0][i], units[i], cell, {
        code: r[19],
        ephemeris: r[4],
        name: {
          8: 'Eccentricity',
          9: 'Argument of periapsis',
          10: 'Mean anomaly',
          11: 'Inclination',
          12: 'Longitude of ascending node',
          13: 'Mean orbital period',
          7: 'Semi-major axis',
        }[i],
      }),
    );
  }
  const names = [b.name, ...(b.aliases ?? [])].map((n) => normalize(n));
  const d = names.map((n) => discovery.get(n)).find(Boolean);
  if (d)
    d.forEach((v, i) =>
      put('discovery', 'discovery', raw.discovery[0][i], i === 3 ? 'calendar year' : null, v, { code: d[5] }),
    );
  const m = names.map((n) => satellites.get(n)).find(Boolean);
  if (m) {
    const bulk = ['Mass', 'Radius', 'Mean density', 'Visual geometric albedo'];
    const orbit = [
      'Semi-major axis',
      'Semi-major axis in parent radii',
      'Orbital period',
      'Rotation period',
      'Inclination',
      'Eccentricity',
    ];
    for (const [k, labels, units] of [
      ['bulk', bulk, ['10^20 kg', 'km', 'kg/m³', '1']],
      ['orbit', orbit, ['10^3 km', 'parent radii', 'd', 'd', 'deg', '1']],
    ]) {
      if (m[k])
        labels.forEach((label, i) => {
          const reported = m[k][i + 1];
          const spin = label === 'Rotation period';
          const synchronous = spin && reported === 'S';
          const chaotic = spin && reported === 'C';
          const value = synchronous ? m[k][3] : chaotic ? null : reported;
          const motion = synchronous
            ? 'synchronous'
            : chaotic
              ? 'chaotic'
              : value?.endsWith('R')
                ? 'retrograde'
                : undefined;
          put('moonsheets', k === 'bulk' || spin ? 'physical' : 'orbit', label, units[i], value?.replace(/R$/, ''), {
            page: m.page,
            reported,
            row: m[k][0],
            motion,
          });
        });
    }
  }
}
function wikidata(b, put) {
  const source = b.kind === 'moon' ? 'moonclaims' : 'planetclaims';
  for (const x of raw[source][b.qid] ?? []) {
    const section = /magnitude|color index|angular diameter/.test(x.name)
      ? 'observing_photometry'
      : /temperature/.test(x.name)
        ? 'temperature_irradiation'
        : /magnetic/.test(x.name)
          ? 'magnetic_field'
          : /orbital|apsis|axis|ascending|anomaly|synodic/.test(x.name)
            ? 'orbit'
            : /ascension|declination|distance/.test(x.name)
              ? 'position'
              : 'physical';
    const unit = /magnitude|color index/.test(x.name) ? 'mag' : x.unit;
    const offset = (v) => (v == null ? null : +(Number(v) - Number(x.value)).toPrecision(9));
    put(source, section, x.property, unit, x.value, {
      name: x.name,
      uncertainty: { plus: offset(x.upper), minus: offset(x.lower) },
      rank: x.rank,
      qualifiers: x.qualifiers,
      reference: {
        title: 'Wikidata ' + x.property,
        url: 'https://www.wikidata.org/wiki/' + b.qid + '#' + x.statement,
        citations: x.references,
      },
    });
  }
}
const nameRows = new Map(
  raw.wgsn
    .split('\n')
    .filter((line) => line.trim() && !/^[#$]/.test(line))
    .map((line) => [line.slice(18, 36).trim(), line]),
);
function stellar(b, put) {
  const line = nameRows.get(b.official);
  if (line) {
    const columns = [
      ['ASCII name', 0],
      ['IAU name', 18],
      ['Designation', 36],
      ['Bayer or Flamsteed ID', 49],
      ['Local designation', 55],
      ['Constellation', 61],
      ['Component', 65],
      ['WDS identifier', 70],
      ['Magnitude', 81, 'mag'],
      ['Band', 87],
      ['HIP', 90],
      ['HD', 96],
      ['Right ascension J2000', 104, 'deg'],
      ['Declination J2000', 114, 'deg'],
      ['Approval date', 125],
    ];
    for (const [i, [name, start, unit]] of columns.entries()) {
      const input = line.slice(start, columns[i + 1]?.[1] ?? 136).trim();
      const section = i === 8 || i === 9 ? 'observing_photometry' : i === 12 || i === 13 ? 'position' : 'identity';
      put('wgsn', section, name, unit ?? null, input === '_' || input === '999999' ? null : input);
    }
  }
  if (b.sources.includes('archive')) return;
  if (b.distance)
    put(
      b.sources.includes('ssun') ? 'ssun' : b.sources.includes('near') ? 'near' : 'starlabels',
      'system',
      'Distance',
      'ly',
      b.distance[0],
      { uncertainty: { plus: b.distance[1] ?? null, minus: b.distance[2] ?? null } },
    );
  if (b.mass) put('near', 'host_star', 'Mass', 'kg', b.mass[0]);
}
// Published scales and Wikidata unit names become one canonical unit per field.
// The exact published cell stays in `reported`.
const canonical = {
  '10^24 kg': ['kg', 24],
  '10^21 kg': ['kg', 21],
  '10^20 kg': ['kg', 20],
  '10^18 kg': ['kg', 18],
  '10^15 kg': ['kg', 15],
  yottagram: ['kg', 21],
  zettagram: ['kg', 18],
  kilogram: ['kg', 0],
  '10^10 km³': ['km³', 10],
  '10^12 km³': ['km³', 12],
  'cubic kilometre': ['km³', 0],
  '10^6 km³/s²': ['km³/s²', 6],
  'km^3/s^2': ['km³/s²', 0],
  '10^-6': ['1', -6],
  '10^-3': ['1', -3],
  '10^6 km': ['km', 6],
  '10^3 km': ['km', 3],
  kilometre: ['km', 0],
  gigametre: ['km', 6],
  '10^24 J/s': ['W', 24],
  '10^6 kg/s': ['kg/s', 6],
  '10^-3 J/(kg s)': ['W/kg', -3],
  '10^6 J/(m² s)': ['W/m²', 6],
  metre: ['m', 0],
  kelvin: ['K', 0],
  'degree Celsius': ['°C', 0],
  degree: ['deg', 0],
  hour: ['h', 0],
  day: ['d', 0],
  second: ['s', 0],
  year: ['yr', 0],
  'gram per cubic centimetre': ['g/cm³', 0],
  'g/cm^3': ['g/cm³', 0],
  'kilogram per cubic metre': ['kg/m³', 0],
  'kilometre per second': ['km/s', 0],
  'kilometre per hour': ['km/h', 0],
  'metre per square second': ['m/s²', 0],
  'square kilometre': ['km²', 0],
  arcsecond: ['arcsec', 0],
  'joule per tesla': ['J/T', 0],
  'astronomical unit': ['AU', 0],
  au: ['AU', 0],
  mbar: ['bar', -3],
  'µbar': ['bar', -6],
};
// Exact decimal scaling: multiply, then keep 12 significant figures to drop binary noise.
const scale = (v, power) =>
  !power || v == null
    ? v
    : Array.isArray(v)
      ? v.map((x) => scale(x, power))
      : typeof v === 'number'
        ? Number((v * Number('1e' + power)).toPrecision(12))
        : v;
// A trailing parenthetical that only states the unit, e.g. "Mass (10^24 kg)" or "Mean Temperature (C)".
const unitOnly =
  /^(?:(?:x )?10 -?\d+.*|km|kg|m|K|C|AU|deg\.?|degrees|hrs|hours|days|bars|yr|TDB|km\/s|m\/s|cm\/yr|kg\/m 3|m\/s 2|W\/m 2|g\/cm 2|g\/cm 3|km 3 \/s 2|seconds of arc|equator, km|Earth=1|I\/MR 2|mb)$/;
export function label(text) {
  let t = String(text).replaceAll('*', ' ').replaceAll('^', ' ').replace(/\s+/g, ' ').replace(/\( /g, '(').replace(/ \)/g, ')').trim();
  const end = t.match(/\s*\(([^()]*)\)$/);
  if (end && unitOnly.test(end[1].trim())) t = t.slice(0, end.index).trim();
  t = t.replace(/^J 2$/, 'J2');
  return t[0].toUpperCase() + t.slice(1);
}
export function localFields(b, definitions) {
  const fields = [];
  const byKey = new Map();
  function put(source, section, column, unit, input, options = {}) {
    const {
      page,
      code,
      reference,
      reported,
      name: given = column,
      description: explained,
      error,
      uncertainty,
      ...extras
    } = options;
    const provider = sourceIndex.get(source);
    const url = provider.urls[page ? pages[source].indexOf(page) : 0];
    if (!url || !column || unit === undefined) throw Error('Invalid metadata ' + b.id + ' ' + source + ' ' + column);
    const name = label(given);
    const [target, power] = (unit !== null && canonical[unit]) || [unit, 0];
    const def = { key: fieldKey(source + ' ' + name.replaceAll('<', ' below ').replaceAll('>', ' above ')), source, column, section, name, unit: target, description: explained ?? name };
    // Spelling and capitalisation vary between NSSDCA sheets; the key decides.
    const same = (d) => d.section === def.section && d.unit === def.unit;
    if (definitions.has(def.key) && !same(definitions.get(def.key))) {
      // Same label, different meaning on another body: the unit tells them apart.
      def.key = fieldKey(def.key + ' ' + target);
      if (definitions.has(def.key) && !same(definitions.get(def.key)))
        throw Error('Inconsistent field ' + def.key + ' on ' + b.id);
    }
    if (!definitions.has(def.key)) definitions.set(def.key, def);
    const m = measure(input, unit, { error, uncertainty });
    const value = {
      ...m,
      value: scale(m.value, power),
      uncertainty: { plus: scale(m.uncertainty.plus, power), minus: scale(m.uncertainty.minus, power) },
      reference: reference ?? { title: provider.title, url, code },
      reported: reported ?? input,
      ...extras,
    };
    const first = byKey.get(def.key);
    if (first) {
      // A second figure for the same field on this body (another table, ephemeris or statement).
      const seen = [first, ...(first.alternatives ?? [])].some(
        (f) =>
          JSON.stringify([f.value, f.uncertainty, f.reported]) ===
          JSON.stringify([value.value, value.uncertainty, value.reported]),
      );
      if (!seen) (first.alternatives ??= []).push({ column, ...value });
      return;
    }
    const field = { ...definitions.get(def.key), column, ...value };
    byKey.set(def.key, field);
    fields.push(field);
  }
  if (b.kind === 'star' && b.id !== 'sun') {
    stellar(b, put);
    return fields;
  }
  jpl(b, put);
  factSheets(b, raw, put);
  wikidata(b, put);
  if (b.discovery && !b.sources.includes('discovery')) {
    const [year, by, method] = b.discovery;
    const s = b.discoverySource ?? b.sources[0];
    put(s, 'discovery', 'Discovery year', 'calendar year', year);
    if (by) put(s, 'discovery', 'Discoverer', null, by);
    if (method) put(s, 'discovery', 'Method', null, method);
  }
  if (b.air?.weather) put(b.air.page, 'weather', 'Weather summary', null, b.air.weather);
  if (b.id === 'sun') put('ssun', 'orbit', 'Galactic orbit period', 'yr', raw.ssun.galactic_year);
  if (b.id === 'titan') {
    put('titan', 'temperature_irradiation', 'Mean temperature', 'K', b.temp[0]);
    for (const [gas, v] of Object.entries(b.air.gases)) put('titan', 'composition', gas, '%', v);
  }
  return fields;
}
