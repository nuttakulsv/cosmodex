import { verifyData } from './verify-data.mjs';
import { readFileSync } from 'node:fs';
import { build } from './import-data.mjs';
import { capture } from './capture-examples.mjs';
import { bodiesData, godotData } from './export-godot.mjs';
import { version } from '../src/openapi.ts';
import dataset from '../src/data/dataset.json' with { type: 'json' };

const snapshot = '4391cf0f71a9831e';
if (dataset.version !== snapshot) throw Error('Review source changes before updating the pinned snapshot.');
const files = build();
files['src/data/examples.json'] = await capture();
files['godot/data/universe.bin'] = await godotData();
files['godot/data/bodies.bin'] = await bodiesData();
verifyData(files);
if (JSON.parse(readFileSync('package.json', 'utf8')).version !== version) throw Error('Version mismatch.');
console.log('Verified CosmoDex ' + version + ' and snapshot ' + dataset.version);
