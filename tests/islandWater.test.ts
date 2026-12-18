import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import {
  LAKE,
  RAIL_GAP,
  RAIL_HEIGHT,
  RIVER_AXIS,
  RIVER_DEPTH,
  RIVER_HALF_WIDTH,
  WATER_MARGIN,
  blockedByWater,
  bridgeCoords,
  bridgePoint,
  bridgeSpans,
  buildRoadGraph,
  deckHeightAt,
  deckProfile,
  heightAt,
  lakeDistance,
  nearWater,
  neighbours,
  riverDistance,
  waterAt,
  waterBedDepth,
  waterBodies,
  WORLD,
} from '../src/world';
import { buildIsland } from '../src/story/IslandBuilder';
import { bridgeColliders, bridgeMeshData } from '../src/story/IslandBridges';
import { buildGroundCell, cellOf } from '../src/story/islandGround';

describe('river and lake data', () => {
  it('the river is 20 m wide with a 2.5 m bed, the lake has a 3 m bed, dry land has none', () => {
    expect(riverDistance(360, 0)).toBe(0);
    expect(waterBedDepth(360, 0)).toBe(RIVER_DEPTH);
    expect(waterBedDepth(360 + RIVER_HALF_WIDTH, 0)).toBeCloseTo(0.5, 5);
    expect(waterBedDepth(360 + RIVER_HALF_WIDTH + 6, 0)).toBe(0);
    expect(waterBedDepth(LAKE.x, LAKE.z)).toBe(3);
    expect(waterBedDepth(0, 0)).toBe(0);
    expect(waterAt(360, 100)).toBe('river');
    expect(waterAt(LAKE.x + 10, LAKE.z)).toBe('lake');
    expect(waterAt(0, 0)).toBeNull();
    expect(lakeDistance(LAKE.x, LAKE.z)).toBe(0);
  });

  it('the ground height (terrain.heightAt) is hollowed out under the water', () => {
    expect(heightAt(360, 0)).toBeLessThanOrEqual(-RIVER_DEPTH + 1e-9);
    expect(heightAt(LAKE.x, LAKE.z)).toBeLessThanOrEqual(-3 + 1e-9);
    expect(heightAt(0, 0)).toBe(0);
  });

  it('waterBodies gives the river and the lake as polygons for the map', () => {
    const w = waterBodies();
    expect(w.map((b) => b.kind)).toEqual(['river', 'lake']);
    expect(w[0].polygon.length).toBe(RIVER_AXIS.length * 2);
    expect(w[1].polygon.length).toBe(24);
  });

  it('no road (except a bridge) touches the water', () => {
    for (const e of buildRoadGraph().edges) {
      if (e.bridge) continue;
      for (const [x, z] of e.points) expect(nearWater(x, z)).toBe(false);
    }
  });
});

