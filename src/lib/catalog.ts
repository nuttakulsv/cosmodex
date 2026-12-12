import raw from '../data/catalog.json' with { type: 'json' };
import type { Body, Catalog, Kind } from './types.ts';

export const catalog = raw as unknown as Catalog;
export const byId = new Map<string, Body>();
const links = new Map<string, Body[]>();
export const children = (b: Body) => links.get(b.id) ?? [];
export const labels = (b: Body) => (b.qid ? catalog.labels[b.qid] : undefined);
export function summary(b: Body, locale: string) {
  const translated = locale === 'en' ? undefined : labels(b)?.[locale];
  return {
    id: b.id,
    name: translated ?? b.name,
    name_locale: translated ? locale : 'en',
    kind: b.kind,
    type: b.type,
    parent: b.parent,
    sources: b.sources,
  };
}
for (const b of catalog.rows) {
  byId.set(b.id, b);
  if (b.parent) {
    if (!links.has(b.parent)) links.set(b.parent, []);
    links.get(b.parent)!.push(b);
  }
}
export const galaxies = catalog.rows.filter((b) => b.kind === 'galaxy');
export const systems = catalog.rows.filter((b) => b.kind === 'system');
export const planetCount = new Map(
  systems.map((s) => [s.id, children(s).reduce((n, star) => n + children(star).length, 0)]),
);
const galaxyAliases = new Map<string, Body>();
export const satellites = new Map<string, Body[]>();
export const populations = new Map<string, { systems: number; stars: number; planets: number; moons: number }>();
for (const g of galaxies) {
  for (const name of [g.name, ...(g.aliases ?? [])]) {
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '');
    if (slug) galaxyAliases.set(slug, g);
    if (/^(ngc|ic|m)-[0-9]+$/.test(slug)) galaxyAliases.set(slug.replace('-', ''), g);
  }
  satellites.set(
    g.id,
    children(g).filter((c) => c.kind === 'galaxy'),
  );
  const counts = { systems: 0, stars: 0, planets: 0, moons: 0 };
  for (const system of children(g)) {
    if (system.kind !== 'system') continue;
    counts.systems++;
    for (const star of children(system)) {
      counts.stars++;
      counts.planets += children(star).length;
      for (const planet of children(star)) counts.moons += children(planet).length;
    }
  }
  populations.set(g.id, counts);
}
export function find(id: string, kind?: Kind) {
  const direct = byId.get(id);
  if (direct && (!kind || direct.kind === kind)) return direct;
  if (kind === 'star') return byId.get(id + '-star');
  if (!kind || kind === 'system') {
    if (id === 'proxima-centauri') return byId.get('alpha-centauri');
    if (id === 'atlas') return byId.get('atlas-system');
  }
  if (!kind || kind === 'galaxy') return galaxyAliases.get(id.toLowerCase());
}
export const sorted = {
  distance: [...systems].sort((a, b) => (a.distance?.[0] ?? Infinity) - (b.distance?.[0] ?? Infinity)),
  name: [...systems].sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)),
  planets: [...systems].sort((a, b) => planetCount.get(b.id)! - planetCount.get(a.id)!),
};
