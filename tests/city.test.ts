import { describe, it, expect } from 'vitest';
import { buildCity, CITY } from '../src/story/CityBuilder';
import { AIRPORT } from '../src/story/AirportBuilder';
import { PLACES, placeCentre } from '../src/story/cityPlaces';
import { EPISODES } from '../src/story/episodes';

/** The airport covers the roads of its area (AirportBuilder.ts): its colliders are allowed there. */
const inAirportArea = (c: { minX: number; maxX: number; minZ: number; maxZ: number }) => c.minX >= AIRPORT.rect[0] - 1 && c.maxX <= AIRPORT.rect[2] + 1 && c.minZ >= AIRPORT.rect[1] - 1 && c.maxZ <= AIRPORT.rect[3] + 1;

describe('City (open-world GTA-style map)', () => {
  const ep = EPISODES.find((e) => e.id === 'city-free')!;

  it('builds only the chunks near the player and frees the far ones', () => {
    const city = buildCity();
    const near = city.colliders.length;
    expect(near).toBeGreaterThan(10);
    city.focus!(200, 200);
    for (let n = 0; n < 40; n++) city.focus!(200, 200); // two chunks per call
    const bx = city.map!.buildings;
    expect(bx.length).toBeGreaterThanOrEqual(4); // the tower and the airport's three
    // nothing of the start area is kept
    // (except the four places that do something: they are built once and always stay, cityPlaces.ts)
    const placeBlock = (b: number[]) => PLACES.some((pl) => { const [cx, cz] = placeCentre(pl); return Math.abs((b[0] + b[2]) / 2 - cx) < 20 && Math.abs((b[1] + b[3]) / 2 - cz) < 20; });
    expect(bx.some((b) => b[0] < -100 && !placeBlock(b))).toBe(false);
    expect(city.bounds).toBe(CITY.bounds);
  });

  it('has no random buildings: the School, one tower, one shop and one house, and the Low Poly City Kit buildings on the other blocks', () => {
    const city = buildCity();
    for (let n = 0; n < 60; n++) city.focus!(0, 0);
    const b = city.map!.buildings.filter((q) => q[1] < 200); // (the airport lies south of z = 200)
    expect(b.length).toBeGreaterThan(4);
    // the same city every time
    const again = buildCity();
    for (let n = 0; n < 60; n++) again.focus!(0, 0);
    expect(again.map!.buildings.filter((q) => q[1] < 200)).toEqual(b);
  });

  it('keeps every road free of colliders', () => {
    const city = buildCity();
    for (const [fx, fz] of [[0, 0], [-160, 160], [140, -100]]) {
      for (let n = 0; n < 40; n++) city.focus!(fx, fz);
      for (const c of city.colliders) {
        if (c.minX < -CITY.bounds || c.maxX > CITY.bounds || c.minZ < -CITY.bounds || c.maxZ > CITY.bounds) continue; // perimeter wall
        if (inAirportArea(c)) continue; // the airport lies over the roads of its area
        for (let k = -CITY.grid; k <= CITY.grid; k++) {
          const r = CITY.spacing * k;
          expect(c.maxX > r - CITY.roadHalf && c.minX < r + CITY.roadHalf).toBe(false);
          expect(c.maxZ > r - CITY.roadHalf && c.minZ < r + CITY.roadHalf).toBe(false);
        }
      }
    }
  });

  it('sidewalks are raised and the road is flat, so lamp posts stand on the sidewalk, not the road', () => {
    const city = buildCity();
    expect(city.heightAt!(-17, 6.2)).toBeGreaterThan(0.1); // sidewalk next to the garage road
    expect(city.heightAt!(-17, 0)).toBe(0); // the road
    expect(city.heightAt!(0, 0)).toBe(0); // an intersection
  });

  it('street lamp posts are solid: a car cannot drive through one', () => {
    const city = buildCity();
    // the School block (cell 0,0) has a lamp at (20, 6.8); its post is a small collider (under 1 m wide)
    const lamps = city.colliders.filter((c) => 20 > c.minX && 20 < c.maxX && 6.8 > c.minZ && 6.8 < c.maxZ && c.maxX - c.minX < 1 && c.maxZ - c.minZ < 1);
    expect(lamps.length).toBeGreaterThan(0);
  });

  it('has traffic that moves', () => {
    const city = buildCity();
    const a = JSON.stringify(city.movers!().map((m) => [m.x, m.z]));
    city.update(5);
    expect(city.movers!().length).toBeGreaterThanOrEqual(12);
    expect(JSON.stringify(city.movers!().map((m) => [m.x, m.z]))).not.toBe(a);
  });

  it('traffic brakes for the hero standing in its lane and stops before him', () => {
    const city = buildCity();
    city.update(0);
    // car 1 drives along +x on the avenue nearest to the hero; the hero stands 8 m in front of it, in its lane
    const c = city.traffic!()[1];
    const hx = c.x + -Math.sin(c.h) * 8;
    const hz = c.z + -Math.cos(c.h) * 8;
    city.focus!(hx, hz);
    let min = Infinity;
    for (let t = 0.05; t < 15; t += 0.05) {
      city.update(t);
      const q = city.traffic!()[1];
      min = Math.min(min, Math.hypot(q.x - hx, q.z - hz));
    }
    expect(min).toBeGreaterThan(4); // it never reaches him (a car at 7-12 m/s would have driven through him in 15 s)
    const end = city.traffic!()[1];
    expect(Math.hypot(end.x - hx, end.z - hz)).toBeLessThan(10); // and it stood close in front of him
  });

  it('traffic cars keep apart: no car ever sits inside another one (queues keep a gap, crossing cars wait)', () => {
    const city = buildCity();
    city.focus!(0, 0);
    let min = Infinity;
    for (let t = 0.1; t < 240; t += 0.1) {
      city.update(t);
      if (t < 5) continue; // the very first frames may start with two cars close together; they are pulled apart at once
      const cars = city.traffic!().filter((c) => c.live);
      for (let a = 0; a < cars.length; a++) for (let b = a + 1; b < cars.length; b++) min = Math.min(min, Math.hypot(cars[a].x - cars[b].x, cars[a].z - cars[b].z));
    }
    expect(min).toBeGreaterThan(2); // a car is 4.2 m long and 1.9 m wide: centres under 2 m apart would be one inside the other
  });

  it('free roam: the start and the car are on an open road, inside the map', () => {
    const city = buildCity();
    const roam = ep.beats.find((b) => b.type === 'roam');
    expect(roam?.type).toBe('roam');
    if (roam?.type !== 'roam') return;
    const hero = ep.actors.find((a) => a.hero)!;
    for (const [x, z] of [roam.car.at, hero.pos]) {
      expect(Math.abs(x)).toBeLessThan(CITY.bounds);
      expect(Math.abs(z)).toBeLessThan(CITY.bounds);
      for (let n = 0; n < 60; n++) city.focus!(x, z);
      for (const c of city.colliders) expect(x > c.minX - 1.4 && x < c.maxX + 1.4 && z > c.minZ - 1.4 && z < c.maxZ + 1.4).toBe(false);
    }
    expect(roam.car.prop && city.props[roam.car.prop]).toBeTruthy();
    expect(ep.standalone).toBe(true);
  });

  it('Jay is the realistic glTF human (Docs/humans.gltf)', () => {
    expect(ep.actors.find((a) => a.hero)!.kind).toBe('human_3d');
  });

  it('every person in the City is a clone of the main character: no blocky characters', () => {
    for (const a of ep.actors) expect(['human_3d', 'human_3d_f', 'human_3d_f2'], a.id).toContain(a.kind);
  });
});
