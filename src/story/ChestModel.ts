/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import chestUrl from '../assets/blocks/extra/chest.png';

/**
 * The game's one Minecraft chest: `src/assets/blocks/extra/chest.png` (32x32 atlas of three 16x16 tiles: side, front with the latch,
 * top). A closed chest is a body plus a lid; an open chest has the lid hinged up at the back. The front (latch) faces +z, so the
 * caller turns the prop group with `facing` (yaw) towards the player's approach point.
 * Size: 1.0 x 0.96 x 0.9 metres, solid footprint about 1.1 x 1.0.
 */
export interface ChestKit {
  material: THREE.MeshStandardMaterial;
  dispose(): void;
}

const SIDE = [0, 0] as const;
const FRONT = [16, 0] as const;
const TOP = [0, 16] as const;
const ATLAS = 32;
const BODY_H = 0.66;
const LID_H = 0.3;
const W = 1.0;
const D = 0.9;

export function makeChestKit(): ChestKit {
  let tex: THREE.Texture | null = null;
  if (typeof document !== 'undefined') {
    try {
      tex = new THREE.TextureLoader().load(chestUrl);
      tex.magFilter = THREE.NearestFilter;
      tex.minFilter = THREE.NearestFilter;
      tex.generateMipmaps = false;
      tex.colorSpace = THREE.SRGBColorSpace;
    } catch {
      tex = null;
    }
  }
  const material = new THREE.MeshStandardMaterial({ map: tex ?? undefined, color: tex ? 0xffffff : 0x9a6a2a, roughness: 1, metalness: 0 });
  return {
    material,
    dispose() {
      material.dispose();
      tex?.dispose();
    },
  };
}

/** Puts a tile (or the rows r0..r1 of it) on one face of a BoxGeometry (faces: +x -x +y -y +z -z). */
function faceUV(geo: THREE.BufferGeometry, face: number, tile: readonly [number, number], r0 = 0, r1 = 16) {
  const uv = geo.getAttribute('uv') as THREE.BufferAttribute;
  const u0 = tile[0] / ATLAS;
  const u1 = (tile[0] + 16) / ATLAS;
  const vTop = 1 - (tile[1] + r0) / ATLAS;
  const vBot = 1 - (tile[1] + r1) / ATLAS;
  const i = face * 4;
  uv.setXY(i, u0, vTop);
  uv.setXY(i + 1, u1, vTop);
  uv.setXY(i + 2, u0, vBot);
  uv.setXY(i + 3, u1, vBot);
}

function part(h: number, rows: readonly [number, number], topTile: boolean): THREE.BoxGeometry {
  const g = new THREE.BoxGeometry(W, h, D);
  faceUV(g, 0, SIDE, rows[0], rows[1]); // +x
  faceUV(g, 1, SIDE, rows[0], rows[1]); // -x
  faceUV(g, 2, TOP); // +y
  faceUV(g, 3, TOP); // -y
  faceUV(g, 4, FRONT, rows[0], rows[1]); // +z (the latch side)
  faceUV(g, 5, SIDE, rows[0], rows[1]); // -z
  void topTile;
  return g;
}

/**
 * Adds the chest meshes to `g` (a group already placed at the chest). `open` hinges the lid up; `facing` is the yaw of the front.
 * Geometries are pushed to `geometries` so the builder can dispose them.
 */
export function addChest(g: THREE.Group, kit: ChestKit, open: boolean, geometries: THREE.BufferGeometry[], facing = 0) {
  const bodyGeo = part(BODY_H, [5, 16], false);
  const lidGeo = part(LID_H, [0, 5], true);
  geometries.push(bodyGeo, lidGeo);
  const body = new THREE.Mesh(bodyGeo, kit.material);
  body.position.y = BODY_H / 2;
  const hinge = new THREE.Group();
  hinge.position.set(0, BODY_H, -D / 2);
  const lid = new THREE.Mesh(lidGeo, kit.material);
  lid.position.set(0, LID_H / 2, D / 2);
  hinge.add(lid);
  if (open) hinge.rotation.x = -1.9;
  for (const m of [body, lid]) {
    m.castShadow = true;
    m.receiveShadow = true;
  }
  g.add(body, hinge);
  g.rotation.y = facing;
}

/** Yaw that turns a chest's front (+z) from `chest` towards `target`. */
export function chestFacing(chest: readonly [number, number], target: readonly [number, number]): number {
  return Math.atan2(target[0] - chest[0], target[1] - chest[1]);
}
