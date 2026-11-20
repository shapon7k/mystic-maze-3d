import { describe, it, expect } from 'vitest';
import { buildStadium, PITCH } from '../src/story/StadiumBuilder';
import { episodeStadium } from '../src/story/episodeStadium';

/** Walkable-grid flood fill from the hero start (0.5 m cells, hero radius 0.45 m). */
function reachable(v: ReturnType<typeof buildStadium>, from: [number, number]) {
  const N = 0.5;
  const B = v.bounds;
  const S = Math.round((2 * B) / N);
  const R = 0.45;
  const blocked = new Uint8Array(S * S);
  for (const c of v.colliders) {
    const i0 = Math.max(0, Math.floor((c.minX - R + B) / N));
    const i1 = Math.min(S - 1, Math.floor((c.maxX + R + B) / N));
    const j0 = Math.max(0, Math.floor((c.minZ - R + B) / N));
    const j1 = Math.min(S - 1, Math.floor((c.maxZ + R + B) / N));
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) blocked[j * S + i] = 1;
  }
  const seen = new Uint8Array(S * S);
  const start = Math.floor((from[1] + B) / N) * S + Math.floor((from[0] + B) / N);
  const q = [start];
  seen[start] = 1;
  for (let h = 0; h < q.length; h++) {
    const k = q[h];
    const i = k % S;
    const j = (k / S) | 0;
    for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const a = i + di;
      const c = j + dj;
      if (a < 0 || c < 0 || a >= S || c >= S || seen[c * S + a] || blocked[c * S + a]) continue;
      seen[c * S + a] = 1;
      q.push(c * S + a);
    }
  }
  return {
    startFree: !blocked[start],
    at: (x: number, z: number) => !!seen[Math.floor((z + B) / N) * S + Math.floor((x + B) / N)],
    near: (x: number, z: number, rad: number) => {
      for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) if (seen[j * S + i] && Math.hypot(i * N - B - x, j * N - B - z) <= rad) return true;
      return false;
    },
  };
}

describe('Sunny Park (stadium scene)', () => {
  const v = buildStadium();
  const hero = episodeStadium.actors.find((a) => a.hero)!;
  const reach = reachable(v, hero.pos);

  it('is light enough for a phone', () => {
    let tris = 0;
    v.group.traverse((o) => {
      const m = o as { isMesh?: boolean; geometry?: { index: { count: number } | null; getAttribute(n: string): { count: number } } };
      if (m.isMesh && m.geometry) tris += (m.geometry.index ? m.geometry.index.count : m.geometry.getAttribute('position').count) / 3;
    });
    expect(tris).toBeLessThan(60000);
    expect(v.colliders.length).toBeLessThan(300);
  });

  it('starts the hero on free ground', () => {
    expect(reach.startFree).toBe(true);
  });

  it('lets the hero reach every goal', () => {
    const explore = episodeStadium.beats.find((b) => b.type === 'explore');
    expect(explore && explore.type === 'explore').toBe(true);
    if (explore && explore.type === 'explore') for (const g of explore.goals) expect(reach.near(g.at[0], g.at[1], g.radius), g.id).toBe(true);
  });

  it('has both stadium gates open and the pitch walkable', () => {
    expect(reach.at(0, PITCH.z + 42)).toBe(true); // south gate tunnel
    expect(reach.at(PITCH.x + 57, PITCH.z)).toBe(true); // east gate tunnel
    expect(reach.at(PITCH.x, PITCH.z)).toBe(true); // centre circle
    expect(reach.at(0, PITCH.z - 40)).toBe(false); // inside the north stand
  });

  it('animates without errors', () => {
    expect(() => [0, 1.7, 33.3].forEach((t) => v.update(t))).not.toThrow();
    v.dispose();
  });
});
