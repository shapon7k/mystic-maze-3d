/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { waterBedDepth } from './water';
import { nearestRoad } from './roadGraph';
import { BEACH_BAND, DISTRICT_CENTRE, ISLAND, LIGHTHOUSE_ISLET, WORLD, ZONE_RECTS, type Zone } from './worldPlan';

/**
 * The ground of the island as pure functions (no three.js): where land is, how far the coast is, which district a point belongs to and how
 * high the ground is. Everything that draws or blocks the island reads these (Docs/city-map-plan.md). All numbers are metres.
 */

const POLYGONS = [ISLAND, LIGHTHOUSE_ISLET] as const;

function inPolygon(poly: readonly [number, number][], x: number, z: number): boolean {
  let inside = false;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [xi, zi] = poly[i];
    const [xj, zj] = poly[j];
    if (zi > z !== zj > z && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) inside = !inside;
  }
  return inside;
}

function distToPolygon(poly: readonly [number, number][], x: number, z: number): number {
  let best = Infinity;
  for (let i = 0, j = poly.length - 1; i < poly.length; j = i++) {
    const [ax, az] = poly[j];
    const [bx, bz] = poly[i];
    const dx = bx - ax;
    const dz = bz - az;
    const l2 = dx * dx + dz * dz;
    const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2));
    const d = Math.hypot(x - (ax + t * dx), z - (az + t * dz));
    if (d < best) best = d;
  }
  return best;
}

/** True when (x, z) is land (the main island or the lighthouse islet). */
export function isLand(x: number, z: number): boolean {
  return POLYGONS.some((p) => inPolygon(p, x, z));
}

/**
 * Signed distance to the coast in metres: positive on land (how far from the sea), negative in the sea (how far from the shore).
 * Exact, but about 300 segment tests: for a whole map use `coastField` (a baked grid).
 */
export function coastDistance(x: number, z: number): number {
  let d = Infinity;
  for (const p of POLYGONS) d = Math.min(d, distToPolygon(p, x, z));
  return isLand(x, z) ? d : -d;
}

const inRect = (r: readonly [number, number, number, number], x: number, z: number) => x >= r[0] && x <= r[1] && z >= r[2] && z <= r[3];

/**
 * Which district a point is in: `sea` when it is not land, the port and the airport inside their rectangles, `beach` for land within BEACH_BAND
 * of the sea, then the other district rectangles, the lighthouse islet, and `forest` for all other land.
 */
