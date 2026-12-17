import { semicolons } from './catalogs.mjs';
import { coords, parseCSV } from './stars.mjs';

const names = {
  mw: 'Milky Way',
  lmc: 'Large Magellanic Cloud',
  smc: 'Small Magellanic Cloud',
  ngc_5128: 'Centaurus A',
  cartwheel: 'Cartwheel Galaxy',
  ic_0342: 'IC 342',
  ngc_1300: 'NGC 1300',
  ngc_1365: 'NGC 1365',
  ngc_7331: 'NGC 7331',
  ngc_1232: 'NGC 1232',
  31: 'Andromeda Galaxy',
  33: 'Triangulum Galaxy',
  51: 'Whirlpool Galaxy',
  63: 'Sunflower Galaxy',
  64: 'Black Eye Galaxy',
  101: 'Pinwheel Galaxy',
  104: 'Sombrero Galaxy',
};
const classifications = {
  dSph: 'dwarf spheroidal galaxy',
  dIrr: 'dwarf irregular galaxy',
  dE: 'dwarf elliptical galaxy',
  BCD: 'blue compact dwarf galaxy',
  cE: 'compact elliptical galaxy',
  Irr: 'irregular galaxy',
};
const release = 'https://github.com/apace7/local_volume_database/releases/tag/v1.1.3';

// LVDB logs carry two or three decimals, and 10 ** x can differ in the last bit between CPU
// architectures. Six significant figures keep the precision and make the build reproducible.
const sig6 = (x) => Number(x.toPrecision(6));

