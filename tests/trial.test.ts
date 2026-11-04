import { describe, it, expect } from 'vitest';
import { buildTrial } from '../src/story/TrialBuilder';
import { TRIAL as M } from '../src/story/trialLayout';
import { EPISODES } from '../src/story/episodes';

const CELL = 0.6;
const HERO_R = 0.4;
const N = Math.ceil((M.bounds * 2) / CELL);
type V = [number, number];
type W = ReturnType<typeof buildTrial>;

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
const ep = () => EPISODES.find((e) => e.id === 'trial')!;
const open = (w: W, ...names: string[]) => {
  for (const n of names) w.props[n].visible = false;
  w.update(0);
};

describe('Trial Chambers (Minecraft Basics)', () => {
  it('is a Minecraft Basics episode on the trial scene', () => {
    expect(ep().scene).toBe('trial');
    expect(ep().group).toBe('Minecraft Basics');
    expect(ep().title).toBe('Trial Chambers');
    expect(ep().actors.find((a) => a.hero)!.pos).toEqual(M.spawn);
    expect(ep().actors.filter((a) => a.kind === 'bogged').length).toBe(3);
  });

  it('has every prop the beats use, builds / updates / disposes cleanly', () => {
    const w = buildTrial();
    for (const b of ep().beats) if (b.type === 'prop') expect(Object.keys(w.props), b.name).toContain(b.name);
    expect(w.props.spawnerA.visible).toBe(true);
    expect(w.props.spawnerAOn.visible).toBe(false);
    expect(() => w.update(1.7)).not.toThrow();
    expect(() => w.dispose()).not.toThrow();
  });

  it('keys are ejected by the spawners and every vault opens only after its key is used', () => {
    for (const n of [1, 2]) {
      const i = ep().beats.findIndex((b) => b.type === 'prop' && b.name === 'vault' + n + 'Open' && b.show);
      expect(i, 'vault' + n).toBeGreaterThan(2);
      const hide = ep().beats[i - 1];
      expect(hide.type === 'prop' && hide.name === 'vault' + n && !hide.show).toBe(true);
      const used = ep().beats[i - 2];
      expect(used.type === 'toast' && used.text.startsWith('Used:')).toBe(true);
      const reward = ep().beats[i + 1];
      expect(reward.type === 'toast' && reward.text.startsWith('From the')).toBe(true);
    }
    expect(ep().beats.filter((b) => b.type === 'toast' && b.icon === 'key' && b.text.includes('ejects')).length).toBe(2);
  });

  it('spawn, kiko, foes, vault and spawner approach points stand on free ground', () => {
    const w = buildTrial();
    const pts: V[] = [M.spawn, M.kiko, M.spawnerA.target, M.spawnerB.target, M.vault1.target, M.vault2.target, M.door1.target, M.door2.target, M.door3.target, M.chamber.enter, ...Object.values(M.bogged)];
    for (const z of Object.values(M.zombies)) pts.push(z.from, z.to);
    for (const [x, z] of pts) expect(inside(w, x, z), `${x},${z}`).toBe(false);
    w.dispose();
  });

  it('copper doors gate the path chamber by chamber', () => {
    const w = buildTrial();
    let g = grid(w);
    expect(reach(g, M.spawn, M.door1.target, 1.4)).toBe(true);
    expect(reach(g, M.spawn, M.spawnerA.target, 1.4)).toBe(false);
    open(w, 'door1');
    g = grid(w);
    expect(reach(g, M.spawn, M.spawnerA.target, 1.4)).toBe(true);
    expect(reach(g, M.spawn, M.vault1.target, 1.4)).toBe(true);
    expect(reach(g, M.spawn, M.spawnerB.target, 1.4)).toBe(false);
    open(w, 'door2');
    g = grid(w);
    expect(reach(g, M.spawn, M.spawnerB.target, 1.4)).toBe(true);
    expect(reach(g, M.spawn, M.chamber.enter, 1.4)).toBe(false);
    open(w, 'door3');
    g = grid(w);
    expect(reach(g, M.spawn, M.vault2.target, 1.4)).toBe(true);
    w.dispose();
  });

  it('every control target is free and reachable once the doors are open', () => {
    const w = buildTrial();
    open(w, 'door1', 'door2', 'door3');
    const g = grid(w);
    for (const b of ep().beats) {
      if (b.type !== 'control') continue;
      expect(inside(w, b.target[0], b.target[1]), b.objective).toBe(false);
      expect(reach(g, M.spawn, b.target, b.radius), b.objective).toBe(true);
    }
    w.dispose();
  });

  it('is deterministic and within the draw budget', () => {
    const a = buildTrial();
    const b = buildTrial();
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
