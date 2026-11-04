/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import type { Vec2 } from './types';

/**
 * Where everything is in Level 6 "The Final Battle" (scene `crystal`; x east, z south, bounds +-42).
 * Surface plaza of the castle ruins (open sky, z 25..41) -> cave mouth (z 25) -> tunnel (z 24..11) -> Crystal Cavern (z 10..-28).
 * The Magic Crystal floats at CRYSTAL, three Seals stand around it, lava moats run along both side walls.
 * The battle is underground; the Ending is played on the plaza.
 */
const CRYSTAL_AT: Vec2 = [0, -14];
const R = 5.2;
const seal = (deg: number): Vec2 => [Math.round((CRYSTAL_AT[0] + Math.cos((deg * Math.PI) / 180) * R) * 100) / 100, Math.round((CRYSTAL_AT[1] + Math.sin((deg * Math.PI) / 180) * R) * 100) / 100];

export const CRYSTAL = {
  bounds: 42,
  crystal: CRYSTAL_AT,
  sealRadius: R,
  /** Seal prop positions (bseal1 front, bseal2 back-left, bseal3 back-right). */
  seals: { 1: seal(90), 2: seal(210), 3: seal(330) },
  /** Where the hero stands to strike each seal. */
  sealTargets: { 1: [0, -9.2] as Vec2, 2: [-4.5, -16.2] as Vec2, 3: [4.5, -16.2] as Vec2 },
  hero: [0, 13] as Vec2,
  lily: [-1.6, 14] as Vec2,
  enter: [0, 4] as Vec2,
  dodge: { east: [6, -9.2] as Vec2, west: [-6, -9.2] as Vec2 },
  malgrath: [0, -18.6] as Vec2,
  finalStrike: [0, -11.8] as Vec2,
  /** Arena interior and tunnel interior. */
  arena: { x0: -11, x1: 11, z0: -28, z1: 10 },
  tunnel: { half: 3, z0: 11, z1: 24 },
  /** Plaza, ending positions. */
  plaza: { x0: -16, x1: 16, z0: 25, z1: 41 },
  gate: { z: 41.2, half: 3 },
  ending: {
    hero: [-1.4, 27.5] as Vec2,
    lily: [1.4, 27.5] as Vec2,
    heroTo: [-1.2, 33.5] as Vec2,
    lilyTo: [1.2, 33.5] as Vec2,
    king: [0, 39.4] as Vec2,
    kingTo: [0, 36.4] as Vec2,
    v1: [-5, 38.6] as Vec2,
    v2: [5, 39] as Vec2,
    v3: [-8.5, 38.2] as Vec2,
  },
};
