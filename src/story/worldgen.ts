/**
 * Minecraft-style world generator (pure maths, no THREE): a bounded square of chunks (16 x 16 blocks each) with
 * seeded hills, lakes, sand shores, snowy peaks, trees and flat building sites for the story's landmarks.
 * A wall of tall border blocks closes the world at its chunk border. Everything is deterministic from the seed.
 * Block size is 1 m; a column's height `h` is the y of its top face.
 */

export const CHUNK = 16;

export enum Surface {
  Grass = 0,
  Sand = 1,
  Stone = 2,
  Snow = 3,
  Border = 4,
}

/** A flat circular building site. `h` fixes its height (default: the terrain height at the centre, kept inside 6..9). */
export interface Site {
  x: number;
  z: number;
  r: number;
  h?: number;
}

export interface WorldSpec {
  seed: number;
  /** World is chunks x chunks big, centred on (0, 0). */
  chunks: number;
  /** Columns lower than this are under water. */
  waterLevel: number;
  /** Height of the border wall. */
  borderHeight: number;
  sites: Site[];
  lakes: { x: number; z: number; r: number }[];
}

export interface Tree {
  x: number;
  z: number;
  /** Ground height under the trunk. */
  h: number;
  trunk: number;
}

export interface World {
  spec: WorldSpec;
  /** Columns per side. */
  size: number;
  /** Half the world's width in metres. */
  half: number;
  heights: Int16Array;
  surface: Uint8Array;
  trees: Tree[];
  /** Index of the column at world position (x, z), clamped to the world. */
  col(x: number, z: number): number;
  heightAt(x: number, z: number): number;
  isWater(x: number, z: number): boolean;
  /** True when an actor standing at height `fromG` cannot step to (x, z): border wall, lake, or a step taller than 1 block. */
  blockedAt(x: number, z: number, fromG: number): boolean;
  /** Chunk coordinates (cx, cz) containing a world position; (0, 0) is the chunk at the south-east of the centre. */
  chunkOf(x: number, z: number): [number, number];
}

function hash(ix: number, iz: number, seed: number): number {
  let h = Math.imul(ix, 374761393) ^ Math.imul(iz, 668265263) ^ Math.imul(seed, 2147483647);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  h ^= h >>> 16;
  return (h >>> 0) / 4294967296;
}

function smooth(t: number): number {
  return t * t * (3 - 2 * t);
}

function valueNoise(x: number, z: number, seed: number): number {
  const ix = Math.floor(x);
  const iz = Math.floor(z);
  const fx = smooth(x - ix);
  const fz = smooth(z - iz);
  const a = hash(ix, iz, seed);
  const b = hash(ix + 1, iz, seed);
  const c = hash(ix, iz + 1, seed);
  const d = hash(ix + 1, iz + 1, seed);
  return a + (b - a) * fx + (c - a) * fz + (a - b - c + d) * fx * fz;
}

/** Three octaves of value noise, 0..1. */
function fbm(x: number, z: number, seed: number): number {
  return (valueNoise(x / 26, z / 26, seed) * 0.6 + valueNoise(x / 12, z / 12, seed + 7) * 0.28 + valueNoise(x / 5, z / 5, seed + 13) * 0.12);
}

