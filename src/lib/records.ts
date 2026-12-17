import { byId, children, labels, planetCount, populations, satellites, summary } from './catalog.ts';
import { environment, fromEarth, galaxyPosition, metrics, missing } from './measure.ts';
import { paginate } from './pagination.ts';
import type { Body, Options } from './types.ts';

export const exomoonNote =
  'No confirmed exomoons are included in this snapshot. An empty list does not rule out moons.';
export function systemCard(b: Body, o: Options) {
  return {
    ...summary(b, o.locale),
    star_count: children(b).length,
    planet_count: planetCount.get(b.id),
    distance_from_earth: fromEarth(b, o),
  };
}
function galaxyInfo(b: Body) {
  const counts = populations.get(b.id)!;
  const g = b.galaxy!;
  return {
    type_source: g.typeSource,
    morphology: g.morphology ? { value: g.morphology, source: g.morphologySource } : missing(),
    ...(b.id === 'milky-way'
      ? {}
      : {
          constellation: g.constellation ? { value: g.constellation, source: g.constellationSource } : missing(),
        }),
    position: galaxyPosition(b) ?? missing('No sky position in the included catalogs.'),
    orbits: b.parent
      ? {
          value: b.parent,
          source: g.hostSource,
          basis: 'Catalog host association. Gravitational binding is not established for every satellite.',
        }
      : missing('No parent galaxy assigned in this catalog.'),
    counts,
    system_count: counts.systems,
    systems_url: '/v1/systems?galaxy=' + b.id,
    satellite_count: satellites.get(b.id)!.length,
    satellites_url: '/v1/galaxies?parent=' + b.id,
  };
}
export function galaxyCard(b: Body, o: Options) {
  const m = metrics(b, o);
  return { ...summary(b, o.locale), ...galaxyInfo(b), ...m, sources: metricSources(b, m) };
}
export function metricSources(b: Body, m: ReturnType<typeof metrics>) {
  const sources = new Set([...b.sources, 'constants']);
  if (b.galaxy?.diameter) sources.add('mw');
  if (b.galaxy?.mass) sources.add('milkyway');
  const d = m.distance_from_earth;
  if ('km' in d && 'source' in d.km) sources.add(d.km.source);
  if (b.radius || b.mass || b.day || b.year) sources.add('physical');
  if (b.radius || b.mass) sources.add('sheets');
  return [...sources];
}
export function record(b: Body, o: Options, params?: URLSearchParams) {
  const primary = b.sources[0];
  const physical = metrics(b, o);
  const all = satellites.get(b.id) ?? children(b);
  const page = b.kind === 'galaxy' || b.kind === 'planet' ? paginate(all, params) : undefined;
  const childIds = (page?.items ?? all).map((c) => c.id);
  const [year, by, method, paper] = b.discovery ?? [];
  const source =
    b.discoverySource ?? (b.sources.includes('discovery') ? 'discovery' : b.parent === 'sun' ? 'sheets' : primary);
  const reason = b.ancient ? 'Known since antiquity.' : undefined;
  const sources = metricSources(b, physical);
  const name = b.name;
  const parent = b.parent ? byId.get(b.parent)!.name : null;
  const subject =
    b.kind === 'star' && !['star', 'catalog host', 'red dwarf'].includes(b.type)
      ? 'star of spectral type ' + b.type
      : b.type;
  let description = name + ' is ' + (/^[aeiou]/i.test(subject) ? 'an ' : 'a ') + subject + '.';
  if (parent) {
    const target = ['Sun', 'Milky Way', 'Solar System', 'Andromeda Galaxy'].includes(parent) ? 'the ' + parent : parent;
    if (b.circumbinary) description += ' It orbits a binary. The archive lists ' + target + ' as its host.';
    else if (b.kind === 'moon' || b.kind === 'planet') description += ' It orbits ' + target + '.';
    else if (b.kind === 'galaxy') description += ' The catalog associates it with ' + target + '.';
    else description += ' It belongs to ' + target + '.';
  }
  if (b.kind === 'planet' && all.length)
    description += ' The catalog lists ' + all.length + (all.length === 1 ? ' moon.' : ' moons.');
  if (b.kind === 'star' && childIds.length)
    description +=
      ' The catalog links ' + childIds.length + (childIds.length === 1 ? ' planet' : ' planets') + ' to this host.';
  if (b.massKind === 'M-R relationship') description += ' Its mass is estimated from its radius.';
  if (b.massKind === 'Msini') description += ' The reported mass is a minimum based on orbital inclination.';
  return {
    ...summary(b, o.locale),
    prompt_url: '/v1/' + (b.kind === 'galaxy' ? 'galaxies' : b.kind + 's') + '/' + b.id + '/prompt',
    english_name: name,
    aliases: b.aliases ?? [],
    description,
    official_name: b.official,
    ...(b.qid ? { wikidata: b.qid, names: labels(b) } : {}),
    children: childIds,
    ...physical,
    ...environment(b, o.imperial),
    ...(page ? { next_cursor: page.next_cursor } : {}),
    discovery:
      b.id === 'milky-way' || b.kind === 'system'
        ? undefined
        : {
            year: year ? { value: year, unit: 'calendar year', source } : missing(reason),
            method: method ?? missing(reason),
            discoverer: by ?? missing(paper ? 'The source credits a paper.' : reason),
            paper,
            source,
          },
    ...(b.kind === 'galaxy' ? { ...galaxyInfo(b), satellites: childIds } : {}),
    ...(b.kind === 'moon' && b.axis
      ? {
          orbit: {
            ephemeris: b.ephemeris,
            code: b.code,
            semimajor_axis: {
              value: o.imperial ? b.axis[0] / 1.609344 : b.axis[0],
              unit: o.imperial ? 'mi' : 'km',
              source: primary,
            },
          },
        }
      : {}),
    ...(b.kind === 'planet'
      ? {
          moons: childIds,
          moon_count: all.length,
          moon_note: b.type === 'exoplanet' ? exomoonNote : undefined,
          circumbinary: b.circumbinary,
        }
      : {}),
    sources,
  };
}
export function tree(b: Body, o: Options, depth: string) {
  const card = (r: Body) => summary(r, o.locale);
  const stars = children(b).map((star) => ({
    ...card(star),
    ...(depth === 'stars'
      ? {}
      : {
          planets: children(star).map((p) => {
            if (depth !== 'moons') return card(p);
            const page = paginate(children(p));
            return {
              ...card(p),
              moons: page.items.map(card),
              moon_count: page.total,
              moon_note: p.type === 'exoplanet' ? exomoonNote : undefined,
              next_cursor: page.next_cursor,
              next_url: page.next_cursor
                ? '/v1/planets/' +
                  p.id +
                  '?cursor=' +
                  page.next_cursor +
                  '&locale=' +
                  o.locale +
                  '&units=' +
                  (o.imperial ? 'imperial' : 'metric')
                : null,
            };
          }),
        }),
  }));
  return { ...record(b, o), star_count: stars.length, planet_count: planetCount.get(b.id), depth, stars };
}
