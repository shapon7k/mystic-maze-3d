/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { ROAD_WIDTH, WORLD, type RoadClass, type RoadEdge } from '../world/worldPlan';

/**
 * Island roads as triangles, PURE (no three.js, S4 of Docs/city-map-plan.md). `roadCellData` turns the road edges of ONE streaming cell into
 * vertex / colour / index arrays; `IslandRoads.ts` wraps them in a THREE.Mesh (one merged mesh, so one draw call per cell).
 *
 * What is drawn (all flat, a hair above the ground so the ground and the roads never fight):
 *  - a ribbon along every edge (width by class: ROAD_WIDTH), the polyline sampled every SAMPLE_STEP metres and mitred at the corners;
 *  - a round patch at every road end (intersections, dead ends) that hides the gaps of the ribbons;
 *  - lane markings: white dashes on avenues and streets, a solid yellow line on highways, none on service roads;
 *  - bridge edges (`edge.bridge`) are NOT drawn here: S6 draws the deck.
 *
 * Cells: cell (cx, cz) covers x in [minX + cx * 40, +40) and z in [minZ + cz * 40, +40) of the WORLD (cx 0..39, cz 0..27). A ribbon piece belongs to
 * the cell that contains its middle, a dash to the cell of its middle, a patch to the cell of its centre: so every piece of road is in exactly ONE
 * cell (no double geometry), and the pieces of neighbouring cells meet exactly (the mitred corners are computed over the whole edge).
 *
 * Not drawn (cut list of S4): kerbs / sidewalk strips and crosswalks.
 */

/** Height of the road surface above the ground (m). The patches and the markings lie a little higher. */
export const ROAD_Y = 0.02;
export const PATCH_Y = 0.026;
export const MARK_Y = 0.032;
/** A curve is sampled every 4 m. */
export const SAMPLE_STEP = 4;
/** Dashed lane marking: 3 m paint, 3 m gap. */
export const DASH_ON = 3;
export const DASH_OFF = 3;
/** Street lamps along avenues and highways: one every 24 m, alternating sides, 1.5 m outside the road edge. */
export const LAMP_SPACING = 24;
export const LAMP_OFFSET = 1.5;
export const LAMP_CLASSES: readonly RoadClass[] = ['avenue', 'highway'];

/** Asphalt by class (darker = bigger road) and the paint colours (sRGB hex). */
export const ROAD_COLOR: Record<RoadClass, number> = { avenue: 0x2b2e34, highway: 0x24272c, street: 0x353840, service: 0x4b4e54 };
export const MARK_WHITE = 0xe8e8e0;
export const MARK_YELLOW = 0xe3c04a;

export type Pt = readonly [number, number];
export type Rgb = readonly [number, number, number];

/** Vertex data of one cell: three floats per vertex in `positions` and `colors` (sRGB 0..1), three indices per triangle. All faces point up. */
export interface RoadMeshData {
  positions: number[];
  colors: number[];
  indices: number[];
}

export const emptyRoadData = (): RoadMeshData => ({ positions: [], colors: [], indices: [] });
export const triangleCount = (d: RoadMeshData) => d.indices.length / 3;

export function rgbOf(hex: number): Rgb {
  return [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];
}

// ---------------------------------------------------------------------------------------------------------------------------------
// cells
// ---------------------------------------------------------------------------------------------------------------------------------

export function cellBounds(cx: number, cz: number) {
  const x0 = WORLD.minX + cx * WORLD.cell;
  const z0 = WORLD.minZ + cz * WORLD.cell;
  return { x0, z0, x1: x0 + WORLD.cell, z1: z0 + WORLD.cell };
}

/** True when the point is inside cell (cx, cz) (the low edges belong to the cell, the high edges to the next). */
export function inCell(cx: number, cz: number, x: number, z: number): boolean {
  const b = cellBounds(cx, cz);
  return x >= b.x0 && x < b.x1 && z >= b.z0 && z < b.z1;
}

export function cellOf(x: number, z: number): [number, number] {
  return [Math.floor((x - WORLD.minX) / WORLD.cell), Math.floor((z - WORLD.minZ) / WORLD.cell)];
}

// ---------------------------------------------------------------------------------------------------------------------------------
// polylines
// ---------------------------------------------------------------------------------------------------------------------------------

/** Splits every side of the polyline into pieces of at most `step` metres (the original corner points are kept). */
export function samplePolyline(points: readonly Pt[], step = SAMPLE_STEP): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < points.length; i++) {
    const [x, z] = points[i];
    if (i === 0) {
      out.push([x, z]);
      continue;
    }
    const [px, pz] = points[i - 1];
    const len = Math.hypot(x - px, z - pz);
    if (len < 1e-6) continue; // a repeated point
    const n = Math.ceil(len / step);
    for (let k = 1; k <= n; k++) out.push([px + ((x - px) * k) / n, pz + ((z - pz) * k) / n]);
  }
  return out;
}

