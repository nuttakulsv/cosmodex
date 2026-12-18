// A Model Context Protocol server over Streamable HTTP, answered statelessly with JSON, so AI assistants can use
// CosmoDex as tools. Every tool is a thin wrapper over one GET route of the same API.
import { version } from './openapi.ts';

type Args = Record<string, unknown>;
type Tool = {
  name: string;
  title: string;
  description: string;
  inputSchema: { type: 'object'; properties: Record<string, object>; required?: string[] };
  path: (a: Args) => string;
};

// 2026-07-28 is stateless and names its version in every request; older clients start with initialize.
const modern = ['2026-07-28'];
const legacy = ['2025-11-25', '2025-06-18', '2025-03-26', '2024-11-05'];
const VERSION_KEY = 'io.modelcontextprotocol/protocolVersion';
const serverInfo = { name: 'cosmodex', title: 'CosmoDex', version };
const instructions =
  'Start with search to turn a name into an id and kind, then read it with get_object. Measurements carry units and sources. Every call reads a fixed, versioned snapshot of NASA, IAU, JPL and other catalogs.';
const text = (description: string) => ({ type: 'string', description });
const num = (description: string) => ({ type: 'number', description });
const id = text('An ID from search, such as mars, trappist-1, andromeda or m42.');
const query = (path: string, a: Args) => {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(a)) if (v !== undefined && v !== null && v !== '') p.set(k, String(v));
  const s = p.toString();
  return path + (s ? '?' + s : '');
};
const part = (v: unknown) => encodeURIComponent(String(v ?? ''));
// Search returns a kind such as moon or black-hole; the routes use its collection, moons or black-holes.
const plural = (v: unknown) => {
  const k = String(v ?? '');
  return part(k === 'deep-sky' || k.endsWith('s') ? k : k + 's');
};
const kind = { type: 'string', description: 'The kind search returned, such as planet, moon or deep-sky, or its collection, such as planets.' };

