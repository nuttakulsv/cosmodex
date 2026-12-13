import { localAssets } from './local-assets.mjs';
import { performance } from 'node:perf_hooks';
import { threadCpuUsage, memoryUsage } from 'node:process';

const start = performance.now();
const { default: app } = await import('../src/index.ts');
// Account for Node's lazy web API initialization separately from the first application request.
const init = new Request('https://example.org/');
await new Response(init.url).arrayBuffer();
const iterations = Number(process.argv[2] ?? 100);
if (!Number.isInteger(iterations) || iterations < 1) throw new Error('Provide a positive iteration count.');
const startup = performance.now() - start;
const heap = () => (memoryUsage().heapUsed / 1048576).toFixed(1);
console.log('Node import and initialization ' + startup.toFixed(2) + ' ms, heap ' + heap() + ' MiB');
console.log('Main thread CPU ms/request, first, warm p50, p95, p99 (' + iterations + ' runs), bytes');
const cases = [];
function add(path, options, status = 200, label = path) {
  cases.push({ path, options, status, label });
}
for (const path of [
  '/',
  '/openapi.json',
  '/llms.txt',
  '/v1/health',
  '/v1/dataset',
  '/v1/fields',
  '/v1/planets/earth/details',
  '/v1/planets/kepler-452-b/details',
  '/v1/planets/hd-189733-b/details',
  '/v1/planets/trappist-1-e/solutions',
  '/v1/stars/trappist-1/details',
  '/v1/stars/trappist-1/solutions',
  '/v1/moons/titan/details',
  '/v1/galaxies',
  '/v1/galaxies?limit=100&cursor=100',
  '/v1/galaxies?parent=andromeda',
  '/v1/galaxies/milky-way',
  '/v1/galaxies/andromeda?locale=ja',
  '/v1/systems?has_planets=true&limit=100',
  '/v1/systems/solar-system?depth=moons',
  '/v1/systems/proxima-centauri',
  '/v1/stars/sun',
  '/v1/planets/saturn?limit=100&cursor=100',
  '/v1/planets/kepler-452-b',
  '/v1/moons/titan?locale=ar',
  '/v1/search?q=proxmia',
  '/v1/search?q=halley',
  '/v1/asteroids?limit=100&cursor=150',
  '/v1/asteroids/433',
  '/v1/comets/halley',
  '/v1/deep-sky/m42',
  '/v1/pulsars/psr-b0531-21',
  '/v1/black-holes/gw150914',
  '/v1/planets/mars/prompt',
  '/v1/asteroids/433/prompt',
  '/v1/compare?ids=earth,mars,kepler-452-b',
  '/v1/distance?from=earth&to=mars',
  '/v1/route?from=earth&to=trappist-1',
  '/v1/route?from=sun&to=kepler-452',
  '/v1/route?from=sun&to=kepler-814',
  '/v1/route?from=sun&to=trappist-1&max_jump_ly=10',
  '/v1/explore?from=earth&limit=100',
  '/v1/explore?from=trappist-1&has_planets=true&limit=100',
  '/v1/sky?lat=13.7563&lon=100.5018&at=2026-12-13T14:00Z',
  '/v1/sky?lat=13.7563&lon=100.5018&at=2026-12-13T14:00Z&min_altitude=-90&limit=500',
  '/v1/sky/catalog',
])
  add(path);
add('/v1/search?q=' + 'z'.repeat(80));
add('/v1/dataset', { headers: { 'if-none-match': '*' } }, 304, 'dataset revalidation');
add('/v1/compare?ids=earth', undefined, 400);
for (const { path, options, status, label } of cases) {
  const run = async () => {
    const before = threadCpuUsage();
    const res = await app.request(path, options, { ASSETS: localAssets });
    const bytes = (await res.arrayBuffer()).byteLength;
    const cpu = threadCpuUsage(before);
    if (res.status !== status) throw new Error(label + ' returned ' + res.status);
    return { ms: (cpu.user + cpu.system) / 1000, bytes };
  };
  const first = await run();
  for (let n = 0; n < 5; n++) await run();
  const samples = [];
  for (let n = 0; n < iterations; n++) samples.push((await run()).ms);
  samples.sort((a, b) => a - b);
  const quantile = (p) => samples[Math.ceil(p * iterations) - 1];
  console.log(
    [first.ms, quantile(0.5), quantile(0.95), quantile(0.99)].map((n) => n.toFixed(3).padStart(8)).join(' '),
    String(first.bytes).padStart(7),
    label.slice(0, 80),
  );
}
console.log('Final heap ' + heap() + ' MiB. Node estimates exclude network and platform bindings.');
