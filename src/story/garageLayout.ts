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

/** Model parts that can come between the camera and the player when he is inside (see `hiddenShellSides`). */
export const GARAGE_SHELL = ['Roof', 'Ceiling_Lights', 'Wall_Back', 'Wall_Left', 'Wall_Right', 'Wall_Front', 'Window_Glass', 'Window_Frame', 'Door_Frame', 'Garage_Door', 'Sign'];

/** True inside the garage walls. */
export function insideGarage(x: number, z: number): boolean {
  return Math.abs(x - CX) < 5 * K && z > CZ - 4 * K && z < CZ + 4 * K;
}

/**
 * FIXED CAMERA POINTS ("marking points") inside the garage. While the hero is inside, the camera does NOT orbit behind him (it would be
 * squeezed against a wall, end up inside his coat, or pass through the wall); it sits at one of these four points, high in a corner
 * 0.9 m from the walls, and looks at him. Which point is used depends on where he stands (`pickGarageCam`).
 */
export const GARAGE_CAMS: { x: number; y: number; z: number }[] = [
  { x: CX - (5 * K - 0.9), y: GARAGE.floorY + 3.8, z: CZ - (4 * K - 0.9) }, // back left
  { x: CX + (5 * K - 0.9), y: GARAGE.floorY + 3.8, z: CZ - (4 * K - 0.9) }, // back right
  { x: CX - (5 * K - 0.9), y: GARAGE.floorY + 3.8, z: CZ + (4 * K - 0.9) }, // front left (the door side)
  { x: CX + (5 * K - 0.9), y: GARAGE.floorY + 3.8, z: CZ + (4 * K - 0.9) }, // front right (the door side)
];

/**
 * Which camera point to use for a hero at (heroX, heroZ): the one that is about 8 m away from him (so he is neither tiny nor filling the
 * screen). `current` (-1 = none) is kept unless another point is clearly better (2 m), so the camera does not flicker between two points.
 */
export function pickGarageCam(heroX: number, heroZ: number, current: number): number {
  const score = (i: number) => Math.abs(Math.hypot(heroX - GARAGE_CAMS[i].x, heroZ - GARAGE_CAMS[i].z) - 8);
  let best = 0;
  for (let i = 1; i < GARAGE_CAMS.length; i++) if (score(i) < score(best)) best = i;
  if (current >= 0 && current < GARAGE_CAMS.length && score(current) <= score(best) + 2) return current;
  return best;
}

/** The side of the building a shell part belongs to: the roof, or the wall it stands in (the door faces +Z = 'front'). */
export type ShellSide = 'top' | 'left' | 'right' | 'back' | 'front';

/** `dx`, `dz` = the part's centre minus the garage centre (metres). Roof and ceiling lights are 'top'; the rest by the nearer wall. */
export function shellSideOf(name: string, dx: number, dz: number): ShellSide {
  if (name === 'Roof' || name === 'Ceiling_Lights') return 'top';
  if (Math.abs(dx) / (5 * K) > Math.abs(dz) / (4 * K)) return dx < 0 ? 'left' : 'right';
  return dz < 0 ? 'back' : 'front';
}

/**
 * Which sides of the garage to hide this frame. Nothing while the player is outside. While he is inside, only the sides the camera is
 * OUTSIDE of (a wall between the camera and him would block the view) and the roof when the camera is above it; so from inside the
 * garage every wall stays. With no camera known yet, every side is hidden.
 */
export function hiddenShellSides(heroX: number, heroZ: number, cam: { x: number; y: number; z: number } | null, roofY: number): Set<ShellSide> {
  const hide = new Set<ShellSide>();
  if (!insideGarage(heroX, heroZ)) return hide;
  if (!cam) return new Set<ShellSide>(['top', 'left', 'right', 'back', 'front']);
  const hw = 5 * K;
  const hd = 4 * K;
  const m = 0.5; // a camera this close to a wall would be cut by it, so that wall hides too
  if (cam.y > roofY - m) hide.add('top');
  if (cam.x < CX - hw + m) hide.add('left');
  if (cam.x > CX + hw - m) hide.add('right');
  if (cam.z < CZ - hd + m) hide.add('back');
  if (cam.z > CZ + hd - m) hide.add('front');
  return hide;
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