export const tools: Tool[] = [
  {
    name: 'search',
    title: 'Find a space object',
    description:
      'Find galaxies, star systems, stars, planets, moons, asteroids, comets, nebulae, star clusters, pulsars and black holes by name, alias or catalog number, in any language. Returns the id and kind of each match for the other tools.',
    inputSchema: { type: 'object', properties: { q: text('A name or part of one, such as Mars, TRAPPIST-1, Andromeda or M42.') }, required: ['q'] },
    path: (a) => query('search', { q: a.q }),
  },
  {
    name: 'get_object',
    title: 'Read an object',
    description:
      'Read one object with its measurements and sources: size, mass, gravity, day, year, temperature, distance, parent and children. For a star system, depth=moons expands the whole tree.',
    inputSchema: {
      type: 'object',
      properties: {
        collection: kind,
        id,
        depth: { type: 'string', enum: ['stars', 'planets', 'moons'], description: 'Systems only. How far to expand the tree.' },
      },
      required: ['collection', 'id'],
    },
    path: (a) => query(plural(a.collection) + '/' + part(a.id), { depth: plural(a.collection) === 'systems' ? a.depth : undefined }),
  },
  {
    name: 'get_look',
    title: 'Get how to draw a body',
    description:
      'Get the look code that draws a galaxy, star, planet or moon in a game or renderer: its form, colors, craters, clouds, rings, tilt and more, with a real NASA or USGS surface map URL for 20 Solar System bodies.',
    inputSchema: {
      type: 'object',
      properties: { collection: { ...kind, description: 'galaxy, star, planet or moon.' }, id },
      required: ['collection', 'id'],
    },
    path: (a) => plural(a.collection) + '/' + part(a.id) + '/look',
  },
  {
    name: 'compare',
    title: 'Compare objects',
    description: 'Compare the measurements of two to eight objects side by side, in the order given.',
    inputSchema: { type: 'object', properties: { ids: text('Two to eight IDs separated by commas, such as earth,mars,kepler-452-b.') }, required: ['ids'] },
    path: (a) => query('compare', { ids: a.ids }),
  },
  {
    name: 'plan_route',
    title: 'Plan a route between stars',
    description:
      'Plan the shortest chain of jumps between two real star systems with A*, with the length of every jump. A star, planet or moon stands for its system.',
    inputSchema: {
      type: 'object',
      properties: { from: text('Starting system, such as earth or sun.'), to: text('Destination, such as trappist-1.'), max_jump_ly: num('Longest allowed jump in light-years.') },
      required: ['from', 'to'],
    },
    path: (a) => query('route', { from: a.from, to: a.to, max_jump_ly: a.max_jump_ly }),
  },
  {
    name: 'nearby_systems',
    title: 'List nearby star systems',
    description: 'List the star systems nearest to one by travel along the network, optionally only those with planets.',
    inputSchema: {
      type: 'object',
      properties: {
        from: text('Starting system, such as sun or alpha-centauri.'),
        has_planets: { type: 'boolean' },
        max_jump_ly: num('Longest allowed jump in light-years.'),
        limit: { type: 'integer', minimum: 1, maximum: 100 },
      },
      required: ['from'],
    },
    path: (a) => query('explore', { from: a.from, has_planets: a.has_planets, max_jump_ly: a.max_jump_ly, limit: a.limit }),
  },
  {
    name: 'sky',
    title: 'See the sky from a place',
    description:
      'See where the Sun, the Moon and its phase, the planets, bright stars and Messier objects stand in the sky from a latitude and longitude at a UTC time.',
    inputSchema: {
      type: 'object',
      properties: {
        lat: num('Latitude in degrees, north positive.'),
        lon: num('Longitude in degrees, east positive.'),
        at: text('UTC time such as 2026-12-24T14:00Z. Defaults to now.'),
        limit: { type: 'integer', minimum: 0, maximum: 500, description: 'Most stars to list. Defaults to 50.' },
      },
      required: ['lat', 'lon'],
    },
    path: (a) => query('sky', { lat: a.lat, lon: a.lon, at: a.at, limit: a.limit }),
  },
  {
    name: 'planet_distance',
    title: 'Distance between planets',
    description: 'Compute the distance between two Solar System planets on a date, with the light travel time.',
    inputSchema: {
      type: 'object',
      properties: { from: text('A planet, such as earth.'), to: text('A planet, such as mars.'), at: text('YYYY-MM-DD. Defaults to today.') },
      required: ['from', 'to'],
    },
    path: (a) => query('distance', { from: a.from, to: a.to, at: a.at }),
  },
  {
    name: 'image_prompt',
    title: 'Write an image prompt',
    description: 'Write an English text-to-image prompt for any object from its measured facts, in a photo, painting, textbook, sketch or pixel style.',
    inputSchema: {
      type: 'object',
      properties: {
        collection: kind,
        id,
        style: { type: 'string', enum: ['photo', 'painting', 'textbook', 'sketch', 'pixel'] },
      },
      required: ['collection', 'id'],
    },
    path: (a) => query(plural(a.collection) + '/' + part(a.id) + '/prompt', { style: a.style }),
  },
];

