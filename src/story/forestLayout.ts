/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vec2 } from './types';

/**
 * Where everything is in Level 1, "The Forgotten Forest" (x east, z south, walkable bounds +-42).
 * One source of truth: ForestBuilder.ts builds the map from it, episodeLP1.ts (the mission script) reads its
 * targets from it, and tests/forest.test.ts checks that every spot can be reached. Map code and mission code
 * never share anything else. See Docs/level1-forest-map.md for the picture.
 *
 *   z  42..30   Spawn clearing (hero starts at the south edge, the King sends him off)
 *   z  26       Forest entrance: a log archway on the path
 *   z  22..10   Winding dirt path through dense forest, with two side trails:
 *                 west to the Wooden Sword clearing (-10,16), then on to the hidden Supply Cave (x -35..-23)
 *   z   9..-13  Goblin Camp around the path (tents, crates, barrels, campfire with a smoke column)
 *   z -15..-21  River, crossed by an old wooden bridge at x = 0 (starts broken)
 *   z -23..-39  Forest Guardian arena (stone ring), Ancient Key altar on its west side
 *   z -40       Exit gate between two towers, with a tall glowing beacon (the landmark), leads to Level 2
 */
export const FOREST = {
  bounds: 42,
  spawn: [0, 38] as Vec2,
  king: [2.6, 35] as Vec2,
  entrance: [0, 24] as Vec2,

  /** Centre line of the main dirt path, south to north. */
  path: [[0, 41], [0, 30], [0, 26], [4, 21], [7, 15], [4, 10], [6, 6], [6, 0], [4, -6], [2, -10], [0, -14]] as Vec2[],
  /** Side trail from the path to the sword clearing, then on to the cave mouth. */
  swordTrail: [[7, 15], [0, 16], [-6, 16.5], [-10, 16.5]] as Vec2[],
  caveTrail: [[-10, 16.5], [-16, 15], [-22, 14]] as Vec2[],

  sword: { clearing: [-10, 16.5] as Vec2, radius: 6.5, stump: [-11, 17.4] as Vec2, target: [-8.4, 16.6] as Vec2 },

  cave: {
    /** Interior floor, x0..x1 by z0..z1; the mouth is a 4 m gap in the east wall at z 12..16. */
    room: { x0: -34.6, x1: -23.6, z0: 9.6, z1: 18.4 },
    mouth: [-22.5, 14] as Vec2,
    chest: [-31.4, 14] as Vec2,
    potionTarget: [-29.4, 14] as Vec2,
  },

  camp: {
    center: [6, -2] as Vec2,
    fire: [10.5, -2] as Vec2,
    /** Fixed goblin spawn points (visible from the start: they guard the camp). */
    goblins: { g1: [9.5, 2.5] as Vec2, g2: [9, -6.5] as Vec2, g3: [0, -6.5] as Vec2 },
    /** Where the hero walks to before each fight starts (within 3.4 m of the goblin). */
    fightTargets: { g1: [7, 3.4] as Vec2, g2: [7.2, -5.6] as Vec2, g3: [2.4, -6.8] as Vec2 },
  },

  river: { z0: -21, z1: -15 },
  bridge: {
    x: 0,
    /** South end of the broken span: the hero stops here, the gap starts 0.6 m further north. */
    edgeTarget: [0, -15.6] as Vec2,
    gap: { z0: -19.8, z1: -16.2 },
    /** North bank, after the bridge is repaired. */
    across: [0, -23.4] as Vec2,
  },

  arena: {
    center: [0, -31] as Vec2,
    radius: 8,
    entry: [0, -26.5] as Vec2,
    /** Fixed Forest Guardian spawn point, facing south toward the bridge. */
    guardian: [0, -32] as Vec2,
  },

  key: { altar: [-5.6, -35.4] as Vec2, target: [-3.8, -34.4] as Vec2 },

  exit: { gate: [0, -40] as Vec2, target: [0, -38.4] as Vec2, beyond: [0, -41.2] as Vec2 },
};
