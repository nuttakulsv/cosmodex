// Bakes data/textures/<id>.jpg, a 1024×512 equirectangular color map, for every hand-written rock or gas look.
// Godot paints them with the explorer's own shader, so it needs a display; this does not run in CI.
import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';

const godot = process.env.GODOT ?? '/Applications/Godot.app/Contents/MacOS/Godot';
const looks = JSON.parse(readFileSync('src/data/looks.json', 'utf8'));
const lines = Object.entries(looks).filter(([, code]) => /^(rock|gas) /.test(code));
const work = mkdtempSync(join(tmpdir(), 'textures-'));
const out = resolve('data/textures');
rmSync(out, { recursive: true, force: true });
mkdirSync(out);
writeFileSync(join(work, 'list.tsv'), lines.map(([id, code]) => id + '\t' + code).join('\n'));
const run = spawnSync(
  godot,
  ['--path', 'godot', '--script', resolve('scripts/bake-textures.gd'), '--resolution', '320x180', '--always-on-top', '--',
    'list=' + join(work, 'list.tsv'), 'out=' + out, 'maps=' + resolve('data/maps'), 'size=1024'],
  { stdio: 'inherit' },
);
rmSync(work, { recursive: true });
if (run.status !== 0) throw Error('Godot exited with ' + run.status);
console.log('Baked ' + lines.length + ' textures into data/textures');
