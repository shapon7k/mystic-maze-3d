import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Moon, moonLit, moonSky } from '../src/story/Moon';
import { EPISODES } from '../src/story/episodes';

const litCount = (phase: number) => {
  let n = 0;
  for (let y = -10; y <= 10; y++) for (let x = -10; x <= 10; x++) if (x * x + y * y <= 100 && moonLit(x / 10, y / 10, phase)) n++;
  return n;
};

describe('Moon', () => {
  it('phases: new moon dark, full moon fully lit, quarters half', () => {
    const full = litCount(0.5);
    expect(litCount(0)).toBeLessThan(full * 0.08);
    expect(litCount(0.25)).toBeGreaterThan(full * 0.4);
    expect(litCount(0.25)).toBeLessThan(full * 0.6);
    expect(Math.abs(litCount(0.75) - litCount(0.25))).toBeLessThanOrEqual(25); // same half, give or take the centre column
    expect(litCount(0.1)).toBeLessThan(litCount(0.25));
    expect(litCount(0.4)).toBeGreaterThan(litCount(0.25));
  });

  it('waxing moon is lit on the right, waning on the left', () => {
    expect(moonLit(0.8, 0, 0.25)).toBe(true);
    expect(moonLit(-0.8, 0, 0.25)).toBe(false);
    expect(moonLit(-0.8, 0, 0.75)).toBe(true);
    expect(moonLit(0.8, 0, 0.75)).toBe(false);
  });

  it('is only in the sky at night, and above the horizon', () => {
    for (const h of [8, 12, 15]) expect(moonSky(h).alpha).toBe(0);
    for (const h of [19, 21, 0, 3, 5]) {
      const s = moonSky(h);
      expect(s.alpha, `hour ${h}`).toBe(1);
      expect(s.dir[1]).toBeGreaterThan(0.1);
    }
    expect(moonSky(0).dir[1]).toBeGreaterThan(moonSky(19).dir[1]);
  });

  it('sprite shows at night, hides by day or without a clock, and disposes cleanly', () => {
    const cam = new THREE.PerspectiveCamera();
    cam.position.set(3, 2, 5);
    const m = new Moon(0.3);
    m.update(22, cam);
    expect(m.sprite.visible).toBe(true);
    expect(m.sprite.position.distanceTo(cam.position)).toBeGreaterThan(100);
    m.update(12, cam);
    expect(m.sprite.visible).toBe(false);
    m.update(null, cam);
    expect(m.sprite.visible).toBe(false);
    expect(() => { m.setPhase(0.6); m.dispose(); }).not.toThrow();
  });

  it('night levels of The Lost Princess carry a phase, growing toward the full moon', () => {
    const ph = ['lp2', 'lp3', 'lp4', 'lp5', 'lp6'].map((id) => EPISODES.find((e) => e.id === id)!.moonPhase!);
    for (const p of ph) expect(p).toBeGreaterThan(0);
    for (let i = 1; i < ph.length; i++) expect(ph[i]).toBeGreaterThanOrEqual(ph[i - 1]);
    expect(ph[ph.length - 1]).toBe(0.5);
  });
});
