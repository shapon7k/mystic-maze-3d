import { describe, it, expect } from 'vitest';
import {
  treesInCell, radioTowerSite, lighthouseSite, beachProps, buoySites, TREE_ROAD_CLEAR, TREE_COAST_CLEAR, TREE_LOT_CLEAR, TREE_LINE, TREE_DENSITY,
  WORLD, zoneAt, isLand, coastDistance, coastField, nearestRoad, waterBedDepth, nearWater, buildLots, hillHeight,
} from '../src/world';
import { buildIsland } from '../src/story/IslandBuilder';
import { createIslandNature, COLLIDER_RADIUS } from '../src/story/IslandNature';

const inLot = (x: number, z: number, m: number) => buildLots().some((l) => x >= l.x0 - m && x <= l.x1 + m && z >= l.z0 - m && z <= l.z1 + m);

/** Every 3rd cell in both directions (a spread of 140 cells), which is plenty to check the rules. */
function sampledCells() {
  const out: [number, number][] = [];
  for (let cz = 0; cz < WORLD.cellsZ; cz += 3) for (let cx = 0; cx < WORLD.cellsX; cx += 3) out.push([cx, cz]);
  return out;
}

describe('trees (S9)', () => {
  it('never stand on a road, a lot, the beach, the water or a high hill, and only in the districts that have trees', () => {
    const field = coastField();
    let total = 0;
    let forest = 0;
    for (const [cx, cz] of sampledCells()) {
      const trees = treesInCell(cx, cz);
      expect(trees.length).toBeLessThanOrEqual(25);
      for (const t of trees) {
        total++;
        const zone = zoneAt(t.x, t.z);
        expect(TREE_DENSITY[zone] ?? 0, `a tree in ${zone}`).toBeGreaterThan(0);
        if (zone === 'forest') forest++;
        expect(field.at(t.x, t.z)).toBeGreaterThanOrEqual(TREE_COAST_CLEAR - 0.01);
        expect(nearestRoad(t.x, t.z).dist).toBeGreaterThanOrEqual(TREE_ROAD_CLEAR - 1e-6);
        expect(inLot(t.x, t.z, TREE_LOT_CLEAR - 0.01)).toBe(false);
        expect(waterBedDepth(t.x, t.z) > 0 || nearWater(t.x, t.z)).toBe(false);
        expect(t.y).toBe(hillHeight(t.x, t.z));
        expect(t.y).toBeLessThanOrEqual(TREE_LINE);
        expect(t.scale).toBeGreaterThan(0.7);
      }
    }
    expect(total).toBeGreaterThan(150);
    expect(forest).toBeGreaterThan(100);
  });

  it('are the same every time (the data is cached and deterministic)', () => {
    const a = treesInCell(10, 10);
    expect(treesInCell(10, 10)).toBe(a);
    expect(treesInCell(-1, 0)).toEqual([]);
    expect(treesInCell(WORLD.cellsX, 0)).toEqual([]);
  });
});

describe('set pieces (S9)', () => {
  it('the radio tower stands in Hilltop, clear of roads, lots and the coast', () => {
    const t = radioTowerSite()!;
    expect(t).not.toBeNull();
    expect(zoneAt(t.x, t.z)).toBe('hills');
    expect(nearestRoad(t.x, t.z).dist).toBeGreaterThanOrEqual(30);
    expect(coastField().at(t.x, t.z)).toBeGreaterThanOrEqual(60);
    expect(inLot(t.x, t.z, 16)).toBe(false);
    expect(hillHeight(t.x, t.z)).toBe(0);
  });

  it('the lighthouse stands on its islet', () => {
    const l = lighthouseSite()!;
    expect(l).not.toBeNull();
    expect(isLand(l.x, l.z)).toBe(true);
    expect(zoneAt(l.x, l.z)).toBe('lighthouse');
  });

  it('the beach props lie on the sand of the beach, 12 m from every road', () => {
    const props = beachProps();
    expect(props.length).toBeGreaterThan(0);
    expect(props.filter((p) => p.kind === 'umbrella').length).toBeGreaterThanOrEqual(3);
    for (const p of props) {
      expect(isLand(p.x, p.z)).toBe(true);
      expect(nearestRoad(p.x, p.z).dist).toBeGreaterThanOrEqual(12);
      expect(inLot(p.x, p.z, 4)).toBe(false);
    }
  });

  it('the buoys float 40 to 80 m off the shore, far apart', () => {
    const b = buoySites();
    expect(b.length).toBeGreaterThan(0);
    expect(b.length).toBeLessThanOrEqual(6);
    for (const s of b) {
      const d = coastDistance(s.x, s.z);
      expect(d).toBeLessThan(-38);
      expect(d).toBeGreaterThan(-82);
    }
    for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) expect(Math.hypot(b[i].x - b[j].x, b[i].z - b[j].z)).toBeGreaterThanOrEqual(139);
  });
});

