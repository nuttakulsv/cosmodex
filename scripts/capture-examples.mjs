import { localAssets } from './local-assets.mjs';
import { writeFileSync } from 'node:fs';
import { createApp } from '../src/app.ts';
import { endpoints } from '../src/openapi.ts';

export async function capture() {
  const app = createApp(() => new Date('2026-12-12T00:00:00Z'));
  const examples = {};
  for (const e of endpoints) {
    const response = await app.request(e.sample, {}, { ASSETS: localAssets });
    if (!response.ok) throw Error(e.sample);
    const body = await response.json();
    // The full chart catalog is about half a megabyte, so its example keeps three rows of each list.
    if (e.path === '/v1/sky/catalog') for (const key of ['stars', 'constellations', 'deep_sky']) body[key] = body[key].slice(0, 3);
    examples[e.path] = body;
  }
  return JSON.stringify(examples) + '\n';
}
if (import.meta.main) writeFileSync('src/data/examples.json', await capture());
