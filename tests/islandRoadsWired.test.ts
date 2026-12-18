import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { buildIsland, ROAD_SOURCE } from '../src/story/IslandBuilder';
import { buildRoadCell } from '../src/story/IslandRoads';
import { cellOrigin } from '../src/story/islandGround';
import { buildRoadGraph } from '../src/world/roadGraph';
import { WORLD } from '../src/world';

describe('roads on the island (S4 wired to S2 + S3)', () => {
  it('the island cell numbers and the graph cell numbers differ by exactly the world origin', () => {
    expect(Math.abs(WORLD.minX % WORLD.cell)).toBe(0);
    expect(Math.abs(WORLD.minZ % WORLD.cell)).toBe(0);
  });

  it('a road mesh of a cell lies inside that cell (plus half a piece and the road width), so the numbering is not shifted', () => {
    let checked = 0;
    for (let cz = 0; cz < WORLD.cellsZ && checked < 12; cz++) {
      for (let cx = 0; cx < WORLD.cellsX && checked < 12; cx++) {
        const m = buildRoadCell(cx, cz, ROAD_SOURCE);
        if (!m) continue;
        const [ox, oz] = cellOrigin(cx, cz);
        const p = m.geometry.getAttribute('position');
        for (let i = 0; i < p.count; i++) {
          expect(p.getX(i)).toBeGreaterThanOrEqual(ox - 16);
          expect(p.getX(i)).toBeLessThanOrEqual(ox + WORLD.cell + 16);
          expect(p.getZ(i)).toBeGreaterThanOrEqual(oz - 16);
          expect(p.getZ(i)).toBeLessThanOrEqual(oz + WORLD.cell + 16);
        }
        m.geometry.dispose();
        checked++;
      }
    }
    expect(checked).toBe(12);
  });

  it('the island has a road mesh near the start, road edges for the minimap and lamp sites near a road', () => {
    const v = buildIsland();
    const roads = v.group.getObjectByName('Roads')!;
    expect(roads.children.length).toBeGreaterThan(0);
    expect(v.map!.roadEdges!.length).toBe(buildRoadGraph().edges.length);
    // walk the focus to the nearest road and ask for lamps there
    const big = buildRoadGraph().edges.find((e) => e.cls === 'avenue' || e.cls === 'highway')!;
    const mid = big.points[Math.floor(big.points.length / 2)];
    const r = { x: mid[0], z: mid[1] };
    v.focus!(r.x, r.z);
    for (let i = 0; i < 30; i++) v.focus!(r.x, r.z);
    const lamps = v.lamps!(r.x, r.z, 120);
    expect(lamps.length).toBeGreaterThan(0);
    v.dispose();
  });

  it('far road meshes are freed when the hero leaves', () => {
    const v = buildIsland();
    const roads = v.group.getObjectByName('Roads')!;
    v.focus!(-500, 200);
    for (let i = 0; i < 80; i++) v.focus!(-500, 200);
    for (const m of roads.children as THREE.Mesh[]) {
      const [cx, cz] = m.name.replace('roads_', '').split('_').map(Number);
      const [ox, oz] = cellOrigin(cx, cz);
      expect(Math.abs(ox + 20 - -500)).toBeLessThan(40 * 5);
      expect(Math.abs(oz + 20 - 200)).toBeLessThan(40 * 5);
    }
    v.dispose();
  });
});
