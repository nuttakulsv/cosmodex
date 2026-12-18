import { describe, expect, it } from 'vitest';
import { createApp } from '../src/app.ts';

// A stand-in for the static assets that scripts/build-explore.mjs writes.
const files: Record<string, string> = {
  '/explore/': '<!DOCTYPE html><title>CosmoDex Explorer</title>',
  '/explore/index.js': 'var Engine;',
  '/explore/index.wasm.gz': 'packed engine',
  '/explore/index.pck.gz': 'packed data',
  '/explore/licenses.txt': 'Godot Engine',
  '/explore/map-earth.jpg': 'surface map',
  '/explore/texture-55-cnc-e.jpg': 'baked texture',
};
const requested: string[] = [];
const assets = {
  async fetch(request: Request) {
    const path = new URL(request.url).pathname;
    requested.push(path);
    if (!(path in files)) return new Response(null, { status: 404 });
    const headers = { ETag: '"' + path.length + '"' };
    if (request.headers.get('if-none-match') === headers.ETag) return new Response(null, { status: 304, headers });
    return new Response(files[path], { headers });
  },
};
const app = createApp();
const get = (path: string, headers: Record<string, string> = {}) => app.request(path, { headers }, { ASSETS: assets });

describe('/explore', () => {
  it('redirects to the directory so relative engine files resolve', async () => {
    const res = await get('/explore');
    expect(res.status).toBe(301);
    expect(res.headers.get('location')).toBe('/explore/');
  });

  it('serves the page with a policy that allows only its own scripts and WebAssembly', async () => {
    const res = await get('/explore/');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('text/html; charset=utf-8');
    const policy = res.headers.get('content-security-policy')!;
    expect(policy).toContain("script-src 'self' 'wasm-unsafe-eval';");
    expect(policy).not.toContain('unsafe-inline');
    expect(policy).toContain("frame-ancestors 'none'");
    expect(await res.text()).toContain('CosmoDex Explorer');
  });

  it('serves the engine and data pack from their gzipped copies', async () => {
    for (const [file, type] of [
      ['index.wasm', 'application/wasm'],
      ['index.pck', 'application/octet-stream'],
    ]) {
      requested.length = 0;
      const res = await get('/explore/' + file);
      expect(requested).toEqual(['/explore/' + file + '.gz']);
      expect(res.status).toBe(200);
      expect(res.headers.get('content-type')).toBe(type);
      expect(res.headers.get('content-encoding')).toBe('gzip');
      expect(res.headers.get('etag')).toBe('"' + ('/explore/' + file + '.gz').length + '"');
    }
    const script = await get('/explore/index.js');
    expect(script.headers.get('content-type')).toBe('text/javascript; charset=utf-8');
    expect(script.headers.get('content-encoding')).toBeNull();
    expect((await get('/explore/licenses.txt')).headers.get('content-type')).toBe('text/plain; charset=utf-8');
  });

  it('revalidates with the asset ETag', async () => {
    const res = await get('/explore/index.wasm', { 'If-None-Match': '"' + '/explore/index.wasm.gz'.length + '"' });
    expect(res.status).toBe(304);
    expect(await res.text()).toBe('');
  });

  it('serves only the files of the export', async () => {
    for (const path of ['/explore/index.html', '/explore/other.js', '/explore/index.wasm.gz', '/explore/%2e%2e/wrangler.toml', '/explore/a/b'])
      expect((await get(path)).status).toBe(404);
    expect((await get('/explore/?x=1')).status).toBe(400);
  });

  it('serves the surface maps that look codes name', async () => {
    const res = await get('/explore/map-earth.jpg');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/jpeg');
    expect((await get('/explore/map-nowhere.jpg')).status).toBe(404);
  });

  it('serves the baked textures of hand-written planets and moons', async () => {
    const res = await get('/explore/texture-55-cnc-e.jpg');
    expect(res.status).toBe(200);
    expect(res.headers.get('content-type')).toBe('image/jpeg');
    for (const path of ['/explore/texture-kepler-452-b.jpg', '/explore/texture-andromeda.jpg'])
      expect((await get(path)).status).toBe(404);
  });

  it('reports a retryable error while the build is missing', async () => {
    const res = await get('/explore/index.icon.png');
    expect(res.status).toBe(503);
    expect((await app.request('/explore/')).status).toBe(503);
  });
});
