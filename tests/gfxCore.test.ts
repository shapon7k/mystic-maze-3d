import { describe, it, expect } from 'vitest';
import { Face, findOverlaps, exactEps, halton, dedupeKey, formatEntry, GfxBugEntry, EMPTY_CTX } from '../src/debug/gfxCore';

/** +z facing face of a box centred (cx, cy, cz) with size (w, h, d): plane z = cz + d/2, rect on x,y. */
const frontZ = (id: number, mat: string, cx: number, cy: number, cz: number, w: number, h: number, d: number): Face<number> => ({
  axis: 2, sign: 1, plane: cz + d / 2, u0: cx - w / 2, u1: cx + w / 2, v0: cy - h / 2, v1: cy + h / 2, boxId: id, matId: mat, ref: id,
});

describe('gfxCore overlap detection', () => {
  it('finds the Trial Chambers wall band that shares the wall plane (the blinking green stripe)', () => {
    const wall = frontZ(1, 'brick', 0, 3, 25.5, 22, 6, 1);
    const band = frontZ(2, 'ox', 0, 3.6, 25.5, 22, 0.4, 1); // same depth as the wall: the old bug
    const hits = findOverlaps([wall, band]);
    expect(hits).toHaveLength(1);
    expect(hits[0].kind).toBe('zfight');
    expect(hits[0].gap).toBe(0);
  });

  it('is quiet once the band sticks out 3 cm', () => {
    const wall = frontZ(1, 'brick', 0, 3, 25.5, 22, 6, 1);
    const band = frontZ(2, 'ox', 0, 3.6, 25.5, 22, 0.4, 1.06);
    expect(findOverlaps([wall, band])).toHaveLength(0);
  });

  it('flags planes 1 cm apart as near, and ignores opposite-facing and non-overlapping faces', () => {
    const a = frontZ(1, 'cut', 0, 0, 0, 4, 4, 1);
    const b = frontZ(2, 'exp', 0, 0, 0.01, 4, 4, 1);
    expect(findOverlaps([a, b])[0].kind).toBe('near');
    const back: Face<number> = { ...a, boxId: 3, sign: -1 };
    expect(findOverlaps([a, back])).toHaveLength(0);
    const away = frontZ(4, 'exp', 10, 0, 0, 4, 4, 1);
    expect(findOverlaps([a, away])).toHaveLength(0);
  });

  it('puts the face that looks outwards on top', () => {
    const a = frontZ(1, 'a', 0, 0, 0, 2, 2, 1);
    const b = frontZ(2, 'b', 0, 0, 0.005, 2, 2, 1);
    expect(findOverlaps([a, b])[0].outer.ref).toBe(2);
    const na: Face<number> = { ...a, sign: -1 };
    const nb: Face<number> = { ...b, sign: -1 };
    expect(findOverlaps([na, nb])[0].outer.ref).toBe(1);
  });

  it('same material only counts when exactly coplanar', () => {
    const a = frontZ(1, 'm', 0, 0, 0, 2, 2, 1);
    expect(findOverlaps([a, frontZ(2, 'm', 0, 0, 0, 2, 2, 1)])[0].kind).toBe('samemat');
    expect(findOverlaps([a, frontZ(3, 'm', 0, 0, 0.02, 2, 2, 1)])).toHaveLength(0);
  });
});

describe('gfxCore helpers', () => {
  it('depth tolerance grows with distance', () => {
    expect(exactEps(5, 0.1)).toBe(0.0015);
    expect(exactEps(100, 0.1)).toBeGreaterThan(exactEps(30, 0.1));
  });
  it('halton stays in [0,1) and does not repeat early', () => {
    const seen = new Set<number>();
    for (let i = 1; i < 50; i++) { const h = halton(i, 2); expect(h).toBeGreaterThanOrEqual(0); expect(h).toBeLessThan(1); seen.add(h); }
    expect(seen.size).toBe(49);
  });
  it('dedupe key ignores material order and small moves', () => {
    expect(dedupeKey([1, 1, 1], 'a', 'b')).toBe(dedupeKey([1.1, 1, 0.9], 'b', 'a'));
  });
  it('report text names both surfaces and gives a fix idea', () => {
    const e: GfxBugEntry = {
      id: 'x', time: 't', source: 'auto', kind: 'zfight', count: 3, ctx: { ...EMPTY_CTX, scene: 'trial', episode: 'trial' }, point: [0, 3.6, 26], gap: 0,
      a: { material: 'oxidized_cut_copper.png', path: 'T > mesh', box: { center: [0, 3.6, 25.5], size: [22, 0.4, 1] }, axis: 'z', side: '+', plane: 26 },
      b: { material: 'tuff_bricks.png', path: 'T > mesh', box: { center: [0, 3, 25.5], size: [22, 6, 1] }, axis: 'z', side: '+', plane: 26 },
    };
    const t = formatEntry(e, 0);
    expect(t).toContain('oxidized_cut_copper.png');
    expect(t).toContain('tuff_bricks.png');
    expect(t).toContain('Fix idea');
  });
});
