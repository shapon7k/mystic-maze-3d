import { describe, it, expect } from 'vitest';
import { buildCity, CITY } from '../src/story/CityBuilder';
import { EPISODES } from '../src/story/episodes';

describe('City (open-world GTA-style map)', () => {
  const ep = EPISODES.find((e) => e.id === 'city')!;

  it('builds only the chunks near the player and frees the far ones', () => {
    const city = buildCity();
    const near = city.colliders.length;
    expect(near).toBeGreaterThan(10);
    city.focus!(200, 200);
    for (let n = 0; n < 40; n++) city.focus!(200, 200); // two chunks per call
    const bx = city.map!.buildings;
    expect(bx.length).toBeGreaterThan(5);
    // nothing of the start area is kept
    expect(bx.some((b) => b[0] < -100)).toBe(false);
    expect(city.bounds).toBe(CITY.bounds);
  });

  it('keeps every road free of colliders', () => {
    const city = buildCity();
    for (const [fx, fz] of [[0, 0], [-160, 160], [140, -100]]) {
      for (let n = 0; n < 40; n++) city.focus!(fx, fz);
      for (const c of city.colliders) {
        if (c.minX < -CITY.bounds || c.maxX > CITY.bounds || c.minZ < -CITY.bounds || c.maxZ > CITY.bounds) continue; // perimeter wall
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

  it('has traffic that moves', () => {
    const city = buildCity();
    const a = JSON.stringify(city.movers!().map((m) => [m.x, m.z]));
    city.update(5);
    expect(city.movers!().length).toBeGreaterThanOrEqual(12);
    expect(JSON.stringify(city.movers!().map((m) => [m.x, m.z]))).not.toBe(a);
  });

  it('drive episode: the car and every marker are on an open road, inside the map', () => {
    const city = buildCity();
    const drive = ep.beats.find((b) => b.type === 'drive');
    expect(drive?.type).toBe('drive');
    if (drive?.type !== 'drive') return;
    expect(drive.ordered).toBe(false);
    for (const [x, z] of [drive.car.at, ...drive.goals.map((g) => g.at)]) {
      expect(Math.abs(x)).toBeLessThan(CITY.bounds);
      expect(Math.abs(z)).toBeLessThan(CITY.bounds);
      for (let n = 0; n < 60; n++) city.focus!(x, z);
      for (const c of city.colliders) expect(x > c.minX - 1.4 && x < c.maxX + 1.4 && z > c.minZ - 1.4 && z < c.maxZ + 1.4).toBe(false);
    }
    expect(drive.car.prop && city.props[drive.car.prop]).toBeTruthy();
  });

  it('Jay, the courier, is the realistic glTF human (Docs/humans.gltf); no other map uses that model', () => {
    expect(ep.actors.find((a) => a.hero)!.kind).toBe('human_3d');
    for (const other of EPISODES.filter((e) => e.id !== 'city')) {
      expect(other.actors.some((a) => a.kind === 'human_3d'), other.id).toBe(false);
    }
  });
});
