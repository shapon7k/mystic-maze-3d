import { islandAirportPlan } from '../src/story/islandAirportPlan';
import { describe, it, expect } from 'vitest';
import { buildIsland } from '../src/story/IslandBuilder';
import { PLACES } from '../src/story/cityPlaces';
import { islandBuildingRects } from '../src/story/islandBuildingPlan';
import { specialRects } from '../src/story/islandSpecialParts';

const inside = (c: { minX: number; maxX: number; minZ: number; maxZ: number }, x: number, z: number) => x >= c.minX && x <= c.maxX && z >= c.minZ && z <= c.maxZ;

describe('buildings on the island (S8 wired into S2 + S4 + S6)', () => {
  it('the minimap lists every kit building, the School, House, Tower and Shop, and the four places', () => {
    const v = buildIsland();
    expect(v.map!.buildings.length).toBe(islandBuildingRects().length + specialRects().length + PLACES.length + islandAirportPlan().rects.length); // + the Airport's terminal, tower and hangar (S9)
    expect(v.map!.buildings.length).toBeGreaterThan(150);
    v.dispose();
  });

  it('colliders exist next to the start and the hero cannot stand inside a hospital', () => {
    const v = buildIsland(); // builds the cells around the start (Downtown)
    expect(v.colliders.length).toBeGreaterThan(10);
    const hospital = PLACES.find((p) => p.id === 'hospital')!;
    const x = 40 * hospital.cell[0] + 20;
    const z = 40 * hospital.cell[1] + 18;
    v.focus!(x, z);
    expect(v.colliders.some((c) => inside(c, x, z))).toBe(true);
    v.dispose();
  });

  it('streaming: colliders of cells the hero left are taken out again, and the array keeps its identity', () => {
    const v = buildIsland();
    const arr = v.colliders;
    v.focus!(0, 0);
    const near = arr.length;
    for (let i = 0; i < 40; i++) v.focus!(500, -100); // the Industrial Area, far away: 2 new cells per call
    expect(v.colliders).toBe(arr);
    expect(arr.some((c) => inside(c, 0, 0))).toBe(false);
    expect(arr.length).toBeGreaterThan(0);
    expect(near).toBeGreaterThan(0);
    v.dispose();
  });
});
