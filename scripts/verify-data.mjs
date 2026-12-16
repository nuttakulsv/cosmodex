import { readFileSync, readdirSync, statSync } from 'node:fs';
import { digest, sources } from './sources.mjs';

export function verifyData(files) {
  for (const [path, expected] of Object.entries(files)) {
    if (!readFileSync(path).equals(Buffer.from(expected)))
      throw Error('Stale ' + path + '. Review the snapshot and run npm run import-data.');
  }
  const entries = (dir) =>
    readdirSync(dir, { recursive: true })
      .filter((path) => statSync(dir + '/' + path).isFile())
      .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  // The explorer build in assets/explore is checked for size and count but comes from godot/, not the snapshot.
  const all = entries('assets');
  const paths = all.filter((p) => !p.startsWith('explore/'));
  const expected = Object.keys(files)
    .filter((k) => k.startsWith('assets/'))
    .map((k) => k.slice(7))
    .sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));
  if (all.length >= 20000 || JSON.stringify(paths) !== JSON.stringify(expected))
    throw Error('Unexpected static asset inventory.');
  if (all.some((p) => statSync('assets/' + p).size >= 25 * 1024 * 1024)) throw Error('Oversized static asset.');
  const originals = entries('data/raw');
  if (JSON.stringify(originals) !== JSON.stringify(sources.map((s) => s.file).sort((a, b) => (a < b ? -1 : a > b ? 1 : 0))))
    throw Error('Raw file inventory differs from the source ledger.');
  let size = 0;
  for (const s of sources) {
    const data = readFileSync('data/raw/' + s.file);
    if (data.length > 25_000_000 || s.sha256 !== digest(data)) throw Error('Invalid raw source ' + s.file);
    size += data.length;
  }
  if (size > 100_000_000) throw Error('Raw snapshot exceeds 100 MB.');
  return size;
}
