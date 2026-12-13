import { byId, summary } from './catalog.ts';
import { readAsset, type Assets } from './details.ts';
import { position } from './distance.ts';
import { ApiError } from './validation.ts';

// Right ascension and declination in degrees, magnitude, B−V, system ID and name.
type Star = [number, number, number, number | null, string, string];
// Right ascension, declination, magnitude, type, name, Messier number and record path.
type Deep = [number, number, number | null, string, string, number, string];
type Catalog = { stars: Star[]; constellations: [string, number, number][]; deep_sky: Deep[] };
let cached: Catalog | undefined;
async function load(assets: Assets | undefined) {
  if (cached) return cached;
  const data = await readAsset<Catalog>(assets, '/sky.bin');
  if (!data) throw new ApiError(503, 'ASSET_UNAVAILABLE', 'The sky catalog is temporarily unavailable.');
  return (cached = data);
}

export const model =
  'Right ascension and declination are J2000. Altitude and azimuth precess them to the date and leave out proper motion, nutation, aberration and refraction. UTC stands in for UT1. Planets use the JPL approximate elements. The Moon uses the low-precision series of the Astronomical Almanac, good to about 0.3°, corrected for parallax. Near the horizon, refraction lifts objects by about 0.5°.';
const rad = Math.PI / 180;
const sin = (d: number) => Math.sin(d * rad),
  cos = (d: number) => Math.cos(d * rad);
