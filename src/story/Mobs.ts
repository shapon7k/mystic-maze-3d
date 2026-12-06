/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import type { MobKind } from './types';
import { createHumanModel, type HumanLook, type HumanOptions } from './HumanModel';

/** Tiny blocky animals and the creeper. Same driving API as PlayerCharacter, so the story treats them alike. */
export interface Body {
  root: THREE.Object3D;
  sword?: THREE.Object3D;
  setFacing(yaw: number): void;
  update(
    delta: number, x: number, z: number, cameraYaw: number, speed: number, isMoving: boolean,
    isSprinting: boolean, dirX: number, dirZ: number, isFirstPerson: boolean
  ): void;
  triggerEmote(i?: number): void;
  triggerAttack(): void;
  setDefending(b: boolean): void;
  setWeapon(w: { texture: THREE.Texture; size: number; grip: number } | null): void;
  dispose(): void;
}

interface Spec {
  body: [number, number, number]; // w h d
  bodyY: number;
  head: [number, number, number];
  headZ: number;
  legH: number;
  legW: number;
  color: number;
  headColor: number;
  legColor: number;
  legX: number;
  legZ: number;
  snout?: number;
}

const SPECS: Partial<Record<MobKind, Spec>> = {
  sheep: { body: [0.9, 0.8, 1.3], bodyY: 0.95, head: [0.5, 0.5, 0.5], headZ: 0.85, legH: 0.55, legW: 0.22, color: 0xf2f2f2, headColor: 0xc9a98a, legColor: 0xd8c0a4, legX: 0.28, legZ: 0.45 },
  cow: { body: [0.9, 0.8, 1.3], bodyY: 1.05, head: [0.55, 0.55, 0.5], headZ: 0.9, legH: 0.65, legW: 0.24, color: 0x5a3c26, headColor: 0x4a3020, legColor: 0x3c2819, legX: 0.3, legZ: 0.45, snout: 0xd9c9b5 },
  pig: { body: [0.8, 0.65, 1.1], bodyY: 0.7, head: [0.55, 0.5, 0.5], headZ: 0.75, legH: 0.38, legW: 0.22, color: 0xf0a8a8, headColor: 0xf0a8a8, legColor: 0xe89898, legX: 0.25, legZ: 0.38, snout: 0xd88888 },
  creeper: { body: [0.55, 1.1, 0.4], bodyY: 1.0, head: [0.6, 0.6, 0.6], headZ: 0, legH: 0.45, legW: 0.28, color: 0x4fae3c, headColor: 0x56b843, legColor: 0x3f9430, legX: 0.14, legZ: 0.16 },
};

/** Teacher Rose: Lena with a plum blouse and navy trousers (her hair and skin stay as they are). */
const ROSE_LOOK = { top: 0xb04a6a, bottom: 0x2f3b52 };

const HUMANS: Partial<Record<MobKind, HumanOptions>> = {
  human_3d: {},
  human_3d_f: { model: 'female' },
  human_3d_f2: { model: 'female', look: ROSE_LOOK },
  human_3d_f3: { model: 'bikini' }, // Lena in her beach outfit (the hero's third look)
};

/**
 * Kinds the story builds through `createMob`: the blocky animals / creeper, and the realistic rigged humans (HumanModel.ts): the male
 * 'human_3d' (the City hero and the thugs), the female 'human_3d_f' (Mia) and 'human_3d_f2' (Teacher Rose).
 */
export function isQuadMob(kind: MobKind | undefined): boolean {
  return !!kind && (!!HUMANS[kind] || !!SPECS[kind]);
}

