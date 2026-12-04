import { describe, it, expect } from 'vitest';
import { buildCity, CITY } from '../src/story/CityBuilder';
import { AIRPORT, airportColliders, airportCovers, airportRects, inAirport } from '../src/story/AirportBuilder';

type Box = { minX: number; maxX: number; minZ: number; maxZ: number };
const HERO_RADIUS = 0.45; // as in StoryDirector

const touches = (cols: Box[], x: number, z: number, r = HERO_RADIUS) =>
  cols.some((c) => {
    const nx = Math.max(c.minX, Math.min(x, c.maxX));
    const nz = Math.max(c.minZ, Math.min(z, c.maxZ));
    return (x - nx) ** 2 + (z - nz) ** 2 < r * r;
  });

/** Flood fill (0.2 m grid, hero sized) over x -60..60, z 195..285: can the hero walk from a to b? */
function canWalk(cols: Box[], a: [number, number], b: [number, number]): boolean {
  const step = 0.2;
  const x0 = -60;
  const z0 = 195;
  const W = Math.round(120 / step);
  const D = Math.round(90 / step);
  const id = (i: number, j: number) => j * (W + 1) + i;
  const cell = (p: [number, number]): [number, number] => [Math.round((p[0] - x0) / step), Math.round((p[1] - z0) / step)];
  const seen = new Uint8Array((W + 1) * (D + 1));
  const [si, sj] = cell(a);
  const [ti, tj] = cell(b);
  const stack: [number, number][] = [[si, sj]];
  seen[id(si, sj)] = 1;
  while (stack.length) {
    const [i, j] = stack.pop()!;
    if (i === ti && j === tj) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const ni = i + di;
      const nj = j + dj;
      if (ni < 0 || nj < 0 || ni > W || nj > D || seen[id(ni, nj)]) continue;
      if (touches(cols, x0 + ni * step, z0 + nj * step)) continue;
      seen[id(ni, nj)] = 1;
      stack.push([ni, nj]);
    }
  }
  return false;
}

describe('City: the Airport (south edge of the map)', () => {
  it('is the glTF model (260 x 180 m) at scale 0.4, inside the map, between the avenue z = 200 and the south wall', () => {
    const [cx, cz] = AIRPORT.center;
    expect(AIRPORT.rect).toEqual([cx - 130 * AIRPORT.scale, cz - 90 * AIRPORT.scale, cx + 130 * AIRPORT.scale, cz + 90 * AIRPORT.scale]);
    expect(AIRPORT.rect[1]).toBeGreaterThanOrEqual(200 + CITY.roadHalf); // it may touch the road edge, not overlap the road
    expect(AIRPORT.rect[3]).toBeLessThan(CITY.bounds);
    expect(Math.abs(AIRPORT.rect[0])).toBeLessThan(CITY.bounds);
    expect(inAirport(0, 262)).toBe(true);
    expect(inAirport(0, 190)).toBe(false);
    expect(airportCovers(5, 205, 35, 235)).toBe(true); // a city block of cell 0,5
    expect(airportCovers(5, 165, 35, 195)).toBe(false); // the row north of it stays a normal block
  });

  it('has solid terminal, tower, hangar, trucks, planes and trees, all inside its area', () => {
    const cols = airportColliders();
    expect(cols.length).toBe(3 + 8 + 25);
    for (const c of cols) {
      expect(c.maxX).toBeGreaterThan(c.minX);
      expect(c.maxZ).toBeGreaterThan(c.minZ);
      expect(c.minX).toBeGreaterThanOrEqual(AIRPORT.rect[0]);
      expect(c.maxX).toBeLessThanOrEqual(AIRPORT.rect[2]);
      expect(c.minZ).toBeGreaterThanOrEqual(AIRPORT.rect[1]);
      expect(c.maxZ).toBeLessThanOrEqual(AIRPORT.rect[3]);
    }
    expect(airportRects().length).toBe(3);
  });

  it('the hero can walk from the avenue to the apron and the runway, around the buildings', () => {
    const cols = airportColliders();
    const avenue: [number, number] = [30, 200];
    for (const [name, p] of [
      ['apron east of the terminal', [22, 232]],
      ['between the planes', [-2, 244]],
      ['runway middle', [0, 262]],
      ['runway west end', [-45, 262]],
      ['behind the hangar', [40, 250]],
      ['by the control tower', [-22, 220]],
    ] as [string, [number, number]][]) {
      expect(canWalk(cols, avenue, p), name).toBe(true);
    }
  });

  it('is part of the city: its colliders are permanent, the ground is 0.1 m high, the blocks under it are gone', () => {
    const city = buildCity();
    for (let n = 0; n < 60; n++) city.focus!(0, 230);
    expect(city.heightAt!(0, 262)).toBe(AIRPORT.y);
    expect(city.heightAt!(0, 240)).toBe(AIRPORT.y); // the avenue that crosses the airport
    const terminal = airportColliders()[0];
    expect(city.colliders.some((c) => c.minX === terminal.minX && c.maxZ === terminal.maxZ)).toBe(true);
    // the only building footprints on the map that touch the airport area are the airport's own three
    const r = AIRPORT.rect;
    const over = city.map!.buildings.filter((b) => b[2] > r[0] && b[0] < r[2] && b[3] > r[1] && b[1] < r[3]);
    expect(over.length).toBe(airportRects().length);
    // the permanent colliders are there even when the player is far away
    for (let n = 0; n < 60; n++) city.focus!(-200, -200);
    expect(city.colliders.some((c) => c.minX === terminal.minX && c.maxZ === terminal.maxZ)).toBe(true);
  });

  it('traffic and pedestrians are not shown inside the airport (the avenues are under its ground)', () => {
    const city = buildCity();
    for (let n = 0; n < 60; n++) city.focus!(0, 240);
    let inside = 0;
    for (let t = 0.5; t < 200; t += 0.5) {
      city.update(t);
      const tr = city.traffic!();
      const mv = city.movers!();
      tr.forEach((c, i) => {
        if (inAirport(c.x, c.z, 4)) {
          inside++;
          expect(mv[i].x, `car ${i} at ${c.x.toFixed(0)},${c.z.toFixed(0)}`).toBeGreaterThan(1e5); // hidden: its obstacle is moved away
        }
      });
    }
    expect(inside).toBeGreaterThan(0); // (cars do drive through that area, so the check above really ran)
  });
});
