import { gunzipSync } from 'node:zlib';
import { readFileSync } from 'node:fs';
import { catalogFields } from './catalog-fields.mjs';
import { coords } from './stars.mjs';
// IAU 2015 parsec in km, written to the precision of a double.
const PARSEC_KM = 30856775814913.67;

// Catalogs added in 1.2.0. Bright stars join the bundled tree. Small bodies,
// deep-sky objects, pulsars and black holes are served from static assets.
const { headers } = catalogFields();
const code = (a, b) => (a < b ? -1 : a > b ? 1 : 0);
const gz = (file) => gunzipSync(readFileSync('data/raw/' + file)).toString('latin1');
const clean = (v) => (v == null || String(v).trim() === '' ? null : String(v).trim());
const fixed = (x, n = 10) => String(Number(x.toPrecision(n)));
function table(file) {
  const [head, ...lines] = gz(file).split('\n');
  const names = head.split('|');
  return lines.filter(Boolean).map((line) => {
    const cells = line.split('|');
    if (cells.length !== names.length) throw Error('Unexpected column count in ' + file);
    return Object.fromEntries(names.map((k, i) => [k, clean(cells[i])]));
  });
}
export function semicolons(file) {
  const [head, ...lines] = readFileSync('data/raw/' + file, 'utf8').trimEnd().split('\n');
  const names = head.split(';');
  return lines.map((line) => {
    // Quoted cells may contain semicolons and doubled quotes.
    const cells = [...(';' + line).matchAll(/;(?:"((?:[^"]|"")*)"|([^;]*))/g)].map(
      (m) => m[1]?.replaceAll('""', '"') ?? m[2],
    );
    if (cells.length !== names.length) throw Error('Unexpected column count in ' + file);
    return Object.fromEntries(names.map((k, i) => [k, clean(cells[i])]));
  });
}
// Cells in the column order of the field dictionary.
function cells(name, data) {
  const row = headers[name].map((k) => (data[k] == null ? null : String(data[k])));
  if (row.every((v) => v === null)) throw Error('Empty ' + name + ' row');
  return row;
}
const negate = (v) => (v == null ? null : v.startsWith('-') ? v.slice(1) : '-' + v);

