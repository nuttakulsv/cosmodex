# Changelog

## 1.11.0 · 2026-12-18

- CosmoDex is a remote MCP server at `/mcp`, with no key. Nine tools cover search, records, look codes, comparisons, routes between stars, nearby systems, the sky from a place, planet distances and image prompts, each backed by one GET route. It serves 2026-07-28 clients without a handshake and older clients through `initialize`.
- Look responses have `texture_url`, a baked 1024×512 color texture for the 41 hand-written planets, dwarf planets, moons and exoplanets.
- `examples/three-planet.html` and `examples/godot-planet` draw any planet or moon from its look in three.js and Godot 4.
- The explorer remembers the chosen language, and a first visit from a Thai browser opens in Thai.
- Earth's open ocean takes the sea color, where the dark Blue Marble water used to let painted land show through. The time controls use shorter English labels so they fit on a phone.

## 1.10.0 · 2026-12-18

- `GET /v1/{galaxies|stars|planets|moons}/{id}/look` returns the look code that draws a body, split into its form and settings, with `map_url` for the 20 Solar System bodies that have a real surface map. Games and renderers can draw any galaxy, star, planet or moon the same way the explorer does.
- The explorer opens in English, and its loading page and startup errors are in English. The language button still switches every label, card and tour to Thai.
- English cards and the logbook say "1 known moon" and "1 system explored", and orbits are "around the Sun".

## 1.9.0 · 2026-12-17

- Twenty Solar System bodies in the explorer wear real public-domain maps from NASA and USGS: Earth, the Moon, Mercury, Mars, Jupiter, Io, Europa, Ganymede, Callisto, Titan, Enceladus, Mimas, Tethys, Dione, Rhea, Iapetus, Triton, Pluto, Charon and Ceres. Each map loads when its body opens, and the painted look shows until it arrives and fills ground no spacecraft saw.
- Look codes take `map=name,left,color` for a photographic map, its longitude at the left edge and how much of its color to keep. `data/maps/sources.json` records each map's source, credit and SHA-256.

## 1.8.0 · 2026-12-17

- Galaxy records have a `position`: J2000 right ascension and declination, galactic longitude and latitude, and `position_ly` from the Sun. Coordinates come from the Local Volume Database, then OpenNGC. The Milky Way's points to its center, and only the Cartwheel Galaxy has none.
- The explorer's Local Group view places 823 galaxies at their real positions and sizes, with the Milky Way's Sun marker on the real Sun.
- Four guided tours in Thai and English: the Solar System, remarkable moons, worlds around other stars, and from home to other galaxies.
- A logbook in the browser keeps the bodies seen up close and the systems reached by ship. The credits name the galaxy catalogs.

## 1.7.0 · 2026-12-17

- The 3D explorer opens close-up views. **Look closer** shows a system with its planets in orbit, the Solar System's at their real positions for the date, and time can run at a day or a month per second. Any star, planet or moon can be turned in the hand beside its measurements, and nine famous galaxies open from the destinations.
- Every galaxy, star, planet and moon has a one-line look code. Notable bodies have hand-written codes in `src/data/looks.json`; the rest are derived from their measurements. The format is in `docs/look-codes.md`, and the explorer can edit a code live.
- Search in the explorer finds galaxies, planets and moons, and a link such as `/explore/#saturn` opens a body, system or galaxy.

## 1.6.0 · 2026-12-16

- Lists of asteroids, comets, deep-sky objects, pulsars and black holes take `type`, an exact type or a family such as `galaxy` or `near-earth-asteroid`. `GET /v1/{collection}/types` lists the types with counts and slugs.
- `GET /v1/compare` accepts these objects by ID or as `collection/name`, with diameter, mass from GM, rotation or spin period, orbital period, distance and apparent magnitude where the source lists them.
- Image prompts take `style`: `photo` (the default), `painting`, `textbook`, `sketch` or `pixel`. Responses name the style.

## 1.5.0 · 2026-12-16

- Added the 3D explorer at `/explore/`, built with Godot Engine 4.7. It shows the 12,911 systems of the travel network around the Sun, colored by temperature and sized by how bright they look from the camera. Tap a system for a card in Thai or English, or fly there jump by jump along the A* links of `GET /v1/route`. It works with touch and keyboard, scales to phone screens and lowers its 3D resolution on slow devices.
- The engine and data pack are stored gzipped and served with `Content-Encoding: gzip`. The page allows only its own scripts and WebAssembly.
- `godot/data/universe.bin` packs positions, colors, luminosity, planet counts, links and English and Thai names, and the release check verifies it against the snapshot.

