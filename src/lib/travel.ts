import dataset from '../data/dataset.json' with { type: 'json' };
import { byId, systems } from './catalog.ts';
import type { Assets } from './details.ts';
import { Heap } from './heap.ts';
import type { Body } from './types.ts';
import { ApiError } from './validation.ts';

export const network =
  'Each system with a catalog position links to its 12 nearest neighbors and to the edges of a minimum spanning tree, which keeps every system reachable. Positions combine J2000 coordinates with catalog distances. Stellar motion and distance uncertainty are ignored.';
// Landmark distances are stored as 32-bit floats. Subtracting this bound on their rounding keeps the estimate below the true travel.
const rounding = 0.01;
export type Net = {
  nodes: Body[];
  xyz: Float64Array;
  parent: Int32Array;
  depth: Int32Array;
  offsets: Int32Array;
  links: Int32Array;
  landmarks: Float32Array[];
};
// Immutable data built from one asset, shared by later requests in this isolate.
let cached: Net | undefined;
export async function load(assets: Assets | undefined): Promise<Net> {
  if (cached) return cached;
  const nodes = [byId.get('solar-system')!, ...systems.filter((b) => b.coords && b.distance)];
  let buf: ArrayBuffer | undefined;
  try {
    const res = await assets?.fetch(new Request('https://assets.local/travel.bin'));
    if (res?.ok) buf = await res.arrayBuffer();
  } catch {
    /* Fall through to the retryable error. */
  }
  const [n, m, l] = buf && buf.byteLength >= 32 ? new Uint32Array(buf, 16, 3) : [-1, 0, 0];
  if (
    !buf ||
    new TextDecoder().decode(new Uint8Array(buf, 0, 16)) !== dataset.version ||
    n !== nodes.length ||
    buf.byteLength !== 32 + 28 * n + 4 * (n + 1) + 4 * m + 4 * l * n
  )
    throw new ApiError(503, 'ASSET_UNAVAILABLE', 'The travel network is temporarily unavailable.');
  let at = 32;
  const take = <T extends Float64Array | Float32Array | Int32Array>(
    Type: new (b: ArrayBuffer, o: number, l: number) => T,
    length: number,
  ) => {
    const a = new Type(buf, at, length);
    at += a.byteLength;
    return a;
  };
  const xyz = take(Float64Array, 3 * n),
    parent = take(Int32Array, n),
    offsets = take(Int32Array, n + 1),
    links = take(Int32Array, m),
    landmarks = Array.from({ length: l }, () => take(Float32Array, n));
  const depth = new Int32Array(n).fill(-1);
  depth[0] = 0;
  for (let i = 0; i < n; i++) {
    const chain = [];
    let k = i;
    for (; depth[k] < 0; k = parent[k]) chain.push(k);
    for (let d = depth[k]; chain.length; ) depth[chain.pop()!] = ++d;
  }
  return (cached = { nodes, xyz, parent, depth, offsets, links, landmarks });
}
export function place(net: Net, b: Body, field: string) {
  const i = net.nodes.indexOf(b);
  if (i < 0) throw new ApiError(404, 'NO_POSITION', 'This system has no catalog position and distance.', field);
  return i;
}
export function gap({ xyz }: Net, i: number, j: number) {
  const x = xyz[3 * i] - xyz[3 * j],
    y = xyz[3 * i + 1] - xyz[3 * j + 1],
    z = xyz[3 * i + 2] - xyz[3 * j + 2];
  return Math.sqrt(x * x + y * y + z * z);
}
// The longest jump on the tree path. No route anywhere can make its longest jump shorter.
export function minJump(net: Net, a: number, b: number) {
  let most = 0;
  while (a !== b) {
    if (net.depth[a] < net.depth[b]) [a, b] = [b, a];
    most = Math.max(most, gap(net, a, net.parent[a]));
    a = net.parent[a];
  }
  return most;
}

export type Stop = { node: number; travel: number; jumps: number; via: number };
// Dijkstra settles systems in order of travel distance and stops when visit returns true. With a goal it becomes A*:
// the estimate never exceeds the remaining travel, so the goal's first settlement is its shortest route. The estimate is
// the larger of the straight line and the landmark bounds. A jump limit removes links, which only lengthens travel.
export function estimate(net: Net, goal: number) {
  const ends = net.landmarks.map((d) => d[goal]);
  return (i: number) => {
    let most = gap(net, i, goal);
    for (let k = 0; k < ends.length; k++) most = Math.max(most, Math.abs(ends[k] - net.landmarks[k][i]) - rounding);
    return most;
  };
}
function settle(net: Net, start: number, jump: number, visit: (stop: Stop) => boolean, goal = -1) {
  const n = net.nodes.length,
    travel = new Float64Array(n).fill(Infinity),
    from = new Int32Array(n).fill(-1),
    jumps = new Int32Array(n),
    done = new Uint8Array(n),
    open = new Heap();
  const h = goal < 0 ? () => 0 : estimate(net, goal);
  travel[start] = 0;
  open.push(h(start), start);
  let visited = 0;
  while (open.size) {
    const i = open.pop();
    if (done[i]) continue;
    done[i] = 1;
    visited++;
    if (visit({ node: i, travel: travel[i], jumps: jumps[i], via: from[i] })) break;
    for (let k = net.offsets[i]; k < net.offsets[i + 1]; k++) {
      const j = net.links[k],
        d = gap(net, i, j);
      if (done[j] || d > jump || travel[i] + d >= travel[j]) continue;
      travel[j] = travel[i] + d;
      from[j] = i;
      jumps[j] = jumps[i] + 1;
      open.push(travel[j] + h(j), j);
    }
  }
  const stop = (i: number): Stop => ({ node: i, travel: travel[i], jumps: jumps[i], via: from[i] });
  return { visited, stop };
}
export function explore(net: Net, start: number, jump: number, limit: number, keep: (b: Body) => boolean) {
  const found: Stop[] = [];
  const { visited } = settle(net, start, jump, (s) => {
    if (s.node !== start && keep(net.nodes[s.node])) found.push(s);
    return found.length === limit;
  });
  return { found, visited };
}
export function route(net: Net, start: number, goal: number, jump: number) {
  let reached = false;
  const { visited, stop } = settle(net, start, jump, (s) => (reached = s.node === goal), goal);
  if (!reached) return { path: null, visited };
  const path = [stop(goal)];
  while (path[0].via >= 0) path.unshift(stop(path[0].via));
  return { path, visited };
}
