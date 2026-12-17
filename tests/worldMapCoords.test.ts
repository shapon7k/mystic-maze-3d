import { describe, it, expect } from 'vitest';
import { WORLD, clampView, fitView, mapScale, mapToWorld, unitToWorld, worldToMap, worldToUnit, seeded } from '../src/world';

describe('mapCoords', () => {
  const rnd = seeded(9);
  const views = [
    fitView(800, 560),
    { ...fitView(1000, 700), zoom: 3.5, centreX: 200, centreZ: -150 },
    { ...fitView(300, 300), rotation: 1.1, centreX: -50, centreZ: 80, zoom: 2 },
    { ...fitView(640, 360), rotation: -2.6, zoom: 0.8 },
  ];

  it('a fitted view shows the whole island: north-west corner top left, south-east corner bottom right (north is -z)', () => {
    const v = fitView(1600, 1120);
    expect(worldToMap(WORLD.minX, WORLD.minZ, v)).toEqual([0, 0]);
    const [bx, by] = worldToMap(WORLD.maxX, WORLD.maxZ, v);
    expect(bx).toBeCloseTo(1600, 6);
    expect(by).toBeCloseTo(1120, 6);
    expect(worldToMap(0, 0, v)).toEqual([800, 560]);
    // a point to the north is higher up on the map (smaller y), a point to the east is further right
    expect(worldToMap(0, -100, v)[1]).toBeLessThan(worldToMap(0, 0, v)[1]);
    expect(worldToMap(100, 0, v)[0]).toBeGreaterThan(worldToMap(0, 0, v)[0]);
  });

  it('the island is fitted into a box of another shape without being cut (the smaller scale wins)', () => {
    const v = fitView(800, 800);
    expect(mapScale(v)).toBeCloseTo(0.5, 9);
    const [, top] = worldToMap(0, WORLD.minZ, v);
    expect(top).toBeGreaterThan(0);
  });

  it('world -> map -> world is the identity for any zoom, centre and rotation', () => {
    for (const v of views) {
      for (let i = 0; i < 200; i++) {
        const x = WORLD.minX + rnd() * WORLD.width;
        const z = WORLD.minZ + rnd() * WORLD.depth;
        const [mx, my] = worldToMap(x, z, v);
        const [rx, rz] = mapToWorld(mx, my, v);
        expect(rx).toBeCloseTo(x, 6);
        expect(rz).toBeCloseTo(z, 6);
      }
    }
  });

  it('the centre of a view is the middle of its box, whatever the rotation', () => {
    for (const v of views) {
      const [mx, my] = worldToMap(v.centreX, v.centreZ, v);
      expect(mx).toBeCloseTo(v.width / 2, 9);
      expect(my).toBeCloseTo(v.height / 2, 9);
    }
  });

  it('a quarter turn clockwise puts north on the right', () => {
    const v = { ...fitView(1000, 1000), rotation: Math.PI / 2 };
    const [cx, cy] = worldToMap(0, 0, v);
    const [nx, ny] = worldToMap(0, -100, v); // 100 m north
    expect(nx).toBeGreaterThan(cx);
    expect(ny).toBeCloseTo(cy, 6);
  });

  it('zoom scales distances', () => {
    const a = fitView(800, 560);
    const b = { ...a, zoom: 4 };
    const d = (v: typeof a) => Math.hypot(...(worldToMap(100, 0, v).map((p, i) => p - worldToMap(0, 0, v)[i]) as [number, number]));
    expect(d(b) / d(a)).toBeCloseTo(4, 9);
  });

  it('unit coordinates (0..1 over the island) round-trip and hit the corners', () => {
    expect(worldToUnit(WORLD.minX, WORLD.minZ)).toEqual([0, 0]);
    expect(worldToUnit(WORLD.maxX, WORLD.maxZ)).toEqual([1, 1]);
    expect(unitToWorld(0.5, 0.5)).toEqual([0, 0]);
    const [u, v] = worldToUnit(123, -45);
    const [x, z] = unitToWorld(u, v);
    expect(x).toBeCloseTo(123, 9);
    expect(z).toBeCloseTo(-45, 9);
  });

  it('clampView keeps the centre near the island and the zoom in range', () => {
    const v = clampView({ ...fitView(800, 560), centreX: 9999, centreZ: -9999, zoom: 100 });
    expect(v.centreX).toBe(WORLD.maxX + 120);
    expect(v.centreZ).toBe(WORLD.minZ - 120);
    expect(v.zoom).toBe(12);
    expect(clampView({ ...fitView(8, 8), zoom: 0.01 }).zoom).toBe(0.5);
  });
});
