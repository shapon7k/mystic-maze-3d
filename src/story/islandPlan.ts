/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { START } from '../world/worldPlan';

/** The player's car, parked beside the start of the island (pure data: the episode and IslandBuilder both read it). */
export const ISLAND_CAR = { at: [START.x + 9, START.z + 2] as [number, number], yaw: Math.PI / 2 };
