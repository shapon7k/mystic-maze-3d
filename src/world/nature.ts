/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { nearestRoad } from './roadGraph';
import { lotsInCell } from './lots';
import { nearWater, waterBedDepth } from './water';
import { coastField, districtCentre, hillHeight, isLand, zoneAt } from './terrain';
import { WORLD, ZONE_RECTS, type Lot, type Zone } from './worldPlan';

/**
 * NATURE AND SET PIECES AS DATA (session S9 of Docs/city-map-plan.md): where the trees, the radio tower, the beach props and the buoys stand. Pure and
 * deterministic (no three.js), so tests can check them and IslandNature.ts only draws what is listed here. All numbers are metres.
 *
 *  - TREES: every 40 m cell has a 5 x 5 grid of tree spots (8 m apart, jittered by up to 3.2 m); a spot gets a tree by the density of its district
 *    (forest 1, mountain 0.6, hills 0.25, villas 0.12, none elsewhere), if it is at least 18 m inland, 12 m from every road, 3 m from every lot,
 *    out of the water, and (in the mountains) below the tree line. So a tree never stands on a road, a lot, a beach, a bridge or in the water.
 *  - The RADIO TOWER is the Hilltop landmark: the first spot (spiralling out from the middle of the district) that is 30 m from every road, 16 m from
 *    every lot and 60 m inland. The LIGHTHOUSE stands in the middle of the lighthouse islet.
 *  - BEACH PROPS (umbrellas with a towel, one lifeguard hut) stand on the sand of the beach rectangle, 14 m from every road; BUOYS float 45 to 75 m offshore.
 */

export interface Tree {
  x: number;
  z: number;
  /** Ground height under the trunk (hills). */
  y: number;
  scale: number;
  yaw: number;
  /** 0.85 .. 1.15, a brightness tint of this tree. */
  tint: number;
}

export const TREE_STEP = 8;
export const TREE_JITTER = 6.4;
export const TREE_ROAD_CLEAR = 12;
export const TREE_LOT_CLEAR = 3;
export const TREE_COAST_CLEAR = 18;
/** No trees on a hill higher than this (the tree line). */
export const TREE_LINE = 34;
export const TREE_DENSITY: Partial<Record<Zone, number>> = { forest: 1, mountain: 0.6, hills: 0.25, villas: 0.12 };

const hash = (a: number, b: number, c: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};

const cellIndex = (x: number, z: number): [number, number] => [Math.floor((x - WORLD.minX) / WORLD.cell), Math.floor((z - WORLD.minZ) / WORLD.cell)];

/** The lots of the cell and its 8 neighbours (a lot belongs to the cell of its middle, so a big lot can be a cell away). */
function lotsAround(cx: number, cz: number): Lot[] {
  const out: Lot[] = [];
  for (let dz = -1; dz <= 1; dz++) for (let dx = -1; dx <= 1; dx++) out.push(...lotsInCell(cx + dx, cz + dz));
  return out;
}
const inLots = (lots: Lot[], x: number, z: number, m: number) => lots.some((l) => x >= l.x0 - m && x <= l.x1 + m && z >= l.z0 - m && z <= l.z1 + m);
const wet = (x: number, z: number) => waterBedDepth(x, z) > 0 || nearWater(x, z);

const treeCache = new Map<number, Tree[]>();

/** The trees of one island cell (cell numbers from (minX, minZ), like the ground and the lots). At most 25. */
export function treesInCell(cx: number, cz: number): Tree[] {
  if (cx < 0 || cz < 0 || cx >= WORLD.cellsX || cz >= WORLD.cellsZ) return [];
  const key = cx * 100 + cz;
  const hit = treeCache.get(key);
  if (hit) return hit;
  const out: Tree[] = [];
  const field = coastField();
  const ox = WORLD.minX + cx * WORLD.cell;
  const oz = WORLD.minZ + cz * WORLD.cell;
  const n = WORLD.cell / TREE_STEP;
  let lots: Lot[] | null = null;
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const gi = cx * n + i;
      const gj = cz * n + j;
      const x = ox + (i + 0.5) * TREE_STEP + (hash(gi, gj, 1) - 0.5) * TREE_JITTER;
      const z = oz + (j + 0.5) * TREE_STEP + (hash(gi, gj, 2) - 0.5) * TREE_JITTER;
      if (field.at(x, z) < TREE_COAST_CLEAR) continue; // sea, shore and the beach band
      const dens = TREE_DENSITY[zoneAt(x, z)] ?? 0;
      if (dens <= 0 || hash(gi, gj, 3) >= dens) continue;
      const y = hillHeight(x, z);
      if (y > TREE_LINE) continue;
      if (wet(x, z)) continue;
      if (nearestRoad(x, z).dist < TREE_ROAD_CLEAR) continue;
      lots = lots ?? lotsAround(cx, cz);
      if (inLots(lots, x, z, TREE_LOT_CLEAR)) continue;
      const tower = radioTowerSite();
      if (tower && Math.hypot(x - tower.x, z - tower.z) < 14) continue;
      out.push({ x, z, y, scale: 0.8 + hash(gi, gj, 4) * 0.55, yaw: hash(gi, gj, 5) * Math.PI * 2, tint: 0.85 + hash(gi, gj, 6) * 0.3 });
    }
  }
  treeCache.set(key, out);
  return out;
}

