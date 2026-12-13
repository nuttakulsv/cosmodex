import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import dataset from '../src/data/dataset.json' with { type: 'json' };
import { byId } from '../src/lib/catalog.ts';
import { explore, load, place } from '../src/lib/travel.ts';
import { app, env, get } from './helpers.ts';

const readme = readFileSync('README.md', 'utf8');
const paths = [...readme.matchAll(/!\[([^\]]+)\]\((docs\/images\/[^)]+\.svg)\)/g)].map((match) => match[2]);

// Parse actual XML, including namespace-qualified href attributes and text split across tspans.
function parseSvg(path) {
  const xml = readFileSync(path);
  expect(xml.length).toBeLessThan(60_000);
  return JSON.parse(
    execFileSync(
      'python3',
      [
        '-c',
        `
import json, sys, xml.etree.ElementTree as ET
root = ET.parse(sys.stdin.buffer).getroot()
svg = '{http://www.w3.org/2000/svg}'
assert root.tag == svg + 'svg' and root.get('role') == 'img'
for tag in ('title', 'desc'):
    node = root.find(svg + tag)
    assert node.text.strip() and node.get('id') in root.get('aria-labelledby').split()
for node in root.iter():
    assert node.tag.split('}')[-1].lower() not in ('script', 'foreignobject', 'metadata')
    for key, value in node.items():
        if key.split('}')[-1].lower() == 'href':
            assert value.startswith('#')
print(json.dumps({g.get('id'): [''.join(t.itertext()) for t in g.iter(svg + 'text')]
                  for g in root.iter(svg + 'g') if g.get('id')}))
`,
      ],
      { input: xml, encoding: 'utf8' },
    ),
  );
}

const svg = (name) => parseSvg('docs/images/' + name + '.svg');
it('embeds five accessible illustrations with informative alt text', () => {
  expect(paths).toEqual(['hero', 'collections', 'image-prompt', 'route', 'how-it-works'].map((n) => 'docs/images/' + n + '.svg'));
  for (const path of paths) {
    const line = readme.split('\n').find((line) => line.endsWith('(' + path + ')'));
    expect(line).toMatch(/^!\[.{60,}\]/);
    if (!path.includes('collections')) expect(parseSvg(path)['request-url']).toHaveLength(1);
  }
});
it('counts every collection and resolves each illustrated example', async () => {
  const cards = svg('collections');
  const keys = {
    galaxies: 'galaxies',
    systems: 'systems',
    stars: 'stars',
    planets: 'planets',
    moons: 'moons',
    asteroids: 'asteroids',
    comets: 'comets',
    'deep-sky': 'deep_sky',
    pulsars: 'pulsars',
    'black-holes': 'black_holes',
  };
  const ids = Object.keys(cards).filter((id) => id.startsWith('card-'));
  expect(ids).toEqual(Object.keys(keys).map((path) => 'card-' + path));
  for (const [path, key] of Object.entries(keys)) {
    const [, count, example, route] = cards['card-' + path];
    expect(count).toBe(dataset.counts[key].toLocaleString('en-US'));
    expect(route.startsWith(path + '/')).toBe(true);
    const o = await get(route);
    expect([o.name, ...(o.aliases ?? [])]).toContain(example);
  }
});
it('draws the route and search counts the API returns', async () => {
  const fig = svg('route');
  expect(fig['request-url']).toEqual(['/v1/route?from=earth&to=trappist-1']);
  const r = await get(fig['request-url'][0].slice(4));
  expect(fig.path).toEqual(r.path.map((s) => s.name));
  expect(fig.jumps).toEqual(r.path.slice(1).map((s) => s.jump_ly + ' ly'));
  expect(fig.straight).toEqual(['Straight line ' + r.straight_line_ly + ' ly']);
  expect(fig.totals).toEqual([r.jumps + ' jumps · ' + r.travel_ly + ' ly of travel', 'Longest jump can shrink to ' + r.min_jump_ly + ' ly']);
  const net = await load(env.ASSETS);
  for (const [id, name] of [['trappist-1', 'TRAPPIST-1'], ['betelgeuse', 'Betelgeuse'], ['kepler-452', 'Kepler-452']]) {
    const goal = place(net, byId.get(id), 'to');
    // Dijkstra settles systems until the goal, the same count a goal-only exploration reports.
    const dijkstra = explore(net, 0, Infinity, 1, (b) => b.id === id).visited;
    const astar = (await get('route?from=sun&to=' + id)).visited;
    expect(goal).toBeGreaterThan(0);
    expect(fig['row-' + id]).toEqual([name, 'A* ' + astar.toLocaleString('en-US'), 'Dijkstra ' + dijkstra.toLocaleString('en-US')]);
  }
});
it('shows the facts and the start of the prompt for the illustrated request', async () => {
  const steps = svg('image-prompt');
  expect(steps['request-url']).toEqual(['/v1/comets/halley/prompt']);
  const p = await (await app.request(steps['request-url'][0], {}, env)).json();
  expect(steps.facts).toEqual(p.facts);
  const shown = steps.prompt.join(' ').replace(/ …$/, '');
  expect(shown.length).toBeGreaterThan(150);
  expect(p.prompt.startsWith(shown)).toBe(true);
});
it('follows every illustrated parent and checks the selected JSON fields', async () => {
  const hero = svg('hero');
  const path = hero['request-url'][0];
  expect(path).toBe('/v1/planets/earth');
  const earth = await (await app.request(path)).json();
  const { id, kind, parent, children, moon_count } = earth;
  expect(JSON.parse(hero['response-json'].join(''))).toEqual({ id, kind, parent, children, moon_count });
  const moon = await get('moons/' + children[0]);
  const sun = await get('stars/' + parent);
  const system = await get('systems/' + sun.parent);
  const galaxy = await get('galaxies/' + system.parent);
  expect(moon.parent).toBe(id);
  expect(hero.tree).toEqual([galaxy, system, sun, earth, moon].map((b) => b.name));
});
it('rounds the illustrated distance and light time from the dated response', async () => {
  const steps = svg('how-it-works');
  const [method, path] = steps['request-url'][0].split(' ');
  expect(method).toBe('GET');
  expect(path).toBe('/v1/distance?from=earth&to=mars&at=2026-12-12');
  const { distance: d } = await (await app.request(path)).json();
  expect(steps.distance).toEqual([
    Math.round(d.km.value).toLocaleString('en-US') + ' km',
    d.au.value.toFixed(5) + ' AU',
  ]);
  const time = d.light_travel_time;
  expect(steps.travel).toEqual([
    time.human.value.toFixed(2) + ' ' + time.human.unit,
    time.value.toFixed(2) + ' seconds of light travel',
  ]);
});
