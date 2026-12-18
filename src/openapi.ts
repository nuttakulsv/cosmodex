import samples from './data/examples.json' with { type: 'json' };
import { planets } from './lib/distance.ts';
import { rateLimitDescription, rateLimitPrivacy } from './lib/policy.ts';
import { locales } from './lib/validation.ts';

export const origin = 'https://cosmodex.nuttakul-sv.workers.dev';
export const version = '1.11.0';
const string = { type: 'string' };
const number = { type: 'number' };
const integer = { type: 'integer' };
const nullable = { type: ['string', 'null'] };
const object = { type: 'object' };
const ref = (key: string) => ({ $ref: '#/components/schemas/' + key });
const array = (items: object) => ({ type: 'array', items });
function fields(properties: Record<string, object>, required = Object.keys(properties)) {
  return { ...object, properties, required };
}
const quantity = ref('Quantity');
const summary = {
  id: string,
  name: string,
  name_locale: string,
  kind: string,
  type: string,
  parent: nullable,
  sources: array(string),
};
const sky = {
  right_ascension: { ...number, description: 'J2000 degrees.' },
  declination: { ...number, description: 'J2000 degrees.' },
  altitude: { ...number, description: 'Degrees above the horizon for the equinox of date, without refraction.' },
  azimuth: { ...number, description: 'Degrees from north through east.' },
  direction: { ...string, enum: ['north', 'northeast', 'east', 'southeast', 'south', 'southwest', 'west', 'northwest'] },
};
const metrics = {
  radius: quantity,
  diameter: quantity,
  mass: quantity,
  day: quantity,
  solar_day: quantity,
  year: quantity,
  temperature: quantity,
  gravity: quantity,
  distance_from_earth: ref('Distance'),
};
const detail = {
  ...summary,
  prompt_url: string,
  description: string,
  aliases: array(string),
  children: array(string),
  distance_from_earth: ref('Distance'),
};
const galaxyMetrics = {
  diameter: quantity,
  mass: quantity,
  star_estimate: quantity,
  stellar_mass: quantity,
  mass_within_half_light_radius: quantity,
  half_light_radius: quantity,
  apparent_magnitude: quantity,
  age: quantity,
  sun_distance_from_center: quantity,
  distance_from_earth: ref('Distance'),
};
const galaxyFields = {
  ...summary,
  ...galaxyMetrics,
  type_source: string,
  morphology: object,
  constellation: object,
  position: {
    ...object,
    description:
      'J2000 right ascension and declination, galactic longitude and latitude, and position_ly: x, y and z in light-years on J2000 equatorial axes with the Sun at the origin, x toward RA 0h and z toward the north celestial pole. For the Milky Way it gives the direction and distance of its center. value is null when no included catalog lists coordinates.',
  },
  orbits: object,
  counts: fields({ systems: number, stars: number, planets: number, moons: number }),
  system_count: number,
  satellite_count: number,
  systems_url: string,
  satellites_url: string,
};
const galaxyRequired = [
  ...Object.keys(summary),
  'diameter',
  'mass',
  'star_estimate',
  'distance_from_earth',
  'type_source',
  'morphology',
  'position',
  'orbits',
  'counts',
  'system_count',
  'satellite_count',
  'systems_url',
  'satellites_url',
];
const physical = { ...detail, ...metrics, discovery: object, atmosphere: object, weather: object };
const bodyRequired = Object.keys(physical).filter((k) => k !== 'solar_day');
const page = { next_cursor: nullable, total: number };
const fieldDefinition = {
  key: string,
  name: string,
  section: string,
  unit: nullable,
  description: string,
  source: string,
  column: string,
};
const schemas = {
  FieldDefinition: fields(
    { ...fieldDefinition, columns: { type: 'object', additionalProperties: string } },
    Object.keys(fieldDefinition),
  ),
  Measurement: fields(
    {
      ...fieldDefinition,
      value: { type: ['number', 'string', 'array', 'null'] },
      uncertainty: fields({ plus: { type: ['number', 'null'] }, minus: { type: ['number', 'null'] } }),
      limit: { enum: ['upper', 'lower', null] },
      limit_flag: {
        type: ['number', 'null'],
        description: 'Original archive code. Only 1 and -1 give an upper or lower bound.',
      },
      reference: { type: ['object', 'null'] },
      reason: string,
      archive: { type: 'object', additionalProperties: nullable },
      display: object,
    },
    [...Object.keys(fieldDefinition), 'value', 'uncertainty', 'limit', 'reference'],
  ),
  Sections: { type: 'object', additionalProperties: { type: 'object', additionalProperties: ref('Measurement') } },
  Dictionary: fields({ total: number, fields: array(ref('FieldDefinition')) }),
  Spectrum: fields({
    type: string,
    instrument: nullable,
    facility: nullable,
    reference: object,
    fields: { type: 'object', additionalProperties: ref('Measurement') },
  }),
  Details: fields(
    {
      ...summary,
      field_count: number,
      sections: ref('Sections'),
      solution_count: number,
      solutions_url: string,
      spectra: array(ref('Spectrum')),
      spectra_note: string,
      basis: string,
    },
    [...Object.keys(summary), 'field_count', 'sections'],
  ),
  Solutions: fields({
    ...summary,
    ...page,
    solutions: array(
      fields(
        {
          reference: { type: ['object', 'null'] },
          reference_reason: string,
          default: { type: 'boolean', description: 'Present only for ps rows.' },
          sections: ref('Sections'),
          field_count: number,
          sources: array(string),
        },
        ['reference', 'sections', 'field_count', 'sources'],
      ),
    ),
  }),
  Error: fields({ error: fields({ code: string, message: string, field: nullable, pointer: nullable, docs: string }) }),
  Quantity: fields(
    {
      value: { type: ['number', 'null'] },
      unit: string,
      source: string,
      reason: string,
      uncertainty: object,
      limit: { enum: ['upper', 'lower'] },
      reference: object,
      relative_to_earth: number,
      relative_to_milky_way: number,
      upper_bound: number,
      description: string,
      basis: string,
    },
    ['value', 'unit'],
  ),
  Distance: {
    oneOf: [
      fields({
        km: quantity,
        au: quantity,
        light_years: quantity,
        light_travel_time: {
          allOf: [quantity, fields({ human: quantity })],
          description:
            'One-way vacuum travel time in seconds and a scaled quantity in seconds, minutes, hours or Julian years.',
        },
        note: string,
      }),
      fields({ value: { type: 'null' }, reason: string }),
    ],
  },
  Summary: fields(summary),
  Galaxy: fields({ ...galaxyFields, ...detail, discovery: object, satellites: array(string), next_cursor: nullable }, [
    ...galaxyRequired,
    'description',
    'aliases',
    'children',
    'satellites',
    'next_cursor',
  ]),
  Star: fields(
    physical,
    bodyRequired.filter((k) => !['year', 'atmosphere', 'weather'].includes(k)),
  ),
  Planet: fields({ ...physical, moons: array(string), moon_count: number, next_cursor: nullable, moon_note: string }, [
    ...bodyRequired,
    'moons',
    'moon_count',
    'next_cursor',
  ]),
  Moon: fields({ ...physical, orbit: object }, bodyRequired),
  TreePlanet: fields(
    {
      ...summary,
      moons: array(ref('Summary')),
      moon_note: string,
      moon_count: number,
      next_cursor: nullable,
      next_url: nullable,
    },
    Object.keys(summary),
  ),
  TreeStar: fields({ ...summary, planets: array(ref('TreePlanet')) }, Object.keys(summary)),
  Tree: fields({ ...detail, depth: string, stars: array(ref('TreeStar')), planet_count: number, star_count: number }),
  Systems: fields({
    systems: array(
      fields({ ...summary, planet_count: number, star_count: number, distance_from_earth: ref('Distance') }),
    ),
    ...page,
  }),
  Galaxies: fields({ galaxies: array(fields(galaxyFields, galaxyRequired)), ...page }),
  Comparison: fields({
    objects: array(
      {
        ...fields({ ...summary, ...metrics, ...galaxyMetrics }, Object.keys(summary)),
        description:
          'Bundled bodies always include distance_from_earth. Asteroids, comets, deep-sky objects, pulsars and black holes include only the values their source lists.',
      },
    ),
  }),
  Types: fields({
    types: array(
      fields({
        type: { ...string, description: 'Type as it appears on objects, or a family such as galaxy for every galaxy (…) type.' },
        slug: { ...string, description: 'Value for the type parameter of the list.' },
        count: integer,
      }),
    ),
    total: integer,
  }),
  Search: fields({ results: array(ref('Summary')) }),
  Asteroids: fields({ asteroids: array(ref('ObjectItem')), ...page }),
  Comets: fields({ comets: array(ref('ObjectItem')), ...page }),
  DeepSky: fields({ deep_sky: array(ref('ObjectItem')), ...page }),
  Pulsars: fields({ pulsars: array(ref('ObjectItem')), ...page }),
  BlackHoles: fields({ black_holes: array(ref('ObjectItem')), ...page }),
  ObjectItem: fields({ id: string, name: string, name_locale: string, kind: string, type: string, parent: nullable }),
  CatalogObject: fields({
    ...summary,
    aliases: array(string),
    description: string,
    page: { type: ['object', 'null'], properties: { title: string, url: string } },
    sections: ref('Sections'),
    field_count: number,
    prompt_url: string,
  }),
  Prompt: fields({
    ...summary,
    prompt: { ...string, description: 'English text-to-image prompt for an artist’s impression.' },
    facts: array(string),
    basis: string,
    style: { ...string, enum: ['photo', 'painting', 'textbook', 'sketch', 'pixel'] },
    note: string,
  }),
  Look: fields({
    ...summary,
    look: { ...string, description: 'One-line look code: a form followed by key=value settings. docs/look-codes.md describes every key.' },
    form: { ...string, enum: ['rock', 'gas', 'star', 'galaxy'] },
    settings: array(fields({ key: string, values: { ...array(string), description: 'Numbers, six-digit hex colors without #, or names, in code order.' } })),
    written: { type: 'boolean', description: 'True for a hand-written code, false for one derived from measurements.' },
    map_url: { ...nullable, description: '2:1 equirectangular surface map in JPEG when the code names one.' },
    texture_url: { ...nullable, description: '1024×512 equirectangular color texture in JPEG, baked from this code, for hand-written planets, dwarf planets, moons and exoplanets. 180° west at the left edge.' },
    explore_url: { ...string, description: 'The body drawn from this code in the 3D explorer.' },
    format_url: string,
  }),
  Separation: fields({ from: string, to: string, distance: ref('Distance'), sources: array(string) }),
  Stop: fields({
    ...summary,
    distance_from_sun_ly: number,
    jump_ly: { ...number, description: 'Length of the jump that reached this system. 0 at the start.' },
    travel_ly: { ...number, description: 'Total travel along the route so far.' },
    jumps: integer,
    position_ly: {
      ...array(number),
      minItems: 3,
      maxItems: 3,
      description: 'x, y and z in light-years on J2000 equatorial axes with the Sun at the origin. x points to RA 0h, z to the north celestial pole.',
    },
  }),
  Route: fields(
    {
      from: ref('Summary'),
      to: ref('Summary'),
      algorithm: { ...string, enum: ['A*'] },
      max_jump_ly: { type: ['number', 'null'] },
      min_jump_ly: { ...number, description: 'Smallest longest-jump limit that still allows a route, rounded up.' },
      straight_line_ly: number,
      travel_ly: { type: ['number', 'null'] },
      jumps: { type: ['integer', 'null'] },
      visited: { ...integer, description: 'Systems the search settled before it reached the destination.' },
      path: { type: ['array', 'null'], items: ref('Stop') },
      note: string,
      network: string,
      sources: array(string),
    },
    ['from', 'to', 'algorithm', 'max_jump_ly', 'min_jump_ly', 'straight_line_ly', 'travel_ly', 'jumps', 'visited', 'path', 'network', 'sources'],
  ),
  Explore: fields({
    from: ref('Summary'),
    algorithm: { ...string, enum: ['Dijkstra'] },
    max_jump_ly: { type: ['number', 'null'] },
    visited: integer,
    systems: array({
      allOf: [ref('Stop'), fields({ planets: integer, via: { ...string, description: 'The system before this one.' } })],
    }),
    network: string,
    sources: array(string),
  }),
  Sky: fields({
    at: { ...string, format: 'date-time' },
    location: fields({ latitude: number, longitude: number }),
    local_sidereal_time_hours: number,
    daylight: { ...string, enum: ['day', 'civil twilight', 'nautical twilight', 'astronomical twilight', 'night'] },
    highlights: { ...array(string), description: 'Short English sentences about what is up.' },
    sun: fields({ id: string, name: string, name_locale: string, ...sky, record_url: string }),
    moon: fields({
      id: string,
      name: string,
      name_locale: string,
      ...sky,
      illumination: { ...number, minimum: 0, maximum: 1 },
      phase: string,
      distance_km: integer,
      record_url: string,
    }),
    planets: array(fields({ id: string, name: string, name_locale: string, ...sky, distance_au: number, record_url: string })),
    stars: {
      ...array(
        fields({
          id: { ...string, description: 'System ID.' },
          name: string,
          name_locale: string,
          magnitude: number,
          color_index: { type: ['number', 'null'], description: 'B−V color index.' },
          ...sky,
          record_url: string,
        }),
      ),
      description: 'Stars above min_altitude and no fainter than max_magnitude, brightest first, up to limit.',
    },
    star_count: { ...integer, description: 'Stars that pass the filters before limit.' },
    deep_sky: array(
      fields({
        id: string,
        name: string,
        messier: integer,
        type: string,
        magnitude: { type: ['number', 'null'] },
        ...sky,
        record_url: string,
      }),
    ),
    constellations: { ...array(fields({ name: string, ...sky })), description: 'Label positions at the mean direction of bright member stars.' },
    model: string,
    sources: array(string),
  }),
  SkyCatalog: fields({
    star_fields: array(string),
    stars: array(array({ type: ['number', 'string', 'null'] })),
    constellation_fields: array(string),
    constellations: array(array({ type: ['number', 'string'] })),
    deep_sky_fields: array(string),
    deep_sky: array(array({ type: ['number', 'string', 'null'] })),
    note: string,
    sources: array(string),
  }),
  Dataset: fields({
    version: string,
    api_version: string,
    archive_rows: object,
    assets: object,
    counts: object,
    sources: array(
      fields({
        id: string,
        title: string,
        urls: array(string),
        retrieved: string,
        sha256: string,
        license: string,
        citation: string,
      }),
    ),
  }),
  Health: fields({ status: string, version: string }),
};
const param = (name: string, description: string, schema: object = string, required = false) => ({
  name,
  in: ['id', 'collection'].includes(name) ? 'path' : 'query',
  description,
  schema,
  required,
});
const options = (choices: string[], initial?: string) => ({ type: 'string', enum: choices, default: initial });
const common = [
  param(
    'locale',
    'BCP 47 tag. Names use ' +
      locales.join(', ') +
      '. Unsupported tags fall back to a supported language, then English.',
  ),
  param('units', 'Metric or imperial display.', options(['metric', 'imperial'], 'metric')),
  param('pretty', 'Indent the JSON.', options(['1'])),
];
const id = param(
  'id',
  'Catalog ID returned by search. The system alias proxima-centauri resolves to alpha-centauri.',
  string,
  true,
);
const objectId = param(
  'id',
  'Catalog ID from search or a list. A name or alias that belongs to one object also works, such as 1p, halley or m42.',
  string,
  true,
);
const collection = param(
  'collection',
  'Object collection.',
  options(['galaxies', 'systems', 'stars', 'planets', 'moons', 'asteroids', 'comets', 'deep-sky', 'pulsars', 'black-holes']),
  true,
);
const limit = (max: number, initial: number) =>
  param('limit', 'Maximum results.', { type: 'integer', minimum: 1, maximum: max, default: initial });
