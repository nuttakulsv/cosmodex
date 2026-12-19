import { styles } from './styles.ts';
import { client } from './client.ts';
import { endpoints, version, origin } from './openapi.ts';
import { planets } from './lib/distance.ts';
import { locales } from './lib/validation.ts';
import { rateLimitDescription, rateLimitPrivacy } from './lib/policy.ts';
import dataset from './data/dataset.json' with { type: 'json' };
const policies = new Map<string, string>();
// Each page allows only its own inline script and stylesheet.
export async function contentSecurityPolicy(code = client, css = styles) {
  const known = policies.get(code);
  if (known) return known;
  const hash = async (text: string) => {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text));
    return "'sha256-" + btoa(String.fromCharCode(...new Uint8Array(bytes))) + "'";
  };
  const [script, style] = await Promise.all([hash(code), hash(css)]);
  const policy =
    "default-src 'none'; img-src data:; connect-src 'self'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'; script-src " +
    script +
    '; style-src ' +
    style;
  policies.set(code, policy);
  return policy;
}

const escape = (value: string) =>
  value.replace(/[&<>"']/gu, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
const options = (values: string[], selected = '') =>
  values.map((x) => `<option ${x === selected ? 'selected' : ''}>${x}</option>`).join('');
const mark =
  '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 36 36" width="36" height="36"><rect width="36" height="36" rx="10" fill="#5341b3"/><g fill="none" stroke="white" stroke-width="1.8" transform="rotate(-32 18 18)"><circle cx="18" cy="18" r="8"/><ellipse cx="18" cy="18" rx="15" ry="3.6"/></g><circle cx="10" cy="7" r="1.6" fill="white"/></svg>';
const repo = 'https://github.com/nuttakulsv/cosmodex';
const github =
  '<svg aria-hidden="true" viewBox="0 0 16 16" width="18" height="18"><path d="M8 0c4.42 0 8 3.58 8 8a8.013 8.013 0 0 1-5.45 7.59c-.4.08-.55-.17-.55-.38 0-.27.01-1.13.01-2.2 0-.75-.25-1.23-.54-1.48 1.78-.2 3.65-.88 3.65-3.95 0-.88-.31-1.59-.82-2.15.08-.2.36-1.02-.08-2.12 0 0-.67-.22-2.2.82-.64-.18-1.32-.27-2-.27-.68 0-1.36.09-2 .27-1.53-1.03-2.2-.82-2.2-.82-.44 1.1-.16 1.92-.08 2.12-.51.56-.82 1.28-.82 2.15 0 3.06 1.86 3.75 3.64 3.95-.23.2-.44.55-.51 1.07-.46.21-1.61.55-2.33-.66-.15-.24-.6-.83-1.23-.82-.67.01-.27.38.01.53.34.19.73.9.82 1.13.16.45.68 1.31 2.69.94 0 .67.01 1.3.01 1.49 0 .21-.15.45-.55.38A7.995 7.995 0 0 1 0 8c0-4.42 3.58-8 8-8Z"/></svg>';
export const page = `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>CosmoDex · Astronomy API</title><meta name="description" content="Explore galaxies, nebulae, stars, planets, moons, asteroids, comets, pulsars and black holes with an open JSON API. Copy an image prompt for any object.">
<link rel="icon" href="data:image/svg+xml,${encodeURIComponent(mark)}"><style>${styles}</style></head>
<body><a class="skip" href="#main">Skip to content</a>
<header><div class="wrap bar"><a class="brand" href="/"><span class="mark" aria-hidden="true">${mark}</span>CosmoDex <span class="version">v${version}</span></a>
<nav aria-label="Main"><a href="/play">Sky playground</a><a href="/explore/">3D explorer</a><a href="#endpoints">Endpoints</a><a href="#sources">Sources</a><a href="/openapi.json">OpenAPI</a><a href="/llms.txt">Text guide</a></nav><a class="repo" href="${repo}">${github}Star on GitHub</a></div></header>
<main class="wrap" id="main"><div class="intro"><h1>Explore the universe in JSON</h1><p>Follow a star to its planets, look up a comet or a nebula, plan a route between stars, compare worlds and copy an image prompt for any object. Free, no key required.</p>
<p class="play"><a href="/play">Open the sky playground</a> to see tonight's sky from anywhere and fly routes between stars, or <a href="/explore/">fly through 12,911 star systems in 3D</a>, all drawn from this API.</p>
<p>Listed in <a href="https://github.com/public-apis/public-apis#science--math">Public APIs · Science &amp; Math</a>.</p></div>
<section class="tool" aria-label="Try the API"><div class="tabs" role="group" aria-label="Request type">
${[
  ['search', 'Search'],
  ['systems', 'Browse systems'],
  ['route', 'Plan a route'],
  ['compare', 'Compare'],
  ['distance', 'Find distance'],
]
  .map(([mode, title], i) => `<button type="button" aria-pressed="${i === 0}" data-mode="${mode}">${title}</button>`)
  .join('')}</div>
<div class="workspace"><form id="explore" action="/v1/search">
<div data-panel="search"><label>Name or alias<input name="q" dir="auto" value="Mars" maxlength="80" required></label><p class="hint">Try a catalog number or a name in another language.</p></div>
<div hidden data-panel="systems"><label>Within this many light-years<input name="within_ly" type="number" min="0" step="any" value="20" disabled required></label></div>
<div hidden data-panel="route"><div class="pair"><label>From<input name="from" value="earth" disabled required></label><label>To<input name="to" value="trappist-1" disabled required></label></div>
<label>Longest jump in light-years (optional)<input name="max_jump_ly" type="number" min="0.01" max="100000" step="any" disabled></label><p class="hint">A star, planet or moon stands for its system.</p></div>
<div hidden data-panel="compare"><label>Object IDs, separated by commas<input name="ids" value="earth,mars,kepler-452-b" disabled required></label></div>
<div hidden data-panel="distance"><div class="pair"><label>From<select name="from" disabled>${options(planets, 'earth')}</select></label><label>To<select name="to" disabled>${options(planets, 'mars')}</select></label></div>
<label>Date in UTC (optional)<input name="at" type="date" min="1800-01-01" max="2050-12-31" disabled></label></div>
<div><div class="pair"><label>Name language<select id="locale" name="locale">${options(locales)}</select></label>
<label>Units<select name="units" id="units">${options(['metric', 'imperial'])}</select></label></div></div>
<div class="actions"><button class="primary" id="submit">Search</button></div></form>
<div class="result"><span class="eyebrow">Response</span><h2 role="status" id="status" dir="auto">Mars</h2><div id="answer"><p>Mars has two moons, Phobos and Deimos. Open its record to see the measurements and sources.</p></div>
<a dir="ltr" id="request" href="/v1/planets/mars">/v1/planets/mars</a></div></div>
<div id="examples"><strong>Explore</strong>${[
  ['Earth measurements', 'planets/earth/details'],
  ['Kepler-452 b measurements', 'planets/kepler-452-b/details'],
  ['Galaxies', 'galaxies'],
  ['Milky Way', 'galaxies/milky-way'],
  ['Solar System', 'systems/solar-system'],
  ['TRAPPIST-1', 'systems/trappist-1'],
  ['Mars', 'planets/mars'],
  ['Titan', 'moons/titan'],
  ['Andromeda', 'galaxies/andromeda'],
  ['Orion Nebula', 'deep-sky/m42'],
  ['Halley’s Comet', 'comets/1p'],
  ['Crab Pulsar', 'pulsars/psr-b0531-21'],
  ['Sagittarius A*', 'black-holes/sagittarius-a'],
  ['Route to TRAPPIST-1', 'route?from=earth&to=trappist-1'],
  ['Systems near TRAPPIST-1', 'explore?from=trappist-1&has_planets=true&limit=8'],
  ['Image prompt for Mars', 'planets/mars/prompt'],
]
  .map(([title, path]) => `<button class="chip" data-path="${path}">${title}</button>`)
  .join('')}</div>
<details id="raw"><summary>JSON response</summary><pre tabindex="0" dir="ltr" id="json">Run a request to view its JSON.</pre></details></section>
<section><h2>Copy an image prompt</h2><p>Every object has an English prompt for a text-to-image generator. Open a record and choose <strong>Image prompt</strong>, then <strong>Copy prompt</strong>. The prompt draws on measured size, temperature, spectral type, shape and type. The response lists those facts and says what is illustrative. The picture is an artist’s impression, not an observation.</p></section>
<section><h2>Plan a route between stars</h2><p>CosmoDex links every star system with a known position and distance to its 12 nearest neighbors. <strong>Plan a route</strong> uses A* to find the shortest chain of jumps, optionally with a longest-jump limit, and reports the smallest limit that still works. <a href="/v1/explore?from=earth&amp;limit=10">Explore</a> uses Dijkstra to list the systems nearest by travel along the links. Positions ignore stellar motion and distance uncertainty.</p></section>
<section><h2>Read a published measurement</h2><p>Open a planet, moon or star and choose <strong>All measurements</strong>. The <a href="/v1/fields">field dictionary</a> connects each section to its source columns. Details retain published units. The imperial option adds a display value for supported quantities.</p><p>For separate papers, browse solutions in pages of two, up to ten per request. Only planetary solutions identify the archive default. Published spectra describe observations. A spectrum alone cannot establish a molecular detection.</p></section>
<section id="endpoints"><h2>API reference</h2><p>Base URL <code>${origin}</code>. Open any endpoint for its parameters and a working example. Use <code>pretty=1</code> for indented responses.</p>
${endpoints
  .map(
    (
      e,
    ) => `<details class="endpoint"><summary><span class="method">GET</span><code>${e.path}</code><span class="desc">${e.summary}</span></summary><div class="inside">
<table aria-label="Parameters for ${e.path}"><tbody>${e.params.map((p) => `<tr><th scope="row"><code>${p.name}</code></th><td>${p.in}${p.required ? ' · required' : ''}</td><td>${escape(p.description)}</td></tr>`).join('')}</tbody></table>
<pre tabindex="0" dir="ltr">curl '${origin}${escape(e.sample)}'</pre><a href="${escape(e.sample)}">Open example JSON</a></div></details>`,
  )
  .join('')}</section>
<div class="notes"><section><h2>Reading an observation</h2><p>Read each value with its unit, source and any limit or uncertainty. Fields vary by object kind. A missing value includes a reason. Light travel time includes seconds and a human-readable scale. Equilibrium temperature estimates radiative balance. Actual surface temperatures can differ.</p>
<p>Follow <code>parent</code> and <code>children</code> by ID. Galaxy children are satellite galaxies. Follow <code>systems_url</code> for systems. Pass <code>next_cursor</code> as <code>cursor</code> until null. Names fall back to English when a label is missing. Check <code>name_locale</code>.</p></section>
<section><h2>Requests and limits</h2><p>${rateLimitDescription} Health checks and preflight requests are exempt. Limits fail open during outages.</p><p>Use URLs up to 4096 characters. Send <code>If-None-Match</code> with the previous ETag to check a cached response. Errors include a code, message, field, pointer and docs link.</p></section></div>
<section id="sources"><h2>Inside the catalog</h2><p>${dataset.counts.galaxies} galaxies · ${dataset.counts.systems} systems · ${dataset.counts.stars} stars and hosts · ${dataset.counts.planets} planets including dwarf planets · ${dataset.counts.moons} moons · ${dataset.counts.asteroids} asteroids · ${dataset.counts.comets} comets · ${dataset.counts.deep_sky} nebulae, clusters and NGC/IC galaxies · ${dataset.counts.pulsars} pulsars · ${dataset.counts.black_holes} black holes</p>
<p>Galaxy coverage is limited to nearby and notable objects, including all 40 Messier galaxies. Host associations can be uncertain. A star estimate describes the whole galaxy. Counts cover the records you can browse here.</p>
<p>Asteroids include every object with a measured diameter or a name, plus all trans-Neptunian objects, centaurs and potentially hazardous asteroids. Stars include the Yale Bright Star Catalogue, which covers stars visible to the naked eye. Black holes include merger remnants from gravitational waves, X-ray binaries and well-known systems.</p>
<p>Local Volume Database (Pace 2025), NASA Exoplanet Archive, NASA Science, NASA GSFC, JPL Solar System Dynamics, JPL Small-Body Database, OpenNGC, Yale Bright Star Catalogue and Hipparcos via NASA HEASARC, ATNF Pulsar Catalogue, GWOSC, BlackCAT, IAU WGSN and Wikidata. <a href="/v1/dataset">View citations and licences</a>.</p>
<p>Planet positions use approximate orbital elements valid for 1800–2050. Earth represents the Earth-Moon barycenter. Use <a href="https://ssd.jpl.nasa.gov/horizons/">JPL Horizons</a> for precision work.</p>
<h3>Privacy</h3><p>${rateLimitPrivacy}</p></section>
</main><footer><div class="wrap"><strong>CosmoDex</strong><a href="${repo}">Source code on GitHub</a><a href="#main">Back to top</a></div></footer><script>${client}</script></body></html>`;
