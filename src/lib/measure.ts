import { byId, catalog } from './catalog.ts';
import { AU, C, LY, model, planets, separation } from './distance.ts';
import type { Body, Measure, Options } from './types.ts';

const round = (x: number) => Number(x.toPrecision(11));
// J2000 equatorial to galactic axes: x toward the galactic center, z toward the north galactic pole.
export const galactic = [
  [-0.0548755604162154, -0.873437090234885, -0.4838350155487132],
  [0.4941094278755837, -0.4448296299600112, 0.746982244497219],
  [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669],
];
/** A galaxy's sky position and its place in space from the Sun, or undefined without catalog coordinates. */
export function galaxyPosition(b: Body) {
  const g = b.galaxy;
  if (!g?.sky || !b.distance) return;
  const [ra, dec] = g.sky.map((v) => (v * Math.PI) / 180);
  const unit = [Math.cos(dec) * Math.cos(ra), Math.cos(dec) * Math.sin(ra), Math.sin(dec)];
  const [gx, gy, gz] = galactic.map((row) => row[0] * unit[0] + row[1] * unit[1] + row[2] * unit[2]);
  const angle = (v: number) => Math.round(((v * 180) / Math.PI) * 1e4) / 1e4;
  return {
    right_ascension_deg: g.sky[0],
    declination_deg: g.sky[1],
    galactic_longitude_deg: angle((Math.atan2(gy, gx) + 2 * Math.PI) % (2 * Math.PI)),
    galactic_latitude_deg: angle(Math.asin(Math.max(-1, Math.min(1, gz)))),
    position_ly: unit.map((v) => Math.round(v * b.distance![0])),
    source: g.skySource!,
    ...(b.id === 'milky-way' ? { basis: 'Direction and distance of the galactic center from the Sun.' } : {}),
  };
}
export const missing = (reason = 'Not reported in the included sources.') => ({ value: null, reason });
const mile = 1.609344;
function quantity(m: Measure | undefined, unit: string, source: string, factor = 1, offset = 0) {
  if (!m) return { ...missing(), unit };
  const [value, plus, minus, limit, ref] = m;
  return {
    value: round(value * factor + offset),
    unit,
    source,
    ...(limit ? { limit: limit > 0 ? 'upper' : 'lower' } : {}),
    ...(plus != null || minus != null
      ? {
          uncertainty: {
            unit,
            plus: plus == null ? null : round(plus * factor),
            minus: minus == null ? null : round(minus * factor),
          },
        }
      : {}),
    ...(ref != null ? { reference: catalog.refs[ref] } : {}),
  };
}
export function distance(km: Measure, source: string, note: string, imperial: boolean, at?: string) {
  const seconds = km[0] / C;
  const [unit, scale] =
    seconds >= LY / C
      ? (['years', LY / C] as const)
      : seconds >= 3600
        ? (['hours', 3600] as const)
        : seconds >= 60
          ? (['minutes', 60] as const)
          : (['seconds', 1] as const);
  return {
    at,
    note,
    km: quantity(km, 'km', source),
    ...(imperial ? { miles: quantity(km, 'mi', source, 1 / mile) } : {}),
    au: quantity(km, 'AU', source, 1 / AU),
    light_years: quantity(km, 'ly', source, 1 / LY),
    light_travel_time: { ...quantity(km, 's', source, 1 / C), human: quantity(km, unit, source, 1 / (C * scale)) },
  };
}
export function fromEarth(b: Body, { date, imperial }: Options) {
  if (b.id === 'moon')
    return distance(b.axis!, 'orbits', 'Mean orbital semimajor axis, not an instantaneous range.', imperial);
  if (planets.includes(b.id) || b.id === 'sun' || b.kind === 'moon') {
    const id = b.kind === 'moon' ? b.parent! : b.id;
    if (planets.includes(id) || id === 'sun') {
      if (date < '1800-01-01' || date > '2050-12-31') return missing('Outside the orbital model interval.');
      return distance(
        [separation('earth', id, date)],
        'elements',
        b.kind === 'moon' ? 'Approximation using the distance to the parent. ' + model : model,
        imperial,
        date,
      );
    }
    return missing('No geocentric moon position in this snapshot.');
  }
  if (!b.distance) return missing();
  const [ly, p, m, l, r] = b.distance;
  const km: Measure = [ly * LY, p == null ? null : p * LY, m == null ? null : m * LY, l, r];
  const dated = b.sources.includes('horizons');
  const source =
    b.galaxy?.distanceSource ??
    (dated
      ? 'horizons'
      : b.archiveDistance
        ? 'near'
        : (b.sources.find((x) => ['ssun', 'near', 'archive', 'starlabels'].includes(x)) ?? b.sources[0]));
  const note = dated
    ? 'JPL Horizons geometric range at 00:00 TDB.'
    : b.id === 'milky-way'
      ? 'Distance to the galactic center.'
      : b.id === 'solar-system'
        ? 'Earth is inside this system.'
        : b.kind === 'galaxy'
          ? b.galaxy?.adopted
            ? 'Adopted host distance. No independent measurement in this catalog.'
            : 'Approximate galaxy distance.'
          : 'Catalog distance to the system or host.';
  const result = distance(km, source, note, imperial, dated ? '2026-12-12' : undefined);
  if (b.archiveDistance)
    return {
      ...result,
      note: 'NASA Science gives 8.3 ly for Lalande 21185. The composite archive lists a conflicting distance.',
      archive_light_years: quantity(b.archiveDistance, 'ly', 'archive'),
    };
  return result;
}

