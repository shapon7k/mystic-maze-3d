/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vec2 } from './types';

/** A chest holding one Magic Rune: where it stands and where the hero walks to open it. */
export interface RuneChest {
  chest: Vec2;
  target: Vec2;
}

/**
 * Where everything is in Level 5, "Rescue the Princess": the inside of Malgrath's Tower (x east, z south, bounds +-42).
 * TowerBuilder.ts builds the map from this file, episodeLP5.ts reads its targets from it, tests/tower.test.ts checks them.
 * Picture: Docs/level5-tower-map.md.
 *
 *   z  41      Tower door (gap |x| < 2) with a small stone porch; the hero starts on the porch
 *   z  40..28  Entrance hall: six pillars with torches, banners, a purple carpet
 *   z  27.5    Doorway into the central corridor (x -5..5), which runs north to the cell block
 *   west/east  Four rooms off the corridor (door gaps at z 13..16 and z -10..-7):
 *                Library (west, north)  - Rune chest 1;  Storeroom (west, south) - decoration
 *                Armory  (east, north)  - Rune chest 2;  Crypt    (east, south) - Rune chest 3
 *   z  -22     Doorway into the cell block; the cell (x -4..4, z -33..-27) holds Princess Lily behind an iron door,
 *              with three rune slots on its front wall
 */
export const TOWER = {
  bounds: 42,
  spawn: [0, 41.5] as Vec2,
  enter: [0, 35] as Vec2,

  /** Outer shell, inside faces. */
  shell: { x0: -29, x1: 29, z0: -33, z1: 40 },
  corridorHalf: 5,
  rooms: {
    library: { x0: -29, x1: -6, z0: 1, z1: 27 },
    armory: { x0: 6, x1: 29, z0: 1, z1: 27 },
    storeroom: { x0: -29, x1: -6, z0: -21, z1: -1 },
    crypt: { x0: 6, x1: 29, z0: -21, z1: -1 },
  },
  /** Doorways in the corridor walls (z ranges) and the hall / cell-block walls (half width at x = 0). */
  sideDoors: [[13, 16], [-10, -7]] as [number, number][],
  hallDoor: { z: 27.5, half: 2.5 },
  northDoor: { z: -22, half: 2.5 },

  chests: {
    1: { chest: [-26.5, 3] as Vec2, target: [-26.5, 5.6] as Vec2 },
    2: { chest: [26.5, 25] as Vec2, target: [26.5, 22.4] as Vec2 },
    3: { chest: [26.5, -18.5] as Vec2, target: [26.5, -15.9] as Vec2 },
  } as Record<1 | 2 | 3, RuneChest>,
  chestRadius: 1.6,

  cell: { door: [0, -27] as Vec2, lily: [0, -30.5] as Vec2, slotsTarget: [0, -24.4] as Vec2, lilyOut: [0, -25.8] as Vec2, hero: [0, -20.4] as Vec2, lilyLeave: [0, -19] as Vec2 },
};
