// Temperatures in K, pressure in Pa, wind in m/s, gases in percent by volume.
// The Sun uses photospheric number fractions. Missing percentages remain unspecified.
const conditions = {
  mercury: [
    440,
    5e-10,
    { sodium: null, magnesium: null, oxygen: null, hydrogen: null },
    null,
    'Mercury has a tenuous exosphere.',
  ],
  venus: [
    737,
    92e5,
    { 'carbon dioxide': 96.5, nitrogen: 3.5 },
    1,
    'Dense clouds contain sulfuric acid. The wind limit here is for the surface.',
  ],
  earth: [
    288,
    101400,
    { nitrogen: 78.08, oxygen: 20.95, argon: 0.934 },
    100,
    'Water vapor condenses into clouds. Water falls as rain or snow.',
  ],
  mars: [
    214,
    636,
    { 'carbon dioxide': 95.1, nitrogen: 2.59, argon: 1.94 },
    30,
    'Winds lift dust into storms. The wind figure comes from dust storms at the Viking sites.',
  ],
  jupiter: [
    165,
    null,
    { hydrogen: 89.8, helium: 10.2 },
    150,
    'Ammonia and water clouds form bands. The Great Red Spot is a long-lived storm.',
  ],
  saturn: [
    134,
    null,
    { hydrogen: 96.3, helium: 3.25 },
    400,
    'A hexagonal jet surrounds a storm at the north pole. Aerosols include ammonia and water ice.',
  ],
  uranus: [
    76,
    null,
    { hydrogen: 82.5, helium: 15.2, methane: 2.3 },
    250,
    'Bright clouds change rapidly near equinox. Aerosols include water and ammonia ice.',
  ],
  neptune: [
    72,
    null,
    { hydrogen: 80, helium: 19, methane: 1.5 },
    580,
    'Fast winds carry clouds of frozen methane. Dark storms have appeared and faded.',
  ],
  pluto: [null, 1.3, { nitrogen: 99, methane: 0.5, 'carbon monoxide': 0.05 }],
  moon: [null, 3e-10, { helium: null, neon: null, hydrogen: null, argon: null }],
  sun: [
    5772,
    86.8,
    { hydrogen: 90.965, helium: 8.889 },
    null,
    'The Sun continually releases a stream of particles called the solar wind.',
  ],
  titan: [
    94.15,
    null,
    { nitrogen: 95, methane: 5 },
    null,
    'Methane clouds produce storms and methane rain. An orange haze obscures the surface.',
  ],
};
function climate(node, raw) {
  const id = node.id;
  if (!conditions[id]) {
    const col = raw.galilean[0].indexOf(id.toUpperCase());
    if (col > 0) {
      node.temp = [Number(raw.galilean.find((row) => row[0] === 'Mean Temperature (C)')[col]) + 273.15];
      node.tempKind = 'mean';
      node.sources.push('galilean');
    }
    return;
  }
  const [temp, pressure, gases, wind, weather] = conditions[id];
  const source = id === 'titan' ? 'titan' : 'sheets';
  const page = id === 'earth' ? 'cloud' : id === 'titan' ? id : 's' + id;
  const index = raw.summary[0].indexOf(id.toUpperCase());
  const lookup = (key) => +raw.summary.find((row) => row[0].startsWith(key))[index];
  if (index > 0) {
    node.solarDay = [lookup('Length of Day')];
    node.sources.push('summary');
  }
  node.sources.push(source);
  if (weather) node.sources.push(page);
  node.temp = [temp ?? lookup('Mean Temperature') + 273.15];
  node.tempKind =
    id === 'sun' ? 'effective' : pressure === null && id !== 'titan' ? 'at 1 bar' : 'representative surface';
  node.air = { gases, pressure, wind, weather, page, source };
  if (id === 'pluto') node.range = [24, 38];
}
const discovery = {
  uranus: [1781, 'William Herschel', 'Telescope'],
  neptune: [1846, 'Johann Gottfried Galle', 'Observation at the position predicted by Le Verrier'],
  pluto: [1930, 'Clyde Tombaugh', 'Photographic survey'],
  ceres: [1801, 'Giuseppe Piazzi'],
  haumea: [2003, null, 'Sierra Nevada Observatory observations'],
  makemake: [2005, 'M. E. Brown, C. A. Trujillo and D. L. Rabinowitz', 'Palomar survey'],
  eris: [2005, 'M. Brown, C. Trujillo and D. Rabinowitz', 'Palomar survey'],
};
function parameter(text, scale = 1) {
  const [value, sigma] = text.split('±').map(parseFloat);
  return sigma ? [value * scale, sigma * scale, -sigma * scale] : [value * scale];
}
function satelliteValue(text, scale = 1) {
  const [value, sigma] = text.split(' ').map(Number);
  if (Number.isFinite(value) && value > 0) return [value * scale, sigma * scale, -sigma * scale];
}
// Some NASA rows pad the satellite number, e.g. S/2004 S07 for S/2004 S7.
export const satelliteKey = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .replace(/^(s[0-9]{4}[jsun])0+(?=[0-9])/, '$1');

