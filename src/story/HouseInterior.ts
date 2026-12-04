/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { AabbCollider } from './VillageBuilder';

/**
 * The UK house (assets/city/house/uk_house.glb) made WALK-IN. What the model really is (see Docs/house-model-report.md and
 * Docs/house-planes-report.md, generated from the file): a shell of one-sided, solid wall sheets (the front wall at z = 4.0 is a single
 * quad, door and windows are just overlays on it), a ground floor at y = 0.30 (the door sill is y = 0.40), a ceiling at y = 3.0, a 0.85 m
 * garden wall at z = 8.8..9.05 with a 1 m gap for the path (x 1.4..2.4), and nothing inside. This file
 *  - gives the house real colliders (walls with a doorway, garden wall with the gate, bay window, tree), not one solid block,
 *  - cuts the doorway into the front wall and swings the door open,
 *  - removes the model's painted white door leaf (a second, closed door that stood behind the real one),
 *  - makes the walls visible from inside (double sided),
 *  - furnishes the ground floor (sofa, table, kitchen, shelf, plant ...), with colliders,
 *  - tells the city at which height the player walks inside (floor 0.30, step 0.40),
 *  - says where the camera sits while the player is inside (fixed corner points, like the Car Garage: `houseCams`, see CityDirector).
 * All numbers are in the house model's own space: x to the right, z toward the street (the front faces +z), y up, origin at the model.
 */
export const HOUSE = {
  floorY: 0.3,
  stepY: 0.4,
  door: { x0: 1.4, x1: 2.4, top: 2.5, hinge: [1.4, 4.05] as [number, number] },
  frontZ: 4.0,
} as const;

/** [minX, maxX, minZ, maxZ] */
type Rect = [number, number, number, number];

/** Walls with the doorway (x 1.3..2.5 = the 1 m door plus a little room), bay window, garden wall with its gate, tree trunk. */
const SHELL: Rect[] = [
  [-3.7, -3.35, -4.2, 4.15], // left wall
  [3.35, 3.7, -4.2, 4.15], // right wall
  [-3.7, 3.7, -4.2, -3.9], // back wall
  [-3.7, 1.3, 3.85, 4.15], // front wall, left of the door
  [2.5, 3.7, 3.85, 4.15], // front wall, right of the door
  [-3.1, -0.5, 4.15, 4.8], // bay window box in front of the wall
  [-9, 1.3, 8.7, 9.15], // garden wall, left of the gate
  [2.5, 9, 8.7, 9.15], // garden wall, right of the gate
  [-6.3, -5.7, 6.2, 6.8], // tree trunk
];
/** Furniture of the ground floor (see `furniture()`): sofa, coffee table, TV unit, dining table + chairs, kitchen counter, fridge, shelf, plant. */
const FURNITURE: Rect[] = [
  [-3.2, -2.15, 0.2, 2.6],
  [-1.7, -0.7, 1.0, 1.8],
  [2.75, 3.3, 0.4, 2.0],
  [0.3, 2.7, -2.8, -1.6],
  [-3.2, 0.0, -3.7, -3.1],
  [0.15, 0.85, -3.65, -2.95],
  [-3.2, -2.8, -2.3, -0.7],
  [2.65, 3.35, -3.65, -2.95],
];

/** The staircase (front wall, rising toward -x, 20 low steps of 0.138 m: the hero climbs them without jumping) and the opening it leaves in the first floor. */
export const STAIRS = { x0: -3.3, x1: 0.9, z0: 2.8, z1: 3.8, n: 20, topY: 3.06, hole: [-3.4, 1.0, 2.7, 3.85] as Rect };
/** Upstairs furniture: bed and wardrobe. */
const UPPER_FURNITURE: { r: Rect; h: number }[] = [
  { r: [-3.2, -1.0, -3.6, -1.6], h: 0.55 },
  { r: [1.6, 3.3, -3.7, -3.1], h: 2.0 },
];

function toWorld(r: Rect, hx: number, hz: number, yaw: number): AabbCollider {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const xs: number[] = [];
  const zs: number[] = [];
  for (const lx of [r[0], r[1]]) {
    for (const lz of [r[2], r[3]]) {
      xs.push(hx + lx * c + lz * s);
      zs.push(hz - lx * s + lz * c);
    }
  }
  return { minX: Math.min(...xs), maxX: Math.max(...xs), minZ: Math.min(...zs), maxZ: Math.max(...zs) };
}

