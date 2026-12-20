/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { BEACH_BAND, DISTRICT_CENTRE, WORLD, ZONE_RECTS, ISLAND, LIGHTHOUSE_ISLET, coastField, hillHeight, HILL_PEAK, waterBedDepth, RIVER_DEPTH, type Zone } from '../world';

/**
 * The ground of the island (session S2 of Docs/city-map-plan.md): one flat, vertex-coloured mesh per 40 m cell, built when the hero comes near
 * and freed when he leaves (IslandBuilder.ts decides which). Colours follow the district (`ZONE_COLOUR`), the beach is sand, and under the
 * sea the floor runs from sand to deep blue. Heights come from the baked coast grid (same numbers as `terrain.heightAt`, much faster).
 * S9: the Mountains district rises (`hillHeight`: green foot, grey rock, pale peaks); everything else stays flat.
 */

/** Water surface: the shore line is where the ground crosses this height (the beach slopes down to -0.4 at the coast). */
export const WATER_Y = -0.5;
/** Ground vertices per metre step inside a cell. */
export const GROUND_STEP = 4;
/** A cell whose every vertex is deeper than this many metres from the shore is not built (the deep-sea plane covers it). */
export const SKIP_DEPTH = 56;

export const ZONE_COLOUR: Record<Zone, number> = {
  downtown: 0x8c9199,
  industrial: 0x9b9588,
  port: 0x7d8895,
  airport: 0x8e9195,
  military: 0x6f7d5a,
  villas: 0x7dba6c,
  hills: 0x6fa35a,
  mountain: 0x8f8b80,
  forest: 0x4f8f45,
  beach: 0xe4d29f,
  lighthouse: 0x7cb068,
  sea: 0x2a7db0,
};

const SAND = new THREE.Color(0xe0cf9c);
const DEEP = new THREE.Color(0x1c5f8c);
// the colour of a hill by its height: green foot, olive, grey rock, pale peak
const HILL_STOPS = [0x5f9a4c, 0x7d8a5c, 0x8f8b80, 0xcfcdc6].map((h) => new THREE.Color(h));

/** The colour of the ground raised by `h` metres of hill (lerp over HILL_STOPS, from 0 to HILL_PEAK). */
export function hillColour(h: number, out: THREE.Color): THREE.Color {
  const t = Math.max(0, Math.min(0.999, h / HILL_PEAK)) * (HILL_STOPS.length - 1);
  const i = Math.floor(t);
  return out.copy(HILL_STOPS[i]).lerp(HILL_STOPS[i + 1], t - i);
}

/** Ground height from a signed coast distance (the coast part of `terrain.heightAt`). */
export function heightFromCoast(d: number): number {
  if (d >= BEACH_BAND) return 0;
  if (d >= 0) return -0.4 * (1 - d / BEACH_BAND);
  return Math.max(-8, -0.4 + d * 0.15);
}

/** The ground height at (x, z): the coast slope (`heightFromCoast(d)`) with the river and the lake hollowed out (src/world/water.ts) and the hills on top (S9). */
export function groundHeight(x: number, z: number, d: number): number {
  return Math.min(heightFromCoast(d), -waterBedDepth(x, z)) + hillHeight(x, z) + 0;
}

