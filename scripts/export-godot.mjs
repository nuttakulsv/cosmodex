// Packs the star systems of the travel network for the Godot explorer in godot/.
import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { localAssets } from './local-assets.mjs';
import { byId, children, galaxies, planetCount, summary } from '../src/lib/catalog.ts';
import { lookOf, planetClass } from '../src/lib/look.ts';
import { galactic, galaxyPosition } from '../src/lib/measure.ts';
import { load } from '../src/lib/travel.ts';
import elements from '../src/data/elements.json' with { type: 'json' };

// Blackbody colors in sRGB, after Mitchell Charity's table, for a few temperatures in kelvin.
const blackbody = [
  [2000, 255, 137, 18],
  [2500, 255, 161, 72],
  [3000, 255, 180, 107],
  [3500, 255, 196, 137],
  [4000, 255, 209, 163],
  [5000, 255, 228, 206],
  [6000, 255, 243, 239],
  [6500, 255, 249, 253],
  [7000, 245, 243, 255],
  [8000, 227, 233, 255],
  [10000, 204, 219, 255],
  [15000, 181, 205, 255],
  [30000, 159, 185, 255],
  [40000, 155, 176, 255],
];
function color(t) {
  const k = Math.max(blackbody[0][0], Math.min(blackbody.at(-1)[0], t));
  let i = 1;
  while (i < blackbody.length - 1 && k > blackbody[i][0]) i++;
  const [a, b] = [blackbody[i - 1], blackbody[i]];
  const f = (k - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map((c) => Math.round(a[c] + (b[c] - a[c]) * f) / 255);
}
// Typical surface temperature and luminosity, in solar units, by spectral class.
const classes = {
  O: [35000, 1e5],
  B: [15000, 500],
  A: [9000, 20],
  F: [6800, 3],
  G: [5600, 1],
  K: [4400, 0.3],
  M: [3200, 0.02],
  L: [2000, 1e-4],
  T: [1300, 1e-5],
  Y: [500, 1e-6],
  D: [10000, 1e-3],
};
const SUN_KM = 695700;
const fixed = (x, digits) => Number(x.toPrecision(digits));

export async function godotData() {
  const net = await load(localAssets);
  const n = net.nodes.length;
  // The brightest Bright Star Catalogue star of each system gives its color and luminosity.
  const sky = JSON.parse(gunzipSync(readFileSync('assets/sky.bin')));
  const bright = new Map();
  for (const [, , vmag, bv, system] of sky.stars)
    if (!bright.has(system) || bright.get(system)[0] > vmag) bright.set(system, [vmag, bv]);
  const xyz = new Float32Array(3 * n),
    rgb = new Float32Array(3 * n),
    lum = new Float32Array(n),
    temp = new Float32Array(n),
    planets = new Int32Array(n);
  const ids = [],
    en = [],
    th = [],
    types = [];
  net.nodes.forEach((system, i) => {
    const e = [0, 1, 2].map((k) => net.xyz[3 * i + k]);
    const g = galactic.map((row) => row[0] * e[0] + row[1] * e[1] + row[2] * e[2]);
    // Godot is y-up, so the north galactic pole points up and the galactic plane lies flat.
    [g[0], g[2], -g[1]].forEach((v, k) => (xyz[3 * i + k] = fixed(v, 7)));
    const stars = children(system).filter((b) => b.kind === 'star');
    const rank = (b) => 'OBAFGKMLTYD'.indexOf(b.type?.[0] ?? 'Z') + 1 || 99;
    const main = [...stars].sort((a, b) => rank(a) - rank(b))[0];
    const letter = classes[main?.type?.[0]] ? main.type[0] : null;
    const d = Math.hypot(...e);
    let t = main?.temp?.[0],
      l = main?.radius && t ? (main.radius[0] / SUN_KM) ** 2 * (t / 5772) ** 4 : undefined;
    const bsc = bright.get(system.id);
    if (bsc && d > 0) {
      const [vmag, bv] = bsc;
      if (bv !== null && !t) t = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62));
      l ??= 10 ** ((4.83 - (vmag - 5 * Math.log10(d / 3.26156 / 10))) / 2.5);
    }
    t ??= letter ? classes[letter][0] : 4000;
    l ??= letter ? classes[letter][1] : 0.1;
    if (i === 0) [t, l] = [5772, 1];
    temp[i] = Math.round(t);
    lum[i] = fixed(l, 4);
    color(t).forEach((v, k) => (rgb[3 * i + k] = v));
    planets[i] = i === 0 ? 8 : (planetCount.get(system.id) ?? 0);
    ids.push(system.id);
    en.push(system.name);
    th.push(i === 0 ? 'ระบบสุริยะ' : summary(system, 'th').name);
    types.push(main?.type && main.type !== 'star' ? main.type : '');
  });
  const strings = [ids, en, th, types].map((list) => {
    const bytes = Buffer.from(list.join('\n'));
    const size = Buffer.alloc(4);
    size.writeUInt32LE(bytes.length);
    return Buffer.concat([size, bytes]);
  });
  const header = Buffer.alloc(16);
  header.write('CDXE', 0, 'ascii');
  header.writeUInt32LE(1, 4);
  header.writeUInt32LE(n, 8);
  header.writeUInt32LE(net.links.length, 12);
  const raw = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
  return Buffer.concat([header, ...[xyz, rgb, lum, temp, planets, net.offsets, net.links].map(raw), ...strings]);
}
const strings = (list) => {
  const bytes = Buffer.from(list.join('\n'));
  const size = Buffer.alloc(4);
  size.writeUInt32LE(bytes.length);
  return Buffer.concat([size, bytes]);
};
const raw = (a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength);
const KINDS = { galaxy: 0, star: 1, planet: 2, moon: 3 };
const AU_KM = 149597870.7;
const SUN_KG = 1.98840987e30;

