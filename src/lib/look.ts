// Look codes: one line of text that says how to draw a body, read by the 3D explorer.
// A code is a form followed by key=value settings, such as "rock colors=5b5955,d6d1c8 craters=.8".
// Notable bodies have hand-written codes in src/data/looks.json; every other body gets one from its measurements.
import written from '../data/looks.json' with { type: 'json' };
import type { Body } from './types.ts';

const ROCK = ['colors', 'scale', 'warp', 'relief', 'craters', 'crater', 'cracks', 'dots', 'sea', 'caps', 'clouds', 'spot'];
const DRESS = ['glow', 'haze', 'air', 'ring', 'tilt', 'shape', 'lumps', 'map', 'seed'];
export const lookKeys: Record<string, string[]> = {
  rock: [...ROCK, ...DRESS],
  gas: ['colors', 'bands', 'warp', 'dots', 'spot', ...DRESS],
  star: ['temp', 'cells', 'spots', 'corona', 'seed'],
  galaxy: ['form', 'arms', 'bar', 'bulge', 'wind', 'dust', 'knots', 'round', 'ring', 'jet', 'outflow', 'companion', 'here', 'view', 'seed'],
};
// Settings that may appear more than once, with the most each may appear.
export const lookRepeats: Record<string, number> = { spot: 8, crater: 4, ring: 4, companion: 2 };
const FORMS = ['spiral', 'elliptical', 'lenticular', 'irregular', 'dwarf', 'ring'];

/** Splits a code into its form and settings, and throws on anything the explorer would not understand. */
export function parseLook(code: string) {
  const [form, ...parts] = code.trim().split(/\s+/);
  const keys = lookKeys[form];
  if (!keys) throw new Error('Unknown form ' + form);
  const settings: [string, string[]][] = [];
  for (const part of parts) {
    const [key, value, extra] = part.split('=');
    if (!keys.includes(key) || value === undefined || extra !== undefined) throw new Error('Bad setting ' + part);
    if (settings.some(([k]) => k === key) && !lookRepeats[key]) throw new Error('Repeated ' + key);
    const values = value.split(',');
    for (const [k, v] of values.entries()) {
      // A map is named in lowercase letters; every other value is a number or a hex color.
      const named = key === 'form' ? FORMS.includes(v) : key === 'map' && k === 0 ? /^[a-z]+$/.test(v) : undefined;
      if (!(named ?? (/^-?(\d+\.?\d*|\.\d+)$/.test(v) || /^[0-9a-f]{6}$/.test(v)))) throw new Error('Bad value ' + part);
    }
    settings.push([key, values]);
  }
  for (const [key, most] of Object.entries(lookRepeats))
    if (settings.filter(([k]) => k === key).length > most) throw new Error('Too many ' + key);
  return { form, settings };
}

// A small stable number per ID, so a derived body looks the same every time.
function seedOf(id: string) {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  return (h >>> 0) % 9973;
}
const pick = <T>(list: T[], seed: number) => list[seed % list.length];
const num = (x: number) => String(Number(x.toFixed(2)));

const EARTH_KM = 6371.0084;
const EARTH_KG = 5.97217e24;
// Typical surface temperatures by spectral class, as in the star map.
const CLASS_TEMP: Record<string, number> = { O: 35000, B: 15000, A: 9000, F: 6800, G: 5600, K: 4400, M: 3200, D: 10000 };

/** A rough class for a planet from its size, mass and temperature, used for its look and its label. */
export function planetClass(b: Body) {
  const t = b.temp?.[0] ?? 300;
  const m = b.mass ? b.mass[0] / EARTH_KG : undefined;
  let r = b.radius ? b.radius[0] / EARTH_KM : undefined;
  // Without a radius, a mass-radius rule of thumb gives the size class.
  r ??= m === undefined ? 1 : m < 2 ? m ** 0.28 : Math.min(12, 0.8 * m ** 0.59);
  if (r >= 6 || (m ?? 0) >= 50)
    return t >= 2000 ? 'ultra-hot-jupiter' : t >= 1000 ? 'hot-jupiter' : t >= 300 ? 'warm-giant' : 'cold-giant';
  if (r >= 4 || (m ?? 0) >= 15) return 'ice-giant';
  if (r >= 2 || (m ?? 0) >= 8) return 'sub-neptune';
  if (t >= 1200) return 'lava-world';
  if (t < 180) return 'icy-world';
  return r >= 1.25 ? 'super-earth' : 'rocky-planet';
}

