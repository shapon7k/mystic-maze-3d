/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * Street-grid numbers shared by the island's Downtown (the old 40 m lattice, see src/world/roadLayout.ts), OpenWorld, the race track and the
 * tests. (They used to live in CityBuilder.ts, the old square city, which was removed in S10 B1.)
 */
/** The helipad block (cell 0,-1): the helicopter stands at `pad`. */
/** The propeller plane: parked on the Airport runway, nose toward +X (heading as used by the scene: forward = (-sin h, -cos h)). */
export const PLANE = { at: [-8, 263] as [number, number], heading: -Math.PI / 2 }; // on the Airport runway
export const HELI = { cell: [3, -1] as [number, number], pad: [140, -20] as [number, number] };
/** No random buildings: the City has exactly ONE of each building type, each on its own block (cell). Every other block is empty pavement. */
export const CITY_SITES = {
  tower: [2, 2] as [number, number],
  shop: [-3, 2] as [number, number],
  house: [-3, -3] as [number, number],
  park: [2, -3] as [number, number],
  plaza: [-1, -3] as [number, number],
};

export const CITY = { spacing: 40, roadHalf: 5, grid: 7, bounds: 288, viewCells: 3 } as const;
