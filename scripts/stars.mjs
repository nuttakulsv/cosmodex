import { rows } from './tables.mjs';
// TAP CSV uses one record per line, with doubled quotes inside quoted cells.
export function parseCSV(text) {
  const [first, ...lines] = text.trimEnd().split(/\r?\n/);
  const columns = first.split(',');
  return lines.map((line) => {
    const cells = [...(',' + line).matchAll(/,(?:"((?:[^"]|"")*)"|([^,]*))/g)].map(
      (m) => m[1]?.replaceAll('""', '"') ?? m[2],
    );
    if (cells.length !== columns.length) throw Error('Unexpected TAP column count');
    return Object.fromEntries(columns.map((key, i) => [key, cells[i]]));
  });
}
function author(link) {
  const symbols = { amp: '&', plusmn: '±', Scaron: 'Š', scaron: 'š', ccedil: 'ç', ntilde: 'ñ', atilde: 'ã' };
  const accents = { acute: '\u0301', grave: '\u0300', uml: '\u0308' };
  return link
    .replace(/<[^>]*>/g, '')
    .trim()
    .replace(/&([a-zA-Z0-9#]+);/g, (match, key) => {
      if (key.startsWith('#')) return String.fromCodePoint(parseInt(key.slice(1).replace('x', '0x')));
      if (symbols[key]) return symbols[key];
      if (accents[key.slice(1)]) return (key[0] + accents[key.slice(1)]).normalize('NFC');
      return match;
    });
}
export const coords = (ra, dec) => [ra, dec].map((v) => Number((+v).toFixed(4)));
export function stars({ raw, add, slug, ly, au, refs }) {
  const pc = ((au / ly) * 648000) / Math.PI;
  const byRef = new Map();
  function reference(pair) {
    if (!pair) return null;
    const [title, path] = pair;
    const url = new URL(path, 'https://exoplanetarchive.ipac.caltech.edu').href;
    const key = title + ' ' + url;
    if (!byRef.has(key)) byRef.set(key, refs.push({ title, url }) - 1);
    return byRef.get(key);
  }
  function measure(row, key, scale = 1) {
    if (!row[key]) return;
    const number = (suffix) => (row[key + suffix] ? Number(row[key + suffix]) * scale : null);
    return [
      number(''),
      number('err1'),
      number('err2'),
      Number(row[key + 'lim']) || 0,
      reference(raw.references[row.pl_name][key]),
    ];
  }
  // J2000 right ascension and declination in degrees, for travel routes and sky positions.
  const sky = new Map();
  for (const r of rows('pscomppars')) if (r.ra && r.dec) sky.set(r.sy_name, coords(r.ra, r.dec));
  const systems = new Map();
  const hosts = new Map();
  const identifiers = new Map();
  for (const row of parseCSV(raw.archive)) {
    const { hostname, sy_name, pl_name } = row;
    const distance = measure(row, 'sy_dist', pc);
    const alpha = sy_name === 'alf Cen';
    const name = alpha ? 'Alpha Centauri' : sy_name;
    if (!systems.has(sy_name)) {
      systems.set(
        sy_name,
        add('system', name, 'milky-way', ['archive', 'references'], {
          id: slug(name),
          distance,
          coords: sky.get(sy_name),
          aliases: alpha ? ['alf Cen', 'Proxima Centauri'] : [],
        }),
      );
    }
    const system = systems.get(sy_name);
    system.distance ??= distance;
    if (!hosts.has(hostname)) {
      const aliases = [row.hip_name, row.hd_name, row.tic_id].filter(Boolean);
      const star = add('star', alpha ? 'Proxima Centauri' : hostname, system.id, ['archive', 'references'], {
        id: (alpha ? 'proxima-centauri' : slug(hostname)) + '-star',
        aliases: alpha ? [...aliases, hostname] : aliases,
        type: row.st_spectype || 'catalog host',
        distance,
      });
      hosts.set(hostname, star);
      for (const alias of [hostname, ...aliases]) identifiers.set(alias, star);
    }
    const star = hosts.get(hostname);
    star.distance ??= distance;
    star.radius ??= measure(row, 'st_rad', 695700);
    star.mass ??= measure(row, 'st_mass', 1.9884e30);
    star.day ??= measure(row, 'st_rotp', 24);
    star.temp ??= measure(row, 'st_teff');
    star.tempKind = 'effective';
    const planet = alpha ? pl_name.replace('Proxima Cen', 'Proxima Centauri') : pl_name;
    const paper = author(row.disc_refname);
    add('planet', planet, star.id, ['archive', 'references'], {
      type: 'exoplanet',
      distance,
      aliases: alpha ? [pl_name] : pl_name === 'TOI-836.01' ? ['TOI-836 c'] : [],
      circumbinary: row.cb_flag === '1' || undefined,
      mass: measure(row, 'pl_bmasse', 5.97217e24),
      massKind: row.pl_bmassprov,
      radius: measure(row, 'pl_rade', 6371.0084),
      temp: measure(row, 'pl_eqt'),
      tempKind: 'equilibrium',
      year: measure(row, 'pl_orbper'),
      discovery: [+row.disc_year, null, row.discoverymethod, paper],
    });
  }
  // Stellar Hosts also gives solutions for components without a confirmed planet.
  // Keep the WGSN records of Alpha Centauri A and B below.
  for (const { hostname, sy_name } of rows('stellarhosts')) {
    if (hosts.has(hostname) || hostname === 'alf Cen A' || hostname === 'alf Cen B') continue;
    const parent = systems.get(sy_name);
    if (!parent) throw Error('Unknown stellar system ' + sy_name);
    const companion = add('star', hostname, parent.id, ['stellarhosts'], { id: slug(hostname) + '-star' });
    hosts.set(hostname, companion);
    identifiers.set(hostname, companion);
  }
  // Use fixed-width columns. A single HIP identifier must not attach both binary components.
  for (const line of raw.wgsn.split('\n')) {
    if (!line.trim() || /^[#$]/.test(line)) continue;
    const ascii = line.slice(0, 18).trim(),
      name = line.slice(18, 36).trim(),
      designation = line.slice(36, 49).trim();
    const hip = line.slice(90, 96).trim(),
      hd = line.slice(96, 104).trim(),
      [ra, dec] = line.slice(104).trim().split(/\s+/);
    const aliases = [
      ascii,
      designation,
      hip !== '_' ? 'HIP ' + hip : null,
      hd !== '_' && hd !== '999999' ? 'HD ' + hd : null,
    ].filter(Boolean);
    const match = [designation, 'HIP ' + hip, 'HD ' + hd].map((id) => identifiers.get(id)).find(Boolean);
    if (match) {
      match.sources.push('wgsn');
      match.aliases.push(name, ...aliases);
      match.official = name;
      continue;
    }
    const alpha = ['Rigil Kentaurus', 'Toliman'].includes(name);
    const sources = ['wgsn'];
    let distance;
    if (alpha) {
      aliases.push('Alpha Centauri ' + (name === 'Toliman' ? 'B' : 'A'));
      distance = [raw.ssun['Alpha Centauri A/B']];
      sources.push('ssun');
    } else if (name === 'Sirius') {
      distance = [raw.near.Sirius[0]];
      sources.push('near');
      aliases.push('Sirius A');
    } else {
      const d = raw.starlabels[name]?.[2];
      if (d?.length === 1 && +d[0].v > 0) {
        const { v: amount, hi: upperBound, lo: lowerBound, unit } = d[0];
        if (!['Q12129', 'Q531'].includes(unit)) throw Error('Unknown distance unit');
        const scale = unit === 'Q12129' ? pc : 1;
        distance = [
          amount * scale,
          upperBound ? (upperBound - amount) * scale : null,
          lowerBound ? (lowerBound - amount) * scale : null,
        ];
        sources.push('starlabels');
      }
    }
    const system = alpha
      ? systems.get('alf Cen')
      : add('system', name, 'milky-way', [...sources], {
          id: slug(ascii),
          aliases: [...aliases],
          distance,
          coords: coords(ra, dec),
        });
    add('star', name, system.id, sources, { id: slug(ascii) + '-star', aliases, distance, official: name });
  }
  add('star', 'Sirius B', 'sirius', ['near'], { id: 'sirius-b-star', distance: [8.6] });
  const distance = [raw.near['Wolf 359'][0]];
  const lalande = systems.get('GJ 411');
  lalande.aliases.push('Lalande 21185');
  hosts.get('GJ 411').aliases.push('Lalande 21185');
  add('system', 'Wolf 359', 'milky-way', ['near'], { distance });
  add('star', 'Wolf 359', 'wolf-359', ['near'], {
    id: 'wolf-359-star',
    distance,
    type: 'red dwarf',
    mass: [raw.near['Wolf 359'][2] * 1.9884e30],
    massKind: 'approximate',
  });
}
