/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { BEACH_BAND, ROAD_WIDTH, WORLD, type Lot, type Zone } from './worldPlan';
import { coastField, zoneAt } from './terrain';
import { buildRoadGraph, edgePolyline, roadsInCell as graphRoadsInCell } from './roadGraph';
import { LAKE, lakeDistance, riverDistance } from './water';

/**
 * BUILDING LOTS of the island (session S7 of Docs/city-map-plan.md): every place where a building may stand is reserved here, BEFORE any
 * building is placed. Pure data, no three.js. A lot is an axis-aligned rectangle with the side that faces the street (0 = north, 90 = east,
 * 180 = south, 270 = west; north is -z), the district, an optional `site` name and a height range for the building (metres).
 *
 * Where the lots come from:
 *  - Downtown: the old city's blocks (the 40 m grid): each free block is ONE big lot or FOUR small ones (same dice as the old `kitBlockPlan`).
 *    The blocks of the old fixed sites (school, hospital, police, clothing store, apartment, tower, shop, house, park, plaza, helipad) are ONE
 *    named lot each (`site`); the building that stands on it is up to session S8.
 *  - Industrial Area: one large lot per block of its grid.  Port: four yards between the service roads.
 *  - Airport and Military Base: ONE reserved lot each (their own builders fill it); both are big enough for the old airport model.
 *  - Villa District and Hilltop: small garden lots along the streets (both sides, every 20 m), facing the street.
 *  - Named lots for the old Safe House (on the Villa main street).
 *
 * Rules (the tests check them): no lot overlaps another lot, a road (1.5 m clear of the road's edge), the river, the lake or the beach band; every
 * lot is on land and in its district.
 *
 * CELLS: `lotsInCell(cx, cz)` uses the ISLAND's cell numbers (cell (0, 0) starts at (minX, minZ), cx 0..39, cz 0..27), NOT the road graph's
 * (`roadsInCell` starts at x = 0). A lot belongs to the cell that contains its middle.
 */

/** A lot keeps this far (m) from the edge of a road (the pavement). */
export const LOT_SETBACK = 1.5;
/** Garden lots of the Villa District and Hilltop: 16 x 16 m. */
export const GARDEN_LOT = 16;

const SPACING = WORLD.cell;
const hash = (a: number, b: number, c: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The old city's one-of-each blocks, as the old cell numbers (cell (i, j) = x 40 i .. 40 i + 40): copied from cityPlaces.ts, CityBuilder.ts, SchoolBuilder.ts (a test compares). */
export const NAMED_BLOCKS: Readonly<Record<string, readonly [number, number]>> = {
  school: [0, 0],
  hospital: [1, 1],
  police: [-1, 1],
  clothes: [1, -1],
  lobby: [-1, -1],
  tower: [2, 2],
  shop: [-3, 2],
  house: [-3, -3],
  park: [2, -3],
  plaza: [-1, -3],
  helipad: [3, -1],
};

/** The Downtown grid in old cell numbers: roads on x = -200 .. 320 and z = -160 .. 160 (every 40 m), so the blocks are i -5..7 and j -4..3. */
const DT_I: readonly [number, number] = [-5, 7];
const DT_J: readonly [number, number] = [-4, 3];

interface Rect {
  x0: number;
  z0: number;
  x1: number;
  z1: number;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// Geometry helpers
// ---------------------------------------------------------------------------------------------------------------------------------

type P = readonly [number, number];

function segIntersectsRect(a: P, b: P, r: Rect): boolean {
  let t0 = 0;
  let t1 = 1;
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const p = [-dx, dx, -dz, dz];
  const q = [a[0] - r.x0, r.x1 - a[0], a[1] - r.z0, r.z1 - a[1]];
  for (let i = 0; i < 4; i++) {
    if (p[i] === 0) {
      if (q[i] < 0) return false;
    } else {
      const t = q[i] / p[i];
      if (p[i] < 0) {
        if (t > t1) return false;
        if (t > t0) t0 = t;
      } else {
        if (t < t0) return false;
        if (t < t1) t1 = t;
      }
    }
  }
  return true;
}

function pointSegDist(x: number, z: number, a: P, b: P): number {
  const dx = b[0] - a[0];
  const dz = b[1] - a[1];
  const l2 = dx * dx + dz * dz;
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / l2));
  return Math.hypot(x - (a[0] + t * dx), z - (a[1] + t * dz));
}

