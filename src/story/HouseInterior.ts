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
 *  - makes the walls visible from inside (double sided),
 *  - furnishes the ground floor (sofa, table, kitchen, shelf, plant ...), with colliders,
 *  - tells the city at which height the player walks inside (floor 0.30, step 0.40).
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

export function houseColliders(hx: number, hz: number, yaw: number): AabbCollider[] {
  return SHELL.concat(FURNITURE).map((r) => toWorld(r, hx, hz, yaw));
}

/** Where the player stands higher than the pavement: the door step (0.40) and the floor (0.30) of the house. First match wins. */
export function houseFloors(hx: number, hz: number, yaw: number): (AabbCollider & { y: number })[] {
  const step: Rect = [1.0, 2.8, 4.0, 4.65];
  const floor: Rect = [-3.4, 3.4, -3.9, 4.0];
  return [{ ...toWorld(step, hx, hz, yaw), y: HOUSE.stepY }, { ...toWorld(floor, hx, hz, yaw), y: HOUSE.floorY }];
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
  box(2.4, 0.02, 1.8, -1.2, 0.012, 1.3, 0x9c4a3c); // rug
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
  const merged = mergeGeometries(parts, false)!;
  parts.forEach((g) => g.dispose());
  return merged;
}

/**
 * Prepares the glTF house template ONCE (it is cloned for every house, the clones share its geometry and materials): cuts the doorway,
 * swings the door open, makes the walls visible from inside and adds the furniture. Returns what the caller must dispose.
 * Works on the shape of the real file (material names brick / white / door / gold) and leaves the model alone, with a console
 * warning, if the front wall sheet is not found.
 */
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

  // 4. the furniture
  const fg = furniture();
  const fm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 });
  geometries.push(fg);
  materials.push(fm);
  root.add(new THREE.Mesh(fg, fm));
  return { geometries, materials };
}
