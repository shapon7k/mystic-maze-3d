/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vec2 } from './types';

/**
 * Where everything is in "Secret of the Desert Temple" (Minecraft Basics, scene `temple`, dusk; x east, z south, bounds +-42).
 * Dune trail (0,41) -> temple entrance (z 4) -> Hall (x -4..4) with a West room (chest1: Temple Key), an East room
 * (chest2, husk ambush) and, behind the Vault door (z -10.3), the Treasure chamber with the pressure plate and chests 3-5.
 */
export const TEMPLE = {
  bounds: 42,
  spawn: [0, 39] as Vec2,
  kiko: [2.4, 37] as Vec2,
  trail: [[0, 41], [0, 32], [1.5, 22], [0, 14], [0, 8]] as Vec2[],
  shell: { x0: -11, x1: 11, z0: -19, z1: 4 },
  entrance: { half: 1.75, target: [0, 9.4] as Vec2 },
  hall: { x0: -4, x1: 4, z0: -10, z1: 3, enter: [0, 0.5] as Vec2 },
  /** Doorways in the hall's side walls (z range). */
  sideDoor: [-4, -1] as [number, number],
  westRoom: { enter: [-6.8, -2.5] as Vec2 },
  eastRoom: { enter: [6.8, -2.5] as Vec2 },
  vaultDoor: { z: -10.3, half: 1.5, target: [0, -8.4] as Vec2 },
  chamber: { x0: -6, x1: 6, z0: -18, z1: -11, enter: [0, -12.2] as Vec2 },
  plate: [0, -14] as Vec2,
  exit: [0, 9] as Vec2,
  chests: {
    1: { chest: [-9.4, -1] as Vec2, target: [-7.9, -1] as Vec2 }, // West room: Temple Key
    2: { chest: [9.4, -1] as Vec2, target: [7.9, -1] as Vec2 }, // East room: Health Potion
    3: { chest: [-5.3, -14.5] as Vec2, target: [-3.8, -14.5] as Vec2 }, // Diamond
    4: { chest: [5.3, -14.5] as Vec2, target: [3.8, -14.5] as Vec2 }, // Golden Apple
    5: { chest: [0, -17.2] as Vec2, target: [0, -15.4] as Vec2 }, // Ender Pearl
  },
  chestRadius: 1.7,
  /** Husks: outside the entrance (h1, h2) and in the East room (h3, h4). */
  husks: {
    h1: { from: [-6, 9] as Vec2, to: [-2.6, 8] as Vec2 },
    h2: { from: [6, 9] as Vec2, to: [2.6, 8] as Vec2 },
    h3: { from: [8.6, -7.4] as Vec2, to: [7.6, -4.2] as Vec2 },
    h4: { from: [8.6, -5.2] as Vec2, to: [8.2, -2.4] as Vec2 },
  },
  heroEntrance: [0, 9.4] as Vec2,
  heroEast: [6.4, -1.5] as Vec2,
};
