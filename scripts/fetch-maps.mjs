// Downloads the surface maps listed in data/maps/sources.json and stores each as a JPEG of at most
// 2048 × 1024 in data/maps, recording the original's size and SHA-256. Resizing uses macOS sips.
// The stored maps are committed, so builds and tests never need this script or the network.
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join } from 'node:path';

const ledger = 'data/maps/sources.json';
const maps = JSON.parse(readFileSync(ledger, 'utf8'));
const only = process.argv.slice(2);
const dir = mkdtempSync(join(tmpdir(), 'cosmodex-maps-'));
for (const map of maps) {
  if (only.length && !only.includes(map.name)) continue;
  const res = await fetch(map.url);
  const type = res.headers.get('content-type') ?? '';
  if (!res.ok || !type.startsWith('image/')) throw Error(map.url + ' returned ' + res.status + ' ' + type);
  const data = Buffer.from(await res.arrayBuffer());
  const sha256 = createHash('sha256').update(data).digest('hex');
  if (map.sha256 && map.sha256 !== sha256) throw Error(map.name + ' changed at the source: ' + sha256);
  Object.assign(map, { bytes: data.length, sha256 });
  const original = join(dir, map.name + extname(new URL(map.url).pathname));
  writeFileSync(original, data);
  // Larger maps are reduced to 2048 × 1024; smaller ones keep their size.
  const info = execFileSync('sips', ['-g', 'pixelWidth', original], { encoding: 'utf8' });
  const resize = Number(/pixelWidth: (\d+)/.exec(info)[1]) > 2048 ? ['-z', '1024', '2048'] : [];
  const out = 'data/maps/' + map.name + '.jpg';
  execFileSync('sips', ['-s', 'format', 'jpeg', '-s', 'formatOptions', '82', ...resize, original, '--out', out], { stdio: 'ignore' });
  console.log(map.name.padEnd(10) + data.length.toLocaleString('en-US').padStart(12) + ' bytes  ' + map.url);
}
writeFileSync(ledger, JSON.stringify(maps, null, 2) + '\n');
