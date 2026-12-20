/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { buildLots, coastField, lotCentre, lotOfSite, nearestRoad, type Lot } from '../world';
import { pointOnEdge } from '../world/roadGraph';
import { islandBuildingRects } from './islandBuildingPlan';

/**
 * THE PORT YARDS AND THE MILITARY BASE AS DATA (session S9 of Docs/city-map-plan.md). Pure and deterministic (no three.js); IslandPortBase.ts draws it.
 *
 *  - PORT: in every Port yard (lot zone `port`) container stacks fill the free ground beside the warehouses (S8 puts `galpao` sheds in a row along the
 *    middle of the yard): a grid of 6.1 x 2.6 m containers, 1 to 3 high, left out wherever a building (plus 2.5 m) or the shore (8 m) is in the way and
 *    at random (about 3 in 10). Containers in a row are merged into one collider per run. Each yard that has the sea within 40 m of one of its sides gets
 *    one static gantry crane on that side (the boom points out over the water).
 *  - MILITARY BASE: the reserved `military` lot gets a fence (a 0.6 m wall 2.4 m high, 3 m inside the lot) with a 10 m gate on the side that is
 *    nearest to a road, a hangar, a barracks and a watchtower (each left out if it would not fit inside the fence).
 */

export interface Box {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  /** Height of the top above the ground, metres. */
  h: number;
  colour: number;
}

export interface Crane {
  /** The foot of the crane on the edge of the yard. */
  x: number;
  z: number;
  /** Unit vector pointing out to sea: the boom points this way. */
  nx: number;
  nz: number;
}

export interface PortYard {
  lot: Lot;
  containers: Box[];
  /** The colliders: containers of one row merged into runs. */
  runs: Box[];
  crane: Crane | null;
}

export const CONTAINER_LEN = 6.1;
export const CONTAINER_WID = 2.6;
export const CONTAINER_H = 2.6;
const CONTAINER_COLOURS = [0xc0392b, 0x2e86c1, 0xd4ac0d, 0x27ae60, 0x8e44ad, 0xe67e22, 0x7f8c8d, 0xe8e6df];
/** Clear space kept between a container and a building (metres). */
export const PORT_BUILDING_CLEAR = 2.5;
/** Containers stay this far (m) from the shore line. */
export const PORT_SHORE_CLEAR = 8;

