import { expect, it } from 'vitest';
import { app, env } from './helpers.ts';
import { endpoints } from '../src/openapi.ts';

it('pins the exact inline client and stylesheet with SHA-256', async () => {
  const response = await app.request('/');
  const html = await response.text();
  const policy = response.headers.get('content-security-policy')!;
  for (const tag of ['script', 'style']) {
    const text = html.split('<' + tag + '>')[1].split('</' + tag + '>')[0];
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    expect(policy).toContain(tag + "-src 'sha256-" + btoa(String.fromCharCode(...new Uint8Array(bytes))) + "'");
  }
  expect(policy).not.toContain('unsafe-inline');
  expect(policy).toContain("frame-ancestors 'none'");
  expect(response.headers.get('referrer-policy')).toBe('no-referrer');
  expect(response.headers.get('x-content-type-options')).toBe('nosniff');
  expect(html).toContain('Skip to content');
  expect(html).toContain('dir="auto"');
});
it('resolves every schema reference and documents every route', async () => {
  const spec = JSON.parse(await (await app.request('/openapi.json')).text());
  const guide = await (await app.request('/llms.txt')).text();
  for (const [, path] of JSON.stringify(spec).matchAll(/"\$ref":"#\/([^"]+)"/g)) {
    expect(path.split('/').reduce((obj, key) => obj[key], spec)).toBeDefined();
  }
  for (const e of endpoints) {
    expect(guide).toContain(e.path);
    const live: Record<string, unknown[]> = await (await app.request(e.sample, {}, env)).json();
    if (e.path === '/v1/sky/catalog') for (const key of ['stars', 'constellations', 'deep_sky']) live[key] = live[key].slice(0, 3);
    expect(spec.paths[e.path].get.responses['200'].content['application/json'].example).toEqual(live);
  }
});

it('documents separate response shapes and the paging contract', async () => {
  const spec = JSON.parse(await (await app.request('/openapi.json')).text());
  const { Galaxy, Planet, Star, Tree, Distance } = spec.components.schemas;
  expect(Galaxy.properties).not.toHaveProperty('gravity');
  expect(Galaxy.required).toContain('systems_url');
  expect(Planet.required).toContain('moon_count');
  expect(Star.required).not.toContain('weather');
  expect(Tree.properties).not.toHaveProperty('temperature');
  expect(Distance.oneOf[0].properties.light_travel_time.allOf[1].required).toContain('human');
  for (const route of ['galaxies', 'galaxies/{id}', 'systems', 'planets/{id}']) {
    const names = spec.paths['/v1/' + route].get.parameters.map((p: { name: string }) => p.name);
    expect(names).toEqual(expect.arrayContaining(['limit', 'cursor']));
  }
});

it('serves the sky playground with its own hashes and location access', async () => {
  const response = await app.request('/play');
  const html = await response.text();
  const policy = response.headers.get('content-security-policy')!;
  for (const tag of ['script', 'style']) {
    const text = html.split('<' + tag + '>')[1].split('</' + tag + '>')[0];
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    expect(policy).toContain(tag + "-src 'sha256-" + btoa(String.fromCharCode(...new Uint8Array(bytes))) + "'");
  }
  expect(policy).not.toContain('unsafe-inline');
  expect(response.headers.get('permissions-policy')).toContain('geolocation=(self)');
  expect((await app.request('/')).headers.get('permissions-policy')).toContain('geolocation=()');
  expect((await app.request('/v1/health')).headers.get('permissions-policy')).toContain('geolocation=()');
  // The script only talks to this API.
  const script = html.split('<script>')[1].split('</script>')[0];
  for (const [, path] of script.matchAll(/'(\/v1\/[a-z/]+)/g)) expect(path).toMatch(/^\/v1\/(sky|sky\/catalog|route|explore|systems)\b/);
  expect(script).not.toMatch(/https?:\/\//);
  expect(html).toContain('href="/play"');
  expect(html).toContain('href="https://github.com/nuttakulsv/cosmodex" target="_blank" rel="noopener noreferrer">Star on GitHub');
  const home = await (await app.request('/')).text();
  expect(home).toContain('href="/play"');
  expect(home).toContain('class="repo" href="https://github.com/nuttakulsv/cosmodex"');
  expect(home).toContain('Star on GitHub');
  expect(home).toContain('href="https://github.com/public-apis/public-apis#science--math">Public APIs');
});