const pagination = [
  limit(100, 20),
  param(
    'cursor',
    'Pass next_cursor with the same filters and sort. On details this pages direct satellites or moons.',
    { type: 'string', pattern: '^[0-9]+$' },
  ),
];
type Endpoint = {
  path: string;
  sample: string;
  summary: string;
  schema: keyof typeof schemas;
  params: ReturnType<typeof param>[];
};
function endpoint(
  path: string,
  sample: string,
  summary: string,
  schema: Endpoint['schema'],
  params: Endpoint['params'] = [],
): Endpoint {
  return { path: '/v1/' + path, sample: '/v1/' + (sample || path), summary, schema, params: [...params, ...common] };
}
const jump = param('max_jump_ly', 'Longest allowed jump in light-years. Omit for no limit.', {
  ...number,
  exclusiveMinimum: 0,
  maximum: 100000,
});
const solutionParameters = [
  id,
  limit(10, 2),
  param('cursor', 'Pass next_cursor to read the next published sets.', { type: 'string', pattern: '^[0-9]+$' }),
];
export const endpoints = [
  endpoint(
    'fields',
    'fields?source=spectra',
    'Look up field names, units, sections and original columns',
    'Dictionary',
    [param('source', 'Optional source ID, such as pscomppars, ps, stellarhosts or sheets.')],
  ),
  endpoint(
    'planets/{id}/details',
    'planets/kepler-452-b/details',
    'Read the full planet record and any published spectra',
    'Details',
    [id],
  ),
  endpoint('stars/{id}/details', 'stars/trappist-1/details', 'Read host measurements and their sources', 'Details', [
    id,
  ]),
  endpoint(
    'moons/{id}/details',
    'moons/phobos/details',
    'Read moon properties, mean elements and discovery data',
    'Details',
    [id],
  ),
  endpoint(
    'planets/{id}/solutions',
    'planets/trappist-1-e/solutions?limit=1',
    'Page through all planetary parameter sets and default flags',
    'Solutions',
    solutionParameters,
  ),
  endpoint(
    'stars/{id}/solutions',
    'stars/trappist-1/solutions?limit=1',
    'Page through the published stellar parameter sets',
    'Solutions',
    solutionParameters,
  ),
  endpoint('galaxies', 'galaxies?limit=3', 'Browse nearby and notable galaxies', 'Galaxies', [
    param('parent', 'Only direct satellites of this galaxy.'),
    ...pagination,
  ]),
  endpoint(
    'galaxies/{id}',
    'galaxies/andromeda',
    'Inspect a galaxy, its catalog counts and a page of satellites',
    'Galaxy',
    [id, ...pagination],
  ),
  endpoint('systems', 'systems?within_ly=10&limit=3', 'Page through star systems', 'Systems', [
    param('galaxy', 'Galaxy ID. Defaults to milky-way.'),
    param('has_planets', 'Filter by planets in this snapshot.', options(['true', 'false'])),
    param('within_ly', 'Maximum distance in light-years, inclusive.', { type: 'number', minimum: 0 }),
    param(
      'sort',
      'Distance ascending, name ascending or planet count descending.',
      options(['distance', 'name', 'planets'], 'distance'),
    ),
    ...pagination,
  ]),
  endpoint('systems/{id}', 'systems/trappist-1?depth=moons', 'Expand a system into a tree', 'Tree', [
    id,
    param(
      'depth',
      'Deepest level to include. Each moon list includes up to 20 entries. Follow next_url for more IDs.',
      options(['stars', 'planets', 'moons'], 'planets'),
    ),
  ]),
  endpoint('stars/{id}', 'stars/sun', 'Inspect a star or catalog host', 'Star', [id]),
  endpoint('planets/{id}', 'planets/mars', 'Inspect a planet or dwarf planet and a page of moons', 'Planet', [
    id,
    ...pagination,
  ]),
  endpoint('moons/{id}', 'moons/titan', 'Inspect a moon and its orbit', 'Moon', [id]),
  ...(
    [
      ['asteroids', 'asteroids/433', 'Asteroids', 'Browse named and measured asteroids, trans-Neptunian objects and centaurs', 'Read an asteroid record from JPL'],
      ['comets', 'comets/1p', 'Comets', 'Browse comets', 'Read a comet record from JPL'],
      ['deep-sky', 'deep-sky/m42', 'DeepSky', 'Browse NGC and IC nebulae, star clusters and galaxies', 'Read an NGC or IC object from OpenNGC'],
      ['pulsars', 'pulsars/psr-b0531-21', 'Pulsars', 'Browse pulsars and magnetars', 'Read a pulsar record from the ATNF catalogue'],
      ['black-holes', 'black-holes/gw150914', 'BlackHoles', 'Browse black holes from mergers, X-ray binaries and Wikidata', 'Read a black hole record'],
    ] as const
  ).flatMap(([path, sample, schema, list, one]) => [
    endpoint(path, path + '?limit=3', list, schema, [
      ...pagination,
      param(
        'type',
        'A type slug from ' + path + '/types. A family such as galaxy or near-earth-asteroid includes every type in it.',
        { ...string, pattern: '^[a-z0-9]+(?:-[a-z0-9]+)*$' },
      ),
    ]),
    endpoint(path + '/types', path + '/types', 'List the types in this collection with their counts', 'Types', []),
    endpoint(path + '/{id}', sample, one, 'CatalogObject', [objectId]),
  ]),
  endpoint(
    '{collection}/{id}/prompt',
    'comets/1p/prompt',
    'Get a copyable image prompt for any object',
    'Prompt',
    [
      collection,
      objectId,
      param('style', 'Look of the image. Only the closing sentence of the prompt changes.', options(['photo', 'painting', 'textbook', 'sketch', 'pixel'], 'photo')),
    ],
  ),
  endpoint(
    '{collection}/{id}/look',
    'planets/mars/look',
    'Get the look code that draws a galaxy, star, planet or moon, for games and renderers',
    'Look',
    [param('collection', 'Body collection.', options(['galaxies', 'stars', 'planets', 'moons']), true), id],
  ),
  endpoint('search', 'search?q=earth&locale=th', 'Find names, aliases and near matches', 'Search', [
    param('q', 'A name or part of one.', { ...string, minLength: 1, maxLength: 80 }, true),
    limit(50, 10),
  ]),
  endpoint('compare', 'compare?ids=earth,mars,kepler-452-b', 'Compare measurements in request order', 'Comparison', [
    param(
      'ids',
      'Two to eight distinct IDs separated by commas. Asteroids, comets, deep-sky objects, pulsars and black holes use the ID from search or a list, or collection/name such as asteroids/vesta.',
      string,
      true,
    ),
  ]),
  endpoint(
    'distance',
    'distance?from=earth&to=mars&at=2026-12-12',
    'Compute geometric separation at midnight UTC',
    'Separation',
    [
      param('from', 'Starting planet.', options(planets), true),
      param('to', 'Destination planet.', options(planets), true),
      param('at', 'YYYY-MM-DD, 1800 through 2050. Defaults to today in UTC.', { ...string, format: 'date' }),
    ],
  ),
  endpoint(
    'route',
    'route?from=earth&to=trappist-1',
    'Plan the shortest chain of jumps between two star systems with A*',
    'Route',
    [
      param('from', 'Starting system. A star, planet or moon stands for its system.', string, true),
      param('to', 'Destination system. A star, planet or moon stands for its system.', string, true),
      jump,
    ],
  ),
  endpoint(
    'explore',
    'explore?from=trappist-1&has_planets=true&limit=3',
    'List the systems nearest by travel along the links with Dijkstra',
    'Explore',
    [
      param('from', 'Starting system. A star, planet or moon stands for its system.', string, true),
      jump,
      param('has_planets', 'Only systems with or without planets in this snapshot.', options(['true', 'false'])),
      limit(100, 20),
    ],
  ),
  endpoint('sky', 'sky?lat=13.7563&lon=100.5018&at=2026-12-12T14:00Z&limit=5', 'See the Sun, Moon, planets, stars and Messier objects from any place and time', 'Sky', [
    param('lat', 'Latitude in degrees, north positive.', { ...number, minimum: -90, maximum: 90 }, true),
    param('lon', 'Longitude in degrees, east positive.', { ...number, minimum: -180, maximum: 180 }, true),
    param('at', 'UTC time such as 2026-12-13T14:00Z, 1800 through 2050. Defaults to now, which is not cached.', {
      ...string,
      format: 'date-time',
    }),
    param('max_magnitude', 'Faintest star to list. 6.5 is the naked-eye limit.', { ...number, minimum: -2, maximum: 7, default: 6.5 }),
    param('min_altitude', 'Lowest altitude in degrees for stars, Messier objects and labels.', { ...number, minimum: -90, maximum: 90, default: 0 }),
    param('limit', 'Maximum stars. 0 returns only the count and the other bodies. For every star, use /v1/sky/catalog.', { ...integer, minimum: 0, maximum: 500, default: 50 }),
  ]),
  endpoint('sky/catalog', '', 'Download compact J2000 positions of bright stars, Messier objects and constellation labels for drawing charts', 'SkyCatalog'),
  endpoint('dataset', '', 'Check counts, sources, licences and citations', 'Dataset'),
  endpoint('health', '', 'Check service version', 'Health'),
];
const errorResponse = {
  description: 'Invalid request, unknown object, rate limit or server error.',
  content: {
    'application/json': {
      schema: ref('Error'),
      example: {
        error: {
          code: 'NOT_FOUND',
          message: 'No matching catalog object.',
          field: 'id',
          pointer: 'id',
          docs: origin + '/openapi.json',
        },
      },
    },
  },
};
const preflight = (path: string) => ({
  summary: 'CORS preflight',
  parameters: [...(path.includes('{collection}') ? [collection] : []), ...(path.includes('{id}') ? [id] : [])],
  responses: { 204: { description: 'GET is allowed from all origins.' } },
});
function documentRoute(path: string, summary: string, type: string, example: unknown) {
  return {
    get: {
      summary,
      operationId: type === 'text/html' ? 'documentation' : type === 'text/plain' ? 'textGuide' : 'specification',
      'x-example-path': path,
      parameters: common,
      responses: {
        200: {
          description: summary,
          content: { [type]: { schema: type === 'application/json' ? object : string, example } },
        },
        304: { description: 'Unchanged public representation.' },
        default: errorResponse,
      },
    },
    options: preflight(path),
  };
}
export const openapi = {
  openapi: '3.1.0',
  info: {
    title: 'CosmoDex',
    version,
    description:
      'No key required. Names are localized. Descriptions are in English. Coverage includes nearby and notable galaxies, all 40 Messier galaxies, the NGC and IC catalogues, naked-eye stars, measured and named asteroids, comets, pulsars and known black holes. Every object has an image prompt. Fields vary by kind. Galaxy diameters use light-years and masses use solar masses. ' +
      rateLimitDescription,
  },
  servers: [{ url: origin }],
  security: [],
  components: { schemas },
  paths: {
    '/': documentRoute('/', 'Interactive documentation', 'text/html', '<!doctype html><title>CosmoDex</title>'),
    '/openapi.json': documentRoute('/openapi.json', 'OpenAPI 3.1 specification', 'application/json', {
      openapi: '3.1.0',
      info: { title: 'CosmoDex', version },
      paths: {},
    }),
    '/llms.txt': documentRoute('/llms.txt', 'Text reference', 'text/plain', 'CosmoDex ' + version),
    ...Object.fromEntries(
      endpoints.map((e) => [
        e.path,
        {
          options: preflight(e.path),
          get: {
            operationId: e.path.slice(4).replace('{collection}/', 'object').replace('/{id}', 'ById').replace('/', '_'),
            summary: e.summary,
            parameters: e.params,
            'x-example-path': e.sample,
            responses: {
              200: {
                description: 'Catalog response with locale, optional locale_requested and units.',
                content: {
                  'application/json': { schema: ref(e.schema), example: (samples as Record<string, unknown>)[e.path] },
                },
              },
              ...(['Search', 'Health'].includes(e.schema)
                ? {}
                : { 304: { description: 'Unchanged public representation.' } }),
              ...(e.schema === 'Health'
                ? {}
                : {
                    429: {
                      description: 'Rate limited. Retry in 60 seconds.',
                      headers: { 'Retry-After': { schema: { type: 'integer', example: 60 } } },
                      content: { 'application/json': { schema: ref('Error') } },
                    },
                  }),
              ...(['Details', 'Solutions', 'CatalogObject', 'Prompt', 'Asteroids', 'Comets', 'DeepSky', 'Pulsars', 'BlackHoles', 'Search', 'Route', 'Explore', 'Sky', 'SkyCatalog'].includes(e.schema)
                ? { 503: { ...errorResponse, description: 'Detail asset unavailable or out of date.' } }
                : {}),
              default: errorResponse,
            },
          },
        },
      ]),
    ),
  },
};
export const guide = `CosmoDex ${version}
Base URL ${origin}
GET / for interactive documentation. GET /openapi.json for schemas and examples.
${endpoints.map((e) => 'GET ' + e.path + ' — ' + e.summary + '. Parameters include ' + e.params.map((p) => p.name).join(', ') + '. Example ' + e.sample).join('\n')}
MCP: POST ${origin}/mcp is a stateless Model Context Protocol server (2026-07-28 and the older initialize handshake) with the tools search, get_object, get_look, compare, plan_route, nearby_systems, sky, planet_distance and image_prompt, each backed by one GET route.
No key. CORS *. URLs up to 4096 characters. ${rateLimitDescription}
GET /v1/health and OPTIONS are exempt. A missing or failing limiter allows the request.
Use If-None-Match for public responses. Errors contain code, message, field, pointer and docs.
Coverage includes nearby and notable galaxies, including all 40 Messier galaxies. Host associations can be uncertain.
Use /v1/galaxies/milky-way for catalog counts. Follow systems_url for star systems and satellites_url for direct satellite galaxies.
For galaxies, systems, satellite IDs and moon IDs, pass next_cursor as cursor until null. Keep filters and sort. Default 20, maximum 100. Nested moon lists have next_url.
The Alpha Centauri system ID is alpha-centauri. proxima-centauri remains a system alias. Its star has ID proxima-centauri-star.
Fields vary by kind. Galaxy diameters use ly, masses use solar masses. light_travel_time.value uses seconds and human provides a scaled quantity.
Follow parent and children IDs. System stars use catalog host assignments, including circumbinary hosts.
Use name_locale for individual labels. locale_requested preserves a different request. Prose remains English.
Use /details on planets, stars and moons for sectioned measurements. /v1/fields maps each source column including errors, limits and references. Read archive cells as text only. An unrecognized limit_flag is retained without inferring a bound.
Details keep publication units. Imperial display values supplement supported quantities. Signed uncertainties share the measurement unit. Null values carry reasons.
Use /solutions on planets and stars for independent parameter sets. Default 2, maximum 10. Only planetary solutions include a default flag. Some stellar rows lack a paper and have a null reference. Empty lists mean no matching archive rows.
Asteroids, comets, deep-sky objects, pulsars and black holes have list and record routes. Lists page by 100 at most. A record ID also accepts a name or alias that belongs to one object. /types lists the types in a collection with counts. Pass a slug as type to filter a list, such as /v1/deep-sky?type=galaxy-barred-sc. A family such as galaxy includes every type in it.
/v1/compare takes these objects too, by ID or as collection/name such as asteroids/vesta. They carry the values their source lists, such as diameter, mass, rotation, orbital period, distance or apparent magnitude, with ratios to Earth where those apply.
Routes and exploration use star systems with a catalog position and distance. Each links to its 12 nearest neighbors and to a minimum spanning tree, so every one is reachable. /v1/route finds the shortest chain of jumps with A*. max_jump_ly limits each jump. min_jump_ly is the smallest limit that allows a route. When the limit is lower, path is null. /v1/explore lists systems in order of travel with Dijkstra. Stellar motion and distance uncertainty are ignored.
/v1/sky turns J2000 positions into altitude and azimuth for a latitude, longitude and UTC time. It covers the Sun, the Moon with its phase, the planets, 9,096 stars from the Bright Star Catalogue, the 110 Messier objects and the 88 constellations. Altitudes include precession from J2000 to the date but leave out nutation, aberration and refraction, which lifts objects by about 0.5° at the horizon. /v1/sky/catalog returns the same star, Messier and label positions compactly for drawing a chart in the browser. GET /play shows both on a live sky map, and GET /explore/ flies between the systems of the travel network in 3D and opens close-up views of systems, bodies and galaxies drawn from look codes.
Search covers every collection. Asset matches need at least two characters. Numbers match exactly or by their first four digits.
Every record has prompt_url. GET /v1/{collection}/{id}/prompt returns an English text-to-image prompt, the facts it uses and its basis. style=painting, textbook, sketch or pixel changes only the closing sentence. The image is an artist's impression, not an observation.
GET /v1/{galaxies|stars|planets|moons}/{id}/look returns the one-line look code the 3D explorer draws from, its form (rock, gas, star or galaxy), its settings as key and values, and map_url for the 20 Solar System bodies with a real surface map. Notable bodies have hand-written codes; the rest are derived from measurements with a stable seed, so a game gets the same world every time. The format is at https://github.com/nuttakulsv/cosmodex/blob/main/docs/look-codes.md.
Spectra published by the archive are observation records. Their presence alone establishes no molecular detection.
Read units, limits, sources and reasons with the values. Exoplanet equilibrium temperature is not surface temperature.
Dates are UTC. Positions are approximate. Missing children mean no entries in this snapshot.
${rateLimitPrivacy}
`;