/** World colliders of one house whose model origin is (hx, hz), turned by `yaw` (a multiple of 90 degrees). */
/** The closed front door as a world collider (house origin hx, hz turned by yaw). The doorway of `houseColliders` is open; this fills it. */
export function houseDoorCollider(hx: number, hz: number, yaw: number): AabbCollider {
  return toWorld([HOUSE.door.x0, HOUSE.door.x1, 3.9, 4.2], hx, hz, yaw);
}

/** World position of the door's middle (where the hero must be close to open it). */
export function houseDoorCentre(hx: number, hz: number, yaw: number): [number, number] {
  const c = toWorld([HOUSE.door.x0, HOUSE.door.x1, 4.05, 4.05], hx, hz, yaw);
  return [(c.minX + c.maxX) / 2, (c.minZ + c.maxZ) / 2];
}

/**
 * The first floor of a house: the steps (each a low `top` collider the hero walks up), the floor itself (a `top` collider around the stair opening,
 * which only exists for a hero standing above it, `from`), the bed and the wardrobe. `base` = the height of the house origin in the world.
 */
export function houseUpperColliders(hx: number, hz: number, yaw: number, base = 0): AabbCollider[] {
  const out: AabbCollider[] = [];
  const { x0, x1, z0, z1, n, topY } = STAIRS;
  const run = (x1 - x0) / n;
  const y0 = HOUSE.floorY;
  for (let i = 0; i < n; i++) {
    const top = base + y0 + ((topY - y0) * (i + 1)) / n;
    out.push({ ...toWorld([x1 - run * (i + 1), x1 - run * i, z0, z1], hx, hz, yaw), top });
  }
  const floorTop = base + topY;
  const [h0, h1, hz0, hz1] = STAIRS.hole;
  const floor: Rect[] = [[-3.4, 3.4, -3.9, hz0], [h1, 3.4, hz0, hz1]];
  for (const r of floor) out.push({ ...toWorld(r, hx, hz, yaw), top: floorTop, from: floorTop - 0.5 });
  for (const f of UPPER_FURNITURE) out.push({ ...toWorld(f.r, hx, hz, yaw), top: floorTop + f.h, from: floorTop - 0.3 });
  void h0;
  return out;
}

export function houseColliders(hx: number, hz: number, yaw: number): AabbCollider[] {
  return SHELL.concat(FURNITURE).map((r) => toWorld(r, hx, hz, yaw));
}

/** Where the player stands higher than the pavement: the door step (0.40) and the floor (0.30) of the house. First match wins. */
export function houseFloors(hx: number, hz: number, yaw: number): (AabbCollider & { y: number })[] {
  const step: Rect = [1.0, 2.8, 4.0, 4.65];
  const floor: Rect = [-3.4, 3.4, -3.9, 4.0];
  return [{ ...toWorld(step, hx, hz, yaw), y: HOUSE.stepY }, { ...toWorld(floor, hx, hz, yaw), y: HOUSE.floorY }];
}

// ------------------------------------------------------------------------------------------------ camera inside the house
/** A camera point. In a house `y` is the height ABOVE THE FLOOR (the director adds the floor height); in the garage it is absolute. */
export type RoomCam = { x: number; y: number; z: number };

/** Camera height above the floor: the ceiling is 2.7 m above it (y 3.0 - 0.3), so the camera hangs just under it. */
export const HOUSE_CAM_HEIGHT = 2.3;
/** The first floor is this much higher than the ground floor: the camera points go up with a hero who is upstairs (hero.y > half of it). */
export const HOUSE_UPPER_RISE = 2.76;

/** True while (px, pz) is on the ground floor of the house whose model origin is (hx, hz), turned by `yaw`. */
export function houseIndoors(px: number, pz: number, hx: number, hz: number, yaw: number): boolean {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  const dx = px - hx;
  const dz = pz - hz;
  // inverse of the model-to-world turn used in toWorld
  const lx = dx * c - dz * s;
  const lz = dx * s + dz * c;
  return lx > -3.3 && lx < 3.3 && lz > -3.8 && lz < 3.95;
}

