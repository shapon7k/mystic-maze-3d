import { describe, it, expect } from 'vitest';
import { buildTower } from '../src/story/TowerBuilder';
import { TOWER as T } from '../src/story/towerLayout';
import { EPISODES } from '../src/story/episodes';

const CELL = 0.6;
const HERO_R = 0.4;
const N = Math.ceil((T.bounds * 2) / CELL);
type V = [number, number];
type W = ReturnType<typeof buildTower>;

function grid(w: W) {
  const free = new Uint8Array(N * N).fill(1);
  for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) {
    const x = -T.bounds + (i + 0.5) * CELL;
    const z = -T.bounds + (j + 0.5) * CELL;
    for (const c of w.colliders) {
      if (x > c.minX - HERO_R && x < c.maxX + HERO_R && z > c.minZ - HERO_R && z < c.maxZ + HERO_R) { free[i * N + j] = 0; break; }
    }
  }
  return free;
}
function reach(free: Uint8Array, from: V, to: V, radius = 0) {
  const si = Math.floor((from[0] + T.bounds) / CELL);
  const sj = Math.floor((from[1] + T.bounds) / CELL);
  const seen = new Uint8Array(N * N);
  const q: number[] = [si * N + sj];
  seen[si * N + sj] = 1;
  while (q.length) {
    const k = q.pop()!;
    const i = Math.floor(k / N);
    const j = k % N;
    const x = -T.bounds + (i + 0.5) * CELL;
    const z = -T.bounds + (j + 0.5) * CELL;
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

describe('Level 5: the Tower map', () => {
  it('level 5 uses the tower scene and the layout points', () => {
    const ep = EPISODES.find((e) => e.id === 'lp5')!;
    expect(ep.scene).toBe('tower');
    expect(ep.actors.find((a) => a.hero)!.pos).toEqual(T.spawn);
    expect(ep.actors.find((a) => a.id === 'lily')!.pos).toEqual(T.cell.lily);
  });

  it('has every prop the beats use and builds / updates / disposes cleanly', () => {
    const w = buildTower();
    for (const n of ['cellDoor', 'slot1', 'slot2', 'slot3', 'slotLit1', 'slotLit2', 'slotLit3', 'chest1', 'chest2', 'chest3', 'chest1Open', 'chest2Open', 'chest3Open']) expect(w.props[n], n).toBeDefined();
    expect(w.props.chest1.visible).toBe(true);
    expect(w.props.chest1Open.visible).toBe(false);
    expect(() => w.update(1.3)).not.toThrow();
    expect(() => w.dispose()).not.toThrow();
  });

  it('every Rune is taken from a chest', () => {
    const ep = EPISODES.find((e) => e.id === 'lp5')!;
    for (const n of [1, 2, 3]) {
      const i = ep.beats.findIndex((b) => b.type === 'prop' && b.name === 'chest' + n + 'Open' && b.show);
      expect(i, 'chest' + n).toBeGreaterThan(0);
      const before = ep.beats[i - 1];
      expect(before.type === 'prop' && before.name === 'chest' + n && !before.show).toBe(true);
    }
  });

  it('spawn, Lily and chest approach points stand on free ground', () => {
    const w = buildTower();
    for (const [x, z] of [T.spawn, T.cell.lily, T.cell.lilyOut, T.cell.hero, T.cell.lilyLeave, ...Object.values(T.chests).map((c) => c.target)] as V[]) expect(inside(w, x, z), `${x},${z}`).toBe(false);
    w.dispose();
  });

  it('every room and chest is reachable; the cell is sealed until the door opens', () => {
    const w = buildTower();
    let g = grid(w);
    for (const t of [T.enter, ...Object.values(T.chests).map((c) => c.target), T.cell.slotsTarget, T.cell.hero] as V[]) expect(reach(g, T.spawn, t, 1.4), `${t}`).toBe(true);
    expect(reach(g, T.spawn, T.cell.lily, 0.6)).toBe(false);
    w.props.cellDoor.visible = false;
    w.update(0);
    g = grid(w);
    expect(reach(g, T.spawn, T.cell.lily, 0.6)).toBe(true);
    w.dispose();
  });

  it('every lp5 control target is free and reachable', () => {
    const w = buildTower();
    const g = grid(w);
    const ep = EPISODES.find((e) => e.id === 'lp5')!;
    for (const b of ep.beats) {
      if (b.type !== 'control') continue;
      expect(inside(w, b.target[0], b.target[1]), b.objective).toBe(false);
      expect(reach(g, T.spawn, b.target, b.radius), b.objective).toBe(true);
    }
    w.dispose();
  });

  it('the cell door collider follows its prop', () => {
    const w = buildTower();
    const n = w.colliders.length;
    w.props.cellDoor.visible = false;
    w.update(0);
    expect(w.colliders.length).toBe(n - 1);
    w.props.cellDoor.visible = true;
    w.update(0);
    expect(w.colliders.length).toBe(n);
    w.dispose();
  });

  it('is deterministic and mobile-friendly', () => {
    const a = buildTower();
    const b = buildTower();
    expect(b.colliders).toEqual(a.colliders);
    expect(a.colliders.length).toBeLessThan(500);
    let meshes = 0;
    let lights = 0;
    a.group.traverse((o) => {
      if ((o as { isMesh?: boolean }).isMesh) meshes++;
      if ((o as { isPointLight?: boolean }).isPointLight) lights++;
    });
    expect(meshes).toBeLessThan(150);
    expect(lights).toBeLessThanOrEqual(7);
    a.dispose();
    b.dispose();
  });
});