const greek = {
  Alp: 'Alpha', Bet: 'Beta', Gam: 'Gamma', Del: 'Delta', Eps: 'Epsilon', Zet: 'Zeta', Eta: 'Eta', The: 'Theta',
  Iot: 'Iota', Kap: 'Kappa', Lam: 'Lambda', Mu: 'Mu', Nu: 'Nu', Xi: 'Xi', Omi: 'Omicron', Pi: 'Pi', Rho: 'Rho',
  Sig: 'Sigma', Tau: 'Tau', Ups: 'Upsilon', Phi: 'Phi', Chi: 'Chi', Psi: 'Psi', Ome: 'Omega',
};
const genitive = {
  And: 'Andromedae', Ant: 'Antliae', Aps: 'Apodis', Aql: 'Aquilae', Aqr: 'Aquarii', Ara: 'Arae', Ari: 'Arietis',
  Aur: 'Aurigae', Boo: 'Bootis', CMa: 'Canis Majoris', CMi: 'Canis Minoris', CVn: 'Canum Venaticorum',
  Cae: 'Caeli', Cam: 'Camelopardalis', Cap: 'Capricorni', Car: 'Carinae', Cas: 'Cassiopeiae', Cen: 'Centauri',
  Cep: 'Cephei', Cet: 'Ceti', Cha: 'Chamaeleontis', Cir: 'Circini', Cnc: 'Cancri', Col: 'Columbae',
  Com: 'Comae Berenices', CrA: 'Coronae Australis', CrB: 'Coronae Borealis', Crt: 'Crateris', Cru: 'Crucis',
  Crv: 'Corvi', Cyg: 'Cygni', Del: 'Delphini', Dor: 'Doradus', Dra: 'Draconis', Equ: 'Equulei', Eri: 'Eridani',
  For: 'Fornacis', Gem: 'Geminorum', Gru: 'Gruis', Her: 'Herculis', Hor: 'Horologii', Hya: 'Hydrae', Hyi: 'Hydri',
  Ind: 'Indi', LMi: 'Leonis Minoris', Lac: 'Lacertae', Leo: 'Leonis', Lep: 'Leporis', Lib: 'Librae', Lup: 'Lupi',
  Lyn: 'Lyncis', Lyr: 'Lyrae', Men: 'Mensae', Mic: 'Microscopii', Mon: 'Monocerotis', Mus: 'Muscae',
  Nor: 'Normae', Oct: 'Octantis', Oph: 'Ophiuchi', Ori: 'Orionis', Pav: 'Pavonis', Peg: 'Pegasi', Per: 'Persei',
  Phe: 'Phoenicis', Pic: 'Pictoris', PsA: 'Piscis Austrini', Psc: 'Piscium', Pup: 'Puppis', Pyx: 'Pyxidis',
  Ret: 'Reticuli', Scl: 'Sculptoris', Sco: 'Scorpii', Sct: 'Scuti', Ser: 'Serpentis', Sex: 'Sextantis',
  Sge: 'Sagittae', Sgr: 'Sagittarii', Tau: 'Tauri', Tel: 'Telescopii', TrA: 'Trianguli Australis',
  Tri: 'Trianguli', Tuc: 'Tucanae', UMa: 'Ursae Majoris', UMi: 'Ursae Minoris', Vel: 'Velorum', Vir: 'Virginis',
  Vol: 'Volantis', Vul: 'Vulpeculae',
};
const constellations = {
  And: 'Andromeda', Ant: 'Antlia', Aps: 'Apus', Aqr: 'Aquarius', Aql: 'Aquila', Ara: 'Ara', Ari: 'Aries', Aur: 'Auriga',
  Boo: 'Boötes', Cae: 'Caelum', Cam: 'Camelopardalis', Cnc: 'Cancer', CVn: 'Canes Venatici', CMa: 'Canis Major',
  CMi: 'Canis Minor', Cap: 'Capricornus', Car: 'Carina', Cas: 'Cassiopeia', Cen: 'Centaurus', Cep: 'Cepheus', Cet: 'Cetus',
  Cha: 'Chamaeleon', Cir: 'Circinus', Col: 'Columba', Com: 'Coma Berenices', CrA: 'Corona Australis', CrB: 'Corona Borealis',
  Crv: 'Corvus', Crt: 'Crater', Cru: 'Crux', Cyg: 'Cygnus', Del: 'Delphinus', Dor: 'Dorado', Dra: 'Draco', Equ: 'Equuleus',
  Eri: 'Eridanus', For: 'Fornax', Gem: 'Gemini', Gru: 'Grus', Her: 'Hercules', Hor: 'Horologium', Hya: 'Hydra', Hyi: 'Hydrus',
  Ind: 'Indus', Lac: 'Lacerta', Leo: 'Leo', LMi: 'Leo Minor', Lep: 'Lepus', Lib: 'Libra', Lup: 'Lupus', Lyn: 'Lynx', Lyr: 'Lyra',
  Men: 'Mensa', Mic: 'Microscopium', Mon: 'Monoceros', Mus: 'Musca', Nor: 'Norma', Oct: 'Octans', Oph: 'Ophiuchus', Ori: 'Orion',
  Pav: 'Pavo', Peg: 'Pegasus', Per: 'Perseus', Phe: 'Phoenix', Pic: 'Pictor', Psc: 'Pisces', PsA: 'Piscis Austrinus',
  Pup: 'Puppis', Pyx: 'Pyxis', Ret: 'Reticulum', Sge: 'Sagitta', Sgr: 'Sagittarius', Sco: 'Scorpius', Scl: 'Sculptor',
  Sct: 'Scutum', Ser: 'Serpens', Sex: 'Sextans', Tau: 'Taurus', Tel: 'Telescopium', Tri: 'Triangulum', TrA: 'Triangulum Australe',
  Tuc: 'Tucana', UMa: 'Ursa Major', UMi: 'Ursa Minor', Vel: 'Vela', Vir: 'Virgo', Vol: 'Volans', Vul: 'Vulpecula',
};
const superscript = { 1: '¹', 2: '²', 3: '³', 4: '⁴', 5: '⁵', 6: '⁶', 7: '⁷', 8: '⁸', 9: '⁹' };
// BSC names pack a Flamsteed number, a Bayer letter with an optional index and a constellation.
const packedName = (packed) => packed && /^(\d+)?\s*([A-Z][a-z]{1,2})?\s*(\d)?\s*([A-Z][A-Za-z]{2})$/.exec(packed);
function stellarNames(packed) {
  const m = packedName(packed);
  if (!m || !genitive[m[4]] || (m[2] && !greek[m[2]])) return [];
  const [, flamsteed, bayer, index, constellation] = m;
  const names = [];
  if (bayer) names.push(greek[bayer] + (index ? superscript[index] : '') + ' ' + genitive[constellation], bayer + (index ?? '') + ' ' + constellation);
  if (flamsteed) names.push(flamsteed + ' ' + genitive[constellation], flamsteed + ' ' + constellation);
  return names;
}

