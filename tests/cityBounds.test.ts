import { describe, expect, it } from 'vitest';
import { buildCity, CITY } from '../src/story/CityBuilder';

describe('traffic and pedestrians stay inside the map', () => {
  it('no live car or pedestrian is outside the wall, wherever the hero stands (also at the corners and edges)', () => {
    const v = buildCity();
    const B = CITY.bounds;
    const spots: [number, number][] = [[0, 0], [B - 3, B - 3], [-(B - 3), -(B - 3)], [B - 3, -(B - 3)], [-(B - 3), B - 3], [0, B - 3], [-(B - 3), 0]];
    let seenCars = 0;
    let seenPeds = 0;
    for (const [x, z] of spots) {
      for (let t = 1; t < 60; t += 1.5) {
        v.focus?.(x, z);
        v.update(t);
        for (const c of v.traffic?.() ?? []) {
          if (!c.live) continue;
          seenCars++;
          expect(Math.abs(c.x)).toBeLessThanOrEqual(B);
          expect(Math.abs(c.z)).toBeLessThanOrEqual(B);
        }
        for (const p of v.peds?.() ?? []) {
          if (!p.live) continue;
          seenPeds++;
          expect(Math.abs(p.x)).toBeLessThanOrEqual(B);
          expect(Math.abs(p.z)).toBeLessThanOrEqual(B);
        }
        // (the movers used as obstacles by `drive` are parked far away when the car is gone)
        for (const m of v.movers?.() ?? []) expect(m.x === 1e6 || Math.abs(m.x) <= B).toBe(true);
      }
    }
    expect(seenCars).toBeGreaterThan(0);
    expect(seenPeds).toBeGreaterThan(0);
  });
});
