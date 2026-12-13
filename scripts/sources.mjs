import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

const providers = {
  sky: {
    license: 'Computed facts from CC0 coordinates. Astropy is BSD-3-Clause software, used offline only.',
    terms: 'https://github.com/astropy/astropy/blob/v8.0.3/LICENSE.rst',
    citation:
      'Local Volume Database v1.1.3 (Pace 2025), Astropy Collaboration (2022, ApJ 935, 167) and Roman (1987, PASP 99, 695).',
  },
  lvdb: {
    license: 'CC0 1.0',
    terms: 'https://github.com/apace7/local_volume_database/blob/v1.1.3/LICENSE',
    citation:
      'This work has made use of the Local Volume Database (https://github.com/apace7/local_volume_database), Pace (2025), The Open Journal of Astrophysics 8, 142, doi:10.33232/001c.144859, release v1.1.3. Cite the individual references supplied with the values.',
  },
  archive: {
    license: 'Open NASA science data, factual fields only. No separate CC licence asserted.',
    terms: 'https://exoplanetarchive.ipac.caltech.edu/docs/acknowledge.html',
    citation:
      'NASA Exoplanet Archive, Christiansen et al. (2025). This research has made use of the NASA Exoplanet Archive, which is operated by the California Institute of Technology, under contract with the National Aeronautics and Space Administration under the Exoplanet Exploration Program. Cite the individual references with their values.',
  },
  nasa: {
    license: 'US public domain for NASA government works. Factual extracts only.',
    terms: 'https://www.nasa.gov/nasa-brand-center/images-and-media/',
    citation: 'NASA Science / Goddard Space Flight Center. See the named fact sheet or mission page.',
  },
  jpl: {
    license: 'Public scientific facts only. No licence to JPL page content, artwork or articles is implied.',
    terms: 'https://ssd-api.jpl.nasa.gov/doc/',
    citation:
      'NASA/JPL-Caltech, Solar System Dynamics. Cite the listed ephemeris or table and its original references.',
  },
  iau: {
    license: 'CC BY (version unspecified in file), names and identifiers extracted',
    terms: 'https://www.pas.rochester.edu/~emamajek/WGSN/IAU-CSN.txt',
    citation: 'IAU Division C Working Group on Star Names, IAU Catalog of Star Names (IAU-CSN).',
  },
  ongc: {
    license: 'CC BY-SA 4.0. CosmoDex records derived from OpenNGC are shared under the same licence.',
    terms: 'https://github.com/mattiaverga/OpenNGC/blob/v20260501/LICENSES/CC-BY-SA-4.0.txt',
    citation: 'Mattia Verga, OpenNGC, release v20260501 (https://github.com/mattiaverga/OpenNGC). Field sources are coded in its Sources column.',
  },
  heasarc: {
    license: 'NASA HEASARC public archive tables. Factual fields only. Cite the original catalogues.',
    terms: 'https://heasarc.gsfc.nasa.gov/W3Browse/star-catalog/bsc5p.html',
    citation:
      'Hoffleit, D. and Warren, W. H. Jr. (1991), The Bright Star Catalogue, 5th Revised Edition. ESA (1997), The Hipparcos and Tycho Catalogues, ESA SP-1200. van Leeuwen, F. (2007), A&A 474, 653. Retrieved through NASA HEASARC.',
  },
  atnf: {
    license: 'Published scientific facts. Cite the catalogue and the per-value references.',
    terms: 'https://www.atnf.csiro.au/research/pulsar/psrcat/',
    citation:
      'Manchester, R. N., Hobbs, G. B., Teoh, A. and Hobbs, M. (2005), The ATNF Pulsar Catalogue, AJ 129, 1993. Catalogue version 2.9.0. Each value carries its reference code.',
  },
  gwosc: {
    license: 'CC BY 4.0',
    terms: 'https://gwosc.org/acknowledgement/',
    citation:
      'This research has made use of data or software obtained from the Gravitational Wave Open Science Center (gwosc.org), a service of the LIGO Scientific Collaboration, the Virgo Collaboration, and KAGRA. Cite the GWTC release named with each event.',
  },
  blackcat: {
    license: 'Published scientific facts from the catalogue table.',
    terms: 'https://www.astro.puc.cl/BlackCAT/',
    citation: 'Corral-Santana, J. M. et al. (2016), BlackCAT: A catalogue of stellar-mass black holes in X-ray transients, A&A 587, A61.',
  },
  wd: {
    license: 'CC0 1.0',
    terms: 'https://www.wikidata.org/wiki/Wikidata:Licensing',
    citation: 'Wikidata contributors, structured data. Entity IDs accompany labels.',
  },
};
export const digest = (bytes) => createHash('sha256').update(bytes).digest('hex');
const files = JSON.parse(readFileSync('data/sources.json', 'utf8'));
export const raw = {};
export const sources = Object.entries(files).map(([id, { agency, file, ...info }]) => {
  const bytes = readFileSync('data/raw/' + file);
  if (!file.endsWith('.gz')) raw[id] = file.endsWith('.json') ? JSON.parse(bytes) : bytes.toString();
  return { id, file, ...info, sha256: digest(bytes), ...providers[agency] };
});
export const markdown =
  '# Source ledger\n\nHashes cover the files in `data/raw/`, including factual extracts. See [import notes](README.md) for transformations.\n' +
  sources
    .map(
      ({ id, title, file, retrieved, sha256, license, citation, terms, urls }) =>
        '\n## ' +
        id +
        ' — ' +
        title +
        '\n\n' +
        file +
        ' · ' +
        retrieved +
        ' · SHA-256 `' +
        sha256 +
        '`\n\n' +
        license +
        ' [Terms and credit](' +
        terms +
        ')\n\n' +
        citation +
        '\n\n' +
        urls.map((url) => '- <' + url + '>').join('\n') +
        '\n',
    )
    .join('');