// "hh mm ss.s" and "[±]dd mm ss" to degrees.
function sexagesimal(ra, dec) {
  const [h, m, s] = ra.trim().split(/\s+/).map(Number);
  const [d, dm, ds] = dec.trim().replace(/^[-+]/, '').split(/\s+/).map(Number);
  return coords(15 * (h + m / 60 + s / 3600), (dec[0] === '-' ? -1 : 1) * (d + dm / 60 + ds / 3600));
}
export function brightStars({ add, nodes, slug, ly }) {
  const pc = ly && PARSEC_KM / ly;
  const hip = new Map(),
    hipnew = new Map(),
    byHd = new Map();
  for (const r of table('hipparcos.txt.gz')) {
    hip.set(r.hip_number, r);
    if (r.hd_id && !byHd.has(r.hd_id)) byHd.set(r.hd_id, r.hip_number);
  }
  for (const r of table('hipnew.txt.gz')) hipnew.set(r.hip_number, r);
  const identifiers = new Map();
  for (const n of nodes.values())
    if (n.kind === 'star') for (const a of [n.name, ...(n.aliases ?? [])]) if (!identifiers.has(a)) identifiers.set(a, n);
  const details = new Map();
  const rows = table('bsc5p.txt.gz')
    .filter((r) => r.vmag && r.hd)
    .sort((a, b) => +a.hr - +b.hr);
  let added = 0,
    merged = 0;
  // Sky positions for every bright star: right ascension, declination, V magnitude, B−V, system ID, name.
  const sky = [],
    groups = new Map();
  const plot = (r, system, name) => {
    const [ra, dec] = sexagesimal(r.ra, r.dec);
    const bv = r.bv_color === '' || r.bv_color == null ? null : Number(r.bv_color);
    sky.push([ra, dec, Number(r.vmag), bv, system, name]);
    // Constellation labels sit at the mean direction of their stars down to magnitude 5.5.
    const con = packedName(r.alt_name)?.[4];
    if (!constellations[con] || +r.vmag > 5.5) return;
    const [a, d] = [ra, dec].map((v) => (v * Math.PI) / 180);
    const g = groups.get(con) ?? [0, 0, 0];
    groups.set(con, [g[0] + Math.cos(d) * Math.cos(a), g[1] + Math.cos(d) * Math.sin(a), g[2] + Math.sin(d)]);
  };
  for (const r of rows) {
    const hipId = byHd.get(r.hd);
    const h = hip.get(hipId),
      n = hipnew.get(hipId);
    const [designation, ...names] = stellarNames(r.alt_name);
    const aliases = [r.name, 'HD ' + r.hd, ...(hipId ? ['HIP ' + hipId] : []), ...(designation ? [designation, ...names] : [])];
    const entry = {
      bsc: cells('bsc', r),
      ...(h ? { hipparcos: cells('hipparcos', h) } : {}),
      ...(n
        ? {
            hipnew: cells('hipnew', {
              ...n,
              parallax_minus: negate(n.parallax_error),
              bv_color_minus: negate(n.bv_color_error),
            }),
          }
        : {}),
    };
    const existing = ['HD ' + r.hd, 'HIP ' + hipId, r.name].map((a) => identifiers.get(a)).find(Boolean);
    if (existing) {
      existing.aliases = [...new Set([...(existing.aliases ?? []), ...aliases])].filter((a) => a !== existing.name);
      existing.sources.push('bsc');
      // Named stars without an archive type take the catalog spectral type.
      if (existing.type === 'star' && r.spect_type) existing.type = r.spect_type;
      details.set(existing.id, entry);
      plot(r, existing.parent, existing.official ?? existing.name);
      merged++;
      continue;
    }
    // Parallaxes below five times their error do not give a useful distance.
    const p = Number(n?.parallax),
      e = Number(n?.parallax_error);
    const distance =
      p > 0 && e > 0 && p >= 5 * e
        ? [1000 / p, 1000 / (p - e) - 1000 / p, 1000 / (p + e) - 1000 / p].map((d) => Number((d * pc).toPrecision(6)))
        : undefined;
    // Components of one double star share a designation. Later ones keep their HR name.
    let name = designation ?? r.name;
    if (nodes.has(slug(name)) || nodes.has(slug(name) + '-star')) name = r.name;
    const key = slug(name);
    const sources = ['bsc', ...(h ? ['hipparcos'] : []), ...(distance ? ['hipnew'] : [])];
    const system = add('system', name, 'milky-way', [...sources], { id: key, distance, coords: sexagesimal(r.ra, r.dec) });
    const star = add('star', name, system.id, sources, {
      id: key + '-star',
      aliases,
      type: r.spect_type ?? h?.spect_type ?? 'star',
      distance,
    });
    details.set(star.id, entry);
    plot(r, system.id, name);
    added++;
  }
  const labels = [...groups]
    .map(([con, [x, y, z]]) => {
      const ra = (Math.atan2(y, x) * 180) / Math.PI;
      return [constellations[con], ...coords((ra + 360) % 360, (Math.atan2(z, Math.hypot(x, y)) * 180) / Math.PI)];
    })
    .sort((a, b) => code(a[0], b[0]));
  return { details, added, merged, sky: { stars: sky, constellations: labels } };
}

