/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import houseUrl from '../assets/city/house/uk_house.glb?url';
import heliUrl from '../assets/city/helicopter/helicopter.glb?url';

/** The City's own glTF models (assets/city): a UK style house and a helicopter. Metres, Y up, front faces +Z. */
export type CityModelKey = 'house' | 'heli';

const URLS: Record<CityModelKey, string> = { house: houseUrl, heli: heliUrl };
const cache = new Map<CityModelKey, Promise<THREE.Object3D | null>>();

/** Loads (once) and returns the model template; resolves null when it cannot load (tests, no browser, offline). Clone it per use. */
export function loadCityModel(key: CityModelKey): Promise<THREE.Object3D | null> {
  let p = cache.get(key);
  if (!p) {
    if (typeof window === 'undefined') p = Promise.resolve(null);
    else {
      p = new GLTFLoader()
        .loadAsync(URLS[key])
        .then((g) => {
          g.scene.traverse((o) => {
            const m = o as THREE.Mesh;
            if (!m.isMesh) return;
            m.castShadow = false;
            m.receiveShadow = false;
            const mats = (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshStandardMaterial[];
            for (const mat of mats) {
              if ('metalness' in mat) mat.metalness = 0;
              if ('roughness' in mat) mat.roughness = Math.max(0.8, mat.roughness);
            }
          });
          return g.scene as THREE.Object3D;
        })
        .catch((e) => {
          console.warn('City model ' + key + ' could not be loaded', e);
          cache.delete(key);
          return null;
        });
    }
    cache.set(key, p);
  }
  return p;
}