describe('the nature of the island Village (IslandNature.ts)', () => {
  it('draws a tree cell with one instanced mesh and keeps trunk colliders only near the hero', () => {
    const cols: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
    const n = createIslandNature(cols);
    const permanent = cols.length;
    // a cell with trees
    let found: [number, number] | null = null;
    for (const [cx, cz] of sampledCells()) if (treesInCell(cx, cz).length >= 3) { found = [cx, cz]; break; }
    expect(found).not.toBeNull();
    const [cx, cz] = found!;
    n.buildCell(cx, cz);
    const mesh = n.group.getObjectByName(`trees ${cx},${cz}`);
    expect(mesh).toBeTruthy();
    const t = treesInCell(cx, cz)[0];
    n.focus(t.x + 3, t.z);
    expect(n.trunkColliders()).toBeGreaterThan(0);
    expect(cols.length).toBe(permanent + n.trunkColliders());
    n.focus(t.x + 3 + COLLIDER_RADIUS * 4, t.z); // far away: the trunks are given back
    expect(n.trunkColliders()).toBe(0);
    expect(cols.length).toBe(permanent);
    n.focus(t.x + 3, t.z);
    n.freeCell(cx, cz);
    expect(n.group.getObjectByName(`trees ${cx},${cz}`)).toBeUndefined();
    expect(n.trunkColliders()).toBe(0);
    expect(n.landmarks.map((l) => l.id)).toEqual(expect.arrayContaining(['radio', 'lighthouse']));
    n.dispose();
    expect(cols.length).toBe(0);
  });

  it('the island Village has the set pieces and the map markers, and the colliders follow the hero through a forest and are given back', () => {
    const v = buildIsland();
    expect(v.landmarks!.map((l) => l.id)).toEqual(expect.arrayContaining(['radio', 'lighthouse']));
    for (const name of ['radio tower', 'lighthouse', 'beach props']) expect(v.group.getObjectByName(name), name).toBeTruthy();
    // (the kit buildings of the start area also come and go with the hero, so the count of ALL colliders says nothing: look at the one trunk)
    let spot: { x: number; z: number } | null = null;
    let tree = { x: 0, z: 0 };
    for (const [cx, cz] of sampledCells()) {
      const t = treesInCell(cx, cz);
      if (t.length >= 4) { spot = { x: t[0].x + 1, z: t[0].z + 1 }; tree = t[0]; break; }
    }
    expect(spot).not.toBeNull();
    const trunk = (tx: number, tz: number) => v.colliders.some((c) => tx >= c.minX && tx <= c.maxX && tz >= c.minZ && tz <= c.maxZ && c.maxX - c.minX < 1.5 && c.maxZ - c.minZ < 1.5);
    for (let i = 0; i < 60; i++) v.focus!(spot!.x, spot!.z);
    expect(trunk(tree.x, tree.z)).toBe(true);
    for (let i = 0; i < 60; i++) v.focus!(0, 0);
    expect(trunk(tree.x, tree.z)).toBe(false);
    v.dispose();
  });
});