const smallTypes = {
  MBA: 'main-belt asteroid',
  IMB: 'inner main-belt asteroid',
  OMB: 'outer main-belt asteroid',
  APO: 'near-Earth asteroid (Apollo group)',
  ATE: 'near-Earth asteroid (Aten group)',
  AMO: 'near-Earth asteroid (Amor group)',
  IEO: 'near-Earth asteroid (Atira group)',
  MCA: 'Mars-crossing asteroid',
  TJN: 'Jupiter trojan',
  CEN: 'centaur',
  TNO: 'trans-Neptunian object',
  AST: 'asteroid',
  PAA: 'asteroid on a parabolic orbit',
  HYA: 'asteroid on a hyperbolic orbit',
  JFc: 'Jupiter-family comet',
  JFC: 'Jupiter-family comet',
  ETc: 'Encke-type comet',
  CTc: 'Chiron-type comet',
  HTC: 'Halley-type comet',
  PAR: 'comet on a parabolic orbit',
  HYP: 'comet on a hyperbolic orbit',
  COM: 'comet',
};
const deepTypes = {
  '*': 'star',
  '**': 'double star',
  '*Ass': 'stellar association',
  OCl: 'open cluster',
  GCl: 'globular cluster',
  'Cl+N': 'star cluster with nebula',
  G: 'galaxy',
  GPair: 'galaxy pair',
  GTrpl: 'galaxy triplet',
  GGroup: 'group of galaxies',
  PN: 'planetary nebula',
  HII: 'H II region',
  DrkN: 'dark nebula',
  EmN: 'emission nebula',
  Neb: 'nebula',
  RfN: 'reflection nebula',
  SNR: 'supernova remnant',
  Nova: 'nova',
  Other: 'other object',
};
// Compare designations without spaces, punctuation or leading zeros.
const plain = (s) => s.toLowerCase().replace(/^messier/, 'm').replace(/[^a-z0-9]+/g, '').replace(/(^|[a-z])0+(?=\d)/g, '$1');
// Messier objects for the sky: right ascension, declination, magnitude, type, name, Messier number and record path.
export function messier(nodes) {
  const galaxies = new Map();
  for (const n of nodes.values())
    if (n.kind === 'galaxy') for (const a of [n.name, ...(n.aliases ?? [])]) galaxies.set(plain(a), n.id);
  const out = new Map();
  for (const r of [...semicolons('ngc.csv'), ...semicolons('ngc-addendum.csv')]) {
    // OpenNGC lists M102 as a duplicate of M101. Like the NASA Messier list, use the Spindle Galaxy, NGC 5866.
    const m = r.Name === 'NGC5866' ? 102 : r.Type === 'Dup' || r.Type === 'NonEx' ? null : Number(r.M) || null;
    if (!m || out.has(m)) continue;
    const [h, min, sec] = r.RA.split(':').map(Number);
    const [d, dm, ds] = r.Dec.replace(/^[-+]/, '').split(':').map(Number);
    const position = coords(15 * (h + min / 60 + sec / 3600), (r.Dec[0] === '-' ? -1 : 1) * (d + dm / 60 + ds / 3600));
    const magnitude = clean(r['V-Mag']) ?? clean(r['B-Mag']);
    const name = r['Common names']?.split(',')[0] || 'M' + m;
    const galaxy = galaxies.get('m' + m);
    out.set(m, [...position, magnitude === null ? null : Number(magnitude), deepTypes[r.Type], name, m, galaxy ? 'galaxies/' + galaxy : 'deep-sky/m' + m]);
  }
  if (out.size !== 110) throw Error('Expected 110 Messier objects, found ' + out.size);
  return [...out.values()].sort((a, b) => a[5] - b[5]);
}
const catalogNames = { B: 'Barnard', C: 'Caldwell', Mel: 'Melotte', H: 'Harvard', Cl: 'Cl' };
function designation(name) {
  const m = /^(NGC|IC|ESO|PGC|UGC|MWSC|HCG|Mel|B|C|H|M|Cl)\s*0*(\S+)$/.exec(name);
  if (!m) return name;
  return (catalogNames[m[1]] ?? m[1]) + ' ' + m[2];
}

