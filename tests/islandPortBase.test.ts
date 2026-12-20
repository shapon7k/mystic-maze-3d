import { describe, it, expect } from 'vitest';
import { buildIsland } from '../src/story/IslandBuilder';
import { createIslandPortBase } from '../src/story/IslandPortBase';
import { islandBuildingRects } from '../src/story/islandBuildingPlan';
import { portYards, baseLayout, craneFootprint, CONTAINER_H, GATE_WIDTH, PORT_BUILDING_CLEAR, PORT_SHORE_CLEAR, type Box } from '../src/story/islandPortBasePlan';
import { coastField } from '../src/world';

const overlap = (a: { x0: number; x1: number; z0: number; z1: number }, b: { x0: number; x1: number; z0: number; z1: number }, m = 0) =>
  a.x0 - m < b.x1 && a.x1 + m > b.x0 && a.z0 - m < b.z1 && a.z1 + m > b.z0;

describe('the port yards (S9)', () => {
  const yards = portYards();

  it('have container stacks inside their yard, clear of the warehouses and the shore, never overlapping each other', () => {
    expect(yards.length).toBeGreaterThan(0);
    const rects = islandBuildingRects().map((r) => ({ x0: r[0], z0: r[1], x1: r[2], z1: r[3] }));
    const field = coastField();
    let total = 0;
    for (const y of yards) {
      for (const c of y.containers) {
        total++;
        expect(c.x0).toBeGreaterThanOrEqual(y.lot.x0);
        expect(c.x1).toBeLessThanOrEqual(y.lot.x1);
        expect(c.z0).toBeGreaterThanOrEqual(y.lot.z0);
        expect(c.z1).toBeLessThanOrEqual(y.lot.z1);
        expect(rects.some((r) => overlap(c, r, PORT_BUILDING_CLEAR - 0.01))).toBe(false);
        expect(field.at((c.x0 + c.x1) / 2, (c.z0 + c.z1) / 2)).toBeGreaterThanOrEqual(PORT_SHORE_CLEAR);
        const stacks = c.h / CONTAINER_H;
        expect(Number.isInteger(Math.round(stacks * 1000) / 1000 === Math.round(stacks) ? Math.round(stacks) : 0.5)).toBe(true);
        expect(stacks).toBeGreaterThanOrEqual(1);
        expect(stacks).toBeLessThanOrEqual(3);
      }
      for (let i = 0; i < y.containers.length; i++) for (let j = i + 1; j < y.containers.length; j++) expect(overlap(y.containers[i], y.containers[j])).toBe(false);
    }
    expect(total).toBeGreaterThan(20);
  });

  it('merge the containers into a few colliders (at most 60 for the whole port)', () => {
    const runs = yards.reduce((n, y) => n + y.runs.length, 0);
    expect(runs).toBeGreaterThan(0);
    expect(runs).toBeLessThanOrEqual(60);
    for (const y of yards) for (const r of y.runs) expect(y.containers.some((c) => overlap(c, r))).toBe(true);
  });

  it('give a yard that is near the sea one static crane that stands clear of the warehouses', () => {
    const rects = islandBuildingRects().map((r) => ({ x0: r[0], z0: r[1], x1: r[2], z1: r[3] }));
    const cranes = yards.filter((y) => y.crane);
    expect(cranes.length).toBeGreaterThan(0);
    for (const y of cranes) {
      const c = y.crane!;
      expect(Math.abs(c.nx) + Math.abs(c.nz)).toBe(1);
      expect(c.x).toBeGreaterThanOrEqual(y.lot.x0 - 3);
      expect(c.x).toBeLessThanOrEqual(y.lot.x1 + 3);
      expect(c.z).toBeGreaterThanOrEqual(y.lot.z0 - 3);
      expect(c.z).toBeLessThanOrEqual(y.lot.z1 + 3);
      const f = craneFootprint(c);
      expect(f[2]).toBeGreaterThan(f[0]);
      const legs = { x0: c.x - 6, x1: c.x + 6, z0: c.z - 6, z1: c.z + 6 };
      expect(rects.some((r) => overlap(legs, r))).toBe(false);
    }
  });
});

describe('the military base (S9)', () => {
  it('has a fence inside its lot, a 10 m gate in it, and its buildings inside the fence', () => {
    const b = baseLayout()!;
    expect(b).not.toBeNull();
    const f = b.fence;
    expect(f.x0).toBeGreaterThan(b.lot.x0);
    expect(f.x1).toBeLessThan(b.lot.x1);
    expect(f.z0).toBeGreaterThan(b.lot.z0);
    expect(f.z1).toBeLessThan(b.lot.z1);
    expect(b.gate.b - b.gate.a).toBeCloseTo(GATE_WIDTH, 6);
    // the gap is open: no fence piece covers the middle of the gate
    const mid = (b.gate.a + b.gate.b) / 2;
    const p = b.gate.side === 'n' ? { x: mid, z: f.z0 + 0.3 } : b.gate.side === 's' ? { x: mid, z: f.z1 - 0.3 } : b.gate.side === 'w' ? { x: f.x0 + 0.3, z: mid } : { x: f.x1 - 0.3, z: mid };
    expect(b.walls.some((w: Box) => p.x >= w.x0 && p.x <= w.x1 && p.z >= w.z0 && p.z <= w.z1)).toBe(false);
    expect(b.walls.length).toBe(5); // three whole sides and the gate side in two pieces
    expect(b.buildings.length).toBeGreaterThan(0);
    for (const o of b.buildings) {
      expect(o.x0).toBeGreaterThan(f.x0);
      expect(o.x1).toBeLessThan(f.x1);
      expect(o.z0).toBeGreaterThan(f.z0);
      expect(o.z1).toBeLessThan(f.z1);
    }
  });
});

describe('the port and the base in the island Village', () => {
  it('draw as three meshes, add their colliders and get map markers; dispose gives the colliders back', () => {
    const cols: { minX: number; maxX: number; minZ: number; maxZ: number }[] = [];
    const pb = createIslandPortBase(cols);
    expect(pb.colliderCount()).toBe(cols.length);
    expect(pb.colliderCount()).toBeGreaterThan(0);
    expect(pb.group.getObjectByName('port containers')).toBeTruthy();
    expect(pb.group.getObjectByName('military base')).toBeTruthy();
    expect(pb.landmarks.map((l) => l.id).sort()).toEqual(['base', 'port']);
    pb.dispose();
    expect(cols.length).toBe(0);

    const v = buildIsland();
    expect(v.landmarks!.map((l) => l.id)).toEqual(expect.arrayContaining(['port', 'base']));
    expect(v.group.getObjectByName('military base')).toBeTruthy();
    v.dispose();
  });
});
