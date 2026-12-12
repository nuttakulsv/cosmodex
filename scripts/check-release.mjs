import { readFileSync } from 'node:fs';
import { build } from './import-data.mjs';
import { capture } from './capture-examples.mjs';
import { version } from '../src/openapi.ts';
import dataset from '../src/data/dataset.json' with { type: 'json' };

const snapshot = '9e7a2439e965f2bb';
if (dataset.version !== snapshot) throw Error('Review source changes before updating the pinned snapshot.');
const files = build();
files['src/data/examples.json'] = await capture();
for (const [file, expected] of Object.entries(files)) {
  if (readFileSync(file, 'utf8') !== expected)
    throw Error('Stale ' + file + '. Review the source snapshot and run npm run import-data.');
}
if (JSON.parse(readFileSync('package.json', 'utf8')).version !== version) throw Error('Version mismatch.');
console.log('Verified CosmoDex ' + version + ' and snapshot ' + dataset.version);
