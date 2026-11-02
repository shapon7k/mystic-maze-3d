/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vec2 } from './types';

/** One ruined house: footprint, which wall has the doorway, and where along that wall (x for n/s walls, z for e/w). */
export interface HouseDef {
  x0: number;
  x1: number;
  z0: number;
  z1: number;
  door: 'n' | 's' | 'e' | 'w';
  at: number;
  seed: number;
}

/**
 * Where everything is in Level 2, "The Abandoned Village" (x east, z south, walkable bounds +-42).
 * ForestBuilder-style rule: AbandonedVillageBuilder.ts builds the map from this file, episodeLP2.ts reads its
 * targets from it, tests/abandoned.test.ts checks every spot is reachable. Picture: Docs/level2-abandoned-village-map.md.
 *
 *   z  42..30   South approach: dead trees, broken fence, the hero starts at (0, 40)
 *   z  27       Village entrance: a crooked wooden arch with a torn banner
 *   z  26..-34  Main street (x = 0), ruined houses on both sides
 *   z  12..-4   Plaza with a dry well: the three monsters wait here
 *   x -12, z -3 Wounded soldier beside his camp-fire, in front of the old barracks
 *   x 11..17    Market shed with the Health Potion chest (11.6, -3)
 *   x 24, z -20 Graveyard (decoration);  x -24, z -24 ruined chapel (decoration)
 *   z -26       Map square: stone ring, ruined watchtower, the chest with the secret Map and the Steel Sword
 *   z -36       North gate (always open), tall lantern pole as the landmark: the exit to Level 3
 */
export const ABANDONED = {
  bounds: 42,
  spawn: [0, 40] as Vec2,
  entrance: [0, 22] as Vec2,
  arch: [0, 27] as Vec2,

  plaza: { center: [0, 4] as Vec2, radius: 8 },
  well: [4, 3] as Vec2,

  soldier: { pos: [-12, -2.8] as Vec2, target: [-9.6, -1.8] as Vec2, radius: 2.8, fire: [-14.2, -1] as Vec2 },
  /** Fixed monster spawn points (hidden until the fight, like before). */
  monsters: { z1: [5, 9] as Vec2, z2: [-6, 6] as Vec2, sk1: [-3, -2] as Vec2 },
  /** Where the hero stands before each fight. */
  fightFrom: { z2: [-9.6, -1.8] as Vec2, sk1: [-6, 4.4] as Vec2, z1: [3.5, 6] as Vec2 },

  shed: { x0: 11, x1: 17, z0: -6, z1: 0 },
  potion: { chest: [11.6, -3] as Vec2, target: [9.5, -3] as Vec2, radius: 2.6 },

  mapSquare: { center: [0, -26] as Vec2, radius: 6 },
  /** The chest that holds the secret Map and the Steel Sword. */
  mapChest: { chest: [0, -29.4] as Vec2, target: [0, -26.8] as Vec2, radius: 3 },
  watchtower: [-9, -27] as Vec2,

  gate: { z: -36, exit: [0, -35] as Vec2, beyond: [0, -38.5] as Vec2 },

  houses: [
    { x0: -18, x1: -10, z0: 14.5, z1: 21.5, door: 'e', at: 18, seed: 1 }, // west row
    { x0: -19, x1: -11, z0: 6, z1: 12, door: 'e', at: 9, seed: 2 },
    { x0: -23, x1: -15, z0: -11.5, z1: -4.5, door: 's', at: -19, seed: 3 }, // old barracks, soldier lies in front of it
    { x0: -19, x1: -11, z0: -22, z1: -15, door: 'e', at: -18.5, seed: 4 },
    { x0: 10, x1: 18, z0: 15.5, z1: 22.5, door: 'w', at: 19, seed: 5 }, // east row
    { x0: 11, x1: 19, z0: 7, z1: 13, door: 'w', at: 10, seed: 6 },
    { x0: 12, x1: 20, z0: -16.5, z1: -9.5, door: 'w', at: -13, seed: 7 },
    { x0: 12, x1: 20, z0: -24, z1: -18, door: 'w', at: -21, seed: 8 },
  ] as HouseDef[],
};