const deg = (r: number) => r / rad;
const turn = (d: number) => ((d % 360) + 360) % 360;
const round = (v: number, places: number) => Math.round(v * 10 ** places) / 10 ** places;
const obliquity = 23.43929;
// An ecliptic J2000 vector to right ascension, declination and length.
function equatorial([x, y, z]: number[]) {
  const ye = y * cos(obliquity) - z * sin(obliquity),
    ze = y * sin(obliquity) + z * cos(obliquity);
  const r = Math.hypot(x, ye, ze);
  return { ra: turn(deg(Math.atan2(ye, x))), dec: deg(Math.asin(ze / r)), r };
}
const fromEcliptic = (lon: number, lat: number) => equatorial([cos(lat) * cos(lon), cos(lat) * sin(lon), sin(lat)]);
// IAU 1976 precession angles in degrees from J2000 to the mean equinox of date.
export function precession(t: number) {
  const s = (a: number, b: number, c: number) => (a * t + b * t * t + c * t * t * t) / 3600;
  return { zeta: s(2306.2181, 0.30188, 0.017998), z: s(2306.2181, 1.09468, 0.018203), theta: s(2004.3109, -0.42665, -0.041833) };
}
function precess(ra: number, dec: number, p: ReturnType<typeof precession>) {
  const a = sin(ra + p.zeta) * cos(dec);
  const b = cos(p.theta) * cos(dec) * cos(ra + p.zeta) - sin(p.theta) * sin(dec);
  const c = sin(p.theta) * cos(dec) * cos(ra + p.zeta) + cos(p.theta) * sin(dec);
  return [turn(deg(Math.atan2(a, b)) + p.z), deg(Math.asin(Math.max(-1, Math.min(1, c))))];
}
// The series gives the mean equinox of date. Subtracting general precession in longitude returns it to J2000.
function moon(jd: number) {
  const t = (jd - 2451545) / 36525;
  const lon =
    218.32 +
    481267.881 * t +
    6.29 * sin(135 + 477198.87 * t) -
    1.27 * sin(259.3 - 413335.36 * t) +
    0.66 * sin(235.7 + 890534.22 * t) +
    0.21 * sin(269.9 + 954397.74 * t) -
    0.19 * sin(357.5 + 35999.05 * t) -
    0.11 * sin(186.5 + 966404.03 * t);
  const lat =
    5.13 * sin(93.3 + 483202.02 * t) +
    0.28 * sin(228.2 + 960400.89 * t) -
    0.28 * sin(318.3 + 6003.15 * t) -
    0.17 * sin(217.6 - 407332.21 * t);
  const parallax =
    0.9508 +
    0.0518 * cos(135 + 477198.87 * t) +
    0.0095 * cos(259.3 - 413335.36 * t) +
    0.0078 * cos(235.7 + 890534.22 * t) +
    0.0028 * cos(269.9 + 954397.74 * t);
  return { lon: turn(lon - 1.396971 * t), lat, parallax };
}
const compass = ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'];
const phases: [number, string][] = [
  [10, 'new moon'],
  [80, 'waxing crescent'],
  [100, 'first quarter'],
  [170, 'waxing gibbous'],
  [190, 'full moon'],
  [260, 'waning gibbous'],
  [280, 'last quarter'],
  [350, 'waning crescent'],
  [360, 'new moon'],
];
function daylight(altitude: number) {
  if (altitude > -0.833) return 'day';
  if (altitude > -6) return 'civil twilight';
  if (altitude > -12) return 'nautical twilight';
  if (altitude > -18) return 'astronomical twilight';
  return 'night';
}
// Compact positions for drawing a chart in the browser.
export async function chart(assets: Assets | undefined) {
  const data = await load(assets);
  return {
    star_fields: ['right_ascension', 'declination', 'magnitude', 'color_index', 'system_id', 'name'],
    stars: data.stars,
    constellation_fields: ['name', 'right_ascension', 'declination'],
    constellations: data.constellations,
    deep_sky_fields: ['right_ascension', 'declination', 'magnitude', 'type', 'name', 'messier', 'record_path'],
    deep_sky: data.deep_sky,
    note: 'J2000 coordinates in degrees. Names are in English.',
    sources: ['bsc', 'wgsn', 'ngc', 'ngcaddendum'],
  };
}
export type SkyOptions = {
  lat: number;
  lon: number;
  at: Date;
  maxMagnitude: number;
  minAltitude: number;
  limit: number;
  locale: string;
};
export async function sky(assets: Assets | undefined, o: SkyOptions) {
  const data = await load(assets);
  const iso = o.at.toISOString();
  const jd = o.at.getTime() / 86400000 + 2440587.5;
  const lst = turn((18.697374558 + 24.06570982441908 * (jd - 2451545)) * 15 + o.lon);
  const angles = precession((jd - 2451545) / 36525);
  const where = (ra: number, dec: number, parallax = 0) => {
    const [ra1, dec1] = precess(ra, dec, angles);
    const h = lst - ra1;
    let alt = deg(Math.asin(sin(o.lat) * sin(dec1) + cos(o.lat) * cos(dec1) * cos(h)));
    const az = turn(deg(Math.atan2(-sin(h) * cos(dec1), sin(dec1) * cos(o.lat) - cos(dec1) * cos(h) * sin(o.lat))));
    alt -= parallax * cos(alt);
    return {
      right_ascension: round(ra, 4),
      declination: round(dec, 4),
      altitude: round(alt, 2),
      azimuth: round(az, 2),
      direction: compass[Math.round(az / 45) % 8],
    };
  };
  const label = (id: string, fallback?: string) => {
    const s = summary(byId.get(id)!, o.locale);
    return fallback && s.name_locale === 'en' ? { name: fallback, name_locale: 'en' } : { name: s.name, name_locale: s.name_locale };
  };
  const earth = position('earth', iso);
  const sunAt = equatorial(earth.map((v) => -v));
  const sunLon = turn(deg(Math.atan2(-earth[1], -earth[0])));
  const sun = { id: 'sun', ...label('sun'), ...where(sunAt.ra, sunAt.dec), record_url: '/v1/stars/sun' };
  const m = moon(jd),
    moonAt = fromEcliptic(m.lon, m.lat);
  const elongation = turn(m.lon - sunLon);
  const lit = (1 - cos(m.lat) * cos(elongation)) / 2;
  const luna = {
    id: 'moon',
    ...label('moon'),
    ...where(moonAt.ra, moonAt.dec, m.parallax),
    illumination: round(lit, 3),
    phase: phases.find(([limit]) => elongation < limit)![1],
    distance_km: Math.round(6378.14 / sin(m.parallax)),
    record_url: '/v1/moons/moon',
  };
  const planets = ['mercury', 'venus', 'mars', 'jupiter', 'saturn', 'uranus', 'neptune'].map((id) => {
    const p = position(id, iso);
    const v = equatorial(p.map((x, i) => x - earth[i]));
    return { id, ...label(id), ...where(v.ra, v.dec), distance_au: round(v.r, 4), record_url: '/v1/planets/' + id };
  });
  // Place every star, then translate names only for those returned.
  const visible: [Star, ReturnType<typeof where>][] = [];
  for (const s of data.stars) {
    if (s[2] > o.maxMagnitude) continue;
    const w = where(s[0], s[1]);
    if (w.altitude >= o.minAltitude) visible.push([s, w]);
  }
  visible.sort((a, b) => a[0][2] - b[0][2]);
  const stars = visible.slice(0, o.limit).map(([[, , magnitude, colorIndex, id, name], w]) => ({
    id,
    ...label(id, name),
    magnitude,
    color_index: colorIndex,
    ...w,
    record_url: '/v1/systems/' + id,
  }));
  const deep = data.deep_sky
    .map(([ra, dec, magnitude, type, name, number, path]) => ({
      id: 'm' + number,
      name,
      messier: number,
      type,
      magnitude,
      ...where(ra, dec),
      record_url: '/v1/' + path,
    }))
    .filter((d) => d.altitude >= o.minAltitude);
  const constellations = data.constellations
    .map(([name, ra, dec]) => ({ name, ...where(ra, dec) }))
    .filter((c) => c.altitude >= o.minAltitude);
  const up = (alt: number) => Math.round(alt) + '° up in the ';
  const highlights = [
    sun.altitude > -0.833
      ? 'The Sun is ' + up(sun.altitude) + sun.direction + '. Stars and planets show after dusk.'
      : 'The Sun is ' + Math.round(-sun.altitude) + '° below the horizon (' + daylight(sun.altitude) + ').',
    luna.altitude > 0
      ? 'The Moon is ' + Math.round(lit * 100) + '% lit (' + luna.phase + '), ' + up(luna.altitude) + luna.direction + '.'
      : 'The Moon is below the horizon (' + luna.phase + ', ' + Math.round(lit * 100) + '% lit).',
    ...planets
      .filter((p) => p.altitude > 5)
      .sort((a, b) => b.altitude - a.altitude)
      .map((p) => p.name + ' is ' + up(p.altitude) + p.direction + '.'),
  ];
  const star = visible.find(([, w]) => w.altitude > 10);
  if (star)
    highlights.push(label(star[0][4], star[0][5]).name + ' is the brightest star up, ' + up(star[1].altitude) + star[1].direction + '.');
  const target = deep
    .filter((d) => d.altitude > 25 && d.magnitude !== null)
    .sort((a, b) => a.magnitude! - b.magnitude!)[0];
  if (target)
    highlights.push(
      (target.name === 'M' + target.messier ? target.name : target.name + ' (M' + target.messier + ')') +
        ' is ' +
        up(target.altitude) +
        target.direction +
        '.',
    );
  return {
    at: iso,
    location: { latitude: o.lat, longitude: o.lon },
    local_sidereal_time_hours: round(lst / 15, 4),
    daylight: daylight(sun.altitude),
    highlights,
    sun,
    moon: luna,
    planets,
    stars,
    star_count: visible.length,
    deep_sky: deep,
    constellations,
    model,
    sources: ['bsc', 'wgsn', 'ngc', 'ngcaddendum', 'elements', 'constants'],
  };
}
