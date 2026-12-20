/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { lotCentre, lotOfSite, type Lot } from '../world';
import { cbox, flatGeo, wallGeo } from './blockGeo';
import { buildSchool, type SchoolSign } from './SchoolBuilder';
import { houseColliders, houseFloors, houseUpperColliders } from './HouseInterior';
import { rng, type AabbCollider } from './VillageBuilder';

/**
 * THE HAND-BUILT PLACES OF THE ISLAND (session S8 of Docs/city-map-plan.md): the School, the walk-in House, the Park, the Plaza, the Tower, the Shop
 * and the Helipad, each on its named lot (src/world/lots.ts `site`). The old city drew them in the middle of a block; the lots of the island are
 * centred on the very same points, so the old builders (SchoolBuilder.ts, HouseInterior.ts) fit onto their lots without a change.
 *
 * `buildSpecial(lot, base)` returns the geometry, colliders and footprint of ONE lot (pure: no scene, no loading); IslandSpecials.ts streams them.
 * `base` = the height of the ground (ISLAND_CURB). The Car Garage has no lot (see the S8 Handoff): it stays in the old city.
 */

export const SPECIAL_SITES = ['school', 'house', 'park', 'plaza', 'tower', 'shop', 'helipad'] as const;
export type SpecialSite = (typeof SPECIAL_SITES)[number];
export const isSpecialSite = (s: string | undefined): s is SpecialSite => !!s && (SPECIAL_SITES as readonly string[]).includes(s);

/** A floor the hero stands higher on (house step and floor): `y` is relative to the ground. */
export type SpecialFloor = AabbCollider & { y: number };
export type HouseSpot = { x: number; z: number; yaw: number };

export interface SpecialParts {
  site: SpecialSite;
  /** Lit, vertex-coloured boxes. */
  stat: THREE.BufferGeometry[];
  /** Window walls (uv + vertex tint; they get the window material). */
  walls: THREE.BufferGeometry[];
  /** Unlit boxes (school lamps, screens). */
  glow: THREE.BufferGeometry[];
  signs: SchoolSign[];
  colliders: AabbCollider[];
  floors: SpecialFloor[];
  /** The glTF house to place (null for the other places). */
  house: HouseSpot | null;
  /** Footprint of the building for the minimap ([minX, minZ, maxX, maxZ]), null for lawns, the plaza and the helipad. */
  rect: number[] | null;
}

const WALL_COLOURS = [0xc9b79c, 0xa8b4c0, 0xb9a0a0, 0x9fb59f, 0xd6cdbd, 0x8f98a8];
const HOUSE_SHIFT = 3.5; // the house model's footprint centre lies this far in front of its origin
/** Half the side (m) of the Tower and the Shop. */
export const TOWER_HALF = 8;

const hash01 = (a: number, b: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453;
  return v - Math.floor(v);
};

/** The yaw of the walk-in house on its lot: the door (the model's +z side) looks toward the lot's `facing` side (0 north = -z, 180 south = +z). */
export const houseYaw = (facing: number) => ((180 - facing) * Math.PI) / 180;

/** Where the house model's origin stands for a lot. */
export function houseSpot(lot: Lot): HouseSpot {
  const [cx, cz] = lotCentre(lot);
  const yaw = houseYaw(lot.facing);
  return { x: cx - Math.sin(yaw) * HOUSE_SHIFT, z: cz - Math.cos(yaw) * HOUSE_SHIFT, yaw };
}

/** The minimap footprint of the special lot (null for the places that are only lawn or pavement). */
export function specialRect(lot: Lot): number[] | null {
  const [cx, cz] = lotCentre(lot);
  switch (lot.site) {
    case 'school':
      return [10, 12, 30, 32]; // SCHOOL (SchoolBuilder.ts): the old block 0,0, which this lot is centred on
    case 'house': {
      const s = houseSpot(lot);
      const sideways = Math.abs(Math.sin(s.yaw)) > 0.5;
      const ex = sideways ? 9.5 : 9;
      const ez = sideways ? 9 : 9.5;
      return [cx - ex, cz - ez, cx + ex, cz + ez];
    }
    case 'tower':
    case 'shop':
      return [cx - TOWER_HALF, cz - TOWER_HALF, cx + TOWER_HALF, cz + TOWER_HALF];
    default:
      return null;
  }
}

/** Every minimap footprint of the special places (pure, for the island map). */
export function specialRects(): number[][] {
  const out: number[][] = [];
  for (const site of SPECIAL_SITES) {
    const lot = lotOfSite(site);
    const r = lot ? specialRect(lot) : null;
    if (r) out.push(r);
  }
  return out;
}

