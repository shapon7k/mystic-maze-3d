import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { Moon, MOON_IMAGES, moonImage, moonSky } from '../src/story/Moon';
import { EPISODES } from '../src/story/episodes';

describe('Moon', () => {
  it('picks the real moon photo that fits the phase', () => {
    expect(moonImage(0.5)!.key).toBe('full');
    expect(moonImage(0.14)!.key).toBe('waxing-crescent');
    expect(moonImage(0.3)!.key).toBe('waxing-quarter');
    expect(moonImage(0.36)!.key).toBe('waxing-gibbous');
    expect(moonImage(0.68)!.key).toBe('waning-gibbous');
    expect(moonImage(0.75)!.key).toBe('waning-quarter');
    expect(moonImage(0.87)!.key).toBe('waning-crescent');
    expect(moonImage(0)).toBeNull(); // new moon
    expect(moonImage(1)).toBeNull();
    expect(MOON_IMAGES.length).toBe(7);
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
    m.setPhase(0);
    m.update(22, cam);
    expect(m.sprite.visible).toBe(false); // new moon
    expect(m.shown).toBeNull();
    expect(() => { m.setPhase(0.6); m.dispose(); }).not.toThrow();
  });

  it('night levels of The Lost Princess carry a phase, growing toward the full moon', () => {
    const ph = ['lp2', 'lp3', 'lp4', 'lp5', 'lp6'].map((id) => EPISODES.find((e) => e.id === id)!.moonPhase!);
    for (const p of ph) expect(p).toBeGreaterThan(0);
    for (let i = 1; i < ph.length; i++) expect(ph[i]).toBeGreaterThanOrEqual(ph[i - 1]);
    expect(ph[ph.length - 1]).toBe(0.5);
    expect(moonImage(ph[0])!.key).toBe('waxing-crescent');
    expect(moonImage(ph[ph.length - 1])!.key).toBe('full');
  });
});
