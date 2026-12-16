import { describe, it, expect } from 'vitest';
import { BACKDROP, seeded, skyline } from '../src/game/TitleBackdrop';

describe('Title backdrop (the skyline behind the main menu)', () => {
  it('is the same every launch', () => {
    expect(skyline()).toEqual(skyline());
    const a = seeded(3);
    const b = seeded(3);
    expect([a(), a(), a()]).toEqual([b(), b(), b()]);
  });

  it('has a lot of towers, all standing on a block and never on a street', () => {
    const towers = skyline();
    expect(towers.length).toBeGreaterThan(100);
    const { block, road } = BACKDROP;
    const reach = block / 2 - road / 2; // from the middle of a block to the edge of its street
    for (const t of towers) {
      const cx = Math.floor(t.x / block) * block + block / 2;
      const cz = Math.floor(t.z / block) * block + block / 2;
      expect(Math.abs(t.x - cx) + t.w / 2, 'x').toBeLessThanOrEqual(reach);
      expect(Math.abs(t.z - cz) + t.d / 2, 'z').toBeLessThanOrEqual(reach);
      expect(t.h).toBeGreaterThan(5);
    }
  });

  it('is taller in the middle than at the edge', () => {
    const towers = skyline();
    const avg = (f: (t: { x: number; z: number }) => boolean) => {
      const l = towers.filter(f);
      return l.reduce((s, t) => s + t.h, 0) / l.length;
    };
    const mid = avg((t) => Math.hypot(t.x, t.z) < 60);
    const edge = avg((t) => Math.hypot(t.x, t.z) > 110);
    expect(mid).toBeGreaterThan(edge);
  });
});