function planetLook(b: Body, seed: number) {
  const t = b.temp?.[0] ?? 300;
  const kind = planetClass(b);
  const s = ' seed=' + seed;
  const bands = 6 + (seed % 8);
  switch (kind) {
    case 'ultra-hot-jupiter':
      return `gas colors=2a0f08,5a1e0c,a3401a,ff8a3d bands=${bands} warp=.8 glow=ff6a2a,.9 air=ff9a5a,.5` + s;
    case 'hot-jupiter':
      return (
        'gas colors=' +
        pick(['1a1c2a,2c2f45,4a4c66,7a6f7f', '2a2220,4a3a30,6e5646,9a7a62', '1c2433,2e3d55,4d6482,7d93ad'], seed) +
        ` bands=${bands} warp=.6 glow=ff5a2a,.3 haze=.3,6a6070 air=8a9ac8,.4` +
        s
      );
    case 'warm-giant':
      return t < 500
        ? `gas colors=a9b4bf,cdd5dc,e6eaee,fafbfc bands=${bands} warp=.5 air=dfe8f0,.5` + s
        : `gas colors=1d3f7a,2f5fa6,5b8fd0,a9c8ef bands=${bands} warp=.4 haze=.25,8fb4e6 air=7fa8ff,.6` + s;
    case 'cold-giant':
      return (
        'gas colors=' +
        pick(['7d5a3c,c49a6c,e8d2b0,f4ead8', '8a6a4a,b8925e,dcc29a,efe3cc', '6f6255,a99880,d9cbb0,f1e9da'], seed) +
        ` bands=${bands + 4} warp=.6 dots=.3,f4efe6,2 air=e8dcc8,.4` +
        s
      );
    case 'ice-giant':
      return t < 200
        ? 'gas colors=3f7fa8,5aa0c4,8cc6dc,c4e6ef bands=6 warp=.3 haze=.5,9fd3e6 air=9fdcff,.6' + s
        : 'gas colors=5b7f9a,7f9fb4,a9c0cc,d6e1e6 bands=5 warp=.3 haze=.5,b9ccd6 air=c6dcef,.6' + s;
    case 'sub-neptune':
      return t < 800
        ? 'gas colors=6c8fa6,8fb0c0,b6cfd8,dde9ec bands=4 warp=.4 haze=.6,c3d8e0 air=cde6f2,.7' + s
        : 'gas colors=8a7a6a,a89a86,c9bca6,e6dccb bands=4 warp=.5 haze=.6,d8cbb4 glow=ff7a3a,.2 air=f0d8b0,.7' + s;
    case 'lava-world':
      return 'rock colors=1a1410,2b211b,3d322a,5a4a3e cracks=.8,ff7a2a craters=.1 relief=.6 glow=ff6a1a,1.2' + s;
    case 'icy-world':
      return 'rock colors=9aa8b4,bcc8d2,dde5ec,f7fafc cracks=.4,8a6f5a craters=.3 relief=.4' + s;
    default: {
      const palette =
        t >= 500
          ? '3b3029,6b5444,9a7a5e,c9a882'
          : t >= 300
            ? pick(['8a6a4a,b08a62,cfae86,e8d3b0', '6a4a3a,94664c,b98a6a,d9b494'], seed)
            : pick(['5d5650,857b70,ab9f90,cfc6b8', '4f5258,73777e,9a9ea4,c4c7cb'], seed);
      const caps = t < 260 ? ' caps=' + (50 + (seed % 20)) + ',eef2f6' : '';
      const air = kind === 'super-earth' ? ' air=c8d8f0,.35' : '';
      return `rock colors=${palette} craters=${num(0.2 + (seed % 5) / 10)} relief=.6${caps}${air}` + s;
    }
  }
}

function moonLook(b: Body, seed: number) {
  const r = b.radius?.[0] ?? 10;
  const s = ' seed=' + seed;
  if (r < 100) {
    const shape = `shape=1,${num(0.65 + (seed % 20) / 100)},${num(0.75 + (seed % 15) / 100)}`;
    const dark = ['jupiter', 'saturn', 'uranus', 'neptune'].includes(b.parent ?? '') && r < 50;
    return (
      `rock colors=${dark ? '222120,343230,48443f,5e5952' : '3a3633,5a5550,7a746c,9a948a'} craters=.7 relief=.9 lumps=.3 ` +
      shape +
      s
    );
  }
  return 'rock colors=8f9298,b4b6ba,d3d4d6,eeeeee craters=.8 relief=.6' + s;
}

