/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { buildLots, lotCentre, type Lot } from '../world';
import type { KitPlacement } from './KitCity';

/**
 * WHICH KIT BUILDING STANDS ON WHICH LOT (session S8 of Docs/city-map-plan.md). Pure and deterministic: a lot always gets the same buildings, so tests
 * can check it and the minimap can list every building without building any mesh. The models are the old city's (KitCity.ts): the keys below must
 * all be in `KIT_KEYS` (tests/islandBuildings.test.ts checks).
 *
 *  - Downtown small lots (11 m): offices and hotels in the middle, shops and public buildings further out; big lots (22 m): mall, hospital, town hall,
 *    research centre (like the old `kitBlockPlan`, with the same dice, so a Downtown block looks like it did in the old city).
 *  - Industrial lots: a factory or recycling plant. Port yards: warehouses in rows. Villas and Hilltop: one house per garden lot.
 *  - NOT built here: the five service places (hospital, police, clothes, safe house: `PlacesBuilder` draws them), and the reserved lots (school,
 *    lobby, house, park, plaza, helipad, tower, shop, airport, military base): they stay empty until their own sessions fill them.
 */

const SMALL_HOMES = ['casa_simples', 'casa_sobrado', 'casas_geminadas', 'predio_apartamentos'];
const SMALL_VILLAS = ['casa_simples', 'casa_sobrado', 'casas_geminadas'];
const SMALL_SHOPS = ['loja_esquina', 'mercado', 'restaurante', 'banco', 'hotel'];
const SMALL_TOWN = ['predio_alto', 'escritorio', 'banco', 'hotel', 'centro_tecnologia', 'biblioteca'];
const SMALL_PUBLIC = ['policia', 'bombeiros', 'posto_saude', 'biblioteca'];
const BIG_TOWN = ['shopping', 'hospital', 'prefeitura', 'centro_pesquisa'];
const BIG_WORK = ['fabrica', 'cooperativa_reciclagem'];
const PORT_SHED = 'galpao';

/** Every model key the plan can use (a test checks they exist in the kit). */
export const ISLAND_KIT_KEYS: readonly string[] = Array.from(
  new Set([...SMALL_HOMES, ...SMALL_VILLAS, ...SMALL_SHOPS, ...SMALL_TOWN, ...SMALL_PUBLIC, ...BIG_TOWN, ...BIG_WORK, PORT_SHED]),
);

/** Sites whose building is not a kit model: the old places (PlacesBuilder) and the lots kept free for later sessions. */
export const NOT_KIT_SITES: readonly string[] = [
  'hospital', 'police', 'clothes', 'safehouse', // drawn by PlacesBuilder
  'school', 'lobby', 'house', 'park', 'plaza', 'helipad', 'tower', 'shop', 'airport', 'military', // reserved
];

const hash = (a: number, b: number, c: number) => {
  const v = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return v - Math.floor(v);
};
const pick = <T,>(list: readonly T[], h: number): T => list[Math.floor(h * list.length) % list.length];

/** The yaw that turns a model (front = -z, i.e. north) so its front faces the lot's `facing` side (0 north, 90 east, 180 south, 270 west). */
export const yawOfFacing = (facing: number) => -(facing * Math.PI) / 180;

/** 1 in the middle of Downtown, 0 at its edge (the old city used the same idea for the choice of models). */
function downtownness(x: number, z: number): number {
  return Math.max(0, Math.min(1, 1 - Math.hypot(x, z) / 330));
}

/** The kit buildings of one lot (an empty list for the places and the reserved lots). Pure. */
export function planLot(lot: Lot): KitPlacement[] {
  if (lot.site && NOT_KIT_SITES.includes(lot.site)) return [];
  const [cx, cz] = lotCentre(lot);
  const w = lot.x1 - lot.x0;
  const d = lot.z1 - lot.z0;
  const hx = Math.round(cx);
  const hz = Math.round(cz);
  const yaw = yawOfFacing(lot.facing);
  switch (lot.zone) {
    case 'downtown': {
      const t = downtownness(cx, cz);
      if (w > 16) return [{ key: pick(BIG_TOWN, hash(hx, hz, 2)), x: cx, z: cz, yaw, big: true }];
      const h = hash(hx, hz, 10);
      const list = t > 0.55 ? SMALL_TOWN : t > 0.3 ? (h < 0.5 ? SMALL_SHOPS : SMALL_PUBLIC) : h < 0.55 ? SMALL_HOMES : SMALL_PUBLIC;
      return [{ key: pick(list, hash(hx, hz, 20)), x: cx, z: cz, yaw, big: false }];
    }
    case 'industrial':
      return [{ key: pick(BIG_WORK, hash(hx, hz, 2)), x: cx, z: cz, yaw, big: true }];
    case 'port': {
      // warehouses in a row, 22 m apart, as many as fit (11 m wide each, 3 m gap), turned to the long side of the yard
      const alongX = w >= d;
      const n = Math.max(1, Math.floor((alongX ? w : d) / 14));
      const out: KitPlacement[] = [];
      for (let i = 0; i < n; i++) {
        const o = (i - (n - 1) / 2) * 14;
        out.push({ key: PORT_SHED, x: alongX ? cx + o : cx, z: alongX ? cz : cz + o, yaw, big: false });
      }
      return out;
    }
    case 'villas':
    case 'hills':
      return [{ key: pick(SMALL_VILLAS, hash(hx, hz, 20)), x: cx, z: cz, yaw, big: false }];
    default:
      return [];
  }
}

/** The plan of every lot of the island (all lots, in lot order). */
export function islandKitPlan(): { lot: Lot; placements: KitPlacement[] }[] {
  return buildLots().map((lot) => ({ lot, placements: planLot(lot) }));
}

/** Half size (m) of a placement's collider box, as `kitColliders` uses. */
const HALF = { small: 5.5, big: 11 } as const;

/** [x0, z0, x1, z1] of every kit building of the island for the minimap. */
export function islandBuildingRects(): number[][] {
  const out: number[][] = [];
  for (const { placements } of islandKitPlan()) {
    for (const p of placements) {
      const h = p.big ? HALF.big : HALF.small;
      out.push([p.x - h, p.z - h, p.x + h, p.z + h]);
    }
  }
  return out;
}
