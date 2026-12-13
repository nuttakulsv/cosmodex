import { Heap } from '../src/lib/heap.ts';

// The travel network. Each placed system links to its nearest neighbors and to the edges of a minimum spanning tree,
// so every system is reachable and the tree gives the smallest possible longest jump between any two systems.
export const neighbors = 12,
  landmarks = 16;
// Math.sin and Math.cos can differ in the last bit between CPU architectures. A Taylor series uses only basic arithmetic,
// which IEEE 754 rounds the same way everywhere, so the file rebuilds byte for byte. Thirty terms are exact to 1e-16 for |x| ≤ π.
export function sinCos(degrees) {
  const x = ((((degrees % 360) + 540) % 360) - 180) * (Math.PI / 180);
  let sin = 0,
    cos = 0,
    term = 1;
  for (let k = 0; k < 30; k++) {
    if (k % 2) sin += k % 4 === 1 ? term : -term;
    else cos += k % 4 === 0 ? term : -term;
    term = (term * x) / (k + 1);
  }
  return [sin, cos];
}
export function network(rows, version) {
  const placed = [rows.find((b) => b.id === 'solar-system'), ...rows.filter((b) => b.kind === 'system' && b.coords && b.distance)];
  const n = placed.length;
  // Light-years on J2000 equatorial axes with the Sun at the origin.
  const xyz = new Float64Array(3 * n);
  placed.forEach((b, i) => {
    if (!i) return;
    const [[sinRa, cosRa], [sinDec, cosDec]] = b.coords.map(sinCos);
    const d = b.distance[0];
    xyz.set([d * cosDec * cosRa, d * cosDec * sinRa, d * sinDec], 3 * i);
  });
  const far = (i, j) => {
    const x = xyz[3 * i] - xyz[3 * j],
      y = xyz[3 * i + 1] - xyz[3 * j + 1],
      z = xyz[3 * i + 2] - xyz[3 * j + 2];
    return x * x + y * y + z * z;
  };
  const links = Array.from({ length: n }, () => new Set());
  const link = (i, j) => (links[i].add(j), links[j].add(i));
  // Brute-force neighbors and Prim's tree are O(n²), about 2 s for 13,000 systems. A k-d tree would suit ~50,000 or more.
  for (let i = 0; i < n; i++) {
    const best = [];
    for (let j = 0; j < n; j++) {
      if (j === i) continue;
      const d = far(i, j);
      if (best.length === neighbors && d >= best[neighbors - 1][0]) continue;
      let k = Math.min(best.length, neighbors - 1);
      for (; k > 0 && best[k - 1][0] > d; k--) best[k] = best[k - 1];
      best[k] = [d, j];
    }
    for (const [, j] of best) link(i, j);
  }
  const parent = new Int32Array(n).fill(-1),
    cost = new Float64Array(n).fill(Infinity),
    inTree = new Uint8Array(n);
  cost[0] = 0;
  for (let step = 0; step < n; step++) {
    let u = -1;
    for (let i = 0; i < n; i++) if (!inTree[i] && (u < 0 || cost[i] < cost[u])) u = i;
    inTree[u] = 1;
    if (parent[u] >= 0) link(u, parent[u]);
    for (let v = 0; v < n; v++) {
      if (inTree[v]) continue;
      const d = far(u, v);
      if (d < cost[v]) {
        cost[v] = d;
        parent[v] = u;
      }
    }
  }
  const offsets = new Int32Array(n + 1);
  links.forEach((s, i) => (offsets[i + 1] = offsets[i] + s.size));
  const flat = Int32Array.from(links.flatMap((s) => [...s].sort((a, b) => a - b)));
  // Travel distances from landmarks spread far apart. By the triangle inequality, |d(L, goal) - d(L, v)| never
  // overestimates the travel from v to the goal, so A* can use it to skip systems that lead away from the goal.
  const travel = (start) => {
    const d = new Float64Array(n).fill(Infinity),
      open = new Heap();
    d[start] = 0;
    open.push(0, start);
    while (open.size) {
      const u = open.pop();
      for (let k = offsets[u]; k < offsets[u + 1]; k++) {
        const v = flat[k],
          t = d[u] + Math.sqrt(far(u, v));
        if (t < d[v]) {
          d[v] = t;
          open.push(t, v);
        }
      }
    }
    return d;
  };
  const marks = new Float32Array(landmarks * n),
    nearest = new Float64Array(n).fill(Infinity);
  let mark = 0;
  for (let l = -1; l < landmarks; l++) {
    const d = travel(mark);
    if (l >= 0) marks.set(d, l * n);
    // The first pass only finds the system farthest from the Sun. Each next landmark is farthest from the Sun and those chosen.
    for (let i = 0; i < n; i++) nearest[i] = l < 0 ? d[i] : Math.min(nearest[i], d[i]);
    for (let i = 0; i < n; i++) if (nearest[i] > nearest[mark]) mark = i;
  }
  // Layout: 16-byte snapshot version, node, link and landmark counts, padding, coordinates, tree parents,
  // link offsets, links and landmark distances.
  const head = Buffer.alloc(32);
  head.write(version, 0, 'ascii');
  head.writeUInt32LE(n, 16);
  head.writeUInt32LE(flat.length, 20);
  head.writeUInt32LE(landmarks, 24);
  return Buffer.concat([head, ...[xyz, parent, offsets, flat, marks].map((a) => Buffer.from(a.buffer))]);
}