function pointRectDist(x: number, z: number, r: Rect): number {
  return Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
}

/** Smallest distance between the segment a-b and the rectangle (0 when they touch or cross). */
export function segRectDist(a: P, b: P, r: Rect): number {
  if (segIntersectsRect(a, b, r)) return 0;
  let d = Math.min(pointRectDist(a[0], a[1], r), pointRectDist(b[0], b[1], r));
  for (const [cx, cz] of [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]] as P[]) d = Math.min(d, pointSegDist(cx, cz, a, b));
  return d;
}

/** True when the rectangle is clear of every road: at least half the road's width + LOT_SETBACK from its centre line. */
export function clearOfRoads(r: Rect, setback = LOT_SETBACK): boolean {
  const c0 = Math.floor((r.x0 - 12) / SPACING);
  const c1 = Math.floor((r.x1 + 12) / SPACING);
  const k0 = Math.floor((r.z0 - 12) / SPACING);
  const k1 = Math.floor((r.z1 + 12) / SPACING);
  const seen = new Set<number>();
  for (let cx = c0; cx <= c1; cx++) {
    for (let cz = k0; cz <= k1; cz++) {
      for (const e of graphRoadsInCell(cx, cz)) {
        if (seen.has(e.id)) continue;
        seen.add(e.id);
        const need = ROAD_WIDTH[e.cls] / 2 + setback;
        for (let i = 0; i < e.points.length - 1; i++) if (segRectDist(e.points[i], e.points[i + 1], r) < need) return false;
      }
    }
  }
  return true;
}

const overlaps = (a: Rect, b: Rect, gap = 0) => a.x0 < b.x1 + gap && b.x0 < a.x1 + gap && a.z0 < b.z1 + gap && b.z0 < a.z1 + gap;

/** True when the whole rectangle (corners, edge middles and the middle) is on land, further than the beach band from the sea and well off the water. */
function onFirmLand(r: Rect): boolean {
  const field = coastField();
  const mx = (r.x0 + r.x1) / 2;
  const mz = (r.z0 + r.z1) / 2;
  const pts: P[] = [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1], [mx, r.z0], [mx, r.z1], [r.x0, mz], [r.x1, mz], [mx, mz]];
  for (const [x, z] of pts) {
    if (field.at(x, z) < BEACH_BAND + 3) return false;
    if (riverDistance(x, z) < 20) return false; // the river bed and bank are hollowed out to 16 m from the axis
    if (lakeDistance(x, z) < LAKE.radius + 20) return false;
  }
  return true;
}

// ---------------------------------------------------------------------------------------------------------------------------------
// The lots
// ---------------------------------------------------------------------------------------------------------------------------------

const facingOf = (n: number): 0 | 90 | 180 | 270 => ([0, 90, 180, 270] as const)[((n % 4) + 4) % 4];

/** The side of a rectangle at (cx, cz) that looks toward the point (tx, tz), snapped to 0 / 90 / 180 / 270. */
function facingToward(cx: number, cz: number, tx: number, tz: number): 0 | 90 | 180 | 270 {
  const dx = tx - cx;
  const dz = tz - cz;
  if (Math.abs(dx) > Math.abs(dz)) return dx > 0 ? 90 : 270;
  return dz < 0 ? 0 : 180;
}

