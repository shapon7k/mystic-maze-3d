import type { Vec2 } from './types';
import type { WorldSpec } from './worldgen';

/**
 * Where everything is in the open world "The Emerald Realm" (scene `realm`; x east, z south).
 * 6 x 6 chunks (96 x 96 m) closed by a border wall. The hero starts at the Spawn campfire and may visit three places in any order.
 */
export const REALM = {
  seed: 20261105,
  chunks: 6,
  water: 4,
  borderHeight: 26,
  /** Walkable half extent (the border wall starts at 47). */
  bounds: 46,
  spawn: [0, 0] as Vec2,
  hero: [0, 3] as Vec2,
  kiko: [2, 3] as Vec2,
  goals: {
    lookout: { at: [-26, -26] as Vec2, radius: 2.6, label: 'Lookout Hill' },
    camp: { at: [16, 14] as Vec2, radius: 2.6, label: 'Lake Camp' },
    tower: { at: [-24, 22] as Vec2, radius: 2.6, label: 'Ruined Watchtower' },
  },
  lake: { x: 33, z: 26, r: 7 },
  /** Mobs waiting near the goals (idle until the hero comes close). */
  mobs: {
    z1: { at: [-18, 17] as Vec2, kind: 'zombie' as const },
    z2: { at: [-29, 27] as Vec2, kind: 'zombie' as const },
    z3: { at: [22, 19] as Vec2, kind: 'zombie' as const },
    z4: { at: [10, 8] as Vec2, kind: 'zombie' as const },
    sk1: { at: [-21, -21] as Vec2, kind: 'skeleton' as const },
  },
};

export const REALM_SPEC: WorldSpec = {
  seed: REALM.seed,
  chunks: REALM.chunks,
  waterLevel: REALM.water,
  borderHeight: REALM.borderHeight,
  lakes: [REALM.lake],
  sites: [
    { x: REALM.spawn[0], z: REALM.spawn[1], r: 5.5, h: 7 },
    { x: REALM.goals.lookout.at[0], z: REALM.goals.lookout.at[1], r: 3.5, h: 13 },
    { x: REALM.goals.camp.at[0], z: REALM.goals.camp.at[1], r: 4.5, h: REALM.water + 2 },
    { x: REALM.goals.tower.at[0], z: REALM.goals.tower.at[1], r: 5, h: 8 },
  ],
};