export function generateWorld(spec: WorldSpec): World {
  const size = spec.chunks * CHUNK;
  const half = size / 2;
  const n = size * size;
  const h = new Int16Array(n);
  const fixed = new Uint8Array(n);
  const idx = (i: number, j: number) => j * size + i;
  const cellX = (i: number) => i - half + 0.5;
  const cellZ = (j: number) => j - half + 0.5;

  // 1. rolling hills
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const f = fbm(cellX(i), cellZ(j), spec.seed);
      h[idx(i, j)] = Math.round(2 + Math.pow(Math.min(1, Math.max(0, f)), 1.7) * 22);
    }
  }
  // 2. lakes
  for (const l of spec.lakes) {
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        if (Math.hypot(cellX(i) - l.x, cellZ(j) - l.z) <= l.r) h[idx(i, j)] = 1;
      }
    }
  }
  // 3. flat building sites
  const colAt = (x: number, z: number) => idx(Math.min(size - 1, Math.max(0, Math.floor(x + half))), Math.min(size - 1, Math.max(0, Math.floor(z + half))));
  for (const s of spec.sites) {
    const target = s.h ?? Math.min(9, Math.max(spec.waterLevel + 2, h[colAt(s.x, s.z)]));
    for (let j = 0; j < size; j++) {
      for (let i = 0; i < size; i++) {
        if (Math.hypot(cellX(i) - s.x, cellZ(j) - s.z) <= s.r) {
          h[idx(i, j)] = target;
          fixed[idx(i, j)] = 1;
        }
      }
    }
  }
  // 4. the border wall (one block thick, outside the relaxation)
  const border = (i: number, j: number) => i === 0 || j === 0 || i === size - 1 || j === size - 1;
  for (let j = 0; j < size; j++) for (let i = 0; i < size; i++) if (border(i, j)) h[idx(i, j)] = spec.borderHeight;

  // 5. walkable slopes: neighbouring columns differ by at most 1 block (a site's height is never changed)
  for (let pass = 0; pass < 500; pass++) {
    let changed = false;
    for (let j = 1; j < size - 1; j++) {
      for (let i = 1; i < size - 1; i++) {
        const a = idx(i, j);
        for (const b of [idx(i + 1, j), idx(i, j + 1)]) {
          const bi = b % size;
          const bj = Math.floor(b / size);
          if (border(bi, bj)) continue;
          const d = h[a] - h[b];
          if (d <= 1 && d >= -1) continue;
          if (fixed[a] && fixed[b]) continue;
          if (fixed[a]) h[b] = h[a] - Math.sign(d);
          else if (fixed[b]) h[a] = h[b] + Math.sign(d);
          else if (d > 0) h[a] = h[b] + 1;
          else h[b] = h[a] + 1;
          changed = true;
        }
      }
    }
    if (!changed) break;
  }

  // 6. surface blocks
  const surface = new Uint8Array(n);
  for (let j = 0; j < size; j++) {
    for (let i = 0; i < size; i++) {
      const k = idx(i, j);
      const hh = h[k];
      surface[k] = border(i, j) ? Surface.Border : hh <= spec.waterLevel + 1 ? Surface.Sand : fixed[k] ? Surface.Grass : hh >= 17 ? Surface.Snow : hh >= 13 ? Surface.Stone : Surface.Grass;
    }
  }

  // 7. trees: on grass, away from sites, lakes, the border and each other
  const trees: Tree[] = [];
  const taken = new Uint8Array(n);
  for (let j = 4; j < size - 4; j++) {
    for (let i = 4; i < size - 4; i++) {
      const k = idx(i, j);
      if (surface[k] !== Surface.Grass || h[k] < spec.waterLevel + 2 || h[k] > 11 || fixed[k]) continue;
      if (hash(i, j, spec.seed + 99) > 0.016) continue;
      const x = cellX(i);
      const z = cellZ(j);
      if (spec.sites.some((s) => Math.hypot(x - s.x, z - s.z) < s.r + 3)) continue;
      if (spec.lakes.some((l) => Math.hypot(x - l.x, z - l.z) < l.r + 3)) continue;
      let clash = false;
      for (let dj = -3; dj <= 3 && !clash; dj++) for (let di = -3; di <= 3; di++) if (taken[idx(i + di, j + dj)]) clash = true;
      if (clash) continue;
      taken[k] = 1;
      trees.push({ x, z, h: h[k], trunk: 4 + Math.floor(hash(i, j, spec.seed + 5) * 2) });
    }
  }

  const col = (x: number, z: number) => colAt(x, z);
  return {
    spec,
    size,
    half,
    heights: h,
    surface,
    trees,
    col,
    heightAt: (x, z) => h[col(x, z)],
    isWater: (x, z) => h[col(x, z)] < spec.waterLevel,
    blockedAt: (x, z, fromG) => {
      const k = col(x, z);
      return surface[k] === Surface.Border || h[k] < spec.waterLevel || h[k] - fromG > 1.01;
    },
    chunkOf: (x, z) => [Math.floor((x + half) / CHUNK), Math.floor((z + half) / CHUNK)],
  };
}