describe('bridges', () => {
  const spans = bridgeSpans();

  it('there are 5 bridges, all along the x axis, 80 m long with a 5 m deck and 24 m ramps', () => {
    expect(spans.length).toBe(5);
    for (const sp of spans) {
      expect(sp.dz).toBeCloseTo(0, 9);
      expect(sp.length).toBeCloseTo(80, 6);
      expect(sp.height).toBe(5);
      expect(sp.rampLength).toBe(24);
    }
  });

  it('the deck is exactly at the ground at both ends and level in the middle', () => {
    for (const sp of spans) {
      expect(deckProfile(sp, 0)).toBe(0);
      expect(deckProfile(sp, sp.length)).toBe(0);
      expect(deckProfile(sp, sp.length / 2)).toBe(5);
      expect(deckProfile(sp, 24)).toBe(5);
    }
  });

  it('walking along a bridge: the height is continuous, no step steeper than 0.3 m per metre, and the water is no obstacle', () => {
    const v = buildIsland();
    for (const sp of spans) {
      let prev = 0;
      for (let s = 0; s <= sp.length; s += 0.25) {
        const [x, z] = bridgePoint(sp, s, 0);
        const h = v.heightAt!(x, z);
        expect(h).toBeCloseTo(deckProfile(sp, s), 9);
        expect(Math.abs(h - prev)).toBeLessThanOrEqual(0.3 * 0.25 + 1e-9);
        prev = h;
        expect(v.blockedAt!(x, z, 0)).toBe(false);
      }
    }
    v.dispose();
  });

  it('beside the deck the river is blocked: the hero cannot step off into the water', () => {
    const v = buildIsland();
    for (const sp of spans) {
      const [x, z] = bridgePoint(sp, sp.length / 2, sp.halfWidth + RAIL_GAP + 1);
      expect(deckHeightAt(x, z)).toBeNull();
      expect(blockedByWater(x, z)).toBe(true);
      expect(v.blockedAt!(x, z, 0)).toBe(true);
    }
    v.dispose();
  });

  it('every bridge has two rail walls that do not touch the road', () => {
    for (const sp of spans) {
      const cols = bridgeColliders(sp);
      expect(cols.length).toBe(2);
      for (const c of cols) {
        expect(c.maxX - c.minX).toBeCloseTo(80, 6);
        expect(c.maxZ - c.minZ).toBeCloseTo(0.3, 6);
        expect(Math.abs(c.minZ - sp.a[1])).toBeGreaterThanOrEqual(sp.halfWidth + RAIL_GAP - 1e-9);
      }
    }
    const v = buildIsland();
    expect(v.colliders.length).toBeGreaterThanOrEqual(10); // the 10 rails first, S8 adds the buildings after them
    v.dispose();
  });

  it('the mesh of a bridge is a valid triangle list: the rails reach 6 m, the ends are at the ground, nothing is above the rails', () => {
    for (const sp of spans) {
      const d = bridgeMeshData(sp);
      expect(d.indices.length % 3).toBe(0);
      expect(d.positions.length).toBe(d.colors.length);
      const n = d.positions.length / 3;
      expect(Math.max(...d.indices)).toBeLessThan(n);
      let maxY = -Infinity;
      for (let i = 0; i < n; i++) maxY = Math.max(maxY, d.positions[i * 3 + 1]);
      expect(maxY).toBeCloseTo(sp.height + RAIL_HEIGHT, 6);
      for (let i = 0; i < n; i++) {
        const { s, lateral } = bridgeCoords(sp, d.positions[i * 3], d.positions[i * 3 + 2]);
        expect(s).toBeGreaterThanOrEqual(-1e-6);
        expect(s).toBeLessThanOrEqual(sp.length + 1e-6);
        expect(Math.abs(lateral)).toBeLessThanOrEqual(sp.halfWidth + 1 + 1e-6);
      }
    }
  });
});

describe('crossing the river', () => {
  it('west and east of the river are joined by roads, and only through the bridges', () => {
    const g = buildRoadGraph();
    const west = g.nodes.filter((n) => n.x < 330).map((n) => n.id);
    const east = new Set(g.nodes.filter((n) => n.x > 400).map((n) => n.id));
    const reach = (useBridges: boolean) => {
      const seen = new Set<number>([west[0]]);
      const stack = [west[0]];
      while (stack.length) {
        const n = stack.pop()!;
        for (const o of neighbours(n)) {
          if (o.edge.bridge && !useBridges) continue;
          if (!seen.has(o.node)) {
            seen.add(o.node);
            stack.push(o.node);
          }
        }
      }
      return [...seen].some((id) => east.has(id));
    };
    expect(reach(true)).toBe(true);
    expect(reach(false)).toBe(false);
  });

  it('the hero walking east stops at the river bank, but crosses on a bridge road', () => {
    const v = buildIsland();
    const walk = (x: number, z: number, to: number) => {
      for (; x < to; x += 0.5) if (v.blockedAt!(x + 0.5, z, 0)) return x;
      return to;
    };
    const stop = walk(300, 20, 450); // z = 20 is not a bridge road
    expect(stop).toBeLessThan(360 - RIVER_HALF_WIDTH - WATER_MARGIN + 0.5);
    expect(stop).toBeGreaterThan(320);
    expect(walk(300, -80, 450)).toBe(450); // the avenue bridge at z = -80
    v.dispose();
  });
});

describe('ground cells with water', () => {
  it('the cell with the river has vertices well below the ground, the lake too', () => {
    const mat = new THREE.MeshLambertMaterial();
    for (const [x, z, depth] of [[360, 20, 2.4], [LAKE.x, LAKE.z, 2.9]] as const) {
      const [cx, cz] = cellOf(x, z);
      const mesh = buildGroundCell(cx, cz, mat)!;
      const p = mesh.geometry.getAttribute('position');
      let minY = Infinity;
      for (let i = 0; i < p.count; i++) minY = Math.min(minY, p.getY(i));
      expect(minY).toBeLessThan(-depth);
    }
  });

  it('the island map knows the water', () => {
    const v = buildIsland();
    expect(v.map!.water!.rivers.length).toBe(1);
    expect(v.map!.water!.lakes.length).toBe(1);
    v.dispose();
    expect(WORLD.cell).toBe(40);
  });
});
