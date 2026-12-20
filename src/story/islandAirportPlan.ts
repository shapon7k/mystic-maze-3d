/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { lotOfSite, lotCentre } from '../world';
import { AIRPORT, airportColliders, airportRects } from './AirportBuilder';

/**
 * THE ISLAND AIRPORT, the plan (session S9, pure data): the old city's Airport model (AirportBuilder.ts, 104 x 72 m at scale 0.4) moved onto the
 * reserved `airport` lot of the island (lot centre = the model's origin, so the model covers x -52..52, z -36..36 around it). Land side north
 * (-z), runway and air side south, a lawn all round. The parked propeller plane stands on the runway exactly where it stood in the old city
 * (offset (-8, +22) from the origin, nose toward +X), and the AI planes (AirTraffic.ts) fly their circuit around this centre.
 */

/** Where the model's origin stands on the island (the middle of the `airport` lot). */
export function islandAirportCentre(): [number, number] {
  const lot = lotOfSite('airport');
  if (!lot) throw new Error('the island has no airport lot');
  return lotCentre(lot);
}

/** The parked propeller plane: offset from the model origin, like the old city's `PLANE` (-8, 263) from (0, 241). */
export const PLANE_OFFSET: [number, number] = [-8, 22];
export const PLANE_HEADING = -Math.PI / 2;

export interface IslandAirportPlan {
  centre: [number, number];
  /** World rectangle [minX, minZ, maxX, maxZ] of the model. */
  rect: [number, number, number, number];
  plane: { x: number; z: number; heading: number };
  colliders: { minX: number; maxX: number; minZ: number; maxZ: number }[];
  /** Footprints of terminal, tower and hangar for the minimaps. */
  rects: number[][];
}

export function islandAirportPlan(): IslandAirportPlan {
  const centre = islandAirportCentre();
  const [w0, z0, w1, z1] = AIRPORT.rect;
  const [ox, oz] = AIRPORT.center;
  return {
    centre,
    rect: [centre[0] + (w0 - ox), centre[1] + (z0 - oz), centre[0] + (w1 - ox), centre[1] + (z1 - oz)],
    plane: { x: centre[0] + PLANE_OFFSET[0], z: centre[1] + PLANE_OFFSET[1], heading: PLANE_HEADING },
    colliders: airportColliders(centre),
    rects: airportRects(centre),
  };
}