const hash = (a: number, b: number, c: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

const overlaps = (rects: number[][], x0: number, x1: number, z0: number, z1: number, m: number) =>
  rects.some((r) => x0 - m < r[2] && x1 + m > r[0] && z0 - m < r[3] && z1 + m > r[1]);

let yards: PortYard[] | undefined;

/** The container stacks and cranes of every Port yard. */
export function portYards(): PortYard[] {
  if (yards) return yards;
  const rects = islandBuildingRects();
  const field = coastField();
  const out: PortYard[] = [];
  for (const lot of buildLots()) {
    if (lot.zone !== 'port') continue;
    const alongX = lot.x1 - lot.x0 >= lot.z1 - lot.z0;
    const sx = alongX ? CONTAINER_LEN : CONTAINER_WID;
    const sz = alongX ? CONTAINER_WID : CONTAINER_LEN;
    const [u0, u1, v0, v1] = alongX ? [lot.x0, lot.x1, lot.z0, lot.z1] : [lot.z0, lot.z1, lot.x0, lot.x1];
    const rows = new Map<number, Box[]>();
    const containers: Box[] = [];
    for (let v = v0 + 3 + CONTAINER_WID / 2, row = 0; v + CONTAINER_WID / 2 <= v1 - 3; v += CONTAINER_WID + 0.6, row++) {
      for (let u = u0 + 3 + CONTAINER_LEN / 2; u + CONTAINER_LEN / 2 <= u1 - 3; u += CONTAINER_LEN + 1.2) {
        const x = alongX ? u : v;
        const z = alongX ? v : u;
        const x0 = x - sx / 2;
        const x1 = x + sx / 2;
        const z0 = z - sz / 2;
        const z1 = z + sz / 2;
        if (overlaps(rects, x0, x1, z0, z1, PORT_BUILDING_CLEAR)) continue;
        if (field.at(x, z) < PORT_SHORE_CLEAR) continue;
        if (hash(Math.round(x), Math.round(z), 7) > 0.7) continue;
        const stack = 1 + Math.floor(hash(Math.round(x), Math.round(z), 8) * 3);
        const b: Box = { x0, x1, z0, z1, h: stack * CONTAINER_H, colour: CONTAINER_COLOURS[Math.floor(hash(Math.round(x), Math.round(z), 9) * CONTAINER_COLOURS.length)] };
        containers.push(b);
        const r = rows.get(row) ?? [];
        r.push(b);
        rows.set(row, r);
      }
    }
    // merge the containers of a row that touch (one gap apart) into runs
    const runs: Box[] = [];
    for (const list of rows.values()) {
      let cur: Box | null = null;
      for (const b of list) {
        const gap = cur ? (alongX ? b.x0 - cur.x1 : b.z0 - cur.z1) : Infinity;
        if (cur && gap < 1.5) {
          cur.x1 = Math.max(cur.x1, b.x1);
          cur.z1 = Math.max(cur.z1, b.z1);
          cur.h = Math.max(cur.h, b.h);
        } else {
          cur = { ...b };
          runs.push(cur);
        }
      }
    }
    out.push({ lot, containers, runs, crane: craneFor(lot, rects, field) });
  }
  yards = out;
  return out;
}

const SIDES = [
  { nx: 1, nz: 0 },
  { nx: -1, nz: 0 },
  { nx: 0, nz: 1 },
  { nx: 0, nz: -1 },
] as const;

/** The footprint [x0, z0, x1, z1] of a crane at the edge of a yard, pointing out along (nx, nz): 10 m along the edge, 6 m behind it and 24 m out over the water. */
export function craneFootprint(c: Crane): [number, number, number, number] {
  const along = { x: -c.nz, z: c.nx }; // along the edge
  const pts: [number, number][] = [];
  for (const [u, v] of [[-5, -6], [5, -6], [5, 24], [-5, 24]]) pts.push([c.x + along.x * u + c.nx * v, c.z + along.z * u + c.nz * v]);
  return [Math.min(...pts.map((p) => p[0])), Math.min(...pts.map((p) => p[1])), Math.max(...pts.map((p) => p[0])), Math.max(...pts.map((p) => p[1]))];
}

/** A yard gets a crane when the sea is at most this far (m) beyond its nearest side. */
export const CRANE_SEA_REACH = 150;

function craneFor(lot: Lot, rects: number[][], field: ReturnType<typeof coastField>): Crane | null {
  const [cx, cz] = lotCentre(lot);
  const hw = (lot.x1 - lot.x0) / 2;
  const hd = (lot.z1 - lot.z0) / 2;
  let best: { d: number; c: Crane } | null = null;
  for (const s of SIDES) {
    const ex = cx + s.nx * hw;
    const ez = cz + s.nz * hd;
    const d = field.at(ex + s.nx * 20, ez + s.nz * 20); // how near the sea is beyond this side
    if (!best || d < best.d) best = { d, c: { x: ex - s.nx * 2.5, z: ez - s.nz * 2.5, nx: s.nx, nz: s.nz } };
  }
  if (!best || best.d > CRANE_SEA_REACH) return null; // (the Port district lies about 90 m from the sea, so the reach is generous: the boom points toward the sea)
  const f = craneFootprint(best.c);
  // the legs and the cabin (the part behind and on the edge) must not touch a building
  if (overlaps(rects, f[0], f[2], f[1], f[3], 0) && overlaps(rects, best.c.x - 6, best.c.x + 6, best.c.z - 6, best.c.z + 6, 0)) return null;
  return best.c;
}

// ---------------------------------------------------------------------------------------------------------------------------------

export interface BaseLayout {
  lot: Lot;
  /** The fence rectangle. */
  fence: { x0: number; x1: number; z0: number; z1: number };
  /** The side with the gate (n = -z, s = +z, e = +x, w = -x) and the gap along that side. */
  gate: { side: 'n' | 's' | 'e' | 'w'; a: number; b: number };
  /** The fence pieces (colliders too), the gate gap left out. */
  walls: Box[];
  buildings: Box[];
}

export const FENCE_INSET = 3;
export const FENCE_THICK = 0.6;
export const FENCE_H = 2.4;
export const GATE_WIDTH = 10;

let base: BaseLayout | null | undefined;

/** The fence, the gate and the three buildings of the military base (null if the island has no military lot). */
export function baseLayout(): BaseLayout | null {
  if (base !== undefined) return base;
  const lot = lotOfSite('military');
  if (!lot) return (base = null);
  const f = { x0: lot.x0 + FENCE_INSET, x1: lot.x1 - FENCE_INSET, z0: lot.z0 + FENCE_INSET, z1: lot.z1 - FENCE_INSET };
  // the gate: the side nearest to a road, at the point of the side nearest to that road
  const sides = [
    { side: 'n' as const, x: (f.x0 + f.x1) / 2, z: f.z0 },
    { side: 's' as const, x: (f.x0 + f.x1) / 2, z: f.z1 },
    { side: 'w' as const, x: f.x0, z: (f.z0 + f.z1) / 2 },
    { side: 'e' as const, x: f.x1, z: (f.z0 + f.z1) / 2 },
  ];
  let pick = sides[0];
  let bestD = Infinity;
  for (const s of sides) {
    const d = nearestRoad(s.x, s.z).dist;
    if (d < bestD) {
      bestD = d;
      pick = s;
    }
  }
  const r = nearestRoad(pick.x, pick.z);
  const rp = pointOnEdge(r.edge, r.t);
  const alongNS = pick.side === 'n' || pick.side === 's';
  const lo = (alongNS ? f.x0 : f.z0) + GATE_WIDTH;
  const hi = (alongNS ? f.x1 : f.z1) - GATE_WIDTH;
  const c = Math.max(lo, Math.min(hi, alongNS ? rp.x : rp.z));
  const gate = { side: pick.side, a: c - GATE_WIDTH / 2, b: c + GATE_WIDTH / 2 };
  const wall = (x0: number, x1: number, z0: number, z1: number): Box => ({ x0, x1, z0, z1, h: FENCE_H, colour: 0x9aa0a6 });
  const t = FENCE_THICK;
  const walls: Box[] = [];
  const sideWalls = (side: 'n' | 's' | 'e' | 'w') => {
    const alongX = side === 'n' || side === 's';
    const [a0, a1] = alongX ? [f.x0, f.x1] : [f.z0, f.z1];
    const parts: [number, number][] = gate.side === side ? [[a0, gate.a], [gate.b, a1]] : [[a0, a1]];
    for (const [p0, p1] of parts) {
      if (p1 - p0 < 0.5) continue;
      if (side === 'n') walls.push(wall(p0, p1, f.z0, f.z0 + t));
      else if (side === 's') walls.push(wall(p0, p1, f.z1 - t, f.z1));
      else if (side === 'w') walls.push(wall(f.x0, f.x0 + t, p0, p1));
      else walls.push(wall(f.x1 - t, f.x1, p0, p1));
    }
  };
  (['n', 's', 'w', 'e'] as const).forEach(sideWalls);
  const W = f.x1 - f.x0;
  const D = f.z1 - f.z0;
  const buildings: Box[] = [];
  const place = (fx: number, fz: number, w: number, d: number, h: number, colour: number) => {
    const cx = f.x0 + W * fx;
    const cz = f.z0 + D * fz;
    const b: Box = { x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2, h, colour };
    const inside = b.x0 > f.x0 + 4 && b.x1 < f.x1 - 4 && b.z0 > f.z0 + 4 && b.z1 < f.z1 - 4;
    if (inside && !buildings.some((o) => b.x0 < o.x1 + 4 && b.x1 > o.x0 - 4 && b.z0 < o.z1 + 4 && b.z1 > o.z0 - 4)) buildings.push(b);
  };
  place(0.3, 0.6, 28, 16, 8, 0x8d949c); // hangar
  place(0.7, 0.35, 22, 9, 4.2, 0x6f7d5a); // barracks
  place(0.9, 0.12, 3.5, 3.5, 12, 0x5d6168); // watchtower
  base = { lot, fence: f, gate, walls, buildings };
  return base;
}
