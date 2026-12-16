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
    // the buildings are solid where their walls are (several rectangles each), so there are many walls, and long ones
    const walls = city.colliders.filter((c) => (c.maxX - c.minX > 6 && c.maxX - c.minX < 24) || (c.maxZ - c.minZ > 6 && c.maxZ - c.minZ < 24));
    expect(walls.length).toBeGreaterThan(20);
  });
});

describe('Kit city: the real solid footprint (no invisible walls)', () => {
  const at = (key: string, big: boolean, yaw = 0) => kitColliders([{ key, x: 100, z: 200, yaw, big }]);
  const inside = (cols: { minX: number; maxX: number; minZ: number; maxZ: number }[], x: number, z: number) => cols.some((c) => x > c.minX && x < c.maxX && z > c.minZ && z < c.maxZ);

  it('every model has a footprint inside its own lot', async () => {
    const { KIT_FOOTPRINTS } = await import('../src/story/kitFootprints');
    for (const k of KIT_KEYS) {
      const fp = KIT_FOOTPRINTS[k];
      expect(fp?.length, k).toBeGreaterThan(0);
      const big = ['fabrica', 'cooperativa_reciclagem', 'monumento', 'shopping', 'hospital', 'prefeitura', 'centro_pesquisa'].includes(k);
      const h = (big ? 2 : 1) + 0.2;
      for (const [x0, x1, z0, z1] of fp) {
        expect(x0).toBeGreaterThanOrEqual(-h - 0.01);
        expect(x1).toBeLessThanOrEqual(h + 0.01);
        expect(z0).toBeGreaterThanOrEqual(-h - 0.01);
        expect(z1).toBeLessThanOrEqual(h + 0.01);
      }
    }
  });

  it('the open ground of a lot is walkable: the middle-front of the market and the plaza edge of the monument are free', () => {
    const market = at('mercado', false);
    expect(market.length).toBeGreaterThan(1);
    expect(inside(market, 100, 200 + 3.2)).toBe(false); // open floor of the stall
    const monument = at('monumento', true);
    expect(inside(monument, 100, 200)).toBe(true); // the monument itself is solid
    expect(inside(monument, 100 + 10, 200 + 3)).toBe(false); // the plaza beside it is open
  });

  it('a building is turned with its yaw (the colliders follow the walls)', () => {
    const a = at('casa_simples', false, 0);
    const b = at('casa_simples', false, Math.PI);
    const area = (cols: typeof a) => cols.reduce((s, c) => s + (c.maxX - c.minX) * (c.maxZ - c.minZ), 0);
    expect(area(a)).toBeCloseTo(area(b), 3);
    const bb = (cols: typeof a) => [Math.min(...cols.map((c) => c.minX)), Math.max(...cols.map((c) => c.maxX))];
    // turned by 180 degrees: the box is mirrored around the building's middle
    expect(bb(a)[0] - 100).toBeCloseTo(-(bb(b)[1] - 100), 2);
  });
});

describe('Kit city: you can walk into the open buildings', () => {
  /** Cells (0.5 m) a hero of radius `r` can stand on, reachable from the lot's edge; returns how many cells inside the lot's middle area are reachable. */
  function reachableInside(key: string, big: boolean, yaw: number) {
    const h = big ? 11 : 5.5;
    const cols = kitColliders([{ key, x: 0, z: 0, yaw, big }]);
    const r = 0.45;
    const step = 0.5;
    const n = Math.round((h * 2 + 6) / step);
    const lo = -h - 3;
    const free = (x: number, z: number) => !cols.some((c) => x > c.minX - r && x < c.maxX + r && z > c.minZ - r && z < c.maxZ + r);
    const seen = new Set<number>();
    const queue: [number, number][] = [[0, 0]]; // the corner outside the lot
    seen.add(0);
    let inner = 0;
    while (queue.length) {
      const [i, j] = queue.pop()!;
      const x = lo + i * step;
      const z = lo + j * step;
      if (Math.abs(x) < h * 0.6 && Math.abs(z) < h * 0.6) inner++;
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const a = i + di;
        const b = j + dj;
        if (a < 0 || b < 0 || a > n || b > n) continue;
        const id = a * 1000 + b;
        if (seen.has(id) || !free(lo + a * step, lo + b * step)) continue;
        seen.add(id);
        queue.push([a, b]);
      }
    }
    return inner;
  }

  it('the recycling shed, the market and the monument plaza can be entered from the street', () => {
    for (const [key, big] of [['cooperativa_reciclagem', true], ['mercado', false], ['monumento', true]] as [string, boolean][]) {
      const best = Math.max(...[0, 1, 2, 3].map((q) => reachableInside(key, big, (q * Math.PI) / 2)));
      expect(best, `${key}: an open way in from the street`).toBeGreaterThan(20);
    }
  });
});