const reply = (body: unknown, status = 200) =>
  new Response(body === null ? null : JSON.stringify(body), {
    status,
    headers: body === null ? { 'Cache-Control': 'no-store' } : { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' },
  });
const failure = (id: unknown, code: number, message: string, status = 200, data?: unknown) =>
  reply({ jsonrpc: '2.0', id: id ?? null, error: { code, message, ...(data ? { data } : {}) } }, status);

// Reads at most limit bytes of the body, whatever Content-Length claims; null when it is longer.
async function readBody(request: Request, limit: number) {
  const chunks: Uint8Array[] = [];
  let size = 0;
  const reader = request.body?.getReader();
  for (let part = await reader?.read(); part && !part.done; part = await reader!.read()) {
    size += part.value.byteLength;
    if (size > limit) {
      await reader!.cancel();
      return null;
    }
    chunks.push(part.value);
  }
  const bytes = new Uint8Array(size);
  let at = 0;
  for (const chunk of chunks) bytes.set(chunk, (at += chunk.byteLength) - chunk.byteLength);
  return new TextDecoder().decode(bytes);
}

/** Answers one JSON-RPC message posted to /mcp. get runs a GET route of the API, such as "planets/mars". */
export async function mcp(request: Request, get: (path: string) => Response | Promise<Response>) {
  if (request.method !== 'POST')
    return new Response(null, { status: 405, headers: { Allow: 'POST, OPTIONS', 'Cache-Control': 'no-store' } });
  const text = await readBody(request, 65536);
  if (text === null) return failure(null, -32600, 'Send at most 64 KB.', 413);
  let message: { jsonrpc?: string; id?: unknown; method?: unknown; params?: Args };
  try {
    message = JSON.parse(text);
  } catch {
    return failure(null, -32700, 'Send one JSON-RPC message as JSON.', 400);
  }
  if (!message || typeof message !== 'object' || Array.isArray(message) || message.jsonrpc !== '2.0' || typeof message.method !== 'string')
    return failure(null, -32600, 'Send one JSON-RPC 2.0 request.', 400);
  const { id, method } = message;
  const params = (message.params && typeof message.params === 'object' ? message.params : {}) as Args;
  const header = request.headers.get('mcp-protocol-version');
  const asked = (params._meta as Args | undefined)?.[VERSION_KEY];
  if (asked !== undefined) {
    // A 2026-07-28 request repeats its version, method and tool name in headers.
    const named = method === 'tools/call' ? request.headers.get('mcp-name') !== params.name : false;
    if (header !== asked || request.headers.get('mcp-method') !== method || named)
      return failure(id, -32020, 'The MCP headers do not match the request.', 400);
    if (!modern.includes(String(asked)))
      return failure(id, -32022, 'Unsupported protocol version.', 400, { supported: [...modern, ...legacy], requested: asked });
  } else if (header && !legacy.includes(header) && !modern.includes(header))
    return failure(id, -32022, 'Unsupported protocol version.', 400, { supported: [...modern, ...legacy], requested: header });
  // Notifications such as notifications/initialized need no answer.
  if (id === undefined) return reply(null, 202);
  const result = (value: object) => reply({ jsonrpc: '2.0', id, result: { resultType: 'complete', ...value } });
  if (method === 'server/discover')
    return result({
      supportedVersions: [...modern, ...legacy],
      capabilities: { tools: {} },
      _meta: { 'io.modelcontextprotocol/serverInfo': serverInfo },
      instructions,
      ttlMs: 3600000,
      cacheScope: 'public',
    });
  if (method === 'initialize' && asked === undefined) {
    const wanted = String(params.protocolVersion ?? '');
    return result({
      protocolVersion: legacy.includes(wanted) ? wanted : legacy[0],
      capabilities: { tools: { listChanged: false } },
      serverInfo,
      instructions,
    });
  }
  if (method === 'ping') return result({});
  if (method === 'tools/list')
    return result({ tools: tools.map(({ path: _, ...tool }) => tool), ttlMs: 3600000, cacheScope: 'public' });
  if (method === 'tools/call') {
    const tool = tools.find((t) => t.name === params.name);
    if (!tool) return failure(id, -32602, 'Unknown tool ' + String(params.name) + '.');
    const args = (params.arguments ?? {}) as Args;
    const missing = tool.inputSchema.required?.find((k) => args[k] === undefined || args[k] === '');
    if (missing) return result({ content: [{ type: 'text', text: 'Provide ' + missing + '.' }], isError: true });
    const response = await get(tool.path(args));
    const body = await response.text();
    return result({ content: [{ type: 'text', text: body }], isError: !response.ok });
  }
  return failure(id, -32601, 'Unknown method ' + method + '.', asked === undefined ? 200 : 404);
}