/** Arc length at every point (the first is 0). */
function cumulative(p: readonly Pt[]): number[] {
  const c = [0];
  for (let i = 1; i < p.length; i++) c.push(c[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  return c;
}

/** The point at arc length `s` and the unit direction there (the polyline needs at least two points). */
function pointDirAt(p: readonly Pt[], cum: readonly number[], s: number) {
  const last = p.length - 2;
  let i = 0;
  while (i < last && cum[i + 1] < s) i++;
  const len = cum[i + 1] - cum[i] || 1;
  const t = Math.max(0, Math.min(1, (s - cum[i]) / len));
  const [ax, az] = p[i];
  const [bx, bz] = p[i + 1];
  const dl = Math.hypot(bx - ax, bz - az) || 1;
  return { x: ax + (bx - ax) * t, z: az + (bz - az) * t, tx: (bx - ax) / dl, tz: (bz - az) / dl };
}

/** The part of the polyline between arc lengths s0 and s1 (with the corner points in between). */
function subPolyline(p: readonly Pt[], cum: readonly number[], s0: number, s1: number): [number, number][] {
  const a = pointDirAt(p, cum, s0);
  const b = pointDirAt(p, cum, s1);
  const out: [number, number][] = [[a.x, a.z]];
  for (let i = 0; i < p.length; i++) if (cum[i] > s0 + 1e-9 && cum[i] < s1 - 1e-9) out.push([p[i][0], p[i][1]]);
  out.push([b.x, b.z]);
  return out;
}

/**
 * The two sides of a ribbon of `width` around the polyline, mitred at the corners. With z pointing down the map, `l[i]` is on the left
 * of the direction of travel as seen on the map, `r[i]` on the right; the triangles built from them (see `pushQuad`) face UP for either direction.
 */
export function ribbonSides(p: readonly Pt[], width: number): { l: [number, number][]; r: [number, number][] } {
  const l: [number, number][] = [];
  const r: [number, number][] = [];
  if (p.length < 2) return { l, r };
  const h = width / 2;
  const dir = (i: number): [number, number] => {
    const dx = p[i + 1][0] - p[i][0];
    const dz = p[i + 1][1] - p[i][1];
    const len = Math.hypot(dx, dz) || 1;
    return [dx / len, dz / len];
  };
  for (let i = 0; i < p.length; i++) {
    const d0 = i > 0 ? dir(i - 1) : dir(i);
    const d1 = i < p.length - 1 ? dir(i) : dir(i - 1);
    let tx = d0[0] + d1[0];
    let tz = d0[1] + d1[1];
    let tl = Math.hypot(tx, tz);
    if (tl < 1e-6) {
      // a U-turn: use the outgoing direction
      tx = d1[0];
      tz = d1[1];
      tl = 1;
    }
    tx /= tl;
    tz /= tl;
    const nx = tz;
    const nz = -tx;
    const c = Math.max(0.5, nx * d0[1] + nz * -d0[0]); // cos of half the corner angle: the mitre is h / c long
    const s = h / c;
    const [x, z] = p[i];
    l.push([x + nx * s, z + nz * s]);
    r.push([x - nx * s, z - nz * s]);
  }
  return { l, r };
}

// ---------------------------------------------------------------------------------------------------------------------------------
// triangles
// ---------------------------------------------------------------------------------------------------------------------------------

/** One flat quad (4 own vertices, 2 triangles facing up) between two pairs of ribbon sides. */
function pushQuad(d: RoadMeshData, l0: Pt, r0: Pt, l1: Pt, r1: Pt, y: number, c: Rgb) {
  const b = d.positions.length / 3;
  for (const [x, z] of [l0, r0, l1, r1]) {
    d.positions.push(x, y, z);
    d.colors.push(c[0], c[1], c[2]);
  }
  d.indices.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);
}

/** A round patch (12 triangles) around a road end, facing up. */
function pushFan(d: RoadMeshData, x: number, z: number, radius: number, y: number, c: Rgb) {
  const sides = 12;
  const b = d.positions.length / 3;
  d.positions.push(x, y, z);
  d.colors.push(c[0], c[1], c[2]);
  for (let i = 0; i < sides; i++) {
    const a = (i / sides) * Math.PI * 2;
    d.positions.push(x + Math.cos(a) * radius, y, z + Math.sin(a) * radius);
    d.colors.push(c[0], c[1], c[2]);
  }
  for (let i = 0; i < sides; i++) d.indices.push(b, b + 1 + ((i + 1) % sides), b + 1 + i);
}

/** The lane paint of one edge, only the pieces that belong to cell (cx, cz). Not inside the intersections at both ends. */
function addMarkings(d: RoadMeshData, cx: number, cz: number, e: RoadEdge, p: readonly Pt[]) {
  if (e.cls === 'service') return;
  const cum = cumulative(p);
  const total = cum[cum.length - 1];
  const solid = e.cls === 'highway'; // a solid line is made of 4 m pieces without a gap
  const on = solid ? SAMPLE_STEP : DASH_ON;
  const period = solid ? SAMPLE_STEP : DASH_ON + DASH_OFF;
  const width = solid ? 0.22 : 0.15;
  const margin = ROAD_WIDTH[e.cls] / 2 + 1;
  const color = rgbOf(solid ? MARK_YELLOW : MARK_WHITE);
  for (let s = 0; s + 1e-9 < total; s += period) {
    const s1 = Math.min(s + on, total);
    if (s1 - s < 0.05) continue;
    const mid = (s + s1) / 2;
    if (mid < margin || mid > total - margin) continue;
    const m = pointDirAt(p, cum, mid);
    if (!inCell(cx, cz, m.x, m.z)) continue;
    const sub = subPolyline(p, cum, s, s1);
    const { l, r } = ribbonSides(sub, width);
    for (let i = 0; i < sub.length - 1; i++) pushQuad(d, l[i], r[i], l[i + 1], r[i + 1], MARK_Y, color);
  }
}

/**
 * The triangles of all the roads of cell (cx, cz). `edges` are the edges that touch the cell (S3's `roadsInCell(cx, cz)`); edges that do not
 * touch it simply contribute nothing, and bridge edges are skipped. Deterministic: the same edges give the same arrays.
 */
export function roadCellData(cx: number, cz: number, edges: readonly RoadEdge[]): RoadMeshData {
  const d = emptyRoadData();
  const ends = new Map<string, { x: number; z: number; r: number; cls: RoadClass }>();
  const addEnd = (x: number, z: number, cls: RoadClass) => {
    if (!inCell(cx, cz, x, z)) return;
    const key = `${Math.round(x * 10)}_${Math.round(z * 10)}`;
    const r = ROAD_WIDTH[cls] / 2;
    const cur = ends.get(key);
    if (!cur || r > cur.r) ends.set(key, { x, z, r, cls });
  };
  for (const e of edges) {
    if (e.bridge) continue;
    const p = samplePolyline(e.points);
    if (p.length < 2) continue;
    const { l, r } = ribbonSides(p, ROAD_WIDTH[e.cls]);
    const color = rgbOf(ROAD_COLOR[e.cls]);
    for (let i = 0; i < p.length - 1; i++) {
      const mx = (p[i][0] + p[i + 1][0]) / 2;
      const mz = (p[i][1] + p[i + 1][1]) / 2;
      if (inCell(cx, cz, mx, mz)) pushQuad(d, l[i], r[i], l[i + 1], r[i + 1], ROAD_Y, color);
    }
    addMarkings(d, cx, cz, e, p);
    addEnd(p[0][0], p[0][1], e.cls);
    addEnd(p[p.length - 1][0], p[p.length - 1][1], e.cls);
  }
  for (const n of ends.values()) pushFan(d, n.x, n.z, n.r, PATCH_Y, rgbOf(ROAD_COLOR[n.cls]));
  return d;
}

/** Street lamps of cell (cx, cz): `[x, z]` beside the avenues and highways (every 24 m, alternating sides, none on bridges). */
export function roadLamps(cx: number, cz: number, edges: readonly RoadEdge[]): [number, number][] {
  const out: [number, number][] = [];
  for (const e of edges) {
    if (e.bridge || !LAMP_CLASSES.includes(e.cls)) continue;
    const p = samplePolyline(e.points);
    if (p.length < 2) continue;
    const cum = cumulative(p);
    const total = cum[cum.length - 1];
    const off = ROAD_WIDTH[e.cls] / 2 + LAMP_OFFSET;
    let k = 0;
    for (let s = LAMP_SPACING / 2; s < total - 6; s += LAMP_SPACING, k++) {
      const q = pointDirAt(p, cum, s);
      const side = (e.id + k) % 2 === 0 ? 1 : -1;
      const x = q.x + q.tz * side * off; // the normal is (tz, -tx)
      const z = q.z - q.tx * side * off;
      if (inCell(cx, cz, x, z)) out.push([x, z]);
    }
  }
  return out;
}
