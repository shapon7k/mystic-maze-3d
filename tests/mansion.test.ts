import { describe, it, expect } from 'vitest';
import { buildMansion } from '../src/story/MansionBuilder';
import { MANSION as M } from '../src/story/mansionLayout';
import { EPISODES } from '../src/story/episodes';

const CELL = 0.6;
const HERO_R = 0.4;
const N = Math.ceil((M.bounds * 2) / CELL);
type V = [number, number];
type W = ReturnType<typeof buildMansion>;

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
const ep = () => EPISODES.find((e) => e.id === 'mansion')!;

describe('Raid on Woodland Mansion (Minecraft Basics)', () => {
  it('is registered as a Minecraft Basics episode on the mansion scene', () => {
    expect(ep().scene).toBe('mansion');
    expect(ep().group).toBe('Minecraft Basics');
    expect(ep().title).toBe('Raid on Woodland Mansion!');
    expect(ep().actors.find((a) => a.hero)!.pos).toEqual(M.spawn);
    expect(ep().actors.find((a) => a.id === 'evoker')!.kind).toBe('evoker');
  });

  it('has every prop the beats use, builds / updates / disposes cleanly', () => {
    const w = buildMansion();
    for (const b of ep().beats) if (b.type === 'prop') expect(Object.keys(w.props), b.name).toContain(b.name);
    expect(w.props.chest1.visible).toBe(true);
    expect(w.props.chest1Open.visible).toBe(false);
    expect(() => w.update(2.1)).not.toThrow();
    expect(() => w.dispose()).not.toThrow();
  });

  it('every pickup is taken from a chest (closed hides, open shows, before the toast)', () => {
    for (const n of [1, 2, 3]) {
      const i = ep().beats.findIndex((b) => b.type === 'prop' && b.name === 'chest' + n + 'Open' && b.show);
      expect(i, 'chest' + n).toBeGreaterThan(0);
      const before = ep().beats[i - 1];
      expect(before.type === 'prop' && before.name === 'chest' + n && !before.show).toBe(true);
      const after = ep().beats[i + 1];
      expect(after.type === 'toast' && after.text.startsWith('From the chest')).toBe(true);
    }
  });

  it('spawn, foes and chest approach points stand on free ground', () => {
    const w = buildMansion();
    for (const [x, z] of [M.spawn, M.kiko, ...Object.values(M.foes), ...Object.values(M.chests).map((c) => c.target)] as V[]) expect(inside(w, x, z), `${x},${z}`).toBe(false);
    w.dispose();
  });

  it('doors gate the path: front door and Evoker door block until opened', () => {
    const w = buildMansion();
    let g = grid(w);
    expect(reach(g, M.spawn, M.hall.enter as V, 1.4)).toBe(false);
    w.props.frontDoor.visible = false;
    w.update(0);
    g = grid(w);
    expect(reach(g, M.spawn, M.hall.enter as V, 1.4)).toBe(true);
    for (const n of [1, 2] as const) expect(reach(g, M.spawn, M.chests[n].target as V, 1.4), "chest" + n).toBe(true);
    expect(reach(g, M.spawn, M.chamber.enter as V, 1.4)).toBe(false);
    w.props.evokerDoor.visible = false;
    w.update(0);
    g = grid(w);
    expect(reach(g, M.spawn, M.chamber.enter as V, 1.4)).toBe(true);
    expect(reach(g, M.spawn, M.chests[3].target as V, 1.4)).toBe(true);
    w.dispose();
  });

  it('every control target is free and reachable once the doors it needs are open', () => {
    const w = buildMansion();
    w.props.frontDoor.visible = false;
    w.props.evokerDoor.visible = false;
    w.update(0);
    const g = grid(w);
    for (const b of ep().beats) {
      if (b.type !== 'control') continue;
      expect(inside(w, b.target[0], b.target[1]), b.objective).toBe(false);
      expect(reach(g, M.spawn, b.target, b.radius), b.objective).toBe(true);
    }
    w.dispose();
  });

  it('is deterministic and within the draw budget', () => {
    const a = buildMansion();
    const b = buildMansion();
    expect(a.colliders.length).toBe(b.colliders.length);
    let meshes = 0;
    let lights = 0;
    a.group.traverse((o) => {
      if ((o as { isMesh?: boolean }).isMesh) meshes++;
      if ((o as { isPointLight?: boolean }).isPointLight) lights++;
    });
    expect(lights).toBeLessThanOrEqual(8);
    expect(meshes).toBeLessThan(260);
    a.dispose();
    b.dispose();
  });
});
