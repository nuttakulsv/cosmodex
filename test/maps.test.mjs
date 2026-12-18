import { describe, expect, it } from 'vitest';
import { readFileSync, readdirSync } from 'node:fs';

const looks = JSON.parse(readFileSync('src/data/looks.json', 'utf8'));
const ledger = JSON.parse(readFileSync('data/maps/sources.json', 'utf8'));
const files = readdirSync('data/maps').filter((f) => f.endsWith('.jpg'));

// Width and height from the first start-of-frame marker of a JPEG.
function size(jpeg) {
  for (let at = 2; at < jpeg.length; at += 2 + jpeg.readUInt16BE(at + 2))
    if (jpeg[at + 1] >= 0xc0 && jpeg[at + 1] <= 0xc2) return [jpeg.readUInt16BE(at + 7), jpeg.readUInt16BE(at + 5)];
  return [];
}

describe('surface maps', () => {
  it('stores one sourced map for each map named by a look code', () => {
    const named = Object.values(looks).flatMap((code) => [...code.matchAll(/\bmap=([a-z]+)/g)].map((m) => m[1]));
    expect(files.map((f) => f.slice(0, -4)).sort()).toEqual([...new Set(named)].sort());
    expect(ledger.map((m) => m.name).sort()).toEqual(files.map((f) => f.slice(0, -4)).sort());
    for (const map of ledger) {
      expect(map.url).toMatch(/^https:\/\/[a-z.]*(?:nasa\.gov|usgs\.gov)\//);
      expect(map.credit).toBeTruthy();
      expect(map.sha256).toMatch(/^[0-9a-f]{64}$/);
    }
  });

  it('keeps every map whole-globe, at most 2048 pixels wide and under a megabyte and a half', () => {
    for (const file of files) {
      const jpeg = readFileSync('data/maps/' + file);
      const [width, height] = size(jpeg);
      expect(width, file).toBe(2 * height);
      expect(width, file).toBeLessThanOrEqual(2048);
      expect(jpeg.length, file).toBeLessThan(1_500_000);
    }
  });
});

describe('baked textures', () => {
  it('keeps one 1024×512 texture for each hand-written planet and moon', () => {
    const painted = Object.entries(looks).filter(([, code]) => /^(rock|gas) /.test(code)).map(([id]) => id + '.jpg');
    const baked = readdirSync('data/textures').filter((f) => f.endsWith('.jpg'));
    expect(baked.sort()).toEqual(painted.sort());
    for (const file of baked) {
      const jpeg = readFileSync('data/textures/' + file);
      expect(size(jpeg), file).toEqual([1024, 512]);
      expect(jpeg.length, file).toBeLessThan(400_000);
    }
  });
});
