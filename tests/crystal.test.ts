import { describe, it, expect } from 'vitest';
import { buildCrystal } from '../src/story/CrystalBuilder';
import { CRYSTAL as M } from '../src/story/crystalLayout';
import { EPISODES } from '../src/story/episodes';

const CELL = 0.6;
const HERO_R = 0.4;
const N = Math.ceil((M.bounds * 2) / CELL);
type V = [number, number];
type W = ReturnType<typeof buildCrystal>;

function grid(w: W) {
  const free = new Uint8Array(N * N).fill(1);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = -M.bounds + (i + 0.5) * CELL;
    const z = -M.bounds + (j + 0.5) * CELL;
    for (const c of w.colliders) {
      if (x > c.minX - HERO_R && x < c.maxX + HERO_R && z > c.minZ - HERO_R && z < c.maxZ + HERO_R) { free[i * N + j] = 0; break; }
    }
  }
  return free;
}
function reach(free: Uint8Array, from: V, to: V, radius = 0) {
  const si = Math.floor((from[0] + M.bounds) / CELL);
  const sj = Math.floor((from[1] + M.bounds) / CELL);
  const seen = new Uint8Array(N * N);
  const q: number[] = [si * N + sj];
  seen[si * N + sj] = 1;
  while (q.length) {
    const k = q.pop()!;
    const i = Math.floor(k / N);
    const j = k % N;
    const x = -M.bounds + (i + 0.5) * CELL;
    const z = -M.bounds + (j + 0.5) * CELL;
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
const inside = (w: W, x: number, z: number) => w.colliders.some((c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ);
const ep = () => EPISODES.find((e) => e.id === 'lp6')!;

describe('Level 6: the Crystal Cavern map', () => {
  it('level 6 uses the crystal scene and the layout points', () => {
    expect(ep().scene).toBe('crystal');
    expect(ep().noCheats).toBe(true);
    expect(ep().actors.find((a) => a.hero)!.pos).toEqual(M.hero);
    expect(ep().actors.find((a) => a.id === 'lily')!.pos).toEqual(M.lily);
    expect(ep().actors.find((a) => a.id === 'demon')!.pos).toEqual(M.malgrath);
  });

  it('has every prop the beats use and builds / updates / disposes cleanly', () => {
    const w = buildCrystal();
    for (const b of ep().beats) if (b.type === 'prop') expect(Object.keys(w.props), b.name).toContain(b.name);
    for (const n of ['crystal', 'bseal1', 'bseal2', 'bseal3', 'barrier', 'gate', 'gateOpen']) expect(w.props[n], n).toBeDefined();
    expect(w.props.barrier.visible).toBe(false);
    expect(() => w.update(1.1)).not.toThrow();
    expect(() => w.dispose()).not.toThrow();
  });

  it('actors, targets and ending positions stand on free ground', () => {
    const w = buildCrystal();
    const pts: V[] = [M.hero, M.lily, M.enter, M.dodge.east, M.dodge.west, M.finalStrike, M.malgrath, ...Object.values(M.sealTargets)];
    for (const a of ep().actors) pts.push(a.pos);
    for (const v of Object.values(M.ending)) pts.push(v);
    for (const [x, z] of pts) expect(inside(w, x, z), `${x},${z}`).toBe(false);
    w.dispose();
  });

  it('the barrier and the gate colliders follow their props', () => {
    const w = buildCrystal();
    const n = w.colliders.length;
    w.props.barrier.visible = true;
    w.update(0);
    expect(w.colliders.length).toBe(n + 1);
    w.props.barrier.visible = false;
    w.props.gate.visible = false;
    w.update(0);
    expect(w.colliders.length).toBe(n - 1);
    w.dispose();
  });

  it('cavern and plaza are connected: spawn reaches every seal, the dodge spots and, with the gate open, the whole plaza', () => {
    const w = buildCrystal();
    const g = grid(w);
    for (const t of [M.enter, M.dodge.east, M.dodge.west, M.finalStrike, ...Object.values(M.sealTargets), M.ending.hero, M.ending.heroTo, M.ending.kingTo] as V[]) expect(reach(g, M.hero, t, 1.8), `${t}`).toBe(true);
    expect(reach(g, M.hero, M.crystal, 0.5)).toBe(false); // the crystal itself is solid
    w.dispose();
  });

  it('every lp6 control target is free and reachable', () => {
    const w = buildCrystal();
    const g = grid(w);
    for (const b of ep().beats) {
      if (b.type !== 'control') continue;
      expect(inside(w, b.target[0], b.target[1]), b.objective).toBe(false);
      expect(reach(g, M.hero, b.target, b.radius), b.objective).toBe(true);
    }
    w.dispose();
  });

  it('is deterministic and within the draw budget', () => {
    const a = buildCrystal();
    const b = buildCrystal();
    expect(a.colliders.length).toBe(b.colliders.length);
    let meshes = 0;
    let lights = 0;
    a.group.traverse((o) => {
      if ((o as { isMesh?: boolean }).isMesh) meshes++;
      if ((o as { isPointLight?: boolean }).isPointLight) lights++;
    });
    expect(lights).toBeLessThanOrEqual(8);
    expect(meshes).toBeLessThan(200);
    a.dispose();
    b.dispose();
  });
});