export function solar({ raw, add, slug, ly, au }) {
  add('system', 'Solar System', 'milky-way', ['ssun'], { id: 'solar-system', distance: [0] });
  const sun = add('star', 'Sun', 'solar-system', ['sheets', 'ssun'], {
    aliases: ['Sol'],
    type: 'G2 V',
    mass: [1.9884e30],
    radius: [695700],
    gravity: [274],
    day: [609.12],
    year: [raw.ssun.galactic_year * 365.25],
  });
  climate(sun, raw);
  for (const [i, row] of raw.physical.entries()) {
    if (!row[2] || !/^\d/.test(row[2])) continue;
    const id = slug(row[0]);
    const dwarf = i >= 12;
    const type = dwarf ? 'dwarf planet' : i < 6 ? 'terrestrial planet' : i < 8 ? 'gas giant' : 'ice giant';
    const node = add('planet', row[0], 'sun', ['physical'], {
      type,
      radius: parameter(row[2]),
      mass: parameter(row[3], dwarf ? 1e18 : 1e24),
      day: [Math.abs(parseFloat(row[5])) * 24],
      retrograde: row[5].startsWith('-'),
      year: parameter(row[6], 365.25),
      gravity: parameter(row[9]),
      discovery: discovery[id],
      ancient: !dwarf && i <= 7 && id !== 'earth',
      aliases: id === 'earth' ? ['Terra'] : [],
    });
    if (discovery[id]) {
      node.discoverySource = { pluto: 'plutod', neptune: 'neptuned' }[id] ?? 's' + id;
      node.sources.push(node.discoverySource);
    }
    if (dwarf && id !== 'pluto') {
      node.distance = [(+raw.horizons[id].split(',')[9] * au) / ly];
      node.sources.push('horizons');
    }
    climate(node, raw);
  }
  const key = satelliteKey;
  const discoveries = new Map();
  for (const [, name, alias, year, by] of raw.discovery.slice(1)) {
    for (const id of [name, ...alias.split(' = ')].filter(Boolean)) discoveries.set(key(id), { alias, year, by });
  }
  const properties = new Map(),
    spins = new Map();
  for (const table of Object.values(raw.moonsheets)) {
    let orbital = false;
    for (const row of table) {
      if (!row[0] && /Rotation/.test(row.join(' '))) orbital = true;
      if (!row[0] || row.length < 4) continue;
      const names = [row[0].split(' (')[0], ...(row[0].match(/S[\/]\d{4} [JSUN]\d+/g) ?? [])];
      for (const name of names) {
        if (!orbital) properties.set(key(name), row);
        else if (row.length === 7 && row[4]) spins.set(key(name), row[4]);
      }
    }
  }
  for (const [, planet, designation, code, ephemeris, , , axis, , , , , , period] of raw.orbits.slice(1)) {
    if (code === '715' && ephemeris === 'URA182') continue; // Puck also has a newer URA184 solution.
    const name =
      { Magaclite: 'Megaclite', Philophrosyn: 'Philophrosyne' }[designation] ??
      designation.replace(/^S(\d{4})_([JSUN])_?(\d+)$/, 'S/$1 $2 $3');
    const d = discoveries.get(key(name)) ?? discoveries.get(key(designation));
    const moon = add('moon', name, slug(planet), ['orbits'], {
      year: [+period],
      axis: [+axis],
      ephemeris,
      code,
      aliases: [d?.alias, name !== designation ? designation : null, name === 'Moon' ? 'Luna' : null].filter(Boolean),
    });
    if (d) {
      moon.discovery = [parseInt(d.year), d.by];
      moon.sources.push('discovery');
    }
    const physical = raw.satellite.find((r) => r[2] === code);
    if (physical) {
      moon.sources.push('satellite');
      moon.mass = satelliteValue(physical[3], 1e9 / 6.6743e-11);
      moon.radius = satelliteValue(physical[4]);
    }
    const sheet = properties.get(key(name));
    if (!moon.radius && Number(sheet?.[2]) > 0) {
      moon.radius = [+sheet[2]];
      moon.sheetRadius = true;
    }
    if (!moon.mass && Number(sheet?.[1]) > 0) {
      moon.mass = [Number(sheet[1]) * 1e20];
      moon.massKind = 'NASA fact sheet estimate';
    }
    const spin = spins.get(key(name));
    if (spin === 'S') moon.day = [+period * 24];
    else if (+spin > 0) moon.day = [+spin * 24];
    if (moon.sheetRadius || moon.massKind || moon.day) moon.sources.push('moonsheets');
    if (name === 'Moon') moon.day = [655.72];
    if (name === 'Charon') {
      moon.day = [6.3872 * 24];
      moon.sources.push('sheets');
    }
    climate(moon, raw);
  }
  // The ring moonlet has a JPL discovery row but no mean-element solution.
  const ringMoon = 'S/2009 S 1';
  const ringKey = key(ringMoon);
  const ringDiscovery = discoveries.get(ringKey);
  const orbit = raw.moonsheets.saturnian.find((row) => key(row[0]) === ringKey && row.length === 7);
  add('moon', ringMoon, 'saturn', ['moonsheets', 'discovery'], {
    aliases: [ringDiscovery.alias],
    discovery: [Number(ringDiscovery.year), ringDiscovery.by],
    radius: [Number(properties.get(ringKey)[2])],
    sheetRadius: true,
    axis: [Number(orbit[1]) * 1000],
    year: [Number(orbit[3])],
  });
  for (const [name, parent, year] of [
    ['Dysnomia', 'eris', 2005],
    ['Hiʻiaka', 'haumea', 2005],
    ['Namaka', 'haumea', 2005],
    ['MK 2', 'makemake', 2016],
  ]) {
    add('moon', name, parent, ['s' + parent], {
      discovery: [year],
      aliases: name === 'MK 2' ? ['S/2015 (136472) 1'] : [],
    });
  }
}