const inRect = (r: readonly [number, number, number, number], x: number, z: number) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];
function inPoly(p: readonly [number, number][], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = p.length - 1; i < p.length; j = i++) {
    const [xi, zi] = p[i];
    const [xj, zj] = p[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

/** `terrain.zoneAt` with the baked coast grid instead of exact distances (a few metres off at the border of a district at most). */
export function zoneFast(x: number, z: number, d: number): Zone {
  if (d <= 0) return 'sea';
  if (inPoly(LIGHTHOUSE_ISLET, x, z)) return 'lighthouse';
  for (const { zone, rect } of ZONE_RECTS) if ((zone === 'port' || zone === 'airport') && inRect(rect, x, z)) return zone;
  if (d < BEACH_BAND) return 'beach';
  for (const { zone, rect } of ZONE_RECTS) if (inRect(rect, x, z)) return zone;
  return 'forest';
}

/** The cell index (cx, cz) a point is in: cell (0, 0) is [minX, minX+40) x [minZ, minZ+40). */
export function cellOf(x: number, z: number): [number, number] {
  return [Math.floor((x - WORLD.minX) / WORLD.cell), Math.floor((z - WORLD.minZ) / WORLD.cell)];
}

/** Cell index to the world rectangle origin (its minimum corner). */
export function cellOrigin(cx: number, cz: number): [number, number] {
  return [WORLD.minX + cx * WORLD.cell, WORLD.minZ + cz * WORLD.cell];
}

/** Cheap per-vertex brightness noise so a district is not one flat colour. */
function noise(x: number, z: number): number {
  const s = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453;
  return s - Math.floor(s);
}

/**
 * The ground mesh of one cell, or null when the cell is open deep sea. `geometry` and `material` belong to the caller (shared material).
 * The mesh is positioned in world coordinates (vertices are world positions), so its position stays 0.
 */
export function buildGroundCell(cx: number, cz: number, material: THREE.Material): THREE.Mesh | null {
  const field = coastField();
  const [ox, oz] = cellOrigin(cx, cz);
  const n = WORLD.cell / GROUND_STEP;
  const N = n + 1;
  const ds = new Float32Array(N * N);
  let maxD = -Infinity;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const d = field.at(ox + i * GROUND_STEP, oz + j * GROUND_STEP);
      ds[j * N + i] = d;
      if (d > maxD) maxD = d;
    }
  }
  if (maxD < -SKIP_DEPTH) return null;
  const pos = new Float32Array(N * N * 3);
  const col = new Float32Array(N * N * 3);
  const c = new THREE.Color();
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i;
      const x = ox + i * GROUND_STEP;
      const z = oz + j * GROUND_STEP;
      const d = ds[k];
      const bed = d > 0 ? waterBedDepth(x, z) : 0; // the river and the lake bed (sand, darker in the deep)
      const hill = d > 0 && bed <= 0.05 ? hillHeight(x, z) : 0; // S9: the Mountains district rises
      pos[k * 3] = x;
      pos[k * 3 + 1] = Math.min(heightFromCoast(d), -bed) + hill;
      pos[k * 3 + 2] = z;
      if (bed > 0.05) c.copy(SAND).lerp(DEEP, Math.min(1, bed / (RIVER_DEPTH + 1)));
      else if (hill > 0.4) hillColour(hill, c);
      else if (d > 0) c.setHex(ZONE_COLOUR[zoneFast(x, z, d)]);
      else c.copy(SAND).lerp(DEEP, Math.min(1, -d / 45));
      const shade = 0.94 + noise(x, z) * 0.1;
      col[k * 3] = c.r * shade;
      col[k * 3 + 1] = c.g * shade;
      col[k * 3 + 2] = c.b * shade;
    }
  }
  const idx: number[] = [];
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const a = j * N + i;
      // counter-clockwise seen from above (+Y): a, a+N, a+1 / a+1, a+N, a+N+1
      idx.push(a, a + N, a + 1, a + 1, a + N, a + N + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const mesh = new THREE.Mesh(g, material);
  mesh.receiveShadow = true;
  mesh.name = `ground ${cx},${cz}`;
  mesh.frustumCulled = true;
  return mesh;
}

/** Outline polygons of the land in world metres (main island, lighthouse islet) for the minimap. */
export function landPolygons(): [number, number][][] {
  return [ISLAND.map(([x, z]) => [x, z] as [number, number]), LIGHTHOUSE_ISLET.map(([x, z]) => [x, z] as [number, number])];
}

/** Where the island's districts are: used by tests and the minimap labels. */
export const DISTRICTS = DISTRICT_CENTRE;