// LVDB reports the Wolf et al. mass and its error offsets in log10 solar masses.
function enclosedMass(row, reference) {
  if (!row) return;
  const field = 'mass_dynamical_wolf';
  const log = row[field] || row[field + '_ul'];
  if (!log) return;
  const central = sig6(10 ** Number(log));
  const offset = (value, sign) => (value ? sig6(central * (10 ** (sign * Number(value)) - 1)) : null);
  return [
    central,
    offset(row[field + '_ep'], 1),
    offset(row[field + '_em'], -1),
    row[field] ? 0 : 1,
    reference('Wolf2010MNRAS.406.1220W'),
  ];
}
// OpenNGC writes "hh:mm:ss.ss" and "[±]dd:mm:ss.s".
const degrees = (text, hours = false) => {
  const [a, b, c] = text.replace(/^[-+]/, '').split(':').map(Number);
  return (text[0] === '-' ? -1 : 1) * (a + b / 60 + c / 3600) * (hours ? 15 : 1);
};
export function galaxies({ add, raw, refs, labels, slug, au, ly, sources }) {
  const pc = ((au / ly) * 648000) / Math.PI;
  const lvdb = parseCSV(raw.lvdb);
  // Sky positions come from LVDB, which also gives the direction of the Milky Way's center, then from OpenNGC by NGC or IC number.
  const lvdbSky = new Map(lvdb.filter((r) => r.ra && r.dec).map((r) => [r.key, coords(r.ra, r.dec)]));
  const ngcSky = new Map(
    semicolons('ngc.csv')
      .filter((r) => r.Type !== 'Dup' && r.Type !== 'NonEx')
      .map((r) => [r.Name.replace(/^(NGC|IC)0*/, '$1 '), coords(degrees(r.RA, true), degrees(r.Dec))]),
  );
  const rows = new Map(
    lvdb
      .filter((r) => r.confirmed_galaxy === '1' && r.distance && (r.table.startsWith('dwarf') || r.table === 'misc'))
      .map((r) => [r.key, r]),
  );
  const keys = [
    ...new Set([
      'mw',
      'lmc',
      'smc',
      ...Object.keys(raw.galaxydata)
        .filter((k) => raw.galaxydata[k].messier)
        .sort((a, b) => raw.galaxydata[a].messier - raw.galaxydata[b].messier),
      ...rows.keys(),
      ...Object.keys(raw.galaxydata),
    ]),
  ];
  const identities = new Map(
    keys.map((key) => {
      const n = raw.galaxydata[key]?.messier;
      const name = names[key] ?? names[n] ?? (n ? 'Messier ' + n : rows.get(key).name);
      const id = n === 31 ? 'andromeda' : n ? 'm' + n : slug(name.replaceAll('+', ' plus '));
      return [key, { name, id }];
    }),
  );
  const index = new Map();
  function reference(title, url) {
    const bib = title.match(/\d{4}.{15}$/)?.[0];
    const token = url ?? title;
    if (!index.has(token))
      index.set(
        token,
        refs.push({
          title,
          url: url ?? (bib ? 'https://ui.adsabs.harvard.edu/abs/' + encodeURIComponent(bib) + '/abstract' : release),
        }) - 1,
      );
    return index.get(token);
  }
  const nasa = (id, i = 0) => {
    const entry = sources.find((s) => s.id === id);
    return reference(
      id === 'milkyway'
        ? ['Milky Way age', 'Hubble and Gaia mass estimate', 'Milky Way center in multiple wavelengths'][i]
        : entry.title,
      entry.urls[i],
    );
  };
  for (const key of keys) {
    const { name, id } = identities.get(key);
    const r = rows.get(key),
      meta = raw.lvnames[key],
      wd = raw.galaxydata[key];
    const number = wd?.messier,
      messier = number ? 'm' + number : undefined,
      m = raw[messier];
    const mw = key === 'mw',
      cloud = ['lmc', 'smc'].includes(key);
    const host = cloud ? 'mw' : r?.host;
    const parent = host ? identities.get(host).id : null;
    const sources = new Set();
    const ngc = wd?.aliases?.find((a) => ngcSky.has(a));
    const sky = lvdbSky.get(key) ?? ngcSky.get(ngc);
    const skySource = lvdbSky.has(key) ? 'lvdb' : ngc ? 'ngc' : undefined;
    if (r) {
      sources.add('lvdb');
      sources.add('lvnames');
    }
    if (m) sources.add(messier);
    if (cloud || mw) sources.add('gal');
    if (mw) {
      sources.add('mw');
      sources.add('milkyway');
    }
    if (wd) {
      sources.add('galaxydata');
      if (wd.labels) labels[wd.qid] = wd.labels;
    }
    // Added last so the primary source stays first.
    if (skySource) sources.add(skySource);
    const wikiref = wd ? reference('Wikidata ' + wd.qid, 'https://www.wikidata.org/wiki/' + wd.qid) : undefined;
    const wikivalue = (a, scale = 1) =>
      a
        ? [a[0] * scale, a[1] != null ? a[1] * scale : null, a[2] != null ? -a[2] * scale : null, 0, wikiref]
        : undefined;
    const measured = (field, ref, scale = 1) => {
      if (!r?.[field]) return;
      const ep = Number(r[field + '_ep']),
        em = Number(r[field + '_em']);
      return [
        Number(r[field]) * scale,
        ep ? ep * scale : null,
        em ? -em * scale : null,
        0,
        reference(r[ref] || 'Local Volume Database v1.1.3'),
      ];
    };
    const [distance, distanceSource] = position();
    function position() {
      if (mw) return [[raw.milkyway.sun_center_ly, null, null, 0, nasa('milkyway', 2)], 'milkyway'];
      if (m) return [[parseFloat(m.distance) * 1e6, null, null, 0, nasa(messier)], messier];
      if (cloud) return [[raw.gal[key.toUpperCase()][0], null, null, 0, nasa('gal')], 'gal'];
      if (r) return [measured('distance', 'ref_distance', 1000 * pc), 'lvdb'];
      return [wikivalue(wd.distance_mpc, 1e6 * pc) ?? wikivalue(wd.distance_ly), 'galaxydata'];
    }
    if (!(distance?.[0] > 0)) throw Error('Missing distance ' + id);
    function classification() {
      if (mw) return [raw.gal.MW.type, 'gal'];
      if (cloud) return [raw.gal.type + ' galaxy', 'gal'];
      if (m && m.object_type !== 'Galaxy') return [m.object_type.toLowerCase(), messier];
      if (classifications[meta?.type]) return [classifications[meta.type], 'lvnames'];
      if (wd?.classification?.length) return [wd.classification[0], 'galaxydata'];
      return [r?.table.startsWith('dwarf') ? 'dwarf galaxy' : 'galaxy', r ? 'lvdb' : 'galaxydata'];
    }
    const [type, typeSource] = classification();
    function extent() {
      if (mw) return [[raw.mw.diameter_ly], 'mw'];
      if (cloud) return [[raw.gal[key.toUpperCase()][1]], 'gal'];
      if (m?.diameter_ly) return [[m.diameter_ly], messier];
      if (m?.extent_factor)
        return [
          [m.original_diameter_ly * m.extent_factor],
          messier,
          'Approximate extent including the faint outer arms.',
        ];
      const diameter = wikivalue(wd?.diameter_ly) ?? wikivalue(wd?.diameter_kpc, 1000 * pc);
      if (diameter) return [diameter, 'galaxydata'];
      const radius = wikivalue(wd?.radius_ly, 2) ?? wikivalue(wd?.radius_kpc, 2000 * pc);
      return [
        radius,
        'galaxydata',
        radius ? 'Twice the catalog radius. Galaxy boundaries depend on the measurement method.' : undefined,
      ];
    }
    const [diameter, diameterSource, diameterBasis] = extent();
    const constellation = raw.constellations[key]
      ?.replace('Chamaleon', 'Chamaeleon')
      .replace('Pisces Austrinus', 'Piscis Austrinus');
    if (!m && constellation) sources.add('constellations');
    const discovery = m?.year ? m : wd?.year ? wd : undefined;
    const discoverySource = m?.year ? messier : wd?.year ? 'galaxydata' : meta ? 'lvnames' : undefined;
    const details = {
      key,
      typeSource,
      hostSource: host ? (cloud ? 'gal' : 'lvdb') : undefined,
      morphology: wd?.morphology?.join(' / ') ?? meta?.type,
      morphologySource: wd?.morphology ? 'galaxydata' : 'lvnames',
      constellation: m?.constellation ?? constellation ?? wd?.constellation?.join(', '),
      messier,
      constellationSource: messier ?? (constellation ? 'constellations' : 'galaxydata'),
      distanceSource,
      adopted: (r?.distance_measurement_method === 'host' && !m) || undefined,
      diameter,
      diameterSource,
      diameterBasis,
      starText: m?.star_estimate_text,
      mass: mw
        ? [raw.milkyway.mass_solar, null, null, 0, nasa('milkyway', 1)]
        : m?.mass_solar
          ? [m.mass_solar]
          : wikivalue(wd?.mass_solar),
      massSource: mw ? 'milkyway' : m?.mass_solar ? messier : 'galaxydata',
      age: mw ? [raw.milkyway.age_years, null, null, 0, nasa('milkyway')] : undefined,
      stellar: r?.mass_stellar
        ? [sig6(10 ** Number(r.mass_stellar)), null, null, 0, r.ref_m_v ? reference(r.ref_m_v) : null]
        : undefined,
      enclosed: enclosedMass(r, reference),
      halfLight: measured('rhalf_physical', 'ref_structure', pc),
      magnitude: m
        ? [m.apparent_magnitude]
        : (measured('apparent_magnitude_v', 'ref_m_v') ?? wikivalue(wd?.apparent_v)),
      magnitudeSource: messier ?? (r?.apparent_magnitude_v ? 'lvdb' : 'galaxydata'),
      starsMax: mw ? raw.gal.MW.stars_max : undefined,
      sky,
      skySource,
    };
    add('galaxy', name, parent, [...sources], {
      id,
      type,
      galaxy: details,
      distance,
      qid: wd?.qid,
      aliases: [
        r?.name,
        ...(number ? ['M' + number, 'Messier ' + number] : []),
        ...(meta?.other_name ?? []),
        ...(wd?.aliases ?? []),
      ]
        .filter(Boolean)
        .map(String),
      estimate: mw
        ? [raw.gal.MW.stars_min, null, null, -1]
        : m?.stars_min
          ? [m.stars_min, null, null, -1]
          : m?.estimated_stars
            ? [m.estimated_stars]
            : undefined,
      discovery: discovery
        ? [discovery.year, discovery.by, discovery.method]
        : meta?.discovery_year
          ? [meta.discovery_year, null, undefined, meta.ref_discovery?.join(', ')]
          : undefined,
      discoverySource,
    });
  }
}
