import { describe, it, expect } from 'vitest';
import { buildAbandonedVillage } from '../src/story/AbandonedVillageBuilder';
import { ABANDONED as A } from '../src/story/abandonedLayout';
import { EPISODES } from '../src/story/episodes';

const CELL = 0.6;
const HERO_R = 0.4;
const N = Math.ceil((A.bounds * 2) / CELL);
type V = [number, number];

function grid(w: ReturnType<typeof buildAbandonedVillage>) {
  const free = new Uint8Array(N * N).fill(1);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = -A.bounds + (i + 0.5) * CELL;
    const z = -A.bounds + (j + 0.5) * CELL;
    for (const c of w.colliders) {
      if (x > c.minX - HERO_R && x < c.maxX + HERO_R && z > c.minZ - HERO_R && z < c.maxZ + HERO_R) { free[i * N + j] = 0; break; }
    }
  }
  return free;
}
function reach(free: Uint8Array, from: V, to: V, radius = 0) {
  const si = Math.floor((from[0] + A.bounds) / CELL);
  const sj = Math.floor((from[1] + A.bounds) / CELL);
  const seen = new Uint8Array(N * N);
  const q: number[] = [si * N + sj];
  seen[si * N + sj] = 1;
  while (q.length) {
    const k = q.pop()!;
    const i = Math.floor(k / N);
    const j = k % N;
    const x = -A.bounds + (i + 0.5) * CELL;
    const z = -A.bounds + (j + 0.5) * CELL;
    if (Math.hypot(x - to[0], z - to[1]) <= Math.max(radius, CELL)) return true;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di;
      const b = j + dj;
      if (a < 0 || b < 0 || a >= N || b >= N || seen[a * N + b] || !free[a * N + b]) continue;
      seen[a * N + b] = 1;
      q.push(a * N + b);
    }
  }
  return false;
}
const inside = (w: ReturnType<typeof buildAbandonedVillage>, x: number, z: number) => w.colliders.some((c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ);

describe('Level 2: The Abandoned Village map', () => {
  it('level 2 uses the abandoned scene and the layout points', () => {
    const ep = EPISODES.find((e) => e.id === 'lp2')!;
    expect(ep.scene).toBe('abandoned');
    expect(ep.actors.find((a) => a.hero)!.pos).toEqual(A.spawn);
    expect(ep.actors.find((a) => a.id === 'soldier')!.pos).toEqual(A.soldier.pos);
    for (const id of ['z1', 'z2', 'sk1'] as const) expect(ep.actors.find((a) => a.id === id)!.pos).toEqual(A.monsters[id]);
  });

  it('has the chest props, closed at the start, and updates / disposes cleanly', () => {
    const w = buildAbandonedVillage();
    for (const n of ['chest1', 'chest2']) {
      expect(w.props[n].visible).toBe(true);
      expect(w.props[n + 'Open'].visible).toBe(false);
    }
    expect(() => w.update(1.7)).not.toThrow();
    expect(() => w.dispose()).not.toThrow();
  });

  it('every pickup in the episode is taken from a chest', () => {
    const ep = EPISODES.find((e) => e.id === 'lp2')!;
    for (const n of [1, 2]) {
      const i = ep.beats.findIndex((b) => b.type === 'prop' && b.name === 'chest' + n + 'Open' && b.show);
      expect(i, 'chest' + n).toBeGreaterThan(0);
      const before = ep.beats[i - 1];
      expect(before.type === 'prop' && before.name === 'chest' + n && !before.show).toBe(true);
    }
  });

  it('spawn, soldier, monsters and fight spots stand on free ground', () => {
    const w = buildAbandonedVillage();
    const spots: V[] = [A.spawn, A.soldier.pos, ...Object.values(A.monsters), ...Object.values(A.fightFrom)];
    for (const [x, z] of spots) expect(inside(w, x, z), `${x},${z}`).toBe(false);
    w.dispose();
  });

  it('every lp2 control target is free and reachable from the spawn', () => {
    const w = buildAbandonedVillage();
    const g = grid(w);
    const ep = EPISODES.find((e) => e.id === 'lp2')!;
    for (const b of ep.beats) {
      if (b.type !== 'control') continue;
      expect(inside(w, b.target[0], b.target[1]), b.objective).toBe(false);
      expect(Math.abs(b.target[0])).toBeLessThan(A.bounds - 2);
      expect(Math.abs(b.target[1])).toBeLessThan(A.bounds - 2);
      expect(reach(g, A.spawn, b.target, b.radius), b.objective).toBe(true);
    }
    expect(reach(g, A.spawn, A.gate.beyond, 0.6)).toBe(true);
    w.dispose();
  });

  it('the main street always has a free lane (the Map chest only blocks part of it)', () => {
    const w = buildAbandonedVillage();
    for (let z = 40; z >= -37; z -= 0.4) {
      let free = false;
      for (let x = -3; x <= 3 && !free; x += 0.2) free = !w.colliders.some((c) => x > c.minX - 0.4 && x < c.maxX + 0.4 && z > c.minZ - 0.4 && z < c.maxZ + 0.4);
      expect(free, `street z=${z.toFixed(1)}`).toBe(true);
    }
    w.dispose();
  });

  it('is deterministic and mobile-friendly', () => {
    const a = buildAbandonedVillage();
    const b = buildAbandonedVillage();
    expect(b.colliders).toEqual(a.colliders);
    expect(a.colliders.length).toBeLessThan(500);
    let meshes = 0;
    a.group.traverse((o) => { if ((o as { isMesh?: boolean }).isMesh) meshes++; });
    expect(meshes).toBeLessThan(150);
    let lights = 0;
    a.group.traverse((o) => { if ((o as { isPointLight?: boolean }).isPointLight) lights++; });
    expect(lights).toBeLessThanOrEqual(6);
    a.dispose();
    b.dispose();
  });
});

describe('Houses and leaves', () => {
  it('every house has its doorway open (reachable inside the door) and solid walls elsewhere', () => {
    const w = buildAbandonedVillage();
    for (const h of A.houses) {
      const dx = h.door === 'e' ? h.x1 - 0.25 : h.door === 'w' ? h.x0 + 0.25 : h.at;
      const dz = h.door === 'n' ? h.z0 + 0.25 : h.door === 's' ? h.z1 - 0.25 : h.at;
      expect(inside(w, dx, dz), `door of house at ${h.x0},${h.z0}`).toBe(false);
      const wx = h.door === 'e' || h.door === 'w' ? dx : dx + 3.5;
      const wz = h.door === 'e' || h.door === 'w' ? dz + 2.6 : dz;
      // 2.6 m / 3.5 m along the same wall from the doorway is wall (windows are solid for movement)
      if (h.door === 'e' || h.door === 'w') expect(inside(w, wx, Math.min(h.z1 - 0.25, wz)), 'wall beside door').toBe(true);
    }
    w.dispose();
  });
});
