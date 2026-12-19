import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { MOUNTAIN_RECT, HILL_PEAK, hillHeight, heightAt, coastDistance, edgePolyline, buildRoadGraph, buildLots, seeded, START } from '../src/world';
import { buildGroundCell, groundHeight, cellOf } from '../src/story/islandGround';
import { buildIsland } from '../src/story/IslandBuilder';

/** The highest point of the hills found on a 10 m grid over the Mountains rectangle. */
function highest() {
  const r = MOUNTAIN_RECT;
  let best = { x: 0, z: 0, h: -1 };
  for (let x = r[0]; x <= r[1]; x += 10) {
    for (let z = r[2]; z <= r[3]; z += 10) {
      const h = hillHeight(x, z);
      if (h > best.h) best = { x, z, h };
    }
  }
  return best;
}

describe('hills and mountains (S9)', () => {
  it('the ground is exactly flat outside the Mountains rectangle', () => {
    const r = MOUNTAIN_RECT;
    const rnd = seeded(3);
    for (let i = 0; i < 1500; i++) {
      const x = -800 + rnd() * 1600;
      const z = -560 + rnd() * 1120;
      if (x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3]) continue;
      expect(hillHeight(x, z)).toBe(0);
    }
  });

  it('every road is exactly level (the mountain pass too) and so is every corner of every lot', () => {
    for (const e of buildRoadGraph().edges) {
      for (const [x, z] of edgePolyline(e, 4)) expect(hillHeight(x, z), `road ${e.id} at ${x.toFixed(0)}, ${z.toFixed(0)}`).toBe(0);
    }
    for (const lot of buildLots()) {
      for (const [x, z] of [[lot.x0, lot.z0], [lot.x1, lot.z0], [lot.x0, lot.z1], [lot.x1, lot.z1], [(lot.x0 + lot.x1) / 2, (lot.z0 + lot.z1) / 2]]) {
        expect(hillHeight(x, z), `lot ${lot.id}`).toBe(0);
      }
    }
  });

  it('rises in the Mountains district, never above HILL_PEAK', () => {
    const top = highest();
    expect(top.h).toBeGreaterThan(8);
    expect(top.h).toBeLessThanOrEqual(HILL_PEAK + 1e-9);
    expect(top.h).toBeGreaterThan(0);
  });

  it('is continuous: no step above 1.6 m per metre along 40 lines through the district', () => {
    const r = MOUNTAIN_RECT;
    const rnd = seeded(8);
    for (let k = 0; k < 40; k++) {
      let x = r[0] + rnd() * (r[1] - r[0]);
      let z = r[2] + rnd() * (r[3] - r[2]);
      const a = rnd() * Math.PI * 2;
      let prev = hillHeight(x, z);
      for (let s = 0; s < 120; s++) {
        x += Math.cos(a);
        z += Math.sin(a);
        const h = hillHeight(x, z);
        expect(Math.abs(h - prev)).toBeLessThanOrEqual(1.6);
        prev = h;
      }
    }
  });

  it('terrain.heightAt and the ground mesh agree (coast + water + hills in one place)', () => {
    const r = MOUNTAIN_RECT;
    const rnd = seeded(12);
    for (let i = 0; i < 150; i++) {
      const x = r[0] + rnd() * (r[1] - r[0]);
      const z = r[2] + rnd() * (r[3] - r[2]);
      expect(groundHeight(x, z, coastDistance(x, z))).toBeCloseTo(heightAt(x, z), 6);
    }
  });

  it('a ground cell on the hill rises, and the Village stands the hero on it', () => {
    const top = highest();
    const [cx, cz] = cellOf(top.x, top.z);
    const mesh = buildGroundCell(cx, cz, new THREE.MeshLambertMaterial())!;
    const pos = mesh.geometry.getAttribute('position');
    let maxY = -Infinity;
    for (let i = 0; i < pos.count; i++) maxY = Math.max(maxY, pos.getY(i));
    expect(maxY).toBeGreaterThan(top.h * 0.5);
    const v = buildIsland();
    expect(v.heightAt!(top.x, top.z)).toBeCloseTo(hillHeight(top.x, top.z), 5);
    expect(v.heightAt!(START.x, START.z)).toBe(0);
    v.dispose();
  });
});
