// Read published scales (including powers of ten) and keep the exact cell
// alongside a number, a range or a formula. Table comparisons use Earth.
const suffixes = {
  '10 24 kg': '10^24 kg',
  '10 21 kg': '10^21 kg',
  '10 15 kg': '10^15 kg',
  '10 10 km 3': '10^10 km³',
  '10 12 km 3': '10^12 km³',
  'kg/m 3': 'kg/m³',
  'm/s 2': 'm/s²',
  'x 10 6 km 3/s 2': '10^6 km³/s²',
  'x 10 6 km 3 /s 2': '10^6 km³/s²',
  'W/m 2': 'W/m²',
  'x 10 -6': '10^-6',
  '10 6 km': '10^6 km',
  '10 3 km': '10^3 km',
  '10 24 J/s': '10^24 J/s',
  '10 6 kg/s': '10^6 kg/s',
  '10 -3 J/kg s': '10^-3 J/(kg s)',
  '10 6 J/m 2 s': '10^6 J/(m² s)',
  'seconds of arc': 'arcsec',
  'equator, km': 'km',
  C: '°C',
  'deg.': 'deg',
  degrees: 'deg',
  hrs: 'h',
  hours: 'h',
  bars: 'bar',
  days: 'd',
  'Earth=1': 'Earth diameters',
};
function tableField(label) {
  const normalized = label.replaceAll('^', ' ').replaceAll('*', '').replace(/\s+/g, ' ').trim();
  const end = normalized.match(/\(([^()]+)\)$/)?.[1].trim();
  const unit =
    suffixes[end] ??
    (['km', 'km/s', 'cm/yr', 'deg', 'AU', 'K'].includes(end)
      ? end
      : /magnitude/i.test(label)
        ? 'mag'
        : /number/i.test(label)
          ? 'count'
          : /ring system|magnetic field|spectral type/i.test(label)
            ? null
            : '1');
  const section = /magnetic/i.test(label)
    ? 'magnetic_field'
    : /ring/i.test(label)
      ? 'rings'
      : /pressure/i.test(label)
        ? 'atmosphere'
        : /magnitude/i.test(label)
          ? 'observing_photometry'
          : /irradiance|temperature/i.test(label)
            ? 'temperature_irradiation'
            : /rotation|length of day|obliquity/i.test(label)
              ? 'physical'
              : /inclination|day|orbit|heli[oa]n|apse|apogee|perigee|synodic|revolution|recession|distance|semimajor/i.test(
                  label,
                )
              ? 'orbit'
              : 'physical';
  return [section, unit];
}
function split(line) {
  const found = line.match(/^(.+?)\s+([+~-]?[\d.,]+(?:\s+-\s+[\d.]+)?)$/);
  if (!found) throw Error('Unparsed sheet row: ' + line);
  return found.slice(1);
}
const gases = {
  venus: { percent: { CO2: 96.5, N2: 3.5 }, ppm: { SO2: 150, Ar: 70, H2O: 20, CO: 17, He: 12, Ne: 7 } },
  earth: {
    percent: { N2: 78.08, O2: 20.95, H2O: '~1' },
    ppm: { Ar: 9340, CO2: 420, Ne: 18.18, He: 5.24, CH4: 1.94, Kr: 1.14, H2: 0.55 },
  },
  mars: {
    percent: { CO2: 95.1, N2: 2.59, Ar: 1.94, O2: 0.16, CO: 0.06 },
    ppm: { H2O: 210, NO: 100, Ne: 2.5, HDO: 0.85, Kr: 0.3, Xe: 0.08 },
  },
  jupiter: {
    percent: { H2: [89.8, 2], He: [10.2, 2] },
    ppm: { CH4: [3000, 1000], NH3: [260, 40], HD: [28, 10], C2H6: [5.8, 1.5], H2O: 4 },
  },
  saturn: {
    percent: { H2: [96.3, 2.4], He: [3.25, 2.4] },
    ppm: { CH4: [4500, 2000], NH3: [125, 75], HD: [110, 58], C2H6: [7, 1.5] },
  },
  uranus: { percent: { H2: [82.5, 3.3], He: [15.2, 3.3], CH4: 2.3 }, ppm: { HD: 148 } },
  neptune: { percent: { H2: [80, 3.2], He: [19, 3.2], CH4: [1.5, 0.5] }, ppm: { HD: 192, C2H6: 1.5 } },
  pluto: { percent: { N2: 99, CH4: 0.5, CO: 0.05 }, trace: { HCN: 'trace', C2Hx: 'trace' } },
  sun: { percent: { H: 90.965, He: 8.889 }, ppm: { O: 774, C: 330, Ne: 112, N: 102, Fe: 43, Mg: 35, Si: 32, S: 15 } },
  moon: {
    'particles/cm³': {
      He4: 40000,
      Ne20: 40000,
      H2: 35000,
      Ar40: 30000,
      Ne22: 5000,
      Ar36: 2000,
      CH4: 1000,
      NH3: 1000,
      CO2: 1000,
    },
  },
  mercury: {
    '10^6/cm²': {
      Na: '12000-200000',
      Mg: 100000,
      O: '<40000',
      H: 5000,
      K: '800-1300',
      Ca: '300-1000',
      Fe: '<300',
      Al: 15,
    },
  },
};
const units = [
  [/dipole field/i, 'G · planetary radii³'],
  [/dipole offset/i, 'planetary radii'],
  [/field strength|polar field|sunspots|prominences|chromospheric plages|bright chromospheric|ephemeral/i, 'G'],
  [/tilt|right ascension|declination|north pole|geocentric dipole|^N =/i, 'deg'],
  [/pressure/i, 'bar'],
  [/temperature/i, 'K'],
  [/scale height|thickness/i, 'km'],
  [/density/i, 'kg/m³'],
  [/mass of/i, 'kg'],
  [/molecular weight/i, '1'],
  [/wind|up to/i, 'm/s'],
  [/cycle/i, 'yr'],
  [/abundance/i, 'particles/cm³'],
];
function lineField(line, id, idx, write) {
  let [label, ...rest] = line.split(':');
  let value = rest.join(':').trim();
  label = label.trim();
  const numeric =
    !line.includes(':') &&
    /^(minimum|maximum|apparent|distance from|semimajor|orbital|longitude|mean longitude|mean \(|at 1)/i.test(line);
  if (numeric) {
    [label, value] = split(line);
    const orbital = /^(semimajor|orbital|longitude|mean longitude)/i.test(label);
    const unit = /magnitude/i.test(label)
      ? 'mag'
      : /diameter|seconds of arc/i.test(label)
        ? 'arcsec'
        : orbital
          ? /AU/.test(label)
            ? 'AU'
            : /eccentri/i.test(label)
              ? '1'
              : 'deg'
          : /equator/.test(label)
            ? 'km'
            : '10^6 km';
    const context = orbital
      ? 'J2000 elements'
      : /diameter|magnitude|distance from/i.test(label)
        ? /maximum/i.test(label)
          ? id === 'saturn' && idx === 11
            ? 'Peak including rings'
            : 'Peak'
          : ['venus', 'mercury'].includes(id)
            ? 'Inferior conjunction'
            : id === 'saturn' && idx >= 10
              ? 'Opposition including rings'
              : id === 'moon'
                ? 'Lunar observation'
                : 'Opposition'
        : /seconds of arc/.test(label)
          ? 'Angular diameter'
          : 'Earth distance';
    write(orbital ? 'orbit' : 'observing_photometry', context + ' · ' + label, unit, value, { reported: line });
    return;
  }
  if (/^Up to/.test(line)) {
    label = 'Wind speed ' + line.slice(line.indexOf('('));
    value = '<' + line.split(/\s+/)[2];
  } else if (/^N =/.test(line)) {
    label = 'N = Neptune pole angle';
    value = line.slice(4);
  } else if (/^\[6.9/.test(line)) {
    label = 'Pressure at Viking 1';
    value = '6.9 - 9';
  } else if (/^from the Moon/.test(line)) {
    label = 'Earth distance range';
    value = '357000 - 407000';
  } else if (/^giving velocities/.test(line)) {
    label = 'Orbital velocity range';
    value = '0.966 - 1.100';
  } else if (!rest.length) {
    label = 'Magnetic model';
    value = line;
  }
  const section = /discover/i.test(label)
    ? 'discovery'
    : /right ascension|declination|reference date|^N =/i.test(label)
      ? 'position'
      : /dipole|magnetic|tilt|field|sunspots|prominences|plages|network|active regions|cycle/i.test(label)
        ? 'magnetic_field'
        : /range$/i.test(label) && !label.includes('temperature')
          ? 'orbit'
          : /temperature/i.test(label)
            ? 'temperature_irradiation'
            : /central|hydrosphere/i.test(label)
              ? 'physical'
              : /wind/i.test(label)
                ? 'weather'
                : 'atmosphere';
  const unit = /velocity/.test(label)
    ? 'km/s'
    : /distance range/.test(label)
      ? 'km'
      : /microbar/.test(line)
        ? 'µbar'
        : /pressure/i.test(label) && /\bmb\b/.test(line)
          ? 'mbar'
          : (units.find(([match]) => match.test(label))?.[1] ?? null);
  if (id === 'mars' && label === 'Wind speeds') {
    for (const [season, range] of [
      ['summer', '2-7'],
      ['fall', '5-10'],
      ['dust storms', '17-30'],
    ])
      write('weather', 'Wind speeds at Viking sites · ' + season, 'm/s', range, { reported: line });
    return;
  }
  if (id === 'pluto' && label === 'Scale height') {
    write(section, label + ' lower atmosphere', unit, '~18', { reported: line });
    write(section, label + ' above 30 km', unit, '~50', { reported: line });
    return;
  }
  const formula = /right ascension|declination|^N =|north pole|geocentric dipole/i.test(label);
  if (unit && !formula) {
    value = value
      .replace(/ K to /g, ' to ')
      .replace(/([\d.]+) x 10\^(-?\d+)/g, '$1e$2')
      .replace(/,/g, '')
      .replace(/ to /g, ' - ');
    value = value.match(/^[<>~\s]*[+\d.e-]+(?:\s*(?:\+\/-|-)\s*[\d.]+)?/)?.[0] ?? value;
  }
  write(section, label, unit, value, { reported: line });
  if (id === 'mercury' && label === 'Average temperature')
    write(section, 'Sunward temperature range', 'K', '590-725', { reported: line });
  if (id === 'mars' && label === 'Surface pressure')
    write(section, 'Seasonal pressure range', 'mbar', '4-8.7', { reported: line });
}
export function factSheets(b, raw, put) {
  const { id } = b;
  const write = (section, column, unit, value, opts = {}) =>
    put('sheets', section, column, unit, value, { page: id, ...opts });
  const table = (label, value, extra = {}) => {
    const [section, unit] = tableField(label);
    write(section, label, unit, value, extra);
  };
  for (const source of ['summary', 'galilean']) {
    const rows = raw[source],
      i = rows[0].indexOf(id.toUpperCase());
    if (i > 0)
      for (const [label, ...values] of rows.slice(1)) {
        if (!label) continue;
        const [section, unit] = tableField(label);
        put(source, section, label, unit, values[i - 1]);
      }
  }
  const sheet = raw.sheets[id];
  if (sheet) {
    for (const row of sheet.at(-1)) {
      if (!row[0] || ![2, 4].includes(row.length)) continue;
      table(
        row[0],
        row[1],
        row.length === 4 ? { earth_comparison: { value: row[2] || null, ratio: row[3] || null } } : {},
      );
    }
    let composition = false;
    const lines = sheet.slice(0, id === 'pluto' ? 24 : -1);
    for (const [i, line] of lines.entries()) {
      if (id === 'earth' && i < 36) {
        table(...split(line));
        continue;
      }
      if (/^(Major|Atmospheric composition|Helium 4)/.test(line)) composition = true;
      if (!composition || line.startsWith('Aerosols')) lineField(line, id, i, write);
    }
    for (const [scale, values] of Object.entries(gases[id])) {
      const unit = scale === 'percent' ? '%' : scale === 'trace' ? null : scale;
      for (const [gas, v] of Object.entries(values)) {
        const [value, error] = Array.isArray(v) ? v : [v];
        const basis =
          id === 'mercury'
            ? 'Exosphere column abundance'
            : id === 'moon'
              ? 'Surface number density'
              : id === 'sun'
                ? 'Photospheric abundance'
                : id === 'earth' && gas === 'H2O'
                  ? 'Variable water vapor'
                  : id === 'earth'
                    ? 'Dry air by volume'
                    : 'Atmospheric abundance by volume';
        write('composition', basis + ' · ' + gas, unit, value, {
          error,
          reported: Array.isArray(v) ? v.join(' ± ') : v,
        });
      }
    }
    if (id === 'mercury') write('composition', 'Possible traces', null, 'Ar, CO2, H2O, N2, Xe, Kr, Ne, He');
  }
  if (id === 'charon') for (const line of raw.sheets.pluto.slice(24, -1)) table(...split(line), { page: 'pluto' });
  if (b.parent === 'mars') {
    const col = id === 'phobos' ? 1 : 2;
    for (const row of raw.sheets.mars.at(-1).slice(-13)) table(row[0], row[col], { page: 'mars' });
  }
  if (b.parent === 'pluto' && id !== 'charon') {
    const [header, ...rows] = raw.sheets.pluto.at(-1).slice(-5);
    const row = rows.find((r) => r[0].toLowerCase().startsWith(id + ' '));
    if (row) header.slice(1).forEach((k, i) => table(k, row[i + 1], { page: 'pluto' }));
  }
  if (raw.rings[id]) {
    const [header, ...rows] = raw.rings[id];
    const units =
      id === 'saturn'
        ? ['km', 'equatorial radii', '1', '1', 'm', 'g/cm²', '1']
        : id === 'jupiter'
          ? ['km', 'equatorial radii', 'km', '1', '1', 'g/cm²']
          : ['km', 'equatorial radii', '1', '10^-3', 'km', '1'];
    for (const row of rows)
      if (row[1])
        header.slice(1).forEach((key, i) => {
          const cell = row[i + 1]?.replace(/^(\d+) x 10 (-\d+)$/, '$1e$2').replace(/^10 (-?\d+)$/, '1e$1');
          put('rings', 'rings', id + ' · ' + row[0] + ' · ' + key, units[i], cell, { page: id, reported: row[i + 1] });
        });
  }
}
