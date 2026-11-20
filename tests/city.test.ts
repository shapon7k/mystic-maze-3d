import { describe, it, expect } from 'vitest';
import { buildCity, CITY } from '../src/story/CityBuilder';
import { EPISODES } from '../src/story/episodes';

describe('City (GTA-style map)', () => {
  const city = buildCity();
  const ep = EPISODES.find((e) => e.id === 'city')!;

  it('is one bounded map with a minimap layout', () => {
    expect(city.bounds).toBe(CITY.bounds);
    expect(city.map!.roads.length).toBe(6);
    expect(city.map!.buildings.length).toBeGreaterThan(10);
  });

  it('keeps every road free of colliders', () => {
    for (const c of city.colliders) {
      if (c.minX < -CITY.bounds || c.maxX > CITY.bounds || c.minZ < -CITY.bounds || c.maxZ > CITY.bounds) continue; // perimeter wall
      for (const r of CITY.roads) {
        const onV = c.maxX > r - CITY.roadHalf && c.minX < r + CITY.roadHalf;
        const onH = c.maxZ > r - CITY.roadHalf && c.minZ < r + CITY.roadHalf;
        expect(onV || onH).toBe(false);
      }
    }
  });

  it('has traffic that moves', () => {
    const a = city.movers!().map((m) => [m.x, m.z]);
    city.update(5);
    const b = city.movers!().map((m) => [m.x, m.z]);
    expect(a.length).toBeGreaterThanOrEqual(8);
    expect(JSON.stringify(a)).not.toBe(JSON.stringify(b));
  });

  it('drive episode: markers and the car start are on open road', () => {
    const drive = ep.beats.find((b) => b.type === 'drive');
    expect(drive).toBeTruthy();
    if (drive?.type !== 'drive') return;
    const spots = [drive.car.at, ...drive.goals.map((g) => g.at)];
    for (const [x, z] of spots) {
      expect(Math.abs(x)).toBeLessThanOrEqual(CITY.bounds);
      for (const c of city.colliders) expect(x > c.minX - 1.4 && x < c.maxX + 1.4 && z > c.minZ - 1.4 && z < c.maxZ + 1.4).toBe(false);
    }
    expect(drive.car.prop && city.props[drive.car.prop]).toBeTruthy();
  });
});
