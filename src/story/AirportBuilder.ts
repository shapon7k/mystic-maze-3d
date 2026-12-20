/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { AabbCollider } from './VillageBuilder';

/**
 * THE AIRPORT at the south edge of the City map (assets/city/airport/GLB/airport_full.glb, one glTF with 13 parts).
 *
 * The model (measured from the file): 260 x 180 m, x -130..130, z -90..90, y -1..36.9. The LAND side is the north (z < 0: parking road and
 * tree rows at z -78..-51 / -84 / -60, the terminal at z -52..-12.5, the control tower, the hangar), the AIR side the south (apron z -28..50,
 * runway z 38.7..71.3, x +-125). Three planes, two trucks, no animation, no textures (flat colours).
 *
 * It is placed at scale 0.4 (104 x 72 m: a plane is about 11 m long, a car 4.2 m, the tower 15 m) with its land side facing the city, between
 * the avenue z = 200 and the south wall: model origin at (0, 241), so the airport covers x -52..52, z 205..277 (`AIRPORT.rect`).
 * That area holds 8 city blocks (cells i -2..1, j 5..6): `CityBuilder` leaves them out (a lawn instead). The avenues that cross it (x -40 / 0 / 40 and
 * z 240) are covered by the airport ground (`AIRPORT.y`, 10 cm above the road), and the scripted traffic and pedestrians are hidden while they are inside.
 *
 * Solid: terminal, control tower, hangar, the two trucks, the three planes (fuselage + wings) and the 25 trees, as 2D boxes (`airportColliders`).
 * Everything else (runway, apron, parking) is open ground the hero and the cars can cross.
 */
export const AIRPORT = {
  scale: 0.4,
  center: [0, 241] as [number, number],
  /** Ground height inside the airport (the model's grass top). */
  y: 0.1,
  /** World rectangle [minX, minZ, maxX, maxZ] = the model's 260 x 180 m scaled. */
  rect: [-52, 205, 52, 277] as [number, number, number, number],
  /** Lawn colour of the city blocks that the airport takes over (the model's own grass). */
  lawn: 0x548c45,
};

/** True when (x, z) is inside the airport rectangle (grown by `pad` metres). */
export function inAirport(x: number, z: number, pad = 0): boolean {
  const r = AIRPORT.rect;
  return x > r[0] - pad && x < r[2] + pad && z > r[1] - pad && z < r[3] + pad;
}

/** True when the rectangle overlaps the airport (used for the city blocks it replaces). */
export function airportCovers(x0: number, z0: number, x1: number, z1: number): boolean {
  const r = AIRPORT.rect;
  return x1 > r[0] && x0 < r[2] && z1 > r[1] && z0 < r[3];
}

/** [minX, maxX, minZ, maxZ] in the model's own space (metres, before scaling). */
type M = [number, number, number, number];

/** Buildings: terminal, control tower, hangar (also drawn on the minimap). */
const BUILDINGS: M[] = [
  [-42, 32, -52, -12.5],
  [-60.6, -49.4, -43.6, -32.4],
  [80, 116, -32, -4],
];
/** Vehicles: fuel truck, baggage truck, and the three planes as fuselage + wings (the plane on the runway lies along x). */
const VEHICLES: M[] = [
  [31.4, 38.6, 2.2, 7.8],
  [-47.4, -42.6, -3.7, 3.7],
  [-27.1, -22.9, -10.8, 16.5],
  [-38, -12, -1, 16],
  [12.9, 17.1, -10.8, 16.5],
  [2, 28, -1, 16],
  [-79.5, -52.2, 53, 57],
  [-70, -61, 42, 68],
];
/** The 25 tree trunks (x, z): a row of 16 at z -84 and a row of 9 at z -60. */
const TREES: [number, number][] = [
  ...Array.from({ length: 16 }, (_, k): [number, number] => [-120 + 16 * k, -84]),
  ...Array.from({ length: 9 }, (_, k): [number, number] => [-110 + 13 * k, -60]),
];

const toWorld = (m: M, centre: [number, number]): AabbCollider => {
  const [cx, cz] = centre;
  const s = AIRPORT.scale;
  return { minX: cx + s * m[0], maxX: cx + s * m[1], minZ: cz + s * m[2], maxZ: cz + s * m[3] };
};

/** Permanent colliders of the airport (world coordinates). `centre` = where the model's origin stands (the old city's by default, the island's in S9). */
export function airportColliders(centre: [number, number] = AIRPORT.center): AabbCollider[] {
  const [cx, cz] = centre;
  const s = AIRPORT.scale;
  const trees = TREES.map(([x, z]): AabbCollider => ({ minX: cx + s * x - 0.35, maxX: cx + s * x + 0.35, minZ: cz + s * z - 0.35, maxZ: cz + s * z + 0.35 }));
  return [...BUILDINGS.map((m) => toWorld(m, centre)), ...VEHICLES.map((m) => toWorld(m, centre)), ...trees];
}

/** Footprints of the three buildings for the minimap: [minX, minZ, maxX, maxZ]. */
export function airportRects(centre: [number, number] = AIRPORT.center): number[][] {
  return BUILDINGS.map((m) => toWorld(m, centre)).map((c) => [c.minX, c.minZ, c.maxX, c.maxZ]);
}
