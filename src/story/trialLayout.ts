/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vec2 } from './types';

/**
 * Where everything is in "Trial Chambers" (Minecraft Basics, scene `trial`; x east, z south, bounds +-42). Underground, one storey, ceiling 6.
 * C1 entry corridor (z 41..26) -> door1 (z 25.5) -> Room A, zombie trial (z 25..7) -> door2 (z 6.5) -> C2 (z 6..-5)
 * -> Room B, ominous trial (z -6..-24) -> door3 (z -24.5) -> Vault chamber (z -25..-38).
 * Vault 1 is an alcove of Room A; the Ominous Vault stands at the far end of the chamber.
 */
export const TRIAL = {
  bounds: 42,
  spawn: [0, 39] as Vec2,
  kiko: [1.6, 37] as Vec2,
  shell: { x0: -11, x1: 11, z0: -39, z1: 42 },
  door1: { z: 25.5, half: 1.5, target: [0, 27.8] as Vec2 },
  roomA: { x0: -10, x1: 10, z0: 7, z1: 25 },
  door2: { z: 6.5, half: 1.5, target: [0, 8.6] as Vec2 },
  roomB: { x0: -10, x1: 10, z0: -24, z1: -6 },
  door3: { z: -24.5, half: 1.5, target: [0, -22.4] as Vec2 },
  chamber: { x0: -8, x1: 8, z0: -38, z1: -25, enter: [0, -27.5] as Vec2 },
  spawnerA: { at: [0, 16] as Vec2, target: [0, 20.4] as Vec2, hero: [0, 20.4] as Vec2 },
  spawnerB: { at: [0, -15] as Vec2, target: [0, -11.4] as Vec2, hero: [0, -11.4] as Vec2 },
  vault1: { at: [9.3, 16] as Vec2, target: [7.4, 16] as Vec2 },
  vault2: { at: [0, -36.6] as Vec2, target: [0, -34.2] as Vec2 },
  vaultRadius: 2,
  /** Trial A: zombies start (hidden) and walk to `to` beside the hero. */
  zombies: {
    z1: { from: [-7, 13] as Vec2, to: [-2.2, 18.4] as Vec2 },
    z2: { from: [7, 13] as Vec2, to: [2.2, 18.4] as Vec2 },
    z3: { from: [-5, 9] as Vec2, to: [-3.2, 18.8] as Vec2 },
    z4: { from: [5, 9] as Vec2, to: [3.2, 18.8] as Vec2 },
    z5: { from: [8.5, 21] as Vec2, to: [1.8, 19.2] as Vec2 },
    z6: { from: [-4, -20] as Vec2, to: [-2.4, -13.2] as Vec2 },
    z7: { from: [4, -20] as Vec2, to: [2.4, -13.2] as Vec2 },
  },
  /** Trial B: Bogged skeletons shoot from where they appear. */
  bogged: { skb1: [-8, -17] as Vec2, skb2: [8, -17] as Vec2, skb3: [0, -21] as Vec2 },
};