export function metrics(b: Body, options: Options) {
  const distance_from_earth = fromEarth(b, options);
  if (b.kind === 'system') return { distance_from_earth };
  if (b.galaxy) {
    const g = b.galaxy;
    const mw = byId.get('milky-way')!.galaxy!;
    const relative = (m: Measure | undefined, base: Measure | undefined) =>
      m && base && g !== mw ? round(m[0] / base[0]) : undefined;
    return {
      distance_from_earth,
      diameter: {
        ...quantity(g.diameter, 'ly', g.diameterSource),
        relative_to_milky_way: relative(g.diameter, mw.diameter),
        basis: g.diameterBasis,
      },
      mass: { ...quantity(g.mass, 'solar masses', g.massSource), relative_to_milky_way: relative(g.mass, mw.mass) },
      star_estimate: g.starText
        ? {
            ...missing('Only a qualitative estimate is available.'),
            unit: 'stars',
            description: g.starText,
            source: g.messier,
          }
        : { ...quantity(b.estimate, 'stars', g.messier ?? 'gal'), upper_bound: g.starsMax },
      ...(g === mw
        ? {
            age: quantity(g.age, 'years', 'milkyway'),
            sun_distance_from_center: quantity(b.distance, 'ly', 'milkyway'),
          }
        : {
            apparent_magnitude: {
              ...quantity(g.magnitude, 'mag', g.magnitudeSource),
              basis:
                g.magnitude && !g.messier
                  ? g.magnitudeSource === 'lvdb'
                    ? 'V band, extinction corrected'
                    : 'V band'
                  : undefined,
            },
          }),
      ...(g.stellar
        ? {
            stellar_mass: {
              ...quantity(g.stellar, 'solar masses', 'lvdb'),
              basis: 'Estimated from luminosity assuming a stellar mass-to-light ratio of 2 in solar units.',
            },
          }
        : {}),
      ...(g.enclosed
        ? {
            mass_within_half_light_radius: {
              ...quantity(g.enclosed, 'solar masses', 'lvdb'),
              basis: 'Dynamical mass within the three-dimensional half-light radius (Wolf et al. 2010).',
            },
          }
        : {}),
      ...(g.halfLight
        ? { half_light_radius: { ...quantity(g.halfLight, 'ly', 'lvdb'), basis: 'Projected half-light radius' } }
        : {}),
    };
  }
  const { imperial } = options;
  const main = b.sources[0];
  const solarMoon = main === 'orbits';
  const physical = solarMoon ? 'satellite' : main;
  const radiusSource = b.sheetRadius ? 'moonsheets' : physical;
  const length = imperial ? 'mi' : 'km',
    factor = imperial ? 1 / mile : 1;
  const gravity = imperial ? 'ft/s²' : 'm/s²';
  const temp = imperial ? '°F' : 'K';
  const tempScale = imperial ? 1.8 : 1,
    offset = imperial ? -459.67 : 0;
  const tempSource = b.sources.includes('galilean')
    ? 'galilean'
    : ['moon', 'pluto'].includes(b.id)
      ? 'summary'
      : (b.air?.source ?? main);
  const ratio = (measure: Measure | undefined, key: 'radius' | 'mass' | 'gravity' | 'day' | 'year') => {
    if (!measure) return {};
    const refs = key === 'radius' || key === 'mass' ? ['earth', 'jupiter', 'sun'] : ['earth'];
    return Object.fromEntries(refs.map((id) => ['relative_to_' + id, round(measure[0] / byId.get(id)![key]![0])]));
  };
  // Only derive nominal gravity for an unrestricted mass and radius.
  const g: Measure | undefined =
    b.mass && b.radius && !b.mass[3] && !b.radius[3] && (!b.massKind || b.massKind === 'Mass' || solarMoon)
      ? [(6.6743e-11 * b.mass[0]) / (b.radius[0] * 1000) ** 2]
      : undefined;
  const acceleration = b.gravity ?? g;
  return {
    radius: {
      ...quantity(b.radius, length, radiusSource, factor),
      ...ratio(b.radius, 'radius'),
      basis: b.sheetRadius ? 'NASA fact sheet estimate' : undefined,
    },
    diameter: {
      ...quantity(b.radius, length, radiusSource, 2 * factor),
      ...ratio(b.radius, 'radius'),
      basis: b.sheetRadius ? 'NASA fact sheet estimate' : undefined,
    },
    mass: {
      ...quantity(
        b.mass,
        imperial ? 'lb' : 'kg',
        solarMoon && b.massKind ? 'moonsheets' : physical,
        imperial ? 1 / 0.45359237 : 1,
      ),
      ...ratio(b.mass, 'mass'),
      basis: b.massKind ?? (solarMoon && b.mass ? 'GM divided by G' : undefined),
    },
    gravity: {
      ...quantity(acceleration, gravity, b.gravity ? physical : 'constants', imperial ? 1 / 0.3048 : 1),
      ...ratio(acceleration, 'gravity'),
      basis: b.gravity
        ? 'equatorial'
        : g
          ? 'Computed from G, mass and radius. Input errors are not propagated.'
          : undefined,
    },
    day: {
      ...quantity(b.day, 'h', ['moon', 'charon'].includes(b.id) ? 'sheets' : solarMoon ? 'moonsheets' : main),
      ...ratio(b.day, 'day'),
      basis: solarMoon && b.day && b.day[0] === b.year![0] * 24 ? 'synchronous rotation' : 'rotation period',
      retrograde: b.retrograde,
    },
    solar_day: b.solarDay ? quantity(b.solarDay, 'h', 'summary') : undefined,
    year:
      b.kind === 'star' && !b.year
        ? undefined
        : {
            ...quantity(b.year, 'd', b.id === 'sun' ? 'ssun' : main),
            ...ratio(b.year, 'year'),
            basis: b.id === 'sun' ? 'galactic orbit' : b.kind === 'moon' ? 'orbit around parent' : 'orbital period',
          },
    temperature: {
      ...quantity(b.temp, temp, tempSource, tempScale, offset),
      basis: b.tempKind,
      ...(b.range ? { surface_range: b.range.map((v) => quantity([v], temp, 'sheets', tempScale, offset)) } : {}),
    },
    distance_from_earth,
  };
}
export function environment(b: Body, imperial: boolean) {
  if (b.kind === 'system' || b.kind === 'galaxy' || (b.kind === 'star' && !b.air)) return {};
  const a = b.air;
  const unknown = b.type === 'exoplanet' ? missing('No peer-reviewed detection included for this planet.') : missing();
  if (!a) return { atmosphere: unknown, weather: unknown };
  return {
    atmosphere: {
      composition: Object.entries(a.gases).map(([gas, v]) => ({
        gas,
        ...quantity(v === null ? undefined : [v], '%', a.source),
      })),
      basis:
        b.id === 'sun'
          ? 'photospheric number fractions'
          : b.id === 'earth'
            ? 'dry air by volume'
            : 'selected constituents by volume where available',
      source: a.source,
      surface_pressure:
        b.kind === 'star'
          ? undefined
          : a.pressure === null
            ? b.id === 'titan'
              ? missing()
              : undefined
            : {
                ...quantity([a.pressure], imperial ? 'psi' : 'Pa', a.source, imperial ? 1 / 6894.757293168 : 1),
                limit: b.id === 'mercury' ? 'upper' : undefined,
                basis: b.id === 'moon' ? 'night' : 'representative',
              },
    },
    weather: a.weather
      ? {
          description: a.weather,
          sources: [...new Set([a.source, a.page])],
          wind_up_to: quantity(
            a.wind == null ? undefined : [a.wind],
            imperial ? 'mph' : 'm/s',
            a.source,
            imperial ? 3.6 / mile : 1,
          ),
        }
      : b.kind === 'star'
        ? undefined
        : unknown,
  };
}