let radio: { x: number; z: number } | null | undefined;

/** The radio tower of Hilltop (null if no spot qualifies). */
export function radioTowerSite(): { x: number; z: number } | null {
  if (radio !== undefined) return radio;
  radio = null; // (also stops a recursive call while the search runs)
  const rect = ZONE_RECTS.find((z) => z.zone === 'hills')!.rect;
  const mx = (rect[0] + rect[1]) / 2;
  const mz = (rect[2] + rect[3]) / 2;
  const field = coastField();
  for (let r = 0; r <= 220; r += 10) {
    const steps = r === 0 ? 1 : 16;
    for (let a = 0; a < steps; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const x = Math.round(mx + Math.cos(ang) * r);
      const z = Math.round(mz + Math.sin(ang) * r);
      if (zoneAt(x, z) !== 'hills') continue;
      if (field.at(x, z) < 60 || wet(x, z)) continue;
      if (nearestRoad(x, z).dist < 30) continue;
      const [cx, cz] = cellIndex(x, z);
      if (inLots(lotsAround(cx, cz), x, z, 16)) continue;
      radio = { x, z };
      return radio;
    }
  }
  return radio;
}

/** The lighthouse: the middle of the lighthouse islet (null if that were not land). */
export function lighthouseSite(): { x: number; z: number } | null {
  const [x, z] = districtCentre('lighthouse');
  return isLand(x, z) ? { x, z } : null;
}

export interface BeachProp {
  kind: 'umbrella' | 'towel' | 'lifeguard';
  x: number;
  z: number;
  yaw: number;
  colour: number;
}

const UMBRELLA_COLOURS = [0xe8453c, 0xf2c230, 0x2f86d6, 0xffffff, 0x35b36b];
let beach: BeachProp[] | undefined;

/** Umbrellas with a towel beside each, and one lifeguard hut, on the sand of the beach rectangle (deterministic). */
export function beachProps(): BeachProp[] {
  if (beach) return beach;
  const out: BeachProp[] = [];
  const rect = ZONE_RECTS.find((z) => z.zone === 'beach')!.rect;
  const field = coastField();
  const spots: [number, number][] = [];
  let umbrellas = 0;
  let guard = false;
  for (let i = 0; i < 700 && (umbrellas < 9 || !guard); i++) {
    const x = rect[0] + hash(i, 1, 11) * (rect[1] - rect[0]);
    const z = rect[2] + hash(i, 2, 11) * (rect[3] - rect[2]);
    const d = field.at(x, z);
    if (d < 18 || d > 58 || !isLand(x, z) || zoneAt(x, z) !== 'beach') continue;
    if (wet(x, z) || nearestRoad(x, z).dist < 14) continue;
    if (spots.some(([sx, sz]) => Math.hypot(sx - x, sz - z) < 9)) continue;
    const [cx, cz] = cellIndex(x, z);
    if (inLots(lotsAround(cx, cz), x, z, 8)) continue;
    spots.push([x, z]);
    const yaw = hash(i, 3, 11) * Math.PI * 2;
    if (!guard && umbrellas >= 3 && d < 32) {
      guard = true;
      out.push({ kind: 'lifeguard', x, z, yaw: 0, colour: 0xe8453c });
    } else if (umbrellas < 9) {
      umbrellas++;
      const colour = UMBRELLA_COLOURS[umbrellas % UMBRELLA_COLOURS.length];
      out.push({ kind: 'umbrella', x, z, yaw, colour });
      out.push({ kind: 'towel', x: x + Math.cos(yaw) * 1.6, z: z + Math.sin(yaw) * 1.6, yaw, colour: UMBRELLA_COLOURS[(umbrellas + 2) % UMBRELLA_COLOURS.length] });
    }
  }
  beach = out;
  return out;
}

let buoys: { x: number; z: number }[] | undefined;

/** Up to 6 buoys floating 45 to 75 m off the shore, at least 140 m apart (deterministic). */
export function buoySites(): { x: number; z: number }[] {
  if (buoys) return buoys;
  const out: { x: number; z: number }[] = [];
  const field = coastField();
  for (let i = 0; i < 2500 && out.length < 6; i++) {
    const x = WORLD.minX + hash(i, 1, 21) * WORLD.width;
    const z = WORLD.minZ + hash(i, 2, 21) * WORLD.depth;
    const d = field.at(x, z);
    if (d > -45 || d < -75) continue;
    if (out.some((b) => Math.hypot(b.x - x, b.z - z) < 140)) continue;
    out.push({ x, z });
  }
  buoys = out;
  return out;
}
