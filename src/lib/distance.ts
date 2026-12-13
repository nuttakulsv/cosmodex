import elements from '../data/elements.json' with { type: 'json' };

export const AU = 149597870.7;
export const C = 299792.458;
export const LY = C * 86400 * 365.25;
export const planets = Object.keys(elements);
const radians = Math.PI / 180;

// JPL table 1. Earth is the Earth-Moon barycenter. Approximate TDB with UTC.
export function position(id: string, date: string) {
  if (id === 'sun') return [0, 0, 0];
  const t = (Date.parse(date) - Date.UTC(2000, 0, 1, 12)) / 86400000 / 36525;
  const row = elements[id as keyof typeof elements];
  const [a, e, i, L, peri, node] = row.slice(0, 6).map((base, j) => (base + row[j + 6] * t) * (j < 2 ? 1 : radians));
  const m = (L - peri) % (2 * Math.PI);
  let E = m;
  for (let iteration = 0; iteration < 10; iteration++) {
    const delta = (E - e * Math.sin(E) - m) / (1 - e * Math.cos(E));
    E -= delta;
    if (Math.abs(delta) < 1e-12) break;
  }
  const x = a * (Math.cos(E) - e);
  const y = a * Math.sqrt(1 - e * e) * Math.sin(E);
  const w = peri - node;
  const u = x * Math.cos(w) - y * Math.sin(w);
  const v = x * Math.sin(w) + y * Math.cos(w);
  return [
    u * Math.cos(node) - v * Math.cos(i) * Math.sin(node),
    u * Math.sin(node) + v * Math.cos(i) * Math.cos(node),
    v * Math.sin(i),
  ];
}
export function separation(from: string, to: string, date: string) {
  const a = position(from, date),
    b = position(to, date);
  return Math.hypot(...a.map((v, j) => v - b[j])) * AU;
}
export const model =
  'Approximate geometric separation at 00:00 UTC. Earth represents the Earth-Moon barycenter. UTC approximates TDB.';
