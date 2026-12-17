/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { WATER_Y } from './islandGround';

/**
 * The sea: two big flat planes that follow the camera focus, so the water reaches the horizon (the fog hides the rim). The lower one is the
 * deep opaque sea, the upper one is see-through turquoise: where the sea floor is close under it (the shallows near the coast) the floor shines
 * through, farther out it fades into the deep blue.
 */
export interface SeaPlane {
  group: THREE.Group;
  /** Moves the sea under the hero and ripples the surface a little. */
  follow(x: number, z: number, t: number): void;
  dispose(): void;
}

export function createSea(): SeaPlane {
  const group = new THREE.Group();
  group.name = 'Sea';
  const geo = new THREE.PlaneGeometry(6000, 6000);
  geo.rotateX(-Math.PI / 2);
  const deepMat = new THREE.MeshLambertMaterial({ color: 0x1c5f8c });
  const shallowMat = new THREE.MeshLambertMaterial({ color: 0x3fb0c4, transparent: true, opacity: 0.62, depthWrite: false });
  const deep = new THREE.Mesh(geo, deepMat);
  deep.position.y = -8.2;
  const shallow = new THREE.Mesh(geo, shallowMat);
  shallow.position.y = WATER_Y;
  shallow.renderOrder = 1;
  group.add(deep, shallow);
  return {
    group,
    follow(x, z, t) {
      group.position.set(x, 0, z);
      shallow.position.y = WATER_Y + Math.sin(t * 0.8) * 0.04;
    },
    dispose() {
      geo.dispose();
      deepMat.dispose();
      shallowMat.dispose();
    },
  };
}
