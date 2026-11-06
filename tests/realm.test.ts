/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { describe, it, expect } from 'vitest';
import { generateWorld, CHUNK, Surface } from '../src/story/worldgen';
import { REALM as R, REALM_SPEC } from '../src/story/realmLayout';
import { episodeRealm } from '../src/story/episodeRealm';
import { buildRealm } from '../src/story/RealmBuilder';

const w = generateWorld(REALM_SPEC);

describe('world generator', () => {
  it('is deterministic and chunk-sized', () => {
    const w2 = generateWorld(REALM_SPEC);
    expect(Array.from(w2.heights)).toEqual(Array.from(w.heights));
    expect(w.size).toBe(R.chunks * CHUNK);
    expect(w.chunkOf(-47, -47)).toEqual([0, 0]);
    expect(w.chunkOf(47, 47)).toEqual([R.chunks - 1, R.chunks - 1]);
  });

  it('a different seed gives a different world', () => {
    const w2 = generateWorld({ ...REALM_SPEC, seed: 7 });
    expect(Array.from(w2.heights)).not.toEqual(Array.from(w.heights));
  });

  it('neighbouring columns differ by at most 1 block (everything is walkable) except at the border wall', () => {
    const n = w.size;
    for (let j = 1; j < n - 2; j++) {
      for (let i = 1; i < n - 2; i++) {
        expect(Math.abs(w.heights[j * n + i] - w.heights[j * n + i + 1])).toBeLessThanOrEqual(1);
        expect(Math.abs(w.heights[j * n + i] - w.heights[(j + 1) * n + i])).toBeLessThanOrEqual(1);
      }
    }
  });

  it('the border wall closes the world and cannot be crossed', () => {
    for (let k = 0; k < w.size; k++) {
      expect(w.surface[k]).toBe(Surface.Border);
      expect(w.surface[(w.size - 1) * w.size + k]).toBe(Surface.Border);
      expect(w.surface[k * w.size]).toBe(Surface.Border);
    }
    expect(w.blockedAt(-47.5, 0, 6)).toBe(true);
    expect(w.blockedAt(47.5, 10, 6)).toBe(true);
  });

  it('has a lake, hills, trees', () => {
    expect(w.isWater(R.lake.x, R.lake.z)).toBe(true);
    expect(w.trees.length).toBeGreaterThan(40);
    const hs = Array.from(w.heights).filter((_, i) => w.surface[i] !== Surface.Border);
    expect(Math.max(...hs) - Math.min(...hs)).toBeGreaterThan(6);
  });

  it('landmark sites are flat dry land', () => {
    for (const g of [R.spawn, R.goals.lookout.at, R.goals.camp.at, R.goals.tower.at]) {
      const h = w.heightAt(g[0], g[1]);
      expect(w.isWater(g[0], g[1])).toBe(false);
      for (const [dx, dz] of [[2, 0], [-2, 0], [0, 2], [0, -2]]) expect(w.heightAt(g[0] + dx, g[1] + dz)).toBe(h);
    }
  });

  it('every goal, mob and the hero are reachable on foot from the spawn', () => {
    const n = w.size;
    const idx = (x: number, z: number) => Math.floor(z + w.half) * n + Math.floor(x + w.half);
    const seen = new Uint8Array(n * n);
    const start = idx(R.spawn[0], R.spawn[1]);
    const q = [start];
    seen[start] = 1;
    while (q.length) {
      const k = q.pop()!;
      const i = k % n;
      const j = Math.floor(k / n);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const ni = i + di;
        const nj = j + dj;
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const nk = nj * n + ni;
        if (seen[nk] || w.surface[nk] === Surface.Border || w.heights[nk] < REALM_SPEC.waterLevel || Math.abs(w.heights[nk] - w.heights[k]) > 1) continue;
        seen[nk] = 1;
        q.push(nk);
      }
    }
    const pts = [R.hero, R.kiko, ...Object.values(R.goals).map((g) => g.at), ...Object.values(R.mobs).map((m) => m.at)];
    for (const p of pts) expect(seen[idx(p[0], p[1])], `${p}`).toBe(1);
  });
});

describe('Emerald Realm map and episode', () => {
  it('builds, blocks steps over 1 block and the lake, and keeps collider-free goals', () => {
    const v = buildRealm(w);
    expect(v.blockedAt).toBeDefined();
    expect(v.blockedAt!(R.lake.x, R.lake.z, 5)).toBe(true);
    const g = w.heightAt(R.spawn[0], R.spawn[1]);
    expect(v.blockedAt!(R.spawn[0] + 1, R.spawn[1] + 1, g)).toBe(false);
    for (const goal of Object.values(R.goals)) {
      for (const c of v.colliders) {
        expect(goal.at[0] > c.minX && goal.at[0] < c.maxX && goal.at[1] > c.minZ && goal.at[1] < c.maxZ, goal.label).toBe(false);
      }
    }
    for (const m of Object.values(R.mobs)) {
      for (const c of v.colliders) expect(m.at[0] > c.minX - 0.4 && m.at[0] < c.maxX + 0.4 && m.at[1] > c.minZ - 0.4 && m.at[1] < c.maxZ + 0.4).toBe(false);
    }
    v.dispose();
  });

  it('actors stand on the tallest block under their footprint and the camera stays out of trees', () => {
    const v = buildRealm(w);
    // find a column that is one block higher than its +x neighbour: standing just beside the edge must give the higher ground
    const n = w.size;
    let found = false;
    for (let j = 6; j < n - 6 && !found; j++) {
      for (let i = 6; i < n - 6 && !found; i++) {
        const a = w.heights[j * n + i];
        const b = w.heights[j * n + i + 1];
        if (a === b + 1 && !w.blockedAt(i - w.half + 1.5, j - w.half + 0.5, a)) {
          const x = i - w.half + 1 + 0.1; // 0.1 m into the lower column, inside the footprint of the higher one
          expect(v.heightAt!(x, j - w.half + 0.5)).toBe(a);
          found = true;
        }
      }
    }
    expect(found).toBe(true);
    const t = w.trees[0];
    expect(v.solidAt!(t.x, t.h + t.trunk, t.z)).toBe(true);
    expect(v.solidAt!(t.x + 4, t.h + 1, t.z)).toBe(false);
    v.dispose();
  });

  it('the explore beat names real actors, goals are inside the border, and the episode ends', () => {
    const ids = new Set(episodeRealm.actors.map((a) => a.id));
    const ex = episodeRealm.beats.find((b) => b.type === 'explore');
    expect(ex && ex.type === 'explore').toBe(true);
    if (ex && ex.type === 'explore') {
      expect(ex.goals.length).toBe(3);
      ex.goals.forEach((g) => expect(Math.abs(g.at[0])).toBeLessThan(R.bounds));
      (ex.foes ?? []).forEach((f) => expect(ids.has(f.id)).toBe(true));
    }
    expect(episodeRealm.scene).toBe('realm');
    expect(episodeRealm.beats[episodeRealm.beats.length - 1].type).toBe('end');
  });
});