/**
 * FIXED CAMERA POINTS inside one house, high in the four corners (0.55 m from the side walls, 0.6 m from the front / back wall), like the
 * Car Garage. While the hero is inside the camera does not orbit behind him (it would be squeezed into a wall or his coat); it hangs
 * at the corner that is about 5.5 m away from him and looks at him (`pickRoomCam`).
 */
export function houseCams(hx: number, hz: number, yaw: number): RoomCam[] {
  const c = Math.cos(yaw);
  const s = Math.sin(yaw);
  // the front-left corner is inside the staircase (x -3.3..0.9, z 2.8..3.8): no camera there
  const corners: [number, number][] = [
    [-2.8, -3.3],
    [2.8, -3.3],
    [2.8, 3.3],
  ];
  return corners.map(([lx, lz]) => ({ x: hx + lx * c + lz * s, y: HOUSE_CAM_HEIGHT, z: hz - lx * s + lz * c }));
}

/** Which camera point to use: the one about `want` m from the hero. `current` (-1 = none) is kept unless another one is clearly better (2 m). */
export function pickRoomCam(cams: RoomCam[], heroX: number, heroZ: number, current: number, want = 5.5): number {
  const score = (i: number) => Math.abs(Math.hypot(heroX - cams[i].x, heroZ - cams[i].z) - want);
  let best = 0;
  for (let i = 1; i < cams.length; i++) if (score(i) < score(best)) best = i;
  if (current >= 0 && current < cams.length && score(current) <= score(best) + 2) return current;
  return best;
}

/**
 * The house (its model origin and yaw) whose ground floor contains (x, z), looked up in the city's scene (`village.group`: chunk groups that hold
 * the house clones, which carry `userData.housePrepared` from the template). Null when the point is not inside a house.
 */
export function findHouseAt(root: THREE.Object3D | undefined, x: number, z: number): { x: number; z: number; yaw: number } | null {
  if (!root) return null;
  for (const chunk of root.children) {
    for (const o of chunk.children) {
      if (!o.userData.housePrepared) continue;
      if (Math.abs(x - o.position.x) > 16 || Math.abs(z - o.position.z) > 16) continue;
      if (houseIndoors(x, z, o.position.x, o.position.z, o.rotation.y)) return { x: o.position.x, z: o.position.z, yaw: o.rotation.y };
    }
  }
  return null;
}

function colored(g: THREE.BufferGeometry, color: number): THREE.BufferGeometry {
  const ng = g.index ? g.toNonIndexed() : g;
  const c = new THREE.Color(color);
  const n = ng.getAttribute('position').count;
  const arr = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    arr[i * 3] = c.r;
    arr[i * 3 + 1] = c.g;
    arr[i * 3 + 2] = c.b;
  }
  ng.setAttribute('color', new THREE.BufferAttribute(arr, 3));
  ng.deleteAttribute('uv');
  return ng;
}

