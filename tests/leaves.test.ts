import { describe, it, expect } from 'vitest';
import { tileTint } from '../src/story/VillageBuilder';

describe('Leaves', () => {
  it('Minecraft leaf texture is grey, so leaves get a foliage-green tint and other tiles none', () => {
    expect(tileTint('leaves')).not.toBe(0xffffff);
    const g = (tileTint('leaves') >> 8) & 255;
    const r = (tileTint('leaves') >> 16) & 255;
    const b = tileTint('leaves') & 255;
    expect(g).toBeGreaterThan(r);
    expect(g).toBeGreaterThan(b);
    expect(tileTint('grass')).toBe(0xffffff);
    expect(tileTint('plank')).toBe(0xffffff);
  });
});