/** `look` dresses a human kind (the hero's dress from the Lobby); it replaces the kind's own look. */
export function createMob(kind: MobKind, look?: HumanLook): Body {
  const human = HUMANS[kind];
  if (human) return createHumanModel(look ? { ...human, look } : human);
  const spec = SPECS[kind]!;
  const root = new THREE.Group();
  const model = new THREE.Group();
  root.add(model);
  const mats: THREE.Material[] = [];
  const geos: THREE.BufferGeometry[] = [];
  const box = (w: number, h: number, d: number, color: number, x: number, y: number, z: number, parent: THREE.Object3D) => {
    const g = new THREE.BoxGeometry(w, h, d);
    const m = new THREE.MeshStandardMaterial({ color, roughness: 1, metalness: 0 });
    geos.push(g);
    mats.push(m);
    const mesh = new THREE.Mesh(g, m);
    mesh.position.set(x, y, z);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  };

  const creeper = kind === 'creeper';
  box(spec.body[0], spec.body[1], spec.body[2], spec.color, 0, spec.bodyY, 0, model);
  if (creeper) {
    const head = box(spec.head[0], spec.head[1], spec.head[2], spec.headColor, 0, spec.bodyY + spec.body[1] / 2 + spec.head[1] / 2, 0, model);
    // face: two eyes + mouth (dark boxes slightly proud of the +Z side)
    const z = spec.head[2] / 2 + 0.01;
    box(0.14, 0.14, 0.02, 0x111111, -0.14, 0.08, z, head);
    box(0.14, 0.14, 0.02, 0x111111, 0.14, 0.08, z, head);
    box(0.14, 0.2, 0.02, 0x111111, 0, -0.1, z, head);
  } else {
    const head = box(spec.head[0], spec.head[1], spec.head[2], spec.headColor, 0, spec.bodyY + 0.25, spec.headZ, model);
    const z = spec.head[2] / 2 + 0.01;
    box(0.09, 0.09, 0.02, 0x111111, -0.15, 0.06, z, head);
    box(0.09, 0.09, 0.02, 0x111111, 0.15, 0.06, z, head);
    if (spec.snout) box(0.3, 0.2, 0.08, spec.snout, 0, -0.1, z + 0.03, head);
    if (kind === 'cow') {
      box(0.1, 0.18, 0.1, 0xe8e0d0, -0.3, 0.3, 0, head);
      box(0.1, 0.18, 0.1, 0xe8e0d0, 0.3, 0.3, 0, head);
    }
  }

  const legs: THREE.Group[] = [];
  const legPos: [number, number][] = creeper
    ? [[-spec.legX, spec.legZ], [spec.legX, spec.legZ], [-spec.legX, -spec.legZ], [spec.legX, -spec.legZ]]
    : [[-spec.legX, spec.legZ], [spec.legX, spec.legZ], [-spec.legX, -spec.legZ], [spec.legX, -spec.legZ]];
  for (const [lx, lz] of legPos) {
    const pivot = new THREE.Group();
    pivot.position.set(lx, spec.legH, lz);
    box(spec.legW, spec.legH, spec.legW, spec.legColor, 0, -spec.legH / 2, 0, pivot);
    model.add(pivot);
    legs.push(pivot);
  }

  let phase = 0;
  let yaw = 0;
  let targetYaw = 0;
  let cheer = 0;

  return {
    root,
    setFacing(y: number) {
      yaw = targetYaw = y;
      root.rotation.y = y;
    },
    update(delta, x, z, _cy, speed, isMoving, _sp, dx, dz) {
      root.position.set(x, 0, z);
      if (isMoving && (Math.abs(dx) > 0.01 || Math.abs(dz) > 0.01)) targetYaw = Math.atan2(dx, dz);
      let d = targetYaw - yaw;
      while (d < -Math.PI) d += Math.PI * 2;
      while (d > Math.PI) d -= Math.PI * 2;
      yaw += d * Math.min(1, delta * 10);
      root.rotation.y = yaw;
      if (isMoving && speed > 0.1) {
        phase += delta * (6 + speed * 1.5);
        const s = Math.sin(phase) * 0.6;
        legs[0].rotation.x = s;
        legs[3].rotation.x = s;
        legs[1].rotation.x = -s;
        legs[2].rotation.x = -s;
      } else {
        for (const l of legs) l.rotation.x *= Math.max(0, 1 - delta * 14);
      }
      if (cheer > 0) {
        cheer -= delta;
        model.position.y = Math.abs(Math.sin(cheer * 14)) * 0.18;
      } else {
        model.position.y = 0;
      }
    },
    triggerEmote() {
      cheer = 0.8;
    },
    triggerAttack() {
      cheer = 0.4;
    },
    setDefending() {},
    setWeapon() {},
    dispose() {
      geos.forEach((g) => g.dispose());
      mats.forEach((m) => m.dispose());
    },
  };
}
