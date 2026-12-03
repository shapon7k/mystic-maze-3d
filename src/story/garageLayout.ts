/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

/**
 * The Car Garage in the corner of the City (cell -7,-7). Model: assets/models/house/car_garage_3d_model/car_garage.glb
 * (own work, Y up, door faces +Z). Pure data, so the episodes can use it without loading three.js.
 */
const CX = -260;
const CZ = -260;
/** The model is 10 x 8 m; scaled up so a car fits between the lift posts. */
const K = 1.4;

export const GARAGE = {
  cell: [-7, -7] as [number, number],
  center: [CX, CZ] as [number, number],
  scale: K,
  floorY: 0.05,
  /** The blue car, inside the garage, nose toward the door (+Z). */
  car: [CX, CZ] as [number, number],
  carYaw: Math.PI,
  /** Where the hero walks to get into the car. */
  atCar: [CX, CZ + 3] as [number, number],
  /** Hero and Mia stand outside, in front of the garage. */
  start: [CX + 10, CZ + 11] as [number, number],
  mia: [CX + 12.4, CZ + 11.4] as [number, number],
};

/** Model parts hidden while the player is inside, so the camera can see him and the car. */
export const GARAGE_SHELL = ['Roof', 'Ceiling_Lights', 'Wall_Back', 'Wall_Left', 'Wall_Right', 'Wall_Front', 'Window_Glass', 'Window_Frame', 'Door_Frame', 'Garage_Door', 'Sign'];

/** True inside the garage walls. */
export function insideGarage(x: number, z: number): boolean {
  return Math.abs(x - CX) < 5 * K && z > CZ - 4 * K && z < CZ + 4 * K;
}

/** Solid boxes [x0, z0, x1, z1] in model metres: walls, back furniture, tyres, oil drums, lift posts. */
const BOXES: [number, number, number, number][] = [
  [-5, -4, 5, -3.8],
  [-5, -3.8, -4.8, 4],
  [4.8, -3.8, 5, 4],
  [-4.8, 3.8, -3, 4],
  [3, 3.8, 4.8, 4],
  [-4.6, -3.8, 4.68, -2.9],
  [3.8, -3.8, 4.6, -1.05],
  [-4.57, 1.83, -3.18, 3.47],
  [-1.68, -0.15, -1.42, 0.15],
  [1.42, -0.15, 1.68, 0.15],
];

export function garageColliders() {
  return BOXES.map(([x0, z0, x1, z1]) => ({ minX: CX + x0 * K, maxX: CX + x1 * K, minZ: CZ + z0 * K, maxZ: CZ + z1 * K }));
}