/** The furniture as one merged, vertex-coloured geometry (model space). */
function furniture(): THREE.BufferGeometry {
  const y0 = HOUSE.floorY;
  const parts: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
    const g = new THREE.BoxGeometry(w, h, d);
    g.translate(x, y0 + y, z);
    parts.push(colored(g, color));
  };
  box(2.4, 0.04, 1.8, -1.2, 0.02, 1.3, 0x9c4a3c); // rug (its underside is the floor: no coplanar faces)
  // sofa along the left wall, facing the room
  box(0.9, 0.45, 2.2, -2.7, 0.225, 1.4, 0x4a6fa5);
  box(0.25, 0.9, 2.2, -3.05, 0.45, 1.4, 0x3d5c8a);
  box(0.9, 0.6, 0.2, -2.7, 0.3, 0.3, 0x3d5c8a);
  box(0.9, 0.6, 0.2, -2.7, 0.3, 2.5, 0x3d5c8a);
  box(1.0, 0.4, 0.8, -1.2, 0.2, 1.4, 0x8b5a2b); // coffee table
  // TV unit on the right wall
  box(0.5, 0.5, 1.6, 3.0, 0.25, 1.2, 0x5b3f22);
  box(0.1, 0.8, 1.3, 3.1, 0.95, 1.2, 0x15151a);
  // dining table with four legs and two chairs
  box(1.6, 0.08, 1.0, 1.5, 0.75, -2.2, 0xa07a4a);
  for (const dx of [-0.7, 0.7]) for (const dz of [-0.4, 0.4]) box(0.08, 0.72, 0.08, 1.5 + dx, 0.36, -2.2 + dz, 0x7a5a32);
  for (const cx of [0.55, 2.45]) {
    box(0.45, 0.06, 0.45, cx, 0.45, -2.2, 0xd9b36c);
    box(0.06, 0.45, 0.45, cx + (cx < 1.5 ? -0.2 : 0.2), 0.7, -2.2, 0xd9b36c);
    for (const dx of [-0.18, 0.18]) for (const dz of [-0.18, 0.18]) box(0.05, 0.42, 0.05, cx + dx, 0.21, -2.2 + dz, 0x7a5a32);
  }
  // kitchen along the back wall: counter with a top, fridge
  box(3.2, 0.9, 0.6, -1.6, 0.45, -3.4, 0xe9e2d0);
  box(3.2, 0.05, 0.64, -1.6, 0.92, -3.4, 0x6d7178);
  box(0.7, 1.8, 0.7, 0.5, 0.9, -3.3, 0xdfe3e6);
  // bookshelf on the left wall, with a few books
  box(0.4, 2.0, 1.6, -3.0, 1.0, -1.5, 0x6b4423);
  for (let i = 0; i < 4; i++) box(0.3, 0.3, 1.3, -2.9, 0.35 + i * 0.45, -1.5, [0xd33a3a, 0x3a7ad3, 0xe8c030, 0x2e9e5b][i]);
  // plant in the back corner
  box(0.4, 0.4, 0.4, 3.0, 0.2, -3.3, 0xb5503c);
  box(0.7, 0.8, 0.7, 3.0, 0.8, -3.3, 0x3f8f2f);
  // pictures on the back wall
  box(1.0, 0.7, 0.04, 1.8, 1.9, -3.94, 0xd9a441);
  box(0.8, 0.6, 0.04, -2.3, 1.8, -3.94, 0x3a7ad3);
  // the staircase (solid wooden blocks, matching the colliders of houseUpperColliders) and the first floor furniture
  {
    const { x0, x1, z0, z1, n, topY } = STAIRS;
    const run = (x1 - x0) / n;
    for (let i = 0; i < n; i++) {
      const h = ((topY - y0) * (i + 1)) / n;
      const g = new THREE.BoxGeometry(run, h, z1 - z0);
      g.translate(x1 - run * (i + 0.5), y0 + h / 2, (z0 + z1) / 2);
      parts.push(colored(g, i % 2 ? 0xa9783f : 0x93642f));
    }
    const up = (w: number, h: number, d: number, x: number, y: number, z: number, color: number) => {
      const g = new THREE.BoxGeometry(w, h, d);
      g.translate(x, topY + y, z);
      parts.push(colored(g, color));
    };
    up(2.2, 0.4, 2.0, -2.1, 0.2, -2.6, 0x6b4423); // bed frame
    up(2.1, 0.18, 1.9, -2.1, 0.49, -2.6, 0xe8e4da); // mattress
    up(0.7, 0.14, 0.45, -2.9, 0.65, -2.6, 0xffffff); // pillow
    up(1.7, 2.0, 0.6, 2.45, 1.0, -3.4, 0x7a5a32); // wardrobe
    up(2.4, 0.03, 1.6, 1.5, 0.02, 0.0, 0x3a7a8a); // rug
  }
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  return merged;
}

/**
 * Prepares the glTF house template ONCE (it is cloned for every house, the clones share its geometry and materials): cuts the doorway,
 * swings the door open, removes the painted white door leaf, makes the walls visible from inside and adds the furniture. Returns what the caller must dispose.
 * Works on the shape of the real file (material names brick / white / door / gold) and leaves the model alone, with a console
 * warning, if the front wall sheet is not found.
 */
/**
 * Removes the flat (horizontal) triangles of a mesh that lie at one of the heights `ys` inside the house footprint (|x| <= 3.55, |z| <= 4.15);
 * `minSpan` = how wide such a triangle must be (so small sills and window ledges stay). Returns the number removed.
 */
