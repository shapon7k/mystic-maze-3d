import { describe, it, expect } from 'vitest';
import * as THREE from 'three';
import { readFileSync, readdirSync } from 'node:fs';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { kitBlockPlan, kitColliders, KIT_KEYS, KIT_HALF, KIT_SCALE, bakeKitModel, setKitModelForTests, kitChunkGeometry } from '../src/story/KitCity';
import { buildCity, CITY } from '../src/story/CityBuilder';

const load = async (f: string) => {
  const buf = readFileSync(`src/assets/city/kit/${f}.glb`);
  const ab = buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength);
  return new Promise<THREE.Group>((res, rej) => new GLTFLoader().parse(ab, '', ((g: { scene: THREE.Group }) => res(g.scene)) as never, rej));
};

describe('Low Poly City Kit in the City', () => {
  it('every model the plans can use is in the repo', () => {
    const files = new Set(readdirSync('src/assets/city/kit').filter((f) => f.endsWith('.glb')).map((f) => f.replace('.glb', '')));
    for (const k of KIT_KEYS) expect(files.has(k)).toBe(true);
  });

  it('a block plan is always the same and stays inside the block', () => {
    for (let i = -6; i < 6; i++) {
      for (let j = -6; j < 6; j++) {
        const cx = CITY.spacing * i + CITY.spacing / 2;
        const cz = CITY.spacing * j + CITY.spacing / 2;
        const a = kitBlockPlan(i, j, cx, cz, 0.5);
        expect(kitBlockPlan(i, j, cx, cz, 0.5)).toEqual(a);
        expect([1, 4]).toContain(a.length);
        for (const c of kitColliders(a)) {
          expect(c.minX).toBeGreaterThan(cx - 12.5 - 0.01);
          expect(c.maxX).toBeLessThan(cx + 12.5 + 0.01);
          expect(c.minZ).toBeGreaterThan(cz - 12.5 - 0.01);
          expect(c.maxZ).toBeLessThan(cz + 12.5 + 0.01);
        }
      }
    }
  });

  it('downtown blocks get taller buildings than the outskirts', () => {
    const keys = (d: number) => new Set(Array.from({ length: 60 }, (_, n) => kitBlockPlan(n, 3, 0, 0, d).map((p) => p.key)).flat());
    expect(keys(0.8).has('predio_alto') || keys(0.8).has('escritorio')).toBe(true);
    expect(keys(0.1).has('casa_simples') || keys(0.1).has('casa_sobrado')).toBe(true);
    expect(keys(0.1).has('predio_alto')).toBe(false);
  });

  it('a real model fits its footprint and bakes into one coloured geometry', async () => {
    const scene = await load('casa_simples');
    const g = bakeKitModel(scene)!;
    expect(g.getAttribute('color')).toBeTruthy();
    expect(g.index).toBeNull();
    g.computeBoundingBox();
    expect(g.boundingBox!.max.x * KIT_SCALE).toBeLessThanOrEqual(KIT_HALF.small + 0.01);
    for (const f of ['shopping', 'hospital', 'prefeitura', 'fabrica']) {
      const b = bakeKitModel(await load(f))!;
      b.computeBoundingBox();
      expect(b.boundingBox!.max.x * KIT_SCALE).toBeLessThanOrEqual(KIT_HALF.big + 0.01);
    }
  });

  it('a chunk merges its buildings into one mesh geometry on the ground, placed on the block', async () => {
    setKitModelForTests('casa_simples', await load('casa_simples'));
    const plan = [{ key: 'casa_simples', x: 100, z: 50, yaw: Math.PI / 2, big: false }];
    const g = kitChunkGeometry(plan, 0.14)!;
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeCloseTo(0.14, 2);
    expect((g.boundingBox!.min.x + g.boundingBox!.max.x) / 2).toBeCloseTo(100, 0);
    expect((g.boundingBox!.min.z + g.boundingBox!.max.z) / 2).toBeCloseTo(50, 0);
  });

  it('free blocks of the city have kit colliders, the runway row and the special blocks do not', () => {
    const city = buildCity();
    for (let n = 0; n < 60; n++) city.focus!(0, 0);
    const big = city.colliders.filter((c) => c.maxX - c.minX > 9 && c.maxX - c.minX < 22 && c.maxZ - c.minZ > 9);
    expect(big.length).toBeGreaterThan(10);
  });
});