function starLook(b: Body, seed: number) {
  const type = b.type ?? '';
  const letter = type[0] ?? 'G';
  // Brown dwarfs glow dimly through banded clouds.
  if ('LTY'.includes(letter))
    return (
      (letter === 'L'
        ? 'gas colors=3a0d0d,6e1a14,a8331d,d9662e bands=8 warp=.6 glow=ff4a1a,.8'
        : 'gas colors=2a0c2a,5a1a4a,8a3a6a,b46a8a bands=8 warp=.6 glow=d04a6a,.5') +
      ' seed=' +
      seed
    );
  const temp = Math.round(b.temp?.[0] ?? CLASS_TEMP[letter] ?? 5000);
  const supergiant = /(^|[^IV])(Ia|Iab|Ib|I)([^IV]|$)/.test(type.slice(1)) && !/III|II/.test(type);
  const giant = /III|II/.test(type);
  const cells = letter === 'D' || type.startsWith('W') ? 0 : supergiant ? 6 : giant ? 3 : /IV/.test(type) ? 1.5 : 1;
  // Starspots are mapped on cool dwarfs; giants show huge convection cells instead.
  const spots = cells !== 1 ? 0 : letter === 'M' ? 0.35 : letter === 'K' ? 0.2 : letter === 'G' ? 0.1 : 0;
  return `star temp=${temp} cells=${cells} spots=${spots} corona=1 seed=${seed}`;
}

// Hubble stage letters set the bulge, how tightly the arms wind and how many young clusters show.
const STAGES: Record<string, [number, number, number]> = {
  a: [0.45, 0.85, 0.1],
  ab: [0.38, 0.75, 0.2],
  b: [0.3, 0.65, 0.3],
  bc: [0.22, 0.55, 0.4],
  c: [0.15, 0.45, 0.5],
  cd: [0.1, 0.38, 0.55],
  d: [0.06, 0.3, 0.6],
  m: [0.03, 0.2, 0.6],
};
function galaxyLook(b: Body, seed: number) {
  const m = (b.galaxy?.morphology ?? '').split(' / ')[0].trim();
  const type = b.type;
  const s = ' seed=' + seed;
  const spiral = /^(\(R'?\))?S(A|AB|B|_AB)?(\(\w+\))?(a|ab|b|bc|c|cd|d|m)\b/.exec(m);
  if (/^(c?E|E\+)/.test(m)) {
    const flat = /E(\d)/.exec(m);
    return `galaxy form=elliptical round=${num(1 - (flat ? Number(flat[1]) : 1) / 10)}` + s;
  }
  if (/^S(A|AB|B)?0|^S0/.test(m) || type.includes('lenticular'))
    return `galaxy form=lenticular bulge=.45 bar=${/SB/.test(m) ? '.4' : '0'}` + s;
  if (spiral && !m.includes('Im')) {
    const [bulge, wind, knots] = STAGES[spiral[4]];
    const bar = spiral[2] === 'B' ? 0.5 : spiral[2] === 'AB' || spiral[2] === '_AB' ? 0.3 : 0;
    const arms = spiral[4] >= 'c' ? 2 + (seed % 3) : 2;
    return `galaxy form=spiral arms=${arms} bar=${bar} bulge=${bulge} wind=${wind} dust=.4 knots=${knots}` + s;
  }
  if (/^(I|dI|IB|BCD|Sm|SB\(s\)m)/.test(m) || /irregular|starburst|blue compact/.test(type))
    return `galaxy form=irregular round=${num(0.5 + (seed % 40) / 100)} knots=${/BCD|blue compact|starburst/.test(m + type) ? '.9' : '.5'}` + s;
  if (type.includes('ring')) return 'galaxy form=ring ring=.85 knots=.8 bulge=.15' + s;
  if (/spiral|Seyfert|interacting|edge-on|emission/.test(type)) {
    const bar = /barred/.test(type) ? 0.5 : 0;
    const view = type.includes('edge-on') ? ' view=85' : '';
    return `galaxy form=spiral arms=2 bar=${bar} bulge=.25 wind=.6 dust=.4 knots=.35${view}` + s;
  }
  if (type.includes('elliptical') && !type.includes('dwarf')) return 'galaxy form=elliptical round=.8' + s;
  return `galaxy form=dwarf round=${num(0.6 + (seed % 35) / 100)}` + s;
}

/** The look code for a galaxy, star, planet or moon: hand-written when there is one, otherwise derived. */
export function lookOf(b: Body) {
  const own = (written as Record<string, string>)[b.id];
  if (own) return own;
  const seed = seedOf(b.id);
  if (b.kind === 'galaxy') return galaxyLook(b, seed);
  if (b.kind === 'star') return starLook(b, seed);
  if (b.kind === 'moon') return moonLook(b, seed);
  if (b.kind === 'planet') return planetLook(b, seed);
  throw new Error('No look for ' + b.kind);
}
export const writtenLooks = written as Record<string, string>;
