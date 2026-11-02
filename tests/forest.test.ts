import { describe, it, expect } from 'vitest';
import { buildForest } from '../src/story/ForestBuilder';
import { FOREST as F } from '../src/story/forestLayout';
import { EPISODES } from '../src/story/episodes';

const CELL = 0.6;
const HERO_R = 0.4;
const N = Math.ceil((F.bounds * 2) / CELL);
type V = [number, number];

/** walkable grid from the live colliders (hero treated as a circle of HERO_R) */
function grid(w: ReturnType<typeof buildForest>) {
  const free = new Uint8Array(N * N).fill(1);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = -F.bounds + (i + 0.5) * CELL;
    const z = -F.bounds + (j + 0.5) * CELL;
    for (const c of w.colliders) {
      if (x > c.minX - HERO_R && x < c.maxX + HERO_R && z > c.minZ - HERO_R && z < c.maxZ + HERO_R) { free[i * N + j] = 0; break; }
    }
  }
  return free;
}
const cellOf = (p: V) => [Math.floor((p[0] + F.bounds) / CELL), Math.floor((p[1] + F.bounds) / CELL)] as V;
function reach(free: Uint8Array, from: V, to: V, radius = 0) {
  const [si, sj] = cellOf(from);
  const seen = new Uint8Array(N * N);
  const q: number[] = [si * N + sj];
  seen[si * N + sj] = 1;
  while (q.length) {
    const k = q.pop()!;
    const i = Math.floor(k / N);
    const j = k % N;
    const x = -F.bounds + (i + 0.5) * CELL;
    const z = -F.bounds + (j + 0.5) * CELL;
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
const setProp = (w: ReturnType<typeof buildForest>, name: string, on: boolean) => { w.props[name].visible = on; w.update(0); };

describe('Level 1: The Forgotten Forest map', () => {
  it('level 1 uses the forest scene and the layout spawn points', () => {
    const ep = EPISODES.find((e) => e.id === 'lp1')!;
    expect(ep.scene).toBe('forest');
    expect(ep.actors.find((a) => a.hero)!.pos).toEqual(F.spawn);
    for (const id of ['g1', 'g2', 'g3'] as const) expect(ep.actors.find((a) => a.id === id)!.pos).toEqual(F.camp.goblins[id]);
    expect(ep.actors.find((a) => a.id === 'guardian')!.pos).toEqual(F.arena.guardian);
  });

  it('exposes every prop the mission uses, with the right start state', () => {
    const w = buildForest();
    for (const n of ['woodSword', 'potion', 'bridgeBroken', 'bridge', 'key', 'gate', 'gateOpen']) expect(w.props[n], n).toBeDefined();
    expect(w.props.bridgeBroken.visible).toBe(true);
    expect(w.props.bridge.visible).toBe(false);
    expect(w.props.key.visible).toBe(false);
    expect(w.props.gate.visible).toBe(true);
    expect(w.props.gateOpen.visible).toBe(false);
    w.dispose();
  });

  it('spawn, goblins and guardian stand on free ground', () => {
    const w = buildForest();
    const spots: V[] = [F.spawn, F.king, ...Object.values(F.camp.goblins), F.arena.guardian];
    for (const [x, z] of spots) for (const c of w.colliders) expect(x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ, `${x},${z}`).toBe(false);
    w.dispose();
  });

  it('route is blocked by the broken bridge and the closed gate, and opens after the mission steps', () => {
    const w = buildForest();
    let g = grid(w);
    // everything before the river is reachable from the spawn
    for (const t of [F.entrance, F.sword.target, F.cave.potionTarget, ...Object.values(F.camp.fightTargets), F.bridge.edgeTarget] as V[]) expect(reach(g, F.spawn, t, 1.5), `${t}`).toBe(true);
    // nothing past the river yet
    expect(reach(g, F.spawn, F.bridge.across, 0)).toBe(false);
    expect(reach(g, F.spawn, F.arena.entry, 0)).toBe(false);
    setProp(w, 'bridgeBroken', false);
    setProp(w, 'bridge', true);
    g = grid(w);
    for (const t of [F.bridge.across, F.arena.entry, F.arena.guardian, F.key.target, F.exit.target] as V[]) expect(reach(g, F.spawn, t, 1.5), `${t}`).toBe(true);
    // gate still closed
    expect(reach(g, F.spawn, F.exit.beyond, 0)).toBe(false);
    setProp(w, 'gate', false);
    setProp(w, 'gateOpen', true);
    g = grid(w);
    expect(reach(g, F.spawn, F.exit.beyond, 0.6)).toBe(true);
    w.dispose();
  });

  it('every lp1 control target is free and reachable with the props at that point', () => {
    const w = buildForest();
    const ep = EPISODES.find((e) => e.id === 'lp1')!;
    for (const b of ep.beats) {
      if (b.type === 'prop') setProp(w, b.name, b.show);
      if (b.type !== 'control') continue;
      expect(Math.abs(b.target[0])).toBeLessThan(F.bounds - 2);
      expect(Math.abs(b.target[1])).toBeLessThan(F.bounds - 2);
      for (const c of w.colliders) expect(b.target[0] > c.minX && b.target[0] < c.maxX && b.target[1] > c.minZ && b.target[1] < c.maxZ, b.objective).toBe(false);
      expect(reach(grid(w), F.spawn, b.target, b.radius), b.objective).toBe(true);
    }
    w.dispose();
  });

  it('the main path corridor is never blocked by decoration', () => {
    const w = buildForest();
    for (let i = 1; i < F.path.length; i++) {
      const [ax, az] = F.path[i - 1];
      const [bx, bz] = F.path[i];
      const n = Math.ceil(Math.hypot(bx - ax, bz - az) / 0.5);
      for (let k = 0; k <= n; k++) {
        const x = ax + ((bx - ax) * k) / n;
        const z = az + ((bz - az) * k) / n;
        if (z < F.river.z1 + 1 && z > F.river.z0 - 1) continue; // river crossing is checked above
        for (const c of w.colliders) expect(x > c.minX - 0.4 && x < c.maxX + 0.4 && z > c.minZ - 0.4 && z < c.maxZ + 0.4, `${x.toFixed(1)},${z.toFixed(1)}`).toBe(false);
      }
    }
    w.dispose();
  });

  it('builds identically twice (deterministic) and disposes without error', () => {
    const a = buildForest();
    const b = buildForest();
    expect(b.colliders.length).toBe(a.colliders.length);
    expect(b.colliders).toEqual(a.colliders);
    expect(() => { a.dispose(); b.dispose(); }).not.toThrow();
  });

  it('gated colliders follow their props', () => {
    const w = buildForest();
    const n = w.colliders.length;
    setProp(w, 'bridgeBroken', false);
    expect(w.colliders.length).toBe(n - 1);
    setProp(w, 'gate', false);
    expect(w.colliders.length).toBe(n - 2);
    setProp(w, 'gate', true);
    expect(w.colliders.length).toBe(n - 1);
    w.dispose();
  });

  it('keeps the object count mobile-friendly', () => {
    const w = buildForest();
    expect(w.colliders.length).toBeLessThan(400);
    let meshes = 0;
    w.group.traverse((o) => { if ((o as { isMesh?: boolean }).isMesh) meshes++; });
    expect(meshes).toBeLessThan(150);
    w.dispose();
  });
});
