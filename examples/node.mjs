// Run with node examples/node.mjs Mars
const clean = (value) => String(value).replace(/[\p{Cc}\p{Cf}\u2028\u2029]+/gu, ' ');
const query = process.argv[2] ?? 'Earth';

async function request(path, parameters = {}) {
  const base = new URL(process.env.COSMODEX_BASE_URL ?? 'https://cosmodex.nuttakul-sv.workers.dev').origin;
  const response = await fetch(base + path + '?' + new URLSearchParams(parameters), {
    signal: AbortSignal.timeout(10000),
  });
  if (!response.headers.get('content-type')?.includes('application/json')) throw Error('HTTP ' + response.status);
  const body = await response.json();
  if (!response.ok) throw Error(response.status + ' ' + body.error.message);
  return body;
}
try {
  const { results } = await request('/v1/search', { q: query, limit: 1 });
  const first = results[0];
  if (!first) throw Error('No results for ' + query);
  const path = { galaxy: 'galaxies', system: 'systems', star: 'stars', planet: 'planets', moon: 'moons' }[first.kind];
  const body = await request('/v1/' + path + '/' + encodeURIComponent(first.id));
  console.log(clean(body.description));
  for (const key of ['diameter', 'mass', 'year']) {
    const item = body[key];
    if (!item) continue;
    const value =
      item.value === null
        ? item.reason
        : [item.limit, item.value, item.unit, item.basis].filter((v) => v != null).join(' ');
    console.log(clean(key + ' · ' + value));
  }
  console.log(clean('Sources · ' + body.sources.join(', ')));
} catch (error) {
  console.error(clean(error.message));
  process.exitCode = 1;
}
