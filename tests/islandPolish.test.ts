import { describe, it, expect, vi } from 'vitest';
import * as THREE from 'three';
import { MOUNTAIN_RECT, HILL_PEAK, hillHeight, coastDistance, buildRoadGraph, edgePolyline, buildLots, START } from '../src/world';
import type { Lot } from '../src/world/worldPlan';
import { ZONES } from '../src/world/worldPlan';
import { HILL_WALK_MAX, hillBlocked } from '../src/world/hillAccess';
import { buildIsland } from '../src/story/IslandBuilder';
import { LOT_DEBUG_INSET, LOT_DEBUG_Y, LOT_ZONE_COLOR, createDebugLots, debugLotsRequested, lotQuads } from '../src/story/IslandDebugLots';

/** hillHeight on a grid over the Mountains rectangle. */
function scan(step: number) {
  const r = MOUNTAIN_RECT;
  const pts: { x: number; z: number; h: number }[] = [];
  for (let x = r[0]; x <= r[1]; x += step) for (let z = r[2]; z <= r[3]; z += step) pts.push({ x, z, h: hillHeight(x, z) });
  return pts;
}

describe('the high Mountain slopes are blocked (S11)', () => {
  it('the limit is below the peak, so there is something to block', () => {
    expect(HILL_WALK_MAX).toBeGreaterThan(0);
    expect(HILL_PEAK).toBeGreaterThan(HILL_WALK_MAX);
  });

  it('hillBlocked is exactly "hillHeight above the limit" over the whole Mountains district; both kinds of ground exist', () => {
    const pts = scan(5);
    const high = pts.filter((p) => p.h > HILL_WALK_MAX);
    const low = pts.filter((p) => p.h <= HILL_WALK_MAX);
    expect(high.length).toBeGreaterThan(20);
    expect(low.length).toBeGreaterThan(20);
    for (const p of high) expect(hillBlocked(p.x, p.z)).toBe(true);
    for (const p of low) expect(hillBlocked(p.x, p.z)).toBe(false);
  });

  it('nothing a player needs is blocked: the start, every road and every lot lie on flat ground', () => {
    expect(hillBlocked(START.x, START.z)).toBe(false);
    for (const e of buildRoadGraph().edges) for (const [x, z] of edgePolyline(e, 8)) expect(hillBlocked(x, z), `road ${e.id}`).toBe(false);
    for (const lot of buildLots()) expect(hillBlocked((lot.x0 + lot.x1) / 2, (lot.z0 + lot.z1) / 2), `lot ${lot.id}`).toBe(false);
  });

  it('the island Village blocks the top of the mountain and lets the foothills through', () => {
    const v = buildIsland();
    const pts = scan(2);
    const top = pts.reduce((a, b) => (b.h > a.h ? b : a));
    expect(top.h).toBeGreaterThan(HILL_WALK_MAX);
    expect(v.blockedAt!(top.x, top.z, 0)).toBe(true);
    const foot = pts.find((p) => p.h > 2 && p.h < HILL_WALK_MAX - 1 && coastDistance(p.x, p.z) > 15);
    expect(foot).toBeDefined();
    expect(v.blockedAt!(foot!.x, foot!.z, 0)).toBe(false);
    expect(v.blockedAt!(START.x, START.z, 0)).toBe(false);
    v.dispose();
  });
});

describe('?debug=lots overlay (S11)', () => {
  it('is only asked for by debug=lots', () => {
    expect(debugLotsRequested('?debug=lots')).toBe(true);
    expect(debugLotsRequested('?world=island&debug=lots')).toBe(true);
    expect(debugLotsRequested('')).toBe(false);
    expect(debugLotsRequested('?debug=roads')).toBe(false);
    expect(debugLotsRequested('?world=island')).toBe(false);
  });

  it('every zone has a colour', () => {
    for (const z of ZONES) expect(LOT_ZONE_COLOR[z], z).toBeTypeOf('number');
  });

  it('lotQuads: two triangles per lot, all facing up, inside the lot, a named site lighter than a plain lot', () => {
    const lots: Lot[] = [
      { id: 'a', x0: 0, z0: 0, x1: 20, z1: 10, facing: 0, zone: 'downtown', minH: 1, maxH: 2 },
      { id: 'b', x0: 20, z0: 0, x1: 40, z1: 10, facing: 0, zone: 'downtown', site: 'school', minH: 1, maxH: 2 },
      { id: 'tiny', x0: 0, z0: 20, x1: 0.5, z1: 20.5, facing: 0, zone: 'forest', minH: 1, maxH: 2 }, // smaller than the inset: skipped
    ];
    const q = lotQuads(lots);
    expect(q.positions.length / 3).toBe(8);
    expect(q.indices.length / 3).toBe(4);
    for (let i = 0; i < q.positions.length / 3; i++) {
      expect(q.positions[i * 3 + 1]).toBe(LOT_DEBUG_Y);
      const x = q.positions[i * 3];
      const z = q.positions[i * 3 + 2];
      expect(x).toBeGreaterThanOrEqual(LOT_DEBUG_INSET - 1e-9);
      expect(x).toBeLessThanOrEqual(40 - LOT_DEBUG_INSET + 1e-9);
      expect(z).toBeGreaterThanOrEqual(LOT_DEBUG_INSET - 1e-9);
      expect(z).toBeLessThanOrEqual(10 - LOT_DEBUG_INSET + 1e-9);
    }
    for (let t = 0; t < q.indices.length; t += 3) {
      const p = [0, 1, 2].map((k) => ({ x: q.positions[q.indices[t + k] * 3], z: q.positions[q.indices[t + k] * 3 + 2] }));
      expect((p[1].z - p[0].z) * (p[2].x - p[0].x) - (p[1].x - p[0].x) * (p[2].z - p[0].z)).toBeGreaterThan(0);
    }
    expect(q.colors[4 * 3]).toBeGreaterThan(q.colors[0]); // the red channel of the school lot is lighter than that of the plain lot (same zone)
  });

  it('the overlay of the real island: one mesh, two triangles for each of the lots, and it frees its geometry', () => {
    const lots = buildLots();
    expect(lots.length).toBeGreaterThan(300);
    const o = createDebugLots(lots);
    expect(o.group.children.length).toBe(1);
    const mesh = o.group.children[0] as THREE.Mesh;
    const expected = lots.filter((l) => l.x1 - l.x0 > 2 * LOT_DEBUG_INSET && l.z1 - l.z0 > 2 * LOT_DEBUG_INSET).length;
    expect(mesh.geometry.index!.count / 3).toBe(expected * 2);
    expect((mesh.material as THREE.MeshBasicMaterial).transparent).toBe(true);
    const spy = vi.spyOn(mesh.geometry, 'dispose');
    o.dispose();
    expect(spy).toHaveBeenCalledTimes(1);
  });

  it('the island Village has no overlay in a normal run (no ?debug=lots)', () => {
    const v = buildIsland();
    let found = false;
    v.group.traverse((o) => {
      if (o.name === 'DebugLots') found = true;
    });
    expect(found).toBe(false);
    v.dispose();
  });
});