export function zoneAt(x: number, z: number): Zone {
  if (!isLand(x, z)) return 'sea';
  if (inPolygon(LIGHTHOUSE_ISLET, x, z)) return 'lighthouse';
  for (const { zone, rect } of ZONE_RECTS) if ((zone === 'port' || zone === 'airport') && inRect(rect, x, z)) return zone;
  if (coastDistance(x, z) < BEACH_BAND) return 'beach';
  for (const { zone, rect } of ZONE_RECTS) if (inRect(rect, x, z)) return zone;
  return 'forest';
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Hills and mountains (session S9). Only the Mountains district rises; every road, every lot and the plains stay exactly flat.
// ---------------------------------------------------------------------------------------------------------------------------------

/** The Mountains district rectangle [minX, maxX, minZ, maxZ] (the only place the ground rises). */
export const MOUNTAIN_RECT: readonly [number, number, number, number] = ZONE_RECTS.find((z) => z.zone === 'mountain')!.rect;
/** Height of the highest peak, metres. */
export const HILL_PEAK = 48;
/** The hills rise from 0 at the border of the district to full height this many metres inside it (a smooth blend from the plains). */
export const HILL_EDGE = 120;
/** The ground within this distance of a road centre line is exactly flat, and rises to full over the next HILL_ROAD_BLEND metres (the mountain pass stays level). */
export const HILL_ROAD_FLAT = 12;
export const HILL_ROAD_BLEND = 40;
/** No hills within this distance of the sea: the coast keeps its beach slope. */
export const HILL_COAST_FLAT = 24;

const smooth01 = (t: number) => {
  const c = Math.max(0, Math.min(1, t));
  return c * c * (3 - 2 * c);
};

/**
 * The mountain wall: where the hills are higher than this many metres (`hillHeight`), the hero and the cars cannot go (IslandBuilder `blockedAt`).
 * Roads, the mountain pass and the lots stay at 0, so they are open; a plane or the helicopter flies over.
 */
export const MOUNTAIN_BLOCK = 6;

/**
 * How much the ground is raised at (x, z) by the hills, 0 everywhere except inside the Mountains district. Continuous (a smooth blend from the
 * border, from the coast and from every road), at most HILL_PEAK. Version 1 of the shape: two slow sine waves.
 */
export function hillHeight(x: number, z: number): number {
  const r = MOUNTAIN_RECT;
  const inside = Math.min(x - r[0], r[1] - x, z - r[2], r[3] - z);
  if (inside <= 0) return 0;
  let w = smooth01(inside / HILL_EDGE);
  w *= smooth01((coastField().at(x, z) - HILL_COAST_FLAT) / 50);
  if (w <= 0) return 0;
  w *= smooth01((nearestRoad(x, z).dist - HILL_ROAD_FLAT) / HILL_ROAD_BLEND);
  if (w <= 0) return 0;
  const n1 = 0.5 + 0.5 * Math.sin(x / 61 + 1.3) * Math.cos(z / 53 - 0.7);
  const n2 = 0.5 + 0.5 * Math.sin(x / 27 + z / 33 + 2.1);
  return HILL_PEAK * w * (0.3 + 0.7 * (0.7 * n1 + 0.3 * n2));
}

/**
 * Ground height in metres: the coast (the last BEACH_BAND metres of land slope gently down to -0.4 at the shore line and the sea floor goes on down
 * to -8), the river and the lake hollowed out (S6), and the hills of the Mountains district (S9, `hillHeight`).
 */
export function heightAt(x: number, z: number): number {
  const d = coastDistance(x, z);
  let h: number;
  if (d >= BEACH_BAND) h = 0;
  else if (d >= 0) h = -0.4 * (1 - d / BEACH_BAND);
  else h = Math.max(-8, -0.4 + d * 0.15);
  return Math.min(h, -waterBedDepth(x, z)) + hillHeight(x, z) + 0; // (+ 0 turns -0 into 0) the river and the lake are hollows in the ground (water.ts)
}

/** The middle of a district (always on land, inside it; the sea gives a point in the open sea). */
export function districtCentre(zone: Zone): [number, number] {
  return [...DISTRICT_CENTRE[zone]] as [number, number];
}

// ---------------------------------------------------------------------------------------------------------------------------------
// A baked coast grid for whole-map work (ground meshes, the minimap, the 2D map): one pass of exact distances, then bilinear reads.
// ---------------------------------------------------------------------------------------------------------------------------------

export interface CoastField {
  step: number;
  minX: number;
  minZ: number;
  nx: number;
  nz: number;
  data: Float32Array;
  /** Signed distance to the coast (same meaning as `coastDistance`), error under about 0.5 m for step 8. Outside the grid: the nearest edge value. */
  at(x: number, z: number): number;
}

let cached: CoastField | null = null;

/** Bakes the signed coast distance over the whole world plus a 160 m margin of sea. Cached for the default step. */
export function coastField(step = 8): CoastField {
  if (step === 8 && cached) return cached;
  const margin = 160;
  const minX = WORLD.minX - margin;
  const minZ = WORLD.minZ - margin;
  const nx = Math.ceil((WORLD.width + margin * 2) / step) + 1;
  const nz = Math.ceil((WORLD.depth + margin * 2) / step) + 1;
  const data = new Float32Array(nx * nz);
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) data[j * nx + i] = coastDistance(minX + i * step, minZ + j * step);
  const field: CoastField = {
    step, minX, minZ, nx, nz, data,
    at(x, z) {
      const fx = Math.max(0, Math.min(nx - 1.001, (x - minX) / step));
      const fz = Math.max(0, Math.min(nz - 1.001, (z - minZ) / step));
      const i = Math.floor(fx);
      const j = Math.floor(fz);
      const tx = fx - i;
      const tz = fz - j;
      const a = data[j * nx + i] * (1 - tx) + data[j * nx + i + 1] * tx;
      const b = data[(j + 1) * nx + i] * (1 - tx) + data[(j + 1) * nx + i + 1] * tx;
      return a * (1 - tz) + b * tz;
    },
  };
  if (step === 8) cached = field;
  return field;
}
