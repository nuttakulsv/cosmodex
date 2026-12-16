// Packs the star systems of the travel network for the Godot explorer in godot/.
import { gunzipSync } from 'node:zlib';
import { readFileSync, writeFileSync } from 'node:fs';
import { localAssets } from './local-assets.mjs';
import { children, planetCount, summary } from '../src/lib/catalog.ts';
import { load } from '../src/lib/travel.ts';

// J2000 equatorial to galactic axes: x toward the galactic center, z toward the north galactic pole.
const galactic = [
  [-0.0548755604162154, -0.873437090234885, -0.4838350155487132],
  [0.4941094278755837, -0.4448296299600112, 0.7469822444972189],
  [-0.8676661490190047, -0.1980763734312015, 0.4559837761750669],
];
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
if (import.meta.main) {
  const data = await godotData();
  writeFileSync('godot/data/universe.bin', data);
  console.log('Wrote godot/data/universe.bin, ' + data.length + ' bytes');
}