## 1.4.0 · 2026-12-13

- Added `GET /v1/sky`, the sky from any latitude, longitude and UTC time from 1800 through 2050: the Sun and daylight state, the Moon with phase, illumination and parallax, the seven planets, stars from the Bright Star Catalogue, the 110 Messier objects, constellation labels and short highlights.
- Added `GET /v1/sky/catalog`, compact J2000 positions of 9,096 stars, 110 Messier objects and 88 constellation labels for drawing charts.
- Added the sky playground at `/play`: a live sky map with twilight colors, the Moon's phase, the Milky Way and the ecliptic, a time track that runs the night, and a turning 3D view of A* routes between stars.
- Route and explore stops now include `position_ly`, the system's position in light-years with the Sun at the origin.

## 1.3.0 · 2026-12-13

- Added `GET /v1/route`, the shortest chain of jumps between two star systems found with A*, and `GET /v1/explore`, systems in order of travel found with Dijkstra. A star, planet or moon stands for its system.
- Added J2000 coordinates for 13,777 systems from PSCompPars, the IAU Catalog of Star Names and the Bright Star Catalogue.
- Built a travel network of 12,911 systems with a catalog position and distance. Each links to its 12 nearest neighbors and to a minimum spanning tree. Routes report `min_jump_ly`, the smallest jump limit that allows a route, without searching.
- A* uses landmark distances as well as the straight line, so it settles fewer systems and still returns the shortest route along the links.
- Added a route planner and examples to the interactive documentation and a route illustration to the README.

## 1.2.0 · 2026-12-13

- Added five collections with list and record routes: 160,459 asteroids and 4,095 comets from the JPL Small-Body Database, 13,189 nebulae, star clusters and galaxies from OpenNGC, 4,498 pulsars from the ATNF Pulsar Catalogue and 373 black holes from GWOSC, BlackCAT and Wikidata.
- Added 8,611 naked-eye stars from the Yale Bright Star Catalogue with Hipparcos distances. Named stars gain Bayer and Flamsteed designations, BSC spectral types and catalog fields under `/details`.
- Added `GET /v1/{collection}/{id}/prompt`, an English image prompt with its facts and basis for every object, and a copy button in the interactive documentation. Records link to it with `prompt_url`.
- Search now covers every collection. Record routes accept a name or alias that belongs to one object in the collection.
- Listed every data source in the README references.

## 1.1.0 · 2026-12-12

- Added full measurements for planets, moons and stars under `/details`, a field dictionary at `/v1/fields` and paginated `/solutions` for planets and stars.
- Mapped all 704 composite columns and retained the archive's uncertainties, limits, references and original cells. Added 40,428 planetary sets, 48,170 stellar rows and 1,898 published spectra. Linked 469 additional stellar components.
- Expanded Solar System measurements with NASA fact sheets and ring tables, JPL satellite and dwarf planet parameters and referenced Wikidata statements.
- Solar System fields use one clean key and canonical unit each (for example `sheets_mass` in `kg`). Repeated figures for a field on the same body are listed under `alternatives`.
- Kept bulk records in private Worker assets. Added byte comparisons for every shard, source coverage checks, interactive examples and route benchmarks.

## 1.0.0 · 2026-12-12

- Added galaxy, system, star, planet and moon records with a versioned source ledger.
- Added multilingual name search, comparisons and approximate planetary distances.
- Added interactive documentation, OpenAPI examples, caching and rate limiting.
- Expanded galaxy coverage to 824 nearby and notable galaxies including all 40 Messier galaxies. Added classifications, measurement references, discovery records and satellite links.
- Added catalog counts and paginated navigation for galaxies, satellite galaxies and moons. System trees include continuation links for large moon lists.
- Made fields specific to object kind and added scaled one-way light travel times. Galaxy sizes and masses use light-years and solar masses.
- Standardized the Alpha Centauri system ID as `alpha-centauri` and retained `proxima-centauri` as a system alias.
- Added illustrated examples for the object tree and Earth–Mars distance, with tests against the API.