function dropFlat(mesh: THREE.Mesh, ys: number[], minSpan = 0): number {
  const g = mesh.geometry;
  const pos = g.getAttribute('position');
  const all = g.index ? Array.from(g.index.array) : Array.from({ length: pos.count }, (_, i) => i);
  const keep: number[] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()];
  let removed = 0;
  for (let t = 0; t < all.length; t += 3) {
    for (let i = 0; i < 3; i++) v[i].fromBufferAttribute(pos, all[t + i]);
    const y = v[0].y;
    const flat = ys.some((h) => Math.abs(y - h) < 0.015) && v.every((p) => Math.abs(p.y - y) < 0.005 && Math.abs(p.x) <= 3.55 && Math.abs(p.z) <= 4.15);
    const span = Math.max(...v.map((p) => p.x)) - Math.min(...v.map((p) => p.x));
    if (flat && span >= minSpan) removed++;
    else keep.push(all[t], all[t + 1], all[t + 2]);
  }
  if (removed) g.setIndex(keep);
  return removed;
}

export function prepareHouseTemplate(root: THREE.Object3D, opts: { animatedDoor?: boolean } = {}): { geometries: THREE.BufferGeometry[]; materials: THREE.Material[] } {
  const geometries: THREE.BufferGeometry[] = [];
  const materials: THREE.Material[] = [];
  if (root.userData.housePrepared) return { geometries, materials };
  root.userData.housePrepared = true;
  root.updateMatrixWorld(true);
  const meshes: THREE.Mesh[] = [];
  root.traverse((o) => {
    if ((o as THREE.Mesh).isMesh) meshes.push(o as THREE.Mesh);
  });
  const mats = (m: THREE.Mesh) => (Array.isArray(m.material) ? m.material : [m.material]);
  const named = (m: THREE.Mesh, re: RegExp) => mats(m).some((x) => re.test(x.name));

  // 1. the wall sheets are one-sided: show them from inside as well
  for (const m of meshes) {
    if (!named(m, /^(brick|white)$/)) continue;
    for (const x of mats(m)) {
      x.side = THREE.DoubleSide;
      x.needsUpdate = true;
    }
  }

  // 2. the doorway: remove the front wall sheet (z = 4.0, x +-3.5, y 0.3..5.7, facing +z) and put three sheets around the opening
  const brick = meshes.find((m) => named(m, /^brick$/));
  if (brick && brick.matrixWorld.equals(new THREE.Matrix4())) {
    const g = brick.geometry;
    const pos = g.getAttribute('position');
    const all = g.index ? Array.from(g.index.array) : Array.from({ length: pos.count }, (_, i) => i);
    const keep: number[] = [];
    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const c = new THREE.Vector3();
    let removed = 0;
    for (let t = 0; t < all.length; t += 3) {
      a.fromBufferAttribute(pos, all[t]);
      b.fromBufferAttribute(pos, all[t + 1]);
      c.fromBufferAttribute(pos, all[t + 2]);
      const nz = new THREE.Vector3().subVectors(b, a).cross(new THREE.Vector3().subVectors(c, a)).normalize().z;
      const front = nz > 0.9 && [a, b, c].every((p) => Math.abs(p.z - HOUSE.frontZ) < 0.02 && p.y > 0.25 && p.y < 5.75 && Math.abs(p.x) <= 3.52);
      if (front) removed++;
      else keep.push(all[t], all[t + 1], all[t + 2]);
    }
    if (removed >= 2) {
      g.setIndex(keep);
      const { x0, x1, top } = HOUSE.door;
      const quads: [number, number, number, number][] = [[-3.5, x0, 0.3, 5.7], [x1, 3.5, 0.3, 5.7], [x0, x1, top, 5.7]];
      const p: number[] = [];
      const n: number[] = [];
      const idx: number[] = [];
      quads.forEach(([qx0, qx1, qy0, qy1], i) => {
        p.push(qx0, qy0, HOUSE.frontZ, qx1, qy0, HOUSE.frontZ, qx1, qy1, HOUSE.frontZ, qx0, qy1, HOUSE.frontZ);
        for (let k = 0; k < 4; k++) n.push(0, 0, 1);
        idx.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3);
      });
      const wall = new THREE.BufferGeometry();
      wall.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      wall.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      wall.setIndex(idx);
      geometries.push(wall);
      (brick.parent ?? root).add(new THREE.Mesh(wall, brick.material));
    } else {
      console.warn('house: front wall sheet not found, the doorway was not cut');
    }
  } else {
    console.warn('house: brick mesh not found (or transformed), the doorway was not cut');
  }

  // 2b. coplanar sheets: the model has a brick sheet exactly on the stone floor (y 0.30) and the flat ceiling at 5.70. With the walls double sided
  // they flickered against the floor, so the floor sheet goes; the 5.70 ceiling sheets go too, so the first floor is open to the camera from above.
  if (brick && brick.matrixWorld.equals(new THREE.Matrix4())) dropFlat(brick, [HOUSE.floorY, 5.7]);

  // 2c. the opening for the staircase in the first floor (stone slab 2.96 / 3.06)
  const stone = meshes.find((m) => named(m, /^stone$/));
  if (stone && stone.matrixWorld.equals(new THREE.Matrix4())) {
    const cut = dropFlat(stone, [2.96, 3.06], 5);
    if (cut) {
      const [hx0, hx1, hz0, hz1] = STAIRS.hole;
      const sx0 = -3.5, sx1 = 3.5, sz0 = -4.0, sz1 = 4.0;
      const rects: Rect[] = [[sx0, sx1, sz0, hz0], [sx0, sx1, hz1, sz1], [sx0, hx0, hz0, hz1], [hx1, sx1, hz0, hz1]].filter((r) => r[1] - r[0] > 0.01 && r[3] - r[2] > 0.01) as Rect[];
      const p: number[] = [];
      const n: number[] = [];
      const idx: number[] = [];
      let k = 0;
      for (const [y, ny] of [[3.06, 1], [2.96, -1]] as [number, number][]) {
        for (const [qx0, qx1, qz0, qz1] of rects) {
          p.push(qx0, y, qz0, qx1, y, qz0, qx1, y, qz1, qx0, y, qz1);
          for (let i = 0; i < 4; i++) n.push(0, ny, 0);
          if (ny > 0) idx.push(k, k + 2, k + 1, k, k + 3, k + 2);
          else idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
          k += 4;
        }
      }
      const sheet = new THREE.BufferGeometry();
      sheet.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
      sheet.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
      sheet.setIndex(idx);
      geometries.push(sheet);
      (stone.parent ?? root).add(new THREE.Mesh(sheet, stone.material));
    }
  }

  // 3. the door (and its knob) swing open, outward, around the left hinge
  const leaf = meshes.filter((m) => named(m, /^(door|gold)$/));
  if (leaf.length && opts.animatedDoor) {
    // an animated door model (assets/city/door) is placed by the city builder instead of the baked-in one
    for (const m of leaf) m.removeFromParent();
  } else if (leaf.length) {
    const pivot = new THREE.Group();
    pivot.position.set(HOUSE.door.hinge[0], 0, HOUSE.door.hinge[1]);
    root.add(pivot);
    root.updateMatrixWorld(true);
    for (const m of leaf) pivot.attach(m);
    pivot.rotation.y = -Math.PI * 0.55;
  }

  // 3b. the model also has a PAINTED white door leaf in the doorway (a decal: panels and fanlight bars at z 3.98..4.09, inside the door width).
  // It stayed closed behind the real door, so the house seemed to have two doors: remove it, the door in the opening is the only one.
  // The side trims (x outside the leaf) and the header above the door stay.
  const white = meshes.find((m) => named(m, /^white$/));
  if (white && white.matrixWorld.equals(new THREE.Matrix4())) {
    const g = white.geometry;
    const pos = g.getAttribute('position');
    const all = g.index ? Array.from(g.index.array) : Array.from({ length: pos.count }, (_, i) => i);
    const { x0, x1, top } = HOUSE.door;
    const keep: number[] = [];
    for (let t = 0; t < all.length; t += 3) {
      const ids = [all[t], all[t + 1], all[t + 2]];
      const inLeaf = ids.every((i) => {
        const x = pos.getX(i);
        const y = pos.getY(i);
        const z = pos.getZ(i);
        return x >= x0 - 0.02 && x <= x1 + 0.02 && y >= 0.3 && y <= top + 0.01 && z >= 3.9 && z <= 4.2;
      });
      if (!inLeaf) keep.push(...ids);
    }
    if (keep.length < all.length) g.setIndex(keep);
  }

  // 4. the furniture
  const fg = furniture();
  const fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  geometries.push(fg);
  materials.push(fm);
  root.add(new THREE.Mesh(fg, fm));
  return { geometries, materials };
}
