// Exports the Godot explorer for the web into assets/explore, served at /explore/.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { gzipSync } from 'node:zlib';

const godot = process.env.GODOT ?? '/Applications/Godot.app/Contents/MacOS/Godot';
rmSync('build/explore', { recursive: true, force: true });
rmSync('assets/explore', { recursive: true, force: true });
mkdirSync('build/explore', { recursive: true });
mkdirSync('assets/explore', { recursive: true });
execFileSync(godot, ['--headless', '--path', 'godot', '--export-release', 'Web', '../build/explore/index.html'], {
  stdio: 'inherit',
});
// Files over 25 MiB do not fit in static assets, and binary types are not compressed on the way out,
// so the engine and the data pack are stored gzipped and served with Content-Encoding: gzip.
const packed = new Set(['index.wasm', 'index.pck']);
for (const file of readdirSync('build/explore')) {
  if (packed.has(file))
    writeFileSync('assets/explore/' + file + '.gz', gzipSync(readFileSync('build/explore/' + file), { level: 9 }));
  else if (/^index\.(?:html|js|audio\.worklet\.js|audio\.position\.worklet\.js|icon\.png|apple-touch-icon\.png)$/.test(file))
    copyFileSync('build/explore/' + file, 'assets/explore/' + file);
}
for (const file of ['boot.js', 'boot.css']) copyFileSync('godot/web/' + file, 'assets/explore/' + file);
// Surface maps stay out of the data pack; the explorer fetches each one when its body opens.
for (const file of readdirSync('data/maps').filter((f) => f.endsWith('.jpg')))
  copyFileSync('data/maps/' + file, 'assets/explore/map-' + file);
for (const file of readdirSync('data/textures').filter((f) => f.endsWith('.jpg')))
  copyFileSync('data/textures/' + file, 'assets/explore/texture-' + file);
// Notices for the engine, its built-in components and the fonts, linked from the explorer's sources panel.
const notices = resolve('build/explore/engine-licenses.txt');
execFileSync(godot, ['--headless', '--path', 'godot', '-s', resolve('scripts/godot-licenses.gd'), '--', notices], {
  stdio: 'ignore',
});
const fonts = ['IBMPlexSansThai', 'Trirong'].map(
  (font) => font + ' font\n' + readFileSync('godot/fonts/OFL-' + font + '.txt', 'utf8'),
);
writeFileSync(
  'assets/explore/licenses.txt',
  ['CosmoDex Explorer includes the following software and fonts.', readFileSync(notices, 'utf8'), ...fonts].join('\n\n'),
);
for (const file of readdirSync('assets/explore').sort())
  console.log(file.padEnd(36) + readFileSync('assets/explore/' + file).length.toLocaleString('en-US') + ' bytes');
