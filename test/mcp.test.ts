import { describe, expect, it } from 'vitest';
import { app, env } from './helpers.ts';

const post = (body: object, headers: Record<string, string> = {}) =>
  app.request('/mcp', { method: 'POST', body: JSON.stringify(body), headers: { 'Content-Type': 'application/json', ...headers } }, env);
const read = async (r: Response | Promise<Response>) => JSON.parse(await (await r).text());
const call = async (name: string, args: object) => {
  const response = await post({ jsonrpc: '2.0', id: 7, method: 'tools/call', params: { name, arguments: args } });
  return (await read(response)).result;
};
const modern = (method: string, params: object = {}, headers: Record<string, string> = {}) =>
  post(
    { jsonrpc: '2.0', id: 'm', method, params: { ...params, _meta: { 'io.modelcontextprotocol/protocolVersion': '2026-07-28' } } },
    { 'MCP-Protocol-Version': '2026-07-28', 'Mcp-Method': method, ...headers },
  );

describe('MCP server', () => {
  it('starts a session the older way and lists its tools', async () => {
    const start = await post({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'test', version: '1' } } });
    expect(await read(start)).toMatchObject({ id: 1, result: { protocolVersion: '2025-06-18', capabilities: { tools: {} }, serverInfo: { name: 'cosmodex' } } });
    expect((await post({ jsonrpc: '2.0', method: 'notifications/initialized' })).status).toBe(202);
    const list = await read(post({ jsonrpc: '2.0', id: 2, method: 'tools/list' }));
    expect(list.result.tools.map((t: { name: string }) => t.name)).toEqual([
      'search', 'get_object', 'get_look', 'compare', 'plan_route', 'nearby_systems', 'sky', 'planet_distance', 'image_prompt',
    ]);
    for (const tool of list.result.tools) expect(tool.inputSchema.type).toBe('object');
  });

  it('answers tools from the API, taking the kind search returns', async () => {
    const found = await call('search', { q: 'titan' });
    expect(JSON.parse(found.content[0].text).results[0]).toMatchObject({ id: 'titan', kind: 'moon' });
    const look = JSON.parse((await call('get_look', { collection: 'moon', id: 'titan' })).content[0].text);
    expect(look).toMatchObject({ id: 'titan', form: 'gas', map_url: expect.stringContaining('map-titan.jpg') });
    const tree = JSON.parse((await call('get_object', { collection: 'systems', id: 'trappist-1', depth: 'planets' })).content[0].text);
    expect(tree.id).toBe('trappist-1');
    const route = JSON.parse((await call('plan_route', { from: 'earth', to: 'trappist-1' })).content[0].text);
    expect(route.path.at(-1).id).toBe('trappist-1');
    expect(await call('get_object', { collection: 'planets', id: 'nowhere' })).toMatchObject({ isError: true });
    expect(await call('compare', {})).toMatchObject({ isError: true, content: [{ text: 'Provide ids.' }] });
    const unknown = await read(post({ jsonrpc: '2.0', id: 9, method: 'tools/call', params: { name: 'teleport' } }));
    expect(unknown.error.code).toBe(-32602);
  });

  it('serves 2026-07-28 clients without a handshake', async () => {
    const discover = await read(modern('server/discover'));
    expect(discover.result).toMatchObject({ resultType: 'complete', supportedVersions: expect.arrayContaining(['2026-07-28', '2025-06-18']), cacheScope: 'public' });
    const found = await modern('tools/call', { name: 'search', arguments: { q: 'mars' } }, { 'Mcp-Name': 'search' });
    expect((await read(found)).result).toMatchObject({ resultType: 'complete', isError: false });
    const mismatch = await modern('tools/call', { name: 'search', arguments: { q: 'mars' } }, { 'Mcp-Name': 'sky' });
    expect(mismatch.status).toBe(400);
    expect((await read(mismatch)).error.code).toBe(-32020);
    const missing = await modern('nothing/here');
    expect(missing.status).toBe(404);
  });

  it('refuses what it cannot serve', async () => {
    expect((await app.request('/mcp', {}, env)).status).toBe(405);
    const preflight = await app.request('/mcp', { method: 'OPTIONS' }, env);
    expect(preflight.headers.get('Access-Control-Allow-Methods')).toBe('POST, OPTIONS');
    const old = await post({ jsonrpc: '2.0', id: 1, method: 'ping' }, { 'MCP-Protocol-Version': '1999-01-01' });
    expect((await read(old)).error.code).toBe(-32022);
    const broken = await app.request('/mcp', { method: 'POST', body: '{', headers: { 'Content-Type': 'application/json' } }, env);
    expect((await read(broken)).error.code).toBe(-32700);
    // A chunked body has no Content-Length, so the cap counts the bytes read.
    const stream = new ReadableStream({ start(c) { for (let k = 0; k < 70; k++) c.enqueue(new Uint8Array(1024).fill(32)); c.close(); } });
    const big = await app.request('/mcp', { method: 'POST', body: stream, headers: { 'Content-Type': 'application/json' }, duplex: 'half' } as RequestInit, env);
    expect(big.status).toBe(413);
  });
});