// Galaxies, then the stars, planets and moons of every system in the network, each after its parent.
export async function bodiesData() {
  const net = await load(localAssets);
  const list = galaxies.map((b) => [b, -1, -1]);
  net.nodes.forEach((system, k) => {
    const walk = (b, parent) => {
      const at = list.length;
      list.push([b, k, parent]);
      for (const c of children(b)) walk(c, at);
    };
    for (const star of children(system)) walk(star, -1);
  });
  const n = list.length;
  const ints = ['system', 'parent', 'kind', 'flags'].map(() => new Int32Array(n));
  const [radius, mass, temp, day, year, orbit, distance] = Array.from({ length: 7 }, () => new Float32Array(n));
  // Galaxies come first. Each gets its position from the Sun in light-years, on the same y-up galactic axes as universe.bin.
  const place = new Float32Array(3 * galaxies.length);
  const ids = [],
    en = [],
    th = [],
    types = [],
    looks = [];
  list.forEach(([b, system, parent], i) => {
    const kind = KINDS[b.kind];
    ints[0][i] = system;
    ints[1][i] = parent;
    ints[2][i] = kind;
    // Flags: 1 equilibrium temperature, 2 mass from a mass-radius rule, 4 mass is a minimum (M sin i), 8 galaxy with a position.
    const at = kind === 0 ? galaxyPosition(b)?.position_ly : undefined;
    ints[3][i] =
      (b.tempKind === 'equilibrium' ? 1 : 0) |
      (b.massKind === 'M-R relationship' ? 2 : 0) |
      (/sin/i.test(b.massKind ?? '') ? 4 : 0) |
      (at ? 8 : 0);
    if (at) {
      const g = galactic.map((row) => row[0] * at[0] + row[1] * at[1] + row[2] * at[2]);
      [g[0], g[2], -g[1]].forEach((v, k) => (place[3 * i + k] = v));
    }
    if (kind === 0) {
      radius[i] = (b.galaxy.diameter?.[0] ?? 0) / 2;
      mass[i] = b.galaxy.mass?.[0] ?? 0;
    } else {
      radius[i] = b.radius?.[0] ?? 0;
      mass[i] = b.mass?.[0] ?? 0;
    }
    temp[i] = b.temp?.[0] ?? 0;
    day[i] = (b.day?.[0] ?? 0) * (b.retrograde ? -1 : 1);
    year[i] = b.year?.[0] ?? 0;
    if (kind === 2) {
      // Semi-major axis from the JPL elements, or from the period and the host's mass by Kepler's third law.
      const host = byId.get(b.parent)?.mass?.[0];
      orbit[i] = elements[b.id]?.[0] ?? (b.year ? ((host ? host / SUN_KG : 1) * (b.year[0] / 365.25) ** 2) ** (1 / 3) : 0);
    } else if (kind === 3) orbit[i] = (b.axis?.[0] ?? 0) / AU_KM;
    distance[i] = b.distance?.[0] ?? 0;
    ids.push(b.id);
    en.push(b.name);
    th.push(summary(b, 'th').name);
    types.push(
      kind === 0
        ? (b.galaxy.morphology ?? '').split(' / ')[0]
        : kind === 2 && b.type === 'exoplanet'
          ? planetClass(b)
          : b.type,
    );
    looks.push(lookOf(b));
  });
  // Mean orbital elements and their rates per century for the planets and Pluto, JPL table 1.
  const planets = Object.keys(elements);
  const table = new Float64Array(planets.flatMap((id) => elements[id]));
  const header = Buffer.alloc(16);
  header.write('CDXB', 0, 'ascii');
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(n, 8);
  header.writeUInt32LE(planets.length, 12);
  return Buffer.concat([
    header,
    ...[...ints, radius, mass, temp, day, year, orbit, distance, place, table].map(raw),
    ...[ids, en, th, types, looks, planets].map(strings),
  ]);
}
if (import.meta.main) {
  for (const [file, data] of [
    ['godot/data/universe.bin', await godotData()],
    ['godot/data/bodies.bin', await bodiesData()],
  ]) {
    writeFileSync(file, data);
    console.log('Wrote ' + file + ', ' + data.length + ' bytes');
  }
}
