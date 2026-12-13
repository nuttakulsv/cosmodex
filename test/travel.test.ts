import { describe, expect, it } from 'vitest';
import { byId } from '../src/lib/catalog.ts';
import { explore, gap, load, minJump, place, route } from '../src/lib/travel.ts';
import { sinCos } from '../scripts/travel.mjs';
import { app, env, get } from './helpers.ts';

const status = async (path: string) => (await app.request('/v1/' + path, {}, env)).status;
describe('travel network', () => {
  it('plans a route from a planet to another star system with A*', async () => {
    const r = await get('route?from=earth&to=trappist-1');
    expect(r).toMatchObject({ algorithm: 'A*', max_jump_ly: null, straight_line_ly: 40.54 });
    expect(r.from.id).toBe('solar-system');
    expect(r.path[0]).toMatchObject({ id: 'solar-system', jump_ly: 0, travel_ly: 0, jumps: 0 });
    expect(r.path.at(-1)).toMatchObject({ id: 'trappist-1', travel_ly: r.travel_ly, jumps: r.jumps });
    expect(r.path).toHaveLength(r.jumps + 1);
    expect(r.travel_ly).toBeGreaterThanOrEqual(r.straight_line_ly);
    expect(r.path.reduce((t: number, s: { jump_ly: number }) => t + s.jump_ly, 0)).toBeCloseTo(r.travel_ly, 1);
    expect(r.visited).toBeLessThan(20);
  });
  it('reports the smallest workable jump and honors it', async () => {
    const short = await get('route?from=sun&to=trappist-1&max_jump_ly=10');
    expect(short).toMatchObject({ path: null, travel_ly: null, jumps: null, visited: 0, min_jump_ly: 13.57 });
    const r = await get('route?from=sun&to=trappist-1&max_jump_ly=' + short.min_jump_ly);
    expect(r.path).not.toBeNull();
    expect(Math.max(...r.path.map((s: { jump_ly: number }) => s.jump_ly))).toBeLessThanOrEqual(r.min_jump_ly);
    // A tighter limit cannot shorten the route.
    expect(r.travel_ly).toBeGreaterThanOrEqual((await get('route?from=sun&to=trappist-1')).travel_ly);
  });
  it('lists nearby systems in travel order with Dijkstra', async () => {
    const e = await get('explore?from=earth&limit=5');
    expect(e.algorithm).toBe('Dijkstra');
    expect(e.systems.map((s: { id: string }) => s.id)).toEqual(['alpha-centauri', 'barnards-star', 'gj-411', 'sirius', 'eps-eri']);
    expect(e.systems[0]).toMatchObject({ via: 'solar-system', jumps: 1, distance_from_sun_ly: 4.24, planets: 2 });
    const travel = e.systems.map((s: { travel_ly: number }) => s.travel_ly);
    expect(travel).toEqual([...travel].sort((a, b) => a - b));
    const planets = await get('explore?from=trappist-1&has_planets=true&limit=10&max_jump_ly=20');
    expect(planets.systems).toHaveLength(10);
    for (const s of planets.systems) expect(s.planets).toBeGreaterThan(0);
    for (const s of planets.systems) expect(s.jump_ly).toBeLessThanOrEqual(20);
    expect((await get('explore?from=sun&limit=3&locale=th')).systems[0].name_locale).toBe('th');
  });
  it('rejects requests it cannot answer', async () => {
    expect(await status('route?from=sun')).toBe(400);
    expect(await status('route?from=milky-way&to=sun')).toBe(400);
    expect(await status('route?from=sun&to=nowhere')).toBe(404);
    expect(await status('route?from=wolf-359&to=sun')).toBe(404);
    for (const jump of ['0', '-1', '1e3', 'x', '100001']) expect(await status('route?from=sun&to=sirius&max_jump_ly=' + jump)).toBe(400);
    expect(await status('explore?from=sun&limit=101')).toBe(400);
    expect(await status('explore?from=sun&has_planets=yes')).toBe(400);
    expect(await status('explore?from=sun&to=sirius')).toBe(400);
  });
  it('builds positions with portable trigonometry', () => {
    for (let degrees = -720; degrees <= 720; degrees += 7.3) {
      const [sin, cos] = sinCos(degrees);
      expect(Math.abs(sin - Math.sin((degrees * Math.PI) / 180))).toBeLessThan(1e-14);
      expect(Math.abs(cos - Math.cos((degrees * Math.PI) / 180))).toBeLessThan(1e-14);
    }
  });
  it('matches Dijkstra on every route it plans', async () => {
    const net = await load(env.ASSETS);
    expect(net.nodes.length).toBe(12911);
    const sun = place(net, byId.get('solar-system')!, 'from');
    const all = new Map(explore(net, sun, Infinity, Infinity, () => true).found.map((s) => [s.node, s.travel]));
    expect(all.size).toBe(net.nodes.length - 1);
    for (let goal = 1; goal < net.nodes.length; goal += 97) {
      const r = route(net, sun, goal, Infinity);
      expect(r.path!.at(-1)!.travel).toBeCloseTo(all.get(goal)!, 9);
      expect(r.path!.at(-1)!.travel).toBeGreaterThanOrEqual(gap(net, sun, goal) - 1e-9);
    }
    // With a jump limit a route exists exactly when the limit reaches the tree's longest jump.
    for (let k = 0; k < 40; k++) {
      const a = (k * 7919) % net.nodes.length,
        b = (k * 104729 + 17) % net.nodes.length,
        jump = [15, 30, 60, 200][k % 4];
      const reach = explore(net, a, jump, Infinity, () => true).found.find((s) => s.node === b);
      const r = route(net, a, b, jump);
      expect(r.path === null).toBe(minJump(net, a, b) > jump);
      expect(r.path === null).toBe(reach === undefined && a !== b);
      if (reach) expect(r.path!.at(-1)!.travel).toBeCloseTo(reach.travel, 9);
    }
  });
});