function build(): Lot[] {
  const lots: Lot[] = [];
  const rects: Rect[] = [];
  const push = (lot: Lot) => {
    lots.push(lot);
    rects.push(lot);
  };
  const lotOf = (id: string, r: Rect, facing: 0 | 90 | 180 | 270, zone: Zone, minH: number, maxH: number, site?: string): Lot => {
    const lot: Lot = { id, x0: r.x0, z0: r.z0, x1: r.x1, z1: r.z1, facing, zone, minH, maxH };
    if (site) lot.site = site;
    return lot;
  };
  const named = new Map<string, string>();
  for (const [site, [i, j]] of Object.entries(NAMED_BLOCKS)) named.set(`${i},${j}`, site);

  // ---- Downtown: the old blocks ----
  for (let j = DT_J[0]; j <= DT_J[1]; j++) {
    for (let i = DT_I[0]; i <= DT_I[1]; i++) {
      const cx = SPACING * i + SPACING / 2;
      const cz = SPACING * j + SPACING / 2;
      const site = named.get(`${i},${j}`);
      if (site) {
        const big = site === 'tower' || site === 'hospital';
        push(lotOf(`dt_${i}_${j}`, { x0: cx - 12, z0: cz - 12, x1: cx + 12, z1: cz + 12 }, 180, 'downtown', 4, big ? 40 : 14, site));
        continue;
      }
      if (hash(i, j, 1) < 0.3) {
        push(lotOf(`dt_${i}_${j}`, { x0: cx - 11, z0: cz - 11, x1: cx + 11, z1: cz + 11 }, facingOf(Math.floor(hash(i, j, 3) * 4)), 'downtown', 12, 40));
      } else {
        // four small lots, each facing the road next to it (north-west -> north, north-east -> east, south-east -> south, south-west -> west)
        const corners: [number, number, 0 | 90 | 180 | 270][] = [[-1, -1, 0], [1, -1, 90], [1, 1, 180], [-1, 1, 270]];
        corners.forEach(([sx, sz, facing], n) => {
          const x = cx + sx * 6.25;
          const z = cz + sz * 6.25;
          push(lotOf(`dt_${i}_${j}_${n}`, { x0: x - 5.5, z0: z - 5.5, x1: x + 5.5, z1: z + 5.5 }, facing, 'downtown', 8, 30));
        });
      }
    }
  }

  // ---- Industrial Area: one large lot per block of its grid (roads at x 440..600, z -120..80) ----
  for (let bz = 0; bz < 5; bz++) {
    for (let bx = 0; bx < 4; bx++) {
      const cx = 460 + bx * 40;
      const cz = -100 + bz * 40;
      push(lotOf(`in_${bx}_${bz}`, { x0: cx - 13, z0: cz - 13, x1: cx + 13, z1: cz + 13 }, facingOf(Math.floor(hash(bx, bz, 5) * 4)), 'industrial', 5, 14));
    }
  }

  // ---- Port: four yards between the service roads (x -400 / -340, z -80 / -8 / 64) ----
  const yards: [string, Rect][] = [
    ['port_0', { x0: -394, z0: -74, x1: -346, z1: -15 }],
    ['port_1', { x0: -394, z0: -1, x1: -346, z1: 58 }],
    ['port_2', { x0: -334, z0: -74, x1: -306, z1: -15 }],
    ['port_3', { x0: -334, z0: -1, x1: -306, z1: 58 }],
  ];
  for (const [id, r] of yards) push(lotOf(id, r, 180, 'port', 3, 12));

  // ---- Airport and Military Base: ONE reserved lot each (their own builders fill it) ----
  push(lotOf('airport_reserved', { x0: -560, z0: 300, x1: -392, z1: 372 }, 0, 'airport', 0, 40, 'airport'));
  push(lotOf('military_reserved', { x0: 176, z0: 300, x1: 322, z1: 364 }, 0, 'military', 0, 12, 'military'));

  // ---- the old Safe House: on the Villa main street (its building footprint, 10 x 8 m, see cityPlaces.ts) ----
  const safe: Rect = { x0: -225, z0: -266, x1: -215, z1: -258 };
  push(lotOf('safehouse', safe, 180, 'villas', 4.5, 4.5, 'safehouse'));

  // ---- Villa District and Hilltop: garden lots along the streets, both sides, every 20 m ----
  const half = GARDEN_LOT / 2;
  let g = 0;
  for (const e of buildRoadGraph().edges) {
    if (e.cls !== 'street') continue;
    const pts = edgePolyline(e, 2);
    let carried = 10; // the first lot 10 m along, so it clears the junction
    for (let k = 0; k < pts.length - 1; k++) {
      const a = pts[k];
      const b = pts[k + 1];
      const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (len === 0) continue;
      const dx = (b[0] - a[0]) / len;
      const dz = (b[1] - a[1]) / len;
      while (carried <= len) {
        const px = a[0] + dx * carried;
        const pz = a[1] + dz * carried;
        for (const side of [1, -1]) {
          // an axis-aligned square next to a diagonal street needs more room: step outward until it clears every road
          let r: Rect | null = null;
          let cx = 0;
          let cz = 0;
          for (let extra = 0; extra <= 9 && !r; extra += 1.5) {
            const off = ROAD_WIDTH.street / 2 + LOT_SETBACK + half + extra;
            cx = px + -dz * side * off;
            cz = pz + dx * side * off;
            const t: Rect = { x0: cx - half, z0: cz - half, x1: cx + half, z1: cz + half };
            const z = zoneAt(cx, cz);
            if (z !== 'villas' && z !== 'hills') break;
            if (onFirmLand(t) && clearOfRoads(t) && !rects.some((o) => overlaps(t, o, 1))) r = t;
          }
          if (!r) continue;
          const zone = zoneAt(cx, cz);
          push(lotOf(`${zone === 'villas' ? 'vl' : 'hl'}_${g++}`, r, facingToward(cx, cz, px, pz), zone, 4, 9));
        }
        carried += 20;
      }
      carried -= len;
    }
  }

  return lots;
}

