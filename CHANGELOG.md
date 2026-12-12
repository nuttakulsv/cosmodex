# Changelog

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