// Returns objects in a fixed order: {id, name, kind, type, parent, aliases, sources, tables, link}.
export function bulkObjects({ raw, nodes, slug, ly }) {
  const objects = [];
  const push = (o) => {
    o.aliases = [...new Set(o.aliases.filter((a) => a && a !== o.name))];
    objects.push(o);
    return o;
  };

  // Small bodies. The five dwarf planets already have full records.
  const sb = JSON.parse(gz('smallbodies.json.gz'));
  const f = Object.fromEntries(sb.fields.map((k, i) => [k, i]));
  const skip = new Set(['1', '134340', '136108', '136472', '136199']);
  for (const [list, kind] of [
    [sb.asteroids, 'asteroid'],
    [sb.comets, 'comet'],
  ]) {
    for (const row of list) {
      const d = Object.fromEntries(sb.fields.map((k, i) => [k, row[i] == null ? null : String(row[i])]));
      if (skip.has(d.pdes)) continue;
      const full = d.full_name.trim().replace(/\s+/g, ' ');
      const numbered = /^\d+$/.test(d.pdes);
      const provisional = /\(([^)]+)\)$/.exec(full)?.[1];
      const name = kind === 'comet' ? full : d.name ? d.pdes + ' ' + d.name : numbered ? full : provisional ?? full;
      const sigma = d.diameter_sigma;
      push({
        id: numbered && kind === 'asteroid' ? d.pdes : slug(d.pdes),
        name,
        kind,
        type: smallTypes[row[f.class]] ?? kind,
        parent: 'sun',
        aliases: [d.name, d.pdes, provisional],
        sources: ['smallbodies'],
        tables: { smallbodies: cells('smallbodies', { ...d, diameter_plus: sigma, diameter_minus: negate(sigma) }) },
        link: ['JPL Small-Body Database', 'https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html#/?sstr=' + d.spkid],
      });
    }
  }

  // OpenNGC. Curated galaxies keep their records. Duplicate entries add aliases.
  const curated = new Set();
  for (const n of nodes.values())
    if (n.kind === 'galaxy') for (const a of [n.name, ...(n.aliases ?? [])]) curated.add(plain(a));
  const ngcRows = [...semicolons('ngc.csv'), ...semicolons('ngc-addendum.csv')];
  const deep = new Map();
  const later = [];
  for (const r of ngcRows) {
    if (r.Type === 'NonEx') continue;
    if (r.Type === 'Dup') {
      later.push(r);
      continue;
    }
    const name = designation(r.Name);
    const messier = r.M ? 'M ' + +r.M : null;
    if ([r.Name, messier, r.NGC && 'NGC' + r.NGC, r.IC && 'IC' + r.IC].some((x) => x && curated.has(plain(x)))) continue;
    const common = r['Common names']?.split(',') ?? [];
    const notes = (r['NED notes'] ?? '') + ' ' + (r['OpenNGC notes'] ?? '');
    const galaxy = /^G/.test(r.Type);
    const parent = galaxy
      ? null
      : /Small Magellanic|\bSMC\b/.test(notes)
        ? 'small-magellanic-cloud'
        : /Large Magellanic|\bLMC\b/.test(notes)
          ? 'large-magellanic-cloud'
          : /\bM ?31\b|Andromeda Galaxy/.test(notes)
            ? 'andromeda'
            : /\bM ?33\b/.test(notes)
              ? 'm33'
              : 'milky-way';
    const ids = (r.Identifiers ?? '').split(',').filter(Boolean);
    const o = push({
      id: slug(name),
      name,
      kind: 'deep_sky',
      type: deepTypes[r.Type] + (galaxy && r.Hubble ? ' (' + r.Hubble + ')' : ''),
      parent,
      aliases: [
        ...common,
        ...(messier ? [messier, 'M' + +r.M, 'Messier ' + +r.M] : []),
        r.Name,
        ...(r.NGC ? ['NGC ' + +r.NGC] : []),
        ...(r.IC ? ['IC ' + +r.IC] : []),
        ...ids.filter((x) => /^(C|LBN|LDN|Sh2|SH 2|Mel|Cr|Tr|B|vdB|PGC|UGC|Abell|Ced|RCW|Gum) ?\d/.test(x)),
      ],
      sources: [r.Name.startsWith('NGC') || r.Name.startsWith('IC') ? 'ngc' : 'ngcaddendum'],
      tables: { ngc: cells('ngc', r) },
    });
    deep.set(r.Name, o);
  }
  for (const r of later) {
    const target =
      (r.NGC && deep.get('NGC' + r.NGC.padStart(4, '0'))) || (r.IC && deep.get('IC' + r.IC.padStart(4, '0')));
    if (target) target.aliases.push(designation(r.Name), r.Name);
  }
  for (const o of deep.values()) o.aliases = [...new Set(o.aliases.filter((a) => a !== o.name))];

  // Pulsars. Hosts of known planets keep their star records.
  const refs = new Map();
  for (const part of gz('psrcat_ref.gz').split(/\n\*\*\*/)) {
    const m = /^(\S+)\s+\S+:\s+([\s\S]*)$/.exec(part.trim());
    if (!m) continue;
    const textRef = m[2].replace(/\s+/g, ' ').trim();
    const a = /^(.*?), (\d{4}[a-z]?)\. ([\s\S]*)$/.exec(textRef);
    let short = textRef;
    if (a) {
      const authors = a[1].split(/,\s*(?=[A-Z][^,]*,\s*[A-Z]\.)/);
      short = (authors.length > 2 || /&/.test(a[1]) ? authors[0] + ' et al.' : a[1]) + ' (' + a[2] + '). ' + a[3];
    }
    refs.set(m[1], short);
  }
  const hosts = new Set();
  for (const n of nodes.values())
    if (n.kind === 'star' && /^PSR /.test(n.name)) for (const a of [n.name, ...(n.aliases ?? [])]) hosts.add(a.replace(/^PSR /, ''));
  const messierIds = new Map();
  for (const o of deep.values())
    for (const a of o.aliases) if (/^M\d+$/.test(a)) messierIds.set(a, o.id);
  for (const block of gz('psrcat.db.gz').split('\n@')) {
    const d = {};
    for (const line of block.split('\n')) {
      if (!line || line.startsWith('#') || line.startsWith('-')) continue;
      const t = line.trim().split(/\s+/);
      const key = t[0];
      if (key in d || !headers.psrcat.includes(key)) continue;
      d[key] = t[1];
      const rest = t.slice(2);
      const error = rest.length > 1 || (rest.length === 1 && /^\d+$/.test(rest[0])) ? rest[0] : null;
      const ref = rest.length > 1 ? rest[1] : rest.length === 1 && !error ? rest[0] : null;
      if (error && /^[-+]?\d/.test(t[1]) && !t[1].includes(':')) {
        const [mantissa, exponent = '0'] = t[1].toUpperCase().split('E');
        const decimals = mantissa.split('.')[1]?.length ?? 0;
        const value = +error * 10 ** (+exponent - decimals);
        d[key + '_ERR'] = fixed(value, 6);
        d[key + '_MINUS'] = fixed(-value, 6);
      }
      if (ref) d[key + '_REF'] = refs.get(ref) ?? ref;
    }
    if (!d.PSRJ) continue;
    const jname = 'PSR ' + d.PSRJ;
    if (hosts.has(d.PSRJ) || (d.PSRB && hosts.has(d.PSRB))) continue;
    const period = d.P0 ? +d.P0 : d.F0 ? 1 / +d.F0 : null;
    const pdot = d.P1 ? +d.P1 : d.F1 && d.F0 ? -Number(d.F1) / Number(d.F0) ** 2 : null;
    if (period) d.SPIN_PERIOD = fixed(period);
    if (pdot) d.SPIN_PDOT = fixed(pdot, 6);
    if (period && pdot > 0) {
      d.AGE = fixed(period / (2 * pdot) / 31557600, 4);
      d.BSURF = fixed(3.2e19 * Math.sqrt(period * pdot), 4);
      d.EDOT = fixed((4 * Math.PI ** 2 * 1e45 * pdot) / period ** 3, 4);
    }
    const strip = (s) => s?.replace(/\[[^\]]*\]/g, '') ?? '';
    const assoc = strip(d.ASSOC);
    const cluster = /GC:([^,]+)/.exec(assoc)?.[1];
    const clusterId = cluster
      ? (/NGC ?(\d+)/.exec(cluster) && deep.get('NGC' + /NGC ?(\d+)/.exec(cluster)[1].padStart(4, '0'))?.id) ||
        messierIds.get(/^M\d+/.exec(cluster)?.[0])
      : undefined;
    const types = strip(d.TYPE);
    push({
      id: slug(jname),
      name: jname,
      kind: 'pulsar',
      type: /AXP/.test(types)
        ? 'magnetar'
        : /XINS/.test(types)
          ? 'isolated neutron star'
          : /RRAT/.test(types)
            ? 'rotating radio transient'
            : period && period < 0.03
              ? 'millisecond pulsar'
              : 'pulsar',
      parent: /EXGAL:LMC/.test(assoc)
        ? 'large-magellanic-cloud'
        : /EXGAL:SMC/.test(assoc)
          ? 'small-magellanic-cloud'
          : (clusterId ?? 'milky-way'),
      aliases: [d.PSRJ, ...(d.PSRB ? [d.PSRB, 'PSR ' + d.PSRB] : [])],
      sources: ['psrcat', 'psrref'],
      tables: { psrcat: cells('psrcat', d) },
    });
  }

  // Black holes: merger remnants, X-ray transients and Wikidata items.
  for (const e of Object.values(raw.gwtc.events).sort((a, b) => code(a.commonName, b.commonName))) {
    if (!(e.mass_2_source >= 3 && e.final_mass_source)) continue;
    const d = { ...e, catalog: e['catalog.shortName'] };
    push({
      id: slug(e.commonName),
      name: e.commonName,
      kind: 'black_hole',
      type: 'black hole merger remnant',
      parent: null,
      aliases: [],
      sources: ['gwtc'],
      tables: { gwtc: cells('gwtc', d) },
      link: [
        'GWOSC event ' + e.commonName,
        'https://gwosc.org/eventapi/html/' + e['catalog.shortName'] + '/' + e.commonName + '/v' + e.version + '/',
      ],
    });
  }
  const bc = raw.blackcat;
  for (const row of bc.rows) {
    const [num, name, counterpart, ra, dec, , , outburst, quiescence, distance, flux, period] = row;
    const counterparts = counterpart ? counterpart.split(' = ') : [];
    const label = counterpart ? name + ' (' + counterpart + ')' : name;
    push({
      id: slug(name),
      name,
      kind: 'black_hole',
      type: 'black hole X-ray transient',
      parent: 'milky-way',
      aliases: counterparts,
      sources: ['blackcat'],
      tables: {
        blackcat: cells('blackcat', { id: num, name: label, ra, dec, outburst, quiescence, distance, flux, period }),
      },
      link: ['BlackCAT ' + num, 'https://www.astro.puc.cl/BlackCAT/info.php?id=' + num],
    });
  }
  const galaxyByQid = new Map([...nodes.values()].filter((n) => n.kind === 'galaxy' && n.qid).map((n) => [n.qid, n.id]));
  const units = { Q531: 1, Q11929860: (1000 * PARSEC_KM) / ly, Q12129: PARSEC_KM / ly };
  const kinds = { Q40392: 'supermassive black hole', Q56283577: 'ultramassive black hole', Q1047034: 'stellar black hole' };
  const exclude = new Set(['Q113624987', 'Q123459685']); // a hypothetical class and a host galaxy
  const taken = new Set(objects.filter((o) => o.kind === 'black_hole').map((o) => slug(o.name)));
  for (const [qid, w] of Object.entries(raw.blackholes)) {
    const c = w.claims;
    const name = w.label ?? c.P528?.[0];
    if (!name || exclude.has(qid) || taken.has(slug(name))) continue;
    const isBlackHole = (c.P31 ?? []).some((t) => t === 'Q589' || kinds[t]);
    const mass = isBlackHole ? c.P2067?.find((m) => m.unit === 'Q180892') : undefined;
    const far = c.P2583?.find((m) => units[m.unit]);
    const scale = far ? units[far.unit] : 1;
    const bound = (q, k) => (q?.[k] == null ? null : fixed((+q[k] - +q.amount) * (q === far ? scale : 1), 6));
    const type =
      (c.P31 ?? []).map((t) => kinds[t]).find(Boolean) ?? (isBlackHole ? 'black hole' : 'system with a black hole');
    const host = c.P361?.map((q) => galaxyByQid.get(q)).find(Boolean);
    let id = slug(name);
    if (nodes.has(id)) id += '-black-hole';
    push({
      id,
      name,
      kind: 'black_hole',
      type,
      parent: qid === 'Q237284' ? 'milky-way' : (host ?? null),
      aliases: [...w.aliases, ...(c.P528 ?? [])],
      sources: ['blackholes'],
      tables: {
        blackholes: cells('blackholes', {
          qid,
          label: w.label,
          description: w.description,
          codes: c.P528?.join('; '),
          mass: mass && fixed(+mass.amount, 8),
          mass_plus: bound(mass, 'upper'),
          mass_minus: bound(mass, 'lower'),
          distance: far && fixed(+far.amount * scale, 8),
          distance_plus: bound(far, 'upper'),
          distance_minus: bound(far, 'lower'),
          ra: c.P6257?.[0]?.amount?.replace(/^\+/, ''),
          dec: c.P6258?.[0]?.amount?.replace(/^\+/, ''),
          host: c.P361?.join('; '),
        }),
      },
      link: ['Wikidata ' + qid, 'https://www.wikidata.org/wiki/' + qid],
    });
  }
  const seen = new Set(nodes.keys());
  const shared = new Map();
  for (const o of objects) shared.set(o.id, (shared.get(o.id) ?? 0) + 1);
  for (const o of objects) {
    // Slugs drop the sign, so J1837+10 and J1837-10 would share an ID.
    if ((shared.get(o.id) > 1 || seen.has(o.id)) && o.name.includes('+')) o.id = slug(o.name.replaceAll('+', ' plus '));
    if (seen.has(o.id)) throw Error('Duplicate ID ' + o.id + ' ' + o.name);
    seen.add(o.id);
  }
  return objects;
}