let cache: { lots: Lot[]; byId: Map<string, Lot>; cells: Map<number, Lot[]> } | null = null;

const key = (cx: number, cz: number) => cx * 1000 + cz;

/** The island cell (cx, cz) that contains the point (x, z): cell (0, 0) starts at (minX, minZ). */
export function islandCellOf(x: number, z: number): [number, number] {
  return [Math.floor((x - WORLD.minX) / WORLD.cell), Math.floor((z - WORLD.minZ) / WORLD.cell)];
}

function index() {
  if (cache) return cache;
  const lots = build();
  const byId = new Map<string, Lot>();
  const cells = new Map<number, Lot[]>();
  for (const l of lots) {
    byId.set(l.id, l);
    const [cx, cz] = islandCellOf((l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2);
    const k = key(cx, cz);
    const list = cells.get(k);
    if (list) list.push(l);
    else cells.set(k, [l]);
  }
  cache = { lots, byId, cells };
  return cache;
}

/** Every lot of the island (built once, then cached). Do not change the returned objects. */
export function buildLots(): readonly Lot[] {
  return index().lots;
}

/** The lots whose middle is in the island cell (cx, cz) (cx 0..39, cz 0..27; cell (0, 0) starts at (minX, minZ)). */
export function lotsInCell(cx: number, cz: number): readonly Lot[] {
  return index().cells.get(key(cx, cz)) ?? [];
}

export function lotById(id: string): Lot | undefined {
  return index().byId.get(id);
}

/** The lot of a named site ('school', 'hospital', 'safehouse', 'airport' ...), or undefined. */
export function lotOfSite(site: string): Lot | undefined {
  return index().lots.find((l) => l.site === site);
}

/** The middle of a lot. */
export function lotCentre(l: Lot): [number, number] {
  return [(l.x0 + l.x1) / 2, (l.z0 + l.z1) / 2];
}
