# CosmoDex

A free JSON API for exploring observed galaxies, nebulae, star clusters, stars, planets, moons, asteroids, comets, pulsars and black holes. Every object comes with an image prompt you can copy, and every galaxy, star, planet and moon has a look code that a game or renderer can draw. No account or key is required, and CORS is open, so a browser game can call it directly. AI assistants can use it as a remote MCP server. All lookups run against a versioned snapshot served by a Cloudflare Worker and its static assets. A request never calls an upstream catalog.

**Listed in [Public APIs · Science & Math](https://github.com/public-apis/public-apis#science--math)**. If CosmoDex helps with your project, please consider giving it a star on GitHub.

**Version 1.11.0** · [Sky playground](https://cosmodex.nuttakul-sv.workers.dev/play) · [3D explorer](https://cosmodex.nuttakul-sv.workers.dev/explore/) · [Documentation](https://cosmodex.nuttakul-sv.workers.dev/) · [OpenAPI](https://cosmodex.nuttakul-sv.workers.dev/openapi.json) · [Text guide](https://cosmodex.nuttakul-sv.workers.dev/llms.txt) · [MCP server](#use-it-from-an-ai-assistant)

[![The 3D explorer zooming out from the Sun across thousands of real star systems, then Earth wearing the Blue Marble map and Saturn with its rings](docs/images/explore.gif)](https://cosmodex.nuttakul-sv.workers.dev/explore/)

![CosmoDex tree from the Milky Way through the Solar System and Sun to Earth and the Moon, alongside the Earth request and selected JSON fields](docs/images/hero.svg)

## What's inside

![Ten collection cards with illustrations and counts: 824 galaxies, 13,779 star systems, 14,259 stars, 6,490 planets, 465 moons, 160,459 asteroids, 4,095 comets, 13,189 deep-sky objects, 4,498 pulsars and 373 black holes, each with an example route](docs/images/collections.svg)

| Collection | Objects | Example | Image prompt |
| --- | ---: | --- | --- |
| Galaxies | 824 | [Andromeda Galaxy](https://cosmodex.nuttakul-sv.workers.dev/v1/galaxies/andromeda) | [prompt](https://cosmodex.nuttakul-sv.workers.dev/v1/galaxies/andromeda/prompt) |
| Star systems | 13,779 | [TRAPPIST-1](https://cosmodex.nuttakul-sv.workers.dev/v1/systems/trappist-1) | [prompt](https://cosmodex.nuttakul-sv.workers.dev/v1/systems/trappist-1/prompt) |
| Stars | 14,259 | [Betelgeuse](https://cosmodex.nuttakul-sv.workers.dev/v1/stars/betelgeuse) | [prompt](https://cosmodex.nuttakul-sv.workers.dev/v1/stars/betelgeuse/prompt) |
| Planets | 6,490 | [Kepler-452 b](https://cosmodex.nuttakul-sv.workers.dev/v1/planets/kepler-452-b) | [prompt](https://cosmodex.nuttakul-sv.workers.dev/v1/planets/kepler-452-b/prompt) |
| Moons | 465 | [Titan](https://cosmodex.nuttakul-sv.workers.dev/v1/moons/titan) | [prompt](https://cosmodex.nuttakul-sv.workers.dev/v1/moons/titan/prompt) |
| Asteroids | 160,459 | [433 Eros](https://cosmodex.nuttakul-sv.workers.dev/v1/asteroids/433) | [prompt](https://cosmodex.nuttakul-sv.workers.dev/v1/asteroids/433/prompt) |
| Comets | 4,095 | [1P/Halley](https://cosmodex.nuttakul-sv.workers.dev/v1/comets/halley) | [prompt](https://cosmodex.nuttakul-sv.workers.dev/v1/comets/halley/prompt) |
| Nebulae, clusters and NGC/IC galaxies | 13,189 | [Orion Nebula](https://cosmodex.nuttakul-sv.workers.dev/v1/deep-sky/m42) | [prompt](https://cosmodex.nuttakul-sv.workers.dev/v1/deep-sky/m42/prompt) |
| Pulsars | 4,498 | [Crab Pulsar](https://cosmodex.nuttakul-sv.workers.dev/v1/pulsars/psr-b0531-21) | [prompt](https://cosmodex.nuttakul-sv.workers.dev/v1/pulsars/psr-b0531-21/prompt) |
| Black holes | 373 | [Sagittarius A*](https://cosmodex.nuttakul-sv.workers.dev/v1/black-holes/sagittarius-a) | [prompt](https://cosmodex.nuttakul-sv.workers.dev/v1/black-holes/sagittarius-a/prompt) |

## Quick start

Use Node 24 and npm. The snapshot is checked in.

```sh
npm ci --ignore-scripts
npm run dev
```

In a second terminal, try the local Worker.

```sh
base=http://localhost:8787
curl "$base/v1/galaxies/milky-way"
curl "$base/v1/galaxies?parent=andromeda&limit=5"
curl "$base/v1/systems/solar-system?depth=moons"
curl "$base/v1/planets/mars?locale=th-TH&pretty=1"
curl "$base/v1/planets/kepler-452-b/details"
curl "$base/v1/planets/trappist-1-e/solutions?limit=1"
curl "$base/v1/fields?source=pscomppars"
curl "$base/v1/search?q=proxmia"
curl "$base/v1/compare?ids=earth,mars,kepler-452-b"
curl "$base/v1/distance?from=earth&to=mars&at=2026-12-12"
curl "$base/v1/route?from=earth&to=trappist-1"
curl "$base/v1/explore?from=trappist-1&has_planets=true&limit=5"
curl "$base/v1/sky?lat=13.7563&lon=100.5018&at=2026-12-13T14:00Z&limit=5"
curl "$base/v1/comets/halley"
curl "$base/v1/deep-sky/m42"
curl "$base/v1/pulsars?limit=5"
curl "$base/v1/search?q=sagittarius%20a"
curl "$base/v1/black-holes/sagittarius-a/prompt"
node examples/node.mjs Titan
```

The public base URL is `https://cosmodex.nuttakul-sv.workers.dev`. The [Node example](examples/node.mjs) calls this origin.

## Asteroids, comets, deep-sky objects, pulsars and black holes

Five more collections sit beside the galaxy tree: `asteroids`, `comets`, `deep-sky`, `pulsars` and `black-holes`. Each has a list route (`/v1/comets?limit=20`, paged by `cursor`) and a record route (`/v1/comets/1p`). A record route also accepts a name or alias that belongs to one object in that collection, so `/v1/comets/halley`, `/v1/deep-sky/m42` and `/v1/pulsars/psr-b0531-21` all work. Records carry an English description, aliases, every source column as a sectioned field with units and uncertainties, and a link to the source page. Search covers all collections.

Filter a list by type. `/v1/deep-sky/types` lists every type in the collection with its count and slug, and `/v1/deep-sky?type=galaxy-barred-sc` returns only barred Sc galaxies. A family takes in every type inside it: `type=galaxy` returns galaxies of every Hubble class, and `/v1/asteroids?type=near-earth-asteroid` returns the Apollo, Amor, Aten and Atira groups together. Hubble classes are case sensitive, so slugs spell out bars: `SBc` is `barred-sc` while `Sbc` stays `sbc`.

`/v1/compare` takes these objects too, by the ID from search or a list or as `collection/name`: `/v1/compare?ids=earth,asteroids/vesta,comets/halley,black-holes/sagittarius-a` lines up diameter, mass from GM, rotation, orbital period, distance and apparent magnitude where the source lists them, with ratios to Earth.

## Copy an image prompt

![Three steps for comet 1P/Halley: the prompt request and its measured facts, the English prompt with a Copy prompt button, and an artist's impression of the comet](docs/images/image-prompt.svg)

`GET /v1/{collection}/{id}/prompt` works for every object, from `planets/mars` to `asteroids/433`. The response has the English `prompt` for a text-to-image generator, the measured `facts` behind it, its `basis` and a `note`. Add `style=painting`, `textbook`, `sketch` or `pixel` for another look: only the closing sentence changes, and the response names the `style`. In the [interactive documentation](https://cosmodex.nuttakul-sv.workers.dev/), open any object, choose **Image prompt**, then **Copy prompt**.

Prompts use size, mass, temperature, spectral type, albedo, morphology, spin and companions where the catalogs list them. Solar System bodies use their appearance in spacecraft images. A generated picture is an artist's impression, not an observation.

## Plan a route between stars

![Route from Earth to TRAPPIST-1 in three jumps via GJ 887 and GJ 4274, 43.91 light-years of travel against a 40.54 light-year straight line, and a chart of systems A* and Dijkstra settle to reach TRAPPIST-1, Betelgeuse and Kepler-452](docs/images/route.svg)

12,911 star systems have a catalog position and distance. Each links to its 12 nearest neighbors and to a minimum spanning tree that keeps every system reachable. The network is built with the data, so a request only follows links.

- `GET /v1/route?from=earth&to=trappist-1` finds the shortest chain of jumps with A*. A star, planet or moon stands for its system. `max_jump_ly` limits every jump. `min_jump_ly` gives the smallest limit that still allows a route. When the limit is lower, `path` is null and no search runs.
- `GET /v1/explore?from=trappist-1&has_planets=true&limit=10` lists systems in order of travel along the links with Dijkstra, each with its distance, the system before it and its planet count.

A* estimates the travel left with the straight line and with travel distances from 16 landmark systems. The estimate never exceeds the true travel, so the route is still the shortest along the links. A* settled 6 systems to reach TRAPPIST-1 where Dijkstra settled 148. Each response reports `visited`. Positions use J2000 coordinates and catalog distances. They ignore stellar motion and distance uncertainty, and the links are a model, not a spacecraft trajectory.

## See tonight's sky

[![The sky playground over Bangkok at 9 pm: a round sky map with the Milky Way, Saturn, Uranus, Neptune, the crescent Moon low in the west and labelled stars and constellations, a Tonight list of highlights, and a time track from day through twilight to night](docs/images/play.jpg)](https://cosmodex.nuttakul-sv.workers.dev/play)

`GET /v1/sky?lat=13.7563&lon=100.5018&at=2026-12-13T14:00Z` returns what is up from that place at that time: the Sun and whether it is day or twilight, the Moon with its phase, illumination and distance, the seven planets, the brightest stars, the Messier objects and the constellations, each with altitude, azimuth and a compass direction. `highlights` sums it up in a few sentences. Leave out `at` for now. `max_magnitude`, `min_altitude` and `limit` filter the star list. Every object links to its record.

The [sky playground](https://cosmodex.nuttakul-sv.workers.dev/play) draws the same data. Pick a city or use your location, then drag the time track or run the night to watch the sky turn. Click any star, planet or Messier object for its record and an image prompt, or fly a route to it from Earth in a turning 3D view. The map loads `GET /v1/sky/catalog` once and updates positions in the browser with the API's formulas.

Positions precess from J2000 to the date. Refraction, which lifts objects by about 0.5° at the horizon, is left out, and the Moon is good to about 0.3°.

## Fly through the stars in 3D

[![The 3D explorer zoomed out to about 3,000 light-years: a cloud of colored stars around the Sun with a long stream of Kepler field stars, labels for the Solar System, Sirius and Rigel, and the list of destinations, galaxies and tours](docs/images/explore.jpg)](https://cosmodex.nuttakul-sv.workers.dev/explore/)

The [3D explorer](https://cosmodex.nuttakul-sv.workers.dev/explore/) places all 12,911 systems of the travel network around the Sun. Each star has the color of its temperature and looks as bright as it would from where you are. Tap a system to read about it in English or Thai, with its distance, how long ago its light left, its temperature, its brightness against the Sun and its planets, then fly there jump by jump along the same A* links as `GET /v1/route`. The view runs on WebGL 2 in the browser, and a first visit downloads about 12 MB.

[![A close-up of Pluto in the explorer wearing the New Horizons map, with Charon beside it, its card of measurements and a row of Solar System bodies to choose](docs/images/explore-pluto.jpg)](https://cosmodex.nuttakul-sv.workers.dev/explore/#pluto)

Choose **Look closer** to open a system. Its planets circle their star, the Solar System's at their real positions for the date shown, and time runs at a day or a month per second. Tap a planet, moon or star to turn it in your hands, with its size, mass, gravity, day, year and temperature beside it. Galaxies open from the destinations or the search box. Every body is drawn from a one-line [look code](docs/look-codes.md): hand-written for the Solar System, larger moons and famous galaxies, and derived from the measurements for the other 21,000 stars, exoplanets and galaxies. Twenty Solar System bodies, from Mercury to Pluto and Charon, wear real public-domain maps from NASA and USGS, listed with their credits in [`data/maps/sources.json`](data/maps/sources.json). Choose **Look code** to edit one and watch the body change. A link such as [`/explore/#saturn`](https://cosmodex.nuttakul-sv.workers.dev/explore/#saturn) opens a body, system or galaxy by its ID.

**Local Group** places 823 galaxies around the Milky Way at their real positions and sizes, ten thousand light-years to a unit, with circles at 1, 3, 10 and 30 million light-years. The Milky Way lies in the galactic plane with its Sun marker on the real Sun, and the nearby big galaxies are drawn star by star. Tap one for its distance from us and from the Milky Way's center, or zoom out toward the Virgo Cluster. Four **guided tours** walk through the Solar System, remarkable moons, worlds around other stars and the road from home to other galaxies, one fact per stop in Thai and English. The **logbook** keeps what you have seen up close and the systems your ship has reached, in your browser only. Links such as [`/explore/#local-group`](https://cosmodex.nuttakul-sv.workers.dev/explore/#local-group) and [`/explore/#tour-solar-system`](https://cosmodex.nuttakul-sv.workers.dev/explore/#tour-solar-system) open them directly.

The explorer is a Godot 4.7 project in `godot/`, written in GDScript. `npm run import-data` refreshes `godot/data/universe.bin` and `godot/data/bodies.bin` from the snapshot, and `npm run build-explore` exports the web build to `assets/explore`, which `npm run deploy` does first. The build needs Godot 4.7.2 with its web export templates. Set `GODOT` if Godot is not in `/Applications`.

## Draw planets in your game

Any galaxy, star, planet or moon can be drawn in a game, a shader or a procedural renderer from its look code, the same line the 3D explorer uses:

```sh
curl https://cosmodex.nuttakul-sv.workers.dev/v1/planets/mars/look
```

```json
{
  "id": "mars",
  "look": "rock colors=5a2a18,8a4428,b5643a,c98a5c,e0b48a scale=1.7 craters=.4,5 … map=mars seed=15",
  "form": "rock",
  "settings": [{ "key": "colors", "values": ["5a2a18", "8a4428", "b5643a", "c98a5c", "e0b48a"] }, …],
  "written": true,
  "map_url": "https://cosmodex.nuttakul-sv.workers.dev/explore/map-mars.jpg",
  "explore_url": "https://cosmodex.nuttakul-sv.workers.dev/explore/#mars"
}
```

- `form` is `rock`, `gas`, `star` or `galaxy`. `settings` holds colors, craters, ice caps, clouds, storms, rings, axial tilt, spiral arms and more, all in [`docs/look-codes.md`](docs/look-codes.md).
- `seed` is stable, so a derived exoplanet such as `/v1/planets/kepler-452-b/look` looks the same on every run.
- `map_url` is a 2:1 equirectangular JPEG from NASA or USGS for the 20 Solar System bodies that have one; wrap it around a sphere as is.
- `texture_url` is a 1024×512 color texture baked from the look code for the 41 hand-written planets, dwarf planets, moons and exoplanets, with 180° west at the left edge like the NASA maps. Use it when you would rather not read the settings yourself.
- [`examples/three-planet.html`](examples/three-planet.html) draws any planet or moon in three.js from one file (open it with `?id=jupiter`), and [`examples/godot-planet`](examples/godot-planet) does the same in Godot 4 (`godot --path examples/godot-planet -- id=moons/europa`).
- Pair a look with `/v1/route` for jumps between real stars, `/v1/explore` for the nearest neighbors of a system, and `/v1/{collection}/{id}/prompt` for an image prompt in a `pixel`, `painting` or `sketch` style.

## Use it from an AI assistant

CosmoDex is also a remote [Model Context Protocol](https://modelcontextprotocol.io) server, with no key or sign-in:

```
https://cosmodex.nuttakul-sv.workers.dev/mcp
```

Add that URL as a custom connector or an HTTP MCP server in any assistant or editor that supports MCP. It offers nine tools: `search`, `get_object`, `get_look`, `compare`, `plan_route`, `nearby_systems`, `sky`, `planet_distance` and `image_prompt`. Each one runs a GET route of this API, so its answers carry the same units, sources and rate limit. The server is stateless and speaks both the 2026-07-28 protocol and the older `initialize` handshake.

```json
{ "mcpServers": { "cosmodex": { "type": "http", "url": "https://cosmodex.nuttakul-sv.workers.dev/mcp" } } }
```

## Explore the tree

Start with `GET /v1/galaxies/milky-way`. Its `counts` describe the systems, stars, planets and moons in this snapshot. Every galaxy but the Cartwheel has a `position` with its J2000 right ascension and declination, galactic longitude and latitude, and `position_ly`, its place in light-years from the Sun. Follow `systems_url` for systems or `satellites_url` for satellite galaxies. The Milky Way's estimated 100–400 billion stars are a separate quantity.

To jump to an object, try `GET /v1/search?q=earth`. Each match includes an ID and a kind. Fetch `/v1/planets/earth` and follow its `parent` to `/v1/stars/sun` or its `children` to `/v1/moons/moon`. Use the IDs returned by the service. A system and a host often share a name and have distinct IDs.

| GET path | Result |
| --- | --- |
| `/v1/galaxies` | A page of nearby and notable galaxies with measurements, counts and links |
| `/v1/galaxies/andromeda` | Galaxy, its history, classifications and a page of direct satellite IDs |
| `/v1/galaxies?parent=andromeda` | Direct satellites with distances and references |
| `/v1/systems?galaxy=milky-way&has_planets=true&within_ly=30&sort=distance&limit=10` | Systems nearest first. Other sort orders are `name` and `planets` (most first) |
| `/v1/systems/alpha-centauri?depth=moons` | Alpha Centauri and its hosts. Choose `stars`, `planets` (default) or `moons` for the last level |
| `/v1/stars/trappist-1-star` | Host measurements, discovery information and planet IDs |
| `/v1/planets/pluto` | Planet or dwarf planet with moon IDs |
| `/v1/moons/titan` | Moon, atmosphere, weather and orbital parameters |
| `/v1/planets/hd-189733-b/details` | Full measurements by section and an index of published spectra |
| `/v1/stars/trappist-1-star/details` | Stellar and system parameters with the basis for the selected row |
| `/v1/moons/titan/details` | Satellite measurements, mean elements and discovery records |
| `/v1/planets/trappist-1-e/solutions` | Published planetary parameter sets and the archive default flag |
| `/v1/stars/trappist-1-star/solutions` | Published stellar parameter sets |
| `/v1/fields?source=pscomppars` | Field dictionary. Omit `source` for all sources |
| `/v1/search?q=M31&limit=5` | Matches across IDs, aliases and available labels, including one-edit spelling corrections |
| `/v1/compare?ids=earth,mars,kepler-452-b` | Physical quantities in request order for 2–8 different IDs, including asteroids, comets, deep-sky objects, pulsars and black holes |
| `/v1/asteroids/types` | Types in a collection with counts and the slugs for `type` |
| `/v1/distance?from=earth&to=mars&at=2026-12-12` | Geometric separation for any pair of the eight planets and Pluto |
| `/v1/route?from=earth&to=trappist-1&max_jump_ly=15` | Shortest chain of jumps between two systems, with the smallest workable jump limit |
| `/v1/explore?from=earth&limit=10` | Systems in order of travel along the links |
| `/v1/sky?lat=13.7563&lon=100.5018` | The Sun, Moon, planets, stars, Messier objects and constellations above a place now or at `at` |
| `/v1/sky/catalog` | Compact J2000 positions of bright stars, Messier objects and constellation labels for charts |
| `/v1/dataset` | Snapshot version, counts, URLs, retrieval dates, hashes, rights and credits |
| `/v1/health` | Status and API version |

Galaxy and system lists, satellite IDs on galaxy details, and moon IDs on planet details default to `limit=20` and allow up to 100. Pass `next_cursor` back as `cursor` with the same filters and order until it is null. Restart pagination if the dataset version changes. In a system tree with `depth=moons`, each planet includes up to 20 moon summaries. Follow its `next_url` to continue with the planet's paginated moon IDs.

The canonical system ID is `alpha-centauri`. The old `proxima-centauri` system URL remains an alias. Use `proxima-centauri-star` for the star itself. The system named Atlas uses `atlas-system` to keep the moon ID `atlas` unique.

Unknown distances sort last and are excluded by a distance filter. A planet filter describes this catalog only. Searches accept 1–80 characters, default to 10 results and allow up to 50. Exact and prefix matches precede one-edit matches and substrings.

All JSON API routes accept `pretty=1`, `units=metric|imperial` and a BCP 47 `locale`. Names support en, th, ja, zh, es, fr, de, ar, hi, pt and ru. Language selection strips regional and other subtags, then falls back to English. `locale` reports the selected language. `locale_requested` preserves a different input. A particular object can still fall back to English, as indicated by `name_locale`. Explanations and field names stay in English.

## Read the measurements

A quantity has a numeric `value`, a `unit` and a `source` that resolves in `/v1/dataset`. An applicable quantity with no measurement has a null value and a reason. Fields vary by kind. For example, a galaxy has no surface gravity field. Stars include atmosphere and weather only when sourced. Here is an excerpt from the Earth entry.

```json
{
  "gravity": {
    "value": 9.8,
    "unit": "m/s²",
    "source": "physical",
    "relative_to_earth": 1,
    "basis": "equatorial"
  }
}
```

- Ratios are dimensionless. Counts are numbers of entries. Upper or lower limits apply to the entire measurement including ratios. Uncertainties are signed offsets in the indicated unit. A missing error bar does not imply an exact measurement.
- Galaxy diameters use light-years and masses use solar masses in both unit modes. Where available, `relative_to_milky_way` compares like measurements. `half_light_radius` is a projected radius. Stellar mass and the dynamical mass enclosed within the three-dimensional half-light radius are separate from total mass.
- For individual bodies, radius uses the reported mean or catalog radius. Diameter is twice that value. The day is a rotation period. A solar day, when available, measures the interval between successive solar noons. A moon's year is its period around its parent.
- Metric units include km, kg, m/s², K, Pa and m/s. Imperial units include mi, lb, ft/s², °F, psi and mph. All distances retain km, AU, light-years and one-way travel time in vacuum. `light_travel_time.value` gives seconds and `light_travel_time.human` gives the same quantity in seconds, minutes, hours or Julian years. Imperial responses add miles.
- Read mass alongside its basis. `Msini` is a minimum mass. `M-R relationship` is a model estimate. An archive reference titled “Calculated Value” identifies a derived quantity. Exoplanet temperatures are equilibrium estimates. No exoplanet atmosphere, weather or exomoon detections are asserted.
- Solar System positions use the requested date at 00:00 UTC, or today's UTC date. The approximation covers 1800–2050. The four other dwarf planets have dated Horizons distances. The Moon uses its mean orbital semimajor axis. More distant moons can use a clearly labeled parent distance. For precise ephemerides use [JPL Horizons](https://ssd.jpl.nasa.gov/horizons/).

![Approximate Earth to Mars distance on December 12, 2026 at midnight UTC, about 161.8 million km or 8.99 light minutes, with the calculation steps](docs/images/how-it-works.svg)

## From a measurement to its paper

Fetch `/v1/planets/kepler-452-b/details` and read `sections.physical.pl_rade`. [Jenkins et al. (2015)](https://ui.adsabs.harvard.edu/abs/2015AJ....150...56J/abstract) report a radius of 1.63 Earth radii with offsets of +0.23 and −0.20. This excerpt shows the values to plot.

```json
{
  "value": 1.63,
  "unit": "Rearth",
  "uncertainty": { "plus": 0.23, "minus": -0.2 },
  "limit": null,
  "source": "pscomppars",
  "column": "pl_rade"
}
```

Use `reference` to find the publication, `description` for the meaning and `archive` for the original cell text. Treat source strings as plain text, including any formatting markup. The field dictionary maps each key to its section and all related source columns. Archive details and solutions keep the archive's units. Solar System fields use one canonical unit per field (for example `kg` rather than `10^24 kg`), with the exact published cell in `reported`. When a body has a second figure for the same field, such as another ephemeris or table, it appears under `alternatives`. With `units=imperial`, supported scalar quantities also have a converted `display` with its own uncertainty.

Each exoplanet has 134 fields covering all 704 composite columns. A composite can combine papers. To work with a single parameter set, follow `solutions_url` and page with `limit` (default 2, maximum 10) and `cursor`. Read `default` on planetary rows. Stellar rows have no default flag and can lack a publication, explained by `reference_reason`. An empty page means no matching sets at that offset. The snapshot contains 40,428 planetary sets and 48,170 stellar rows. The 1,898 entries in `spectra` across 293 planets identify published observations and their instruments, facilities and references. They do not establish molecular detections.

Solar System planets and dwarf planets have 47–267 fields each. Moons have 4–119. These totals count published table fields, including empty cells, alternate measurements and source identifiers. Read `reported` for scales, ranges, formulas and qualifications. A missing value has a `reason`. For the interpretation of limits, photometry and discovery dates, see the [data notes](data/README.md).

## Coverage and rights

The December 13, 2026 snapshot has 824 galaxies, 13,779 Milky Way systems, 14,259 stars and catalog hosts, 6,490 planets including 6,477 exoplanets and five dwarf planets, 465 moons, 160,459 asteroids, 4,095 comets, 13,189 nebulae, star clusters and NGC/IC galaxies, 4,498 pulsars and 373 black holes. Other galaxies have no resolved system trees in this release. A zero child count indicates catalog coverage only.

Stars include 9,090 stars from the Yale Bright Star Catalogue, which lists the stars visible to the naked eye. Distances come from Hipparcos parallaxes measured to at least five times their error. Asteroids include every object in the JPL Small-Body Database with a measured diameter or a name, plus all trans-Neptunian objects, centaurs and potentially hazardous asteroids. The five dwarf planets stay in the planet tree. Black holes include merger remnants from gravitational-wave events, X-ray transients from BlackCAT and well-known systems from Wikidata, such as Sagittarius A*, M87*, Cygnus X-1 and the Gaia black holes. Pulsars include every entry of the ATNF catalogue except planet hosts already in the tree.

Deep-sky records derived from [OpenNGC](https://github.com/mattiaverga/OpenNGC) are shared under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/), like their source. This research has made use of data or software obtained from the Gravitational Wave Open Science Center (gwosc.org), a service of the LIGO Scientific Collaboration, the Virgo Collaboration, and KAGRA.

Galaxy coverage is limited to nearby and notable objects. It includes all 40 Messier galaxies and the confirmed galaxies with distances in the Local Volume Database dwarf and miscellaneous tables. This includes the Milky Way and Andromeda satellite samples and Local Group field galaxies. A host link follows a published association. Some orbits remain uncertain. Candidates and disputed identifications are excluded. Some sources adopt a host distance, flagged in the distance note.

This work has made use of the [Local Volume Database v1.1.3](https://github.com/apace7/local_volume_database/releases/tag/v1.1.3), Pace (2025), [The Open Journal of Astrophysics 8, 142](https://doi.org/10.33232/001c.144859). LVDB and Wikidata structured data are CC0. Please cite the individual measurement references.

See [data notes](data/README.md) for limitations, formulas and validation, and the [source ledger](data/SOURCES.md) for credits and redistribution details. The [MIT licence](LICENSE) covers the code. Source material retains its own terms.

This research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with the National Aeronautics and Space Administration under the Exoplanet Exploration Program. Cite Christiansen et al. (2025) and the papers attached to the fields you use. Star names are credited to the IAU Division C Working Group on Star Names. Other sources include NASA Science, NASA GSFC, NASA/JPL-Caltech Solar System Dynamics and Wikidata contributors.

## HTTP behavior

CORS allows all origins. Send GET requests with a URL of at most 4,096 characters. Repeated or unsupported parameters return 400. Errors share this structure.

```json
{"error":{"code":"NOT_FOUND","message":"No matching catalog object.","field":"id","pointer":"id","docs":"https://cosmodex.nuttakul-sv.workers.dev/openapi.json"}}
```

The field and pointer identify the offending parameter when applicable. Other responses include 404 for unknown IDs, 405 for unsupported methods, 413 for long URLs and 429 for rate limiting. Cloudflare counts up to 120 requests per minute per IP at each location on `/v1/*`. OPTIONS and GET health checks are exempt. Wait 60 seconds after a 429. The rate limiter fails open. Details and solutions return an uncached 503 if their measurement data are unavailable.

Public representations have strong SHA-256 ETags. Send `If-None-Match` to revalidate and receive 304 when unchanged. Catalog responses normally cache for one hour, documentation for five minutes and comparisons and date-sensitive object details for one minute. Errors, searches, health checks and undated distance requests use `no-store`. See [security and privacy](SECURITY.md).

## Verify locally

```sh
npm run import-data
npm run check-release
npx tsc --noEmit
npx vitest run --maxWorkers=4
npm run bench -- 200
npx wrangler@4 deploy --dry-run --outdir /tmp/cd-dry
```

The compact catalog and field dictionary are bundled with the Worker. Wrangler mounts `assets/records` through `ASSETS` and runs the Worker first. Only the documented endpoints can read these records. Each detail or solution request reads one compressed file. Route and explore requests read the travel network, an uncompressed binary file of positions, links and landmark distances, once per isolate. Sky requests read one compressed list of star, Messier and label positions, also once per isolate. Release checks compare the rebuilt files byte for byte and enforce both raw and asset size limits.

The [per-route benchmark](docs/benchmarks.md) measures warm main-thread CPU time with Hono's in-process request interface, including reading the response body. It reports first request, p50, p95, p99 and payload bytes per route. It uses a local file binding for details and solutions and excludes network latency and Cloudflare services. The compressed Worker budget is 2.5 MB. See [contributing](CONTRIBUTING.md).

## References

Every value in the API names one of these sources. File hashes, retrieval dates and exact query URLs are in the [source ledger](data/SOURCES.md).

**Exoplanets and their host stars**

- NASA Exoplanet Archive, operated by Caltech/IPAC for NASA. [Data tables](https://exoplanetarchive.ipac.caltech.edu/docs/data.html): [Planetary Systems Composite Parameters](https://exoplanetarchive.ipac.caltech.edu/docs/pscp_about.html), [Planetary Systems](https://exoplanetarchive.ipac.caltech.edu/docs/API_PS_columns.html), Stellar Hosts and Atmospheric Spectroscopy.
- Christiansen, J. L., et al. 2025, *The NASA Exoplanet Archive and Exoplanet Follow-up Observing Program: Data, Tools, and Usage*, Planetary Science Journal. [doi:10.3847/PSJ/ade3c2](https://doi.org/10.3847/PSJ/ade3c2)
- Each archive value also links to its own discovery or measurement paper.

**Solar System**

- NASA/JPL Solar System Dynamics: [planetary physical parameters](https://ssd.jpl.nasa.gov/planets/phys_par.html), [satellite physical parameters](https://ssd.jpl.nasa.gov/sats/phys_par/), [satellite mean elements](https://ssd.jpl.nasa.gov/sats/elem/), [satellite discovery circumstances](https://ssd.jpl.nasa.gov/sats/discovery.html), [astrodynamic parameters](https://ssd.jpl.nasa.gov/astro_par.html), the [Small-Body Database](https://ssd.jpl.nasa.gov/tools/sbdb_lookup.html) and the [Horizons system](https://ssd.jpl.nasa.gov/horizons/).
- Standish, E. M. and Williams, J. G., *Orbital Ephemerides of the Sun, Moon, and Planets*, in Explanatory Supplement to the Astronomical Almanac. Used for [approximate planet positions](https://ssd.jpl.nasa.gov/planets/approx_pos.html).
- Williams, D. R., [NASA GSFC Planetary Fact Sheets](https://nssdc.gsfc.nasa.gov/planetary/factsheet/) and [satellite fact sheets](https://nssdc.gsfc.nasa.gov/planetary/factsheet/joviansatfact.html), NASA Space Science Data Coordinated Archive.
- NASA Science fact pages for the [Sun](https://science.nasa.gov/sun/facts/), planets, dwarf planets and [Titan](https://science.nasa.gov/saturn/moons/titan/facts/).

**Galaxies**

- Pace, A. B. 2025, *The Local Volume Database*, The Open Journal of Astrophysics 8, 142. [doi:10.33232/001c.144859](https://doi.org/10.33232/001c.144859), data [release v1.1.3](https://github.com/apace7/local_volume_database/releases/tag/v1.1.3).
- NASA Science, [Hubble Messier Catalog](https://science.nasa.gov/mission/hubble/science/explore-the-night-sky/hubble-messier-catalog/).
- Constellations computed with Astropy (Astropy Collaboration 2022, ApJ 935, 167, [doi:10.3847/1538-4357/ac7c74](https://doi.org/10.3847/1538-4357/ac7c74)) using the boundaries of Roman 1987, PASP 99, 695 ([doi:10.1086/132034](https://doi.org/10.1086/132034)).

**Asteroids and comets**

- NASA/JPL [Small-Body Database query API](https://ssd-api.jpl.nasa.gov/doc/sbdb_query.html). Physical parameters, orbital elements and classes for asteroids and comets.

**Stars**

- Hoffleit, D. and Warren, W. H. Jr. 1991, *The Bright Star Catalogue*, 5th Revised Edition, via [NASA HEASARC BSC5P](https://heasarc.gsfc.nasa.gov/W3Browse/star-catalog/bsc5p.html).
- ESA 1997, *The Hipparcos and Tycho Catalogues*, ESA SP-1200, via [NASA HEASARC](https://heasarc.gsfc.nasa.gov/W3Browse/all/hipparcos.html).
- van Leeuwen, F. 2007, *Validation of the new Hipparcos reduction*, A&A 474, 653. [doi:10.1051/0004-6361:20078357](https://doi.org/10.1051/0004-6361:20078357)

**Nebulae, star clusters and NGC/IC galaxies**

- Verga, M., [OpenNGC](https://github.com/mattiaverga/OpenNGC) release v20260501, CC BY-SA 4.0. Each field keeps its OpenNGC source code.

**Pulsars**

- Manchester, R. N., Hobbs, G. B., Teoh, A. and Hobbs, M. 2005, *The ATNF Pulsar Catalogue*, AJ 129, 1993. [doi:10.1086/428488](https://doi.org/10.1086/428488), [catalogue version 2.9.0](https://www.atnf.csiro.au/research/pulsar/psrcat/). Each value keeps its own reference.

**Black holes**

- [Gravitational Wave Open Science Center](https://gwosc.org/), Gravitational-Wave Transient Catalog event list, CC BY 4.0.
- Corral-Santana, J. M., et al. 2016, *BlackCAT: A catalogue of stellar-mass black holes in X-ray transients*, A&A 587, A61. [doi:10.1051/0004-6361/201527130](https://doi.org/10.1051/0004-6361/201527130), [catalogue table](https://www.astro.puc.cl/BlackCAT/).
- Wikidata statements for well-known black holes, listed below.

**Names and translations**

- IAU Division C Working Group on Star Names, [IAU Catalog of Star Names](https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt), edition of 2022-04-04.
- [Wikidata](https://www.wikidata.org/), CC0. Labels in other languages, catalog designations and referenced measurements, each with its Wikidata ID.
