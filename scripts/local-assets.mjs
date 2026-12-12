import { readFile } from 'node:fs/promises';

export const localAssets = {
  async fetch(request) {
    const path = new URL(request.url).pathname;
    if (!/^\/records\/[a-f0-9]{3}\.bin$/.test(path)) return new Response(null, { status: 404 });
    return new Response(await readFile('assets' + path));
  },
};
