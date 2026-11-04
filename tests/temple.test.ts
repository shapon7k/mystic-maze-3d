import { describe, it, expect } from 'vitest';
import { buildTemple } from '../src/story/TempleBuilder';
import { TEMPLE as M } from '../src/story/templeLayout';
import { EPISODES } from '../src/story/episodes';

const CELL = 0.6;
const HERO_R = 0.4;
const N = Math.ceil((M.bounds * 2) / CELL);
type V = [number, number];
type W = ReturnType<typeof buildTemple>;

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
const ep = () => EPISODES.find((e) => e.id === 'temple')!;

describe('Secret of the Desert Temple (Minecraft Basics)', () => {
  it('is a Minecraft Basics episode on the temple scene', () => {
    expect(ep().scene).toBe('temple');
    expect(ep().group).toBe('Minecraft Basics');
    expect(ep().actors.find((a) => a.hero)!.pos).toEqual(M.spawn);
    expect(ep().actors.filter((a) => a.kind === 'husk').length).toBe(4);
  });

  it('has every prop the beats use, builds / updates / disposes cleanly', () => {
    const w = buildTemple();
    for (const b of ep().beats) if (b.type === 'prop') expect(Object.keys(w.props), b.name).toContain(b.name);
    expect(w.props.tnt.visible).toBe(false);
    expect(w.props.blast.visible).toBe(false);
    expect(() => w.update(1.4)).not.toThrow();
    w.props.tnt.visible = true;
    expect(() => w.update(1.5)).not.toThrow();
    expect(() => w.dispose()).not.toThrow();
  });

  it('every pickup is taken from a chest', () => {
    for (const n of [1, 2, 3, 4, 5]) {
      const i = ep().beats.findIndex((b) => b.type === 'prop' && b.name === 'chest' + n + 'Open' && b.show);
      expect(i, 'chest' + n).toBeGreaterThan(0);
      const before = ep().beats[i - 1];
      expect(before.type === 'prop' && before.name === 'chest' + n && !before.show).toBe(true);
      const after = ep().beats[i + 1];
      expect(after.type === 'toast' && after.text.startsWith('From the chest')).toBe(true);
    }
  });

  it('spawn, husks, chests and Kiko stand on free ground; the plate is not on a chest approach', () => {
    const w = buildTemple();
    const pts: V[] = [M.spawn, M.kiko, M.entrance.target, M.hall.enter, M.westRoom.enter, M.eastRoom.enter, M.vaultDoor.target, M.chamber.enter, M.exit, ...Object.values(M.chests).map((c) => c.target)];
    for (const h of Object.values(M.husks)) pts.push(h.from, h.to);
    for (const b of ep().beats) if (b.type === 'appear' && b.at) pts.push(b.at);
    for (const [x, z] of pts) expect(inside(w, x, z), `${x},${z}`).toBe(false);
    for (const c of Object.values(M.chests)) expect(Math.hypot(c.target[0] - M.plate[0], c.target[1] - M.plate[1])).toBeGreaterThan(1.5);
    w.dispose();
  });

  it('the vault door gates the treasure chamber; everything else is reachable', () => {
    const w = buildTemple();
    let g = grid(w);
    for (const t of [M.entrance.target, M.hall.enter, M.westRoom.enter, M.eastRoom.enter, M.chests[1].target, M.chests[2].target, M.vaultDoor.target] as V[]) expect(reach(g, M.spawn, t, 1.4), `${t}`).toBe(true);
    expect(reach(g, M.spawn, M.chamber.enter, 1.4)).toBe(false);
    w.props.vaultDoor.visible = false;
    w.update(0);
    g = grid(w);
    for (const n of [3, 4, 5] as const) expect(reach(g, M.spawn, M.chests[n].target, 1.4), 'chest' + n).toBe(true);
    expect(reach(g, M.chamber.enter, M.exit, 1.4)).toBe(true);
    w.dispose();
  });

  it('every control target is free and reachable once the vault door is open', () => {
    const w = buildTemple();
    w.props.vaultDoor.visible = false;
    w.update(0);
    const g = grid(w);
    for (const b of ep().beats) {
      if (b.type !== 'control') continue;
      expect(inside(w, b.target[0], b.target[1]), b.objective).toBe(false);
      expect(reach(g, M.spawn, b.target, b.radius), b.objective).toBe(true);
    }
    w.dispose();
  });

  it('the trap goes off only after every chest is open, and the achievement-free ending follows the blast', () => {
    const last = ep().beats.findIndex((b) => b.type === 'prop' && b.name === 'chest5Open');
    const tnt = ep().beats.findIndex((b) => b.type === 'prop' && b.name === 'tnt' && b.show);
    const blast = ep().beats.findIndex((b) => b.type === 'prop' && b.name === 'blast' && b.show);
    expect(last).toBeLessThan(tnt);
    expect(tnt).toBeLessThan(blast);
  });

  it('is deterministic and within the draw budget', () => {
    const a = buildTemple();
    const b = buildTemple();
    expect(a.colliders.length).toBe(b.colliders.length);
    let meshes = 0;
    let lights = 0;
    a.group.traverse((o) => {
      if ((o as { isMesh?: boolean }).isMesh) meshes++;
      if ((o as { isPointLight?: boolean }).isPointLight) lights++;
    });
    expect(lights).toBeLessThanOrEqual(7);
    expect(meshes).toBeLessThan(200);
    a.dispose();
    b.dispose();
  });
});
