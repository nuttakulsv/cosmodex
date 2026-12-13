import { readFile } from 'node:fs/promises';

export const localAssets = {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (!/^\/(?:(?:records|search|lists\/[a-z_]+)\/[a-f0-9]+|travel|sky)\.bin$/.test(path)) return new Response(null, { status: 404 });
    try {
      return new Response(await readFile('assets' + path));
    } catch {
      return new Response(null, { status: 404 });
    }
  },
};
