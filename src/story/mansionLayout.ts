/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vec2 } from './types';

/**
 * Where everything is in "Raid on Woodland Mansion!" (Minecraft Basics, scene `mansion`; x east, z south, bounds +-42).
 * MansionBuilder.ts builds the map from this file, episodeMansion.ts reads its targets from it, tests/mansion.test.ts checks them.
 * Picture: Docs/woodland-mansion-map.md.
 *
 *   z  41..16  Dark-oak forest, a dirt trail winds north to the mansion (hero starts at (0, 40))
 *   z  16..13  Porch with steps and lantern posts; front door (double, dark oak) at z = 12.5
 *   Mansion footprint x -22..22, z 13..-26 (outer walls 1 m thick, inside faces x +-21, z 12 and -25), one storey, stepped roof:
 *     centre   Great hall (x -6..6, z 12..-12): red carpet, pillars; Evoker's chamber behind an iron door (z -12.5)
 *     west     Library (front, x -21..-7, z 12..0), Armory (x -21..-7, z -1..-12), Barracks (back, via the armory)
 *     east     Dining room (front), Kitchen (middle), Treasure room (back, via the kitchen)
 */
export const MANSION = {
  bounds: 42,
  spawn: [0, 40] as Vec2,
  kiko: [3.4, 37] as Vec2,
  trail: [[0, 41], [1.5, 33], [-1.5, 26], [0, 18], [0, 14]] as Vec2[],
  trailEnd: [0, 24] as Vec2,

  /** Inside faces of the outer walls. */
  shell: { x0: -21, x1: 21, z0: -25, z1: 12 },
  frontDoor: { z: 12.5, half: 2, target: [0, 15.2] as Vec2 },
  hall: { x0: -6, x1: 6, z0: -12, z1: 12, enter: [0, 8] as Vec2 },
  /** Doorways in the hall's side walls (x = +-6.5), as z ranges. */
  hallDoors: { front: [4.5, 7.5], middle: [-8, -5] } as Record<string, [number, number]>,
  /** Doorways to the back rooms (x ranges in the z = -12.5 walls). */
  backDoors: { west: [-15.5, -12.5], east: [12.5, 15.5] },
  evokerDoor: { z: -12.5, half: 1.4, target: [0, -10.6] as Vec2 },
  chamber: { x0: -6, x1: 6, z0: -25, z1: -13, enter: [0, -15.5] as Vec2 },

  /** Fixed spawn points (hidden until the story brings them in). */
  foes: { v1: [-3, -3] as Vec2, v2: [3, -3] as Vec2, v3: [4, -17] as Vec2, evoker: [0, -20] as Vec2 },
  fightFrom: { v1: [0, 4] as Vec2, v2: [0, 1] as Vec2, v3: [0, -14.5] as Vec2, evoker: [0, -14.5] as Vec2 },

  chests: {
    1: { chest: [-19.4, 10.5] as Vec2, target: [-16.8, 10.5] as Vec2 }, // library: the Iron Key
    2: { chest: [19.4, 10.5] as Vec2, target: [16.8, 10.5] as Vec2 }, // dining room: Golden Apple
    3: { chest: [-4, -23.6] as Vec2, target: [-3.4, -22.3] as Vec2 }, // Evoker's chamber: Totem of Undying
  } as Record<1 | 2 | 3, { chest: Vec2; target: Vec2 }>,
  chestRadius: 1.6,
  leave: [0, 15.2] as Vec2,
};
