/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { hillHeight } from './index';

/**
 * How high up the Mountains district an actor may go (metres of `hillHeight`). The foothills below this are walkable and driveable; the high
 * slopes above it are blocked (`Village.blockedAt` of the island, IslandBuilder.ts): the plan says the mountains are for flying and looking at,
 * not for driving. Roads and lots are exactly level (hillHeight = 0 there), so nothing a player needs is behind this line.
 *
 * `blockedAt` is one rule for the hero and for the cars, so the hero is stopped here too. To let him walk the whole mountain, the director would
 * have to ask for the hero and for vehicles separately (StoryDirector.ts) and only the cars would use `hillBlocked`.
 */
export const HILL_WALK_MAX = 10;

/** True on the high slopes of the Mountains (above HILL_WALK_MAX), where nobody can go on foot or by car. */
export function hillBlocked(x: number, z: number): boolean {
  return hillHeight(x, z) > HILL_WALK_MAX;
}