/** The geometry of the special place on `lot` (null when the lot is not one of the seven). */
export function buildSpecial(lot: Lot, base: number): SpecialParts | null {
  const site = lot.site;
  if (!isSpecialSite(site)) return null;
  const [cx, cz] = lotCentre(lot);
  const y = base + 0.03; // lawns and pavement sit 3 cm above the ground
  const out: SpecialParts = { site, stat: [], walls: [], glow: [], signs: [], colliders: [], floors: [], house: null, rect: specialRect(lot) };
  // the lawn / paving area: the lot, 1 m in from the edge
  const ax0 = lot.x0 + 1;
  const az0 = lot.z0 + 1;
  const ax1 = lot.x1 - 1;
  const az1 = lot.z1 - 1;
  switch (site) {
    case 'school': {
      const school = buildSchool(base, rng(7));
      out.stat.push(...school.stat);
      out.glow.push(...school.glow);
      out.signs.push(...school.signs);
      out.colliders.push(...school.colliders);
      break;
    }
    case 'house': {
      // a UK style house (glTF, loaded by IslandSpecials) with a lawn and a garden wall; walk-in (HouseInterior.ts)
      out.stat.push(flatGeo(ax0, az0, ax1, az1, y, 0x55a040));
      const spot = houseSpot(lot);
      out.house = spot;
      out.colliders.push(...houseColliders(spot.x, spot.z, spot.yaw), ...houseUpperColliders(spot.x, spot.z, spot.yaw, base));
      out.floors.push(...houseFloors(spot.x, spot.z, spot.yaw));
      break;
    }
    case 'park': {
      out.stat.push(flatGeo(ax0, az0, ax1, az1, y, 0x4f9a3a));
      const r = rng(Math.floor(Math.abs(cx) * 7 + Math.abs(cz) * 13));
      for (let t = 0; t < 9; t++) {
        const x = ax0 + 2 + r() * (ax1 - ax0 - 4);
        const z = az0 + 2 + r() * (az1 - az0 - 4);
        if (Math.hypot(x - cx, z - cz) < 4) continue; // the fountain's place
        out.stat.push(cbox(0.7, 3, 0.7, x, base + 1.5, z, 0x5b3f22), cbox(3.2, 1.6, 3.2, x, base + 3.4, z, 0x3f8f2f), cbox(2, 1.4, 2, x, base + 4.8, z, 0x4aa036));
        out.colliders.push({ minX: x - 0.4, maxX: x + 0.4, minZ: z - 0.4, maxZ: z + 0.4 });
      }
      // paths and the fountain
      out.stat.push(flatGeo(cx - 1, az0, cx + 1, az1, y + 0.01, 0xcfc6b0), flatGeo(ax0, cz - 1, ax1, cz + 1, y + 0.01, 0xcfc6b0));
      out.stat.push(cbox(3, 0.5, 3, cx, base + 0.3, cz, 0xa0a4a8), cbox(1.2, 1.2, 1.2, cx, base + 1, cz, 0x4aa8ff));
      out.colliders.push({ minX: cx - 1.5, maxX: cx + 1.5, minZ: cz - 1.5, maxZ: cz + 1.5 });
      break;
    }
    case 'plaza': {
      out.stat.push(flatGeo(ax0, az0, ax1, az1, y, 0xcfc6b0));
      out.stat.push(flatGeo(cx - 6, cz - 6, cx + 6, cz + 6, y + 0.01, 0xb9b09a));
      out.stat.push(cbox(1.2, 6, 1.2, cx, base + 3, cz, 0xd8d8d8));
      out.colliders.push({ minX: cx - 0.6, maxX: cx + 0.6, minZ: cz - 0.6, maxZ: cz + 0.6 });
      break;
    }
    case 'tower':
    case 'shop': {
      const h0 = hash01(cx, cz);
      const shop = site === 'shop';
      // the tower fills most of its lot's height budget (maxH 40 m), the shop stays low
      const h = shop ? Math.min(lot.maxH, 5 + h0 * 5) : Math.min(lot.maxH, 24 + h0 * 14);
      const x0 = cx - TOWER_HALF;
      const x1 = cx + TOWER_HALF;
      const z0 = cz - TOWER_HALF;
      const z1 = cz + TOWER_HALF;
      out.stat.push(flatGeo(ax0, az0, ax1, az1, y, 0xb4b6b8)); // the pavement round it
      out.walls.push(wallGeo(x0, z0, x1, z1, h, WALL_COLOURS[Math.floor(h0 * WALL_COLOURS.length) % WALL_COLOURS.length], base));
      out.stat.push(cbox(x1 - x0 + 0.2, 0.4, z1 - z0 + 0.2, cx, base + h + 0.2, cz, 0x555a60));
      out.stat.push(cbox(2.2, 1.2, 2.2, cx, base + h + 1, cz, 0x7a7f86));
      out.colliders.push({ minX: x0, maxX: x1, minZ: z0, maxZ: z1 });
      break;
    }
    case 'helipad': {
      out.stat.push(flatGeo(ax0, az0, ax1, az1, y, 0x8d9096));
      out.stat.push(flatGeo(cx - 7, cz - 7, cx + 7, cz + 7, y + 0.02, 0x3f4349));
      out.stat.push(flatGeo(cx - 4.2, cz - 4.5, cx - 3.2, cz + 4.5, y + 0.04, 0xf2f2f2), flatGeo(cx + 3.2, cz - 4.5, cx + 4.2, cz + 4.5, y + 0.04, 0xf2f2f2), flatGeo(cx - 3.2, cz - 0.5, cx + 3.2, cz + 0.5, y + 0.04, 0xf2f2f2));
      break;
    }
  }
  return out;
}

/** Frees the geometries of a parts record. */
export function disposeSpecial(p: SpecialParts) {
  for (const g of [...p.stat, ...p.walls, ...p.glow, ...p.signs.map((s) => s.geo)]) g.dispose();
}
